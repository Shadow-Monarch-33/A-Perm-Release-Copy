import { getCommunityUsernameConsent, type CommunityUsernameConsent } from "./usernameOptIn";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Penalty } from "../core/penalties";
import type { Solve } from "../data/solves";
import {
  deleteCommunitySolve,
  getPublicIdForClientSolve,
  publishCommunitySolveDetailed,
  readPublicationQuota,
  type PublishResult,
} from "../challenges/communityApi";
import {
  canPublishWithinQuota,
  evaluateSolveEligibility,
  isCommunityEligibleEvent,
} from "../core/eligibility";
import { resolveCommunityHandle } from "../core/pseudonym";

export interface PublicationSyncStatus {
  state: "idle" | "syncing" | "published" | "error";
  message: string | null;
  canRetry: boolean;
  lastSolveId: string | null;
}

const IDLE_STATUS: PublicationSyncStatus = {
  state: "idle",
  message: null,
  canRetry: false,
  lastSolveId: null,
};

export interface PublicationSyncDeps {
  getPublicIdForClientSolve: typeof getPublicIdForClientSolve;
  deleteCommunitySolve: typeof deleteCommunitySolve;
  publishCommunitySolveDetailed: typeof publishCommunitySolveDetailed;
  readPublicationQuota: typeof readPublicationQuota;
  evaluateSolveEligibility: typeof evaluateSolveEligibility;
  canPublishWithinQuota: typeof canPublishWithinQuota;
}

const DEFAULT_DEPS: PublicationSyncDeps = {
  getPublicIdForClientSolve,
  deleteCommunitySolve,
  publishCommunitySolveDetailed,
  readPublicationQuota,
  evaluateSolveEligibility,
  canPublishWithinQuota,
};

interface PendingPublicationTask {
  solve: Solve;
  priorSolves: Solve[];
  allowNewPublish: boolean;
  usernameConsent?: CommunityUsernameConsent;
  generation: number;
}

export function createPublicationSyncEngine({
  deps = DEFAULT_DEPS,
  onStatusChange,
  getDisplayName,
  getUsernameConsent,
}: {
  deps?: PublicationSyncDeps;
  onStatusChange: (status: PublicationSyncStatus) => void;
  getDisplayName: () => string;
  getUsernameConsent?: () => CommunityUsernameConsent | undefined;
}) {
  const queueMap = new Map<string, Promise<void>>();
  let pendingSolve: Omit<PendingPublicationTask, "allowNewPublish"> | null =
    null;
  let lastFailedTask: PendingPublicationTask | null = null;
  let activeGeneration = 0;
  let currentStatus: PublicationSyncStatus = IDLE_STATUS;

  function emitStatus(next: PublicationSyncStatus) {
    currentStatus = next;
    onStatusChange(next);
  }

  function enqueueTask(task: PendingPublicationTask): Promise<void> {
    const prev = queueMap.get(task.solve.id) ?? Promise.resolve();
    const next = prev.then(async () => {
      const isCurrentGen = () => task.generation === activeGeneration;
      const stillConsented = () => {
        if (!task.usernameConsent) return true;
        const current = getUsernameConsent?.();
        return current?.accountId === task.usernameConsent.accountId &&
          current?.username === task.usernameConsent.username;
      };
      if (!stillConsented()) { if (isCurrentGen()) emitStatus(IDLE_STATUS); return; }
      const existingPublicId = deps.getPublicIdForClientSolve(task.solve.id);
      const eligibility = deps.evaluateSolveEligibility(
        task.solve,
        task.priorSolves,
      );

      if (!eligibility.eligible) {
        if (existingPublicId) {
          if (isCurrentGen()) {
            emitStatus({
              state: "syncing",
              message: "Removing ineligible solve from Community Highlights…",
              canRetry: false,
              lastSolveId: task.solve.id,
            });
          }
          const del = await deps.deleteCommunitySolve(existingPublicId);
          if (!del.ok) {
            lastFailedTask = task;
            emitStatus({
              state: "error",
              message: del.message,
              canRetry: true,
              lastSolveId: task.solve.id,
            });
            return;
          }
          lastFailedTask = null;
          if (isCurrentGen()) {
            emitStatus(IDLE_STATUS);
          }
        }
        return;
      }

      if (existingPublicId) {
        if (isCurrentGen()) {
          emitStatus({
            state: "syncing",
            message: "Updating published Community highlight…",
            canRetry: false,
            lastSolveId: task.solve.id,
          });
        }
        const del = await deps.deleteCommunitySolve(existingPublicId);
        if (!del.ok) {
          lastFailedTask = task;
          emitStatus({
            state: "error",
            message: del.message,
            canRetry: true,
            lastSolveId: task.solve.id,
          });
          return;
        }
      } else if (!task.allowNewPublish) {
        return;
      } else {
        const quota = deps.readPublicationQuota();
        if (
          !deps.canPublishWithinQuota(
            eligibility.highlightType,
            eligibility.eventId,
            task.solve.id,
            quota,
          )
        ) {
          return;
        }
      }

      if (isCurrentGen()) {
        emitStatus({
          state: "syncing",
          message: "Sharing solve to Community Highlights…",
          canRetry: false,
          lastSolveId: task.solve.id,
        });
      }

      if (!stillConsented()) { if (isCurrentGen()) emitStatus(IDLE_STATUS); return; }
      const res: PublishResult = await deps.publishCommunitySolveDetailed({
        clientSolveId: task.solve.id,
        eventId: eligibility.eventId,
        scramble: task.solve.scramble,
        durationMs: task.solve.duration,
        inspectionPenalty: task.solve.inspectionPenalty ?? "none",
        manualPenalty: task.solve.manualPenalty ?? "none",
        displayName: resolveCommunityHandle(getDisplayName()),
        highlightType: eligibility.highlightType,
        isFastSolve: eligibility.isFastSolve,
        sourceMode: eligibility.sourceMode,
        ...(task.usernameConsent ? { usernameConsent: task.usernameConsent } : {}),
      });

      if (!res.ok) {
        lastFailedTask = task;
        emitStatus({
          state: "error",
          message: res.message,
          canRetry: res.retryable,
          lastSolveId: task.solve.id,
        });
        return;
      }

      lastFailedTask = null;
      if (isCurrentGen()) {
        emitStatus({
          state: "published",
          message: "Shared to Community Highlights.",
          canRetry: false,
          lastSolveId: task.solve.id,
        });
      }
    });

    queueMap.set(task.solve.id, next);
    return next;
  }

  return {
    beginNewAttempt() {
      activeGeneration += 1;
      if (currentStatus.state !== "error") {
        emitStatus(IDLE_STATUS);
      }
    },
    stagePendingSolve(solve: Solve, priorSolves: Solve[], shareOptIn: boolean) {
      if (
        !shareOptIn ||
        !isCommunityEligibleEvent(solve.eventId) ||
        !solve.scramble.trim()
      ) {
        return;
      }
      pendingSolve = { solve, priorSolves, generation: activeGeneration, usernameConsent: getUsernameConsent?.() };
    },
    async flushPending(shareOptIn: boolean) {
      const pending = pendingSolve;
      if (!pending) return;
      pendingSolve = null;
      if (shareOptIn) {
        await enqueueTask({
          ...pending,
          allowNewPublish: true,
          generation: pending.generation,
        });
      }
    },
    async syncSolvedPenalty(
      targetSolve: Solve,
      value: Penalty,
      allSolves: readonly Solve[],
      shareOptIn: boolean,
    ) {
      const pending =
        pendingSolve?.solve.id === targetSolve.id ? pendingSolve : null;
      if (pending) pendingSolve = null;
      const generation = pending?.generation ?? activeGeneration;
      const baseSolve = pending?.solve ?? targetSolve;
      const prior =
        pending?.priorSolves ??
        allSolves.filter(
          (s) =>
            s.id !== targetSolve.id && s.completedAt < baseSolve.completedAt,
        );
      if (!shareOptIn && !deps.getPublicIdForClientSolve(targetSolve.id)) {
        return;
      }
      await enqueueTask({
        solve: { ...baseSolve, manualPenalty: value },
        priorSolves: prior,
        allowNewPublish: shareOptIn && !!pending,
        usernameConsent: pending?.usernameConsent,
        generation,
      });
    },
    async retryLastFailed() {
      if (!lastFailedTask) return;
      const retryTask: PendingPublicationTask = {
        ...lastFailedTask,
        generation: activeGeneration,
      };
      await enqueueTask(retryTask);
    },
    dismissStatus() {
      lastFailedTask = null;
      emitStatus(IDLE_STATUS);
    },
    hasPendingFor(solveId: string): boolean {
      return pendingSolve?.solve.id === solveId;
    },
  };
}

export function usePublicationSync({
  sharePublicSolves,
  publicDisplayName,
  accountId,
}: {
  sharePublicSolves: boolean;
  publicDisplayName: string;
  accountId?: string;
}) {
  const [status, setStatus] = useState<PublicationSyncStatus>(IDLE_STATUS);
  const mountedRef = useRef(true);
  const displayNameRef = useRef(publicDisplayName);
  displayNameRef.current = publicDisplayName;
  const accountIdRef = useRef(accountId);
  accountIdRef.current = accountId;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const engineRef = useRef<ReturnType<typeof createPublicationSyncEngine> | null>(
    null,
  );
  if (!engineRef.current) {
    engineRef.current = createPublicationSyncEngine({
      getDisplayName: () => displayNameRef.current,
      getUsernameConsent: () => getCommunityUsernameConsent(accountIdRef.current),
      onStatusChange: (next) => {
        if (mountedRef.current) {
          setStatus(next);
        }
      },
    });
  }

  const stagePendingSolve = useCallback(
    (solve: Solve, priorSolves: Solve[]) => {
      engineRef.current?.stagePendingSolve(solve, priorSolves, sharePublicSolves);
    },
    [sharePublicSolves],
  );

  const flushPending = useCallback(() => {
    void engineRef.current?.flushPending(sharePublicSolves);
  }, [sharePublicSolves]);

  const syncSolvedPenalty = useCallback(
    (targetSolve: Solve, value: Penalty, allSolves: readonly Solve[]) => {
      void engineRef.current?.syncSolvedPenalty(
        targetSolve,
        value,
        allSolves,
        sharePublicSolves,
      );
    },
    [sharePublicSolves],
  );

  const retryLastFailed = useCallback(() => {
    void engineRef.current?.retryLastFailed();
  }, []);

  const beginNewAttempt = useCallback(() => {
    engineRef.current?.beginNewAttempt();
  }, []);

  const dismissStatus = useCallback(() => {
    engineRef.current?.dismissStatus();
  }, []);

  return {
    status,
    beginNewAttempt,
    stagePendingSolve,
    flushPending,
    syncSolvedPenalty,
    retryLastFailed,
    dismissStatus,
  };
}
