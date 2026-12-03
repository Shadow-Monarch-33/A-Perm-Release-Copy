import { createSolveRepository, defaultSessionId, normalizeSolve } from "../data/solves";
import { readSessionsState } from "../data/sessions";
import { practiceRepository } from "../practice/repository";
import { executionRepository } from "../execution/repository";
import { AccountDatabase, type BatchMutationInput } from "./accountDb";
import {
  entityKey,
  favoriteEntityId,
  stablePayloadEquals,
  toExecutionDto,
  toFavoriteDto,
  toPracticeDto,
  toSessionDto,
  toSolveDto,
} from "./dto";
import { listScopedFavorites } from "./scopedRepositories";
import type {
  ImportCategory,
  ImportManifest,
  ImportPreview,
  ImportQuarantineItem,
  SyncEntityKind,
} from "./types";

const EXCLUDED_DEVICE_CATEGORIES = [
  "Timer preferences, theme, and inspection settings",
  "Active unfinalized practice rounds",
  "Race rooms, opponent nicknames, and reconnect credentials",
  "Local battle history, daily challenges, and community deletion tokens",
];

interface CandidateItem {
  kind: SyncEntityKind;
  entityId: string;
  key: string;
  payload: Record<string, unknown>;
  updatedAt: number;
  parentSessionId?: string;
}

async function snapshotGuestCandidates(
  categories: readonly ImportCategory[],
): Promise<CandidateItem[]> {
  const wanted = new Set(categories);
  const items: CandidateItem[] = [];

  if (wanted.has("sessions")) {
    const state = readSessionsState(localStorage, "333");
    for (const session of state.sessions) {
      items.push({
        kind: "session",
        entityId: session.id,
        key: entityKey("session", session.id),
        payload: toSessionDto(session),
        updatedAt: session.updatedAt,
      });
    }
  }

  if (wanted.has("solves")) {
    const solves = await createSolveRepository("cubelab").list();
    for (const raw of solves) {
      const s = normalizeSolve(raw);
      items.push({
        kind: "solve",
        entityId: s.id,
        key: entityKey("solve", s.id),
        payload: toSolveDto(s),
        updatedAt: s.completedAt,
        parentSessionId: s.sessionId ?? defaultSessionId(s.eventId ?? "333"),
      });
    }
  }

  if (wanted.has("favorites")) {
    const guestScope = { kind: "guest" } as const;
    const nativeFavs = await listScopedFavorites(guestScope, "native");
    for (const caseId of nativeFavs) {
      const entityId = favoriteEntityId("native", caseId);
      items.push({
        kind: "favorite",
        entityId,
        key: entityKey("favorite", entityId),
        payload: toFavoriteDto("native", caseId, true, Date.now()),
        updatedAt: Date.now(),
      });
    }
    const importedFavs = await listScopedFavorites(guestScope, "imported");
    for (const caseId of importedFavs) {
      const entityId = favoriteEntityId("imported", caseId);
      items.push({
        kind: "favorite",
        entityId,
        key: entityKey("favorite", entityId),
        payload: toFavoriteDto("imported", caseId, true, Date.now()),
        updatedAt: Date.now(),
      });
    }
  }

  if (wanted.has("practice")) {
    const { sessions } = await practiceRepository.listAll();
    for (const p of sessions) {
      if (p.status === "active") continue;
      items.push({
        kind: "practice",
        entityId: p.id,
        key: entityKey("practice", p.id),
        payload: toPracticeDto(p),
        updatedAt: p.updatedAt,
      });
    }
  }

  if (wanted.has("execution")) {
    const attempts = await executionRepository.list();
    for (const a of attempts) {
      items.push({
        kind: "execution",
        entityId: a.id,
        key: entityKey("execution", a.id),
        payload: toExecutionDto(a),
        updatedAt: a.completedAt,
      });
    }
  }

  return items;
}

export async function previewGuestImport(): Promise<ImportPreview> {
  const solves = await createSolveRepository("cubelab").list();
  const sessions = readSessionsState(localStorage, "333").sessions;
  const nativeFavs = await listScopedFavorites({ kind: "guest" }, "native");
  const importedFavs = await listScopedFavorites({ kind: "guest" }, "imported");
  const practiceAll = await practiceRepository.listAll();
  const finalizedPractice = practiceAll.sessions.filter(
    (s) => s.status !== "active",
  );
  const executions = await executionRepository.list();

  const categories = [
    {
      category: "solves" as const,
      label: "Solves",
      eligibleCount: solves.length,
    },
    {
      category: "sessions" as const,
      label: "Sessions",
      eligibleCount: sessions.length,
    },
    {
      category: "favorites" as const,
      label: "Starred algorithm cases",
      eligibleCount: nativeFavs.length + importedFavs.length,
    },
    {
      category: "practice" as const,
      label: "Completed practice rounds",
      eligibleCount: finalizedPractice.length,
    },
    {
      category: "execution" as const,
      label: "Execution attempts",
      eligibleCount: executions.length,
    },
  ];

  return {
    categories,
    totalEligible: categories.reduce((acc, c) => acc + c.eligibleCount, 0),
    excludedCategories: EXCLUDED_DEVICE_CATEGORIES,
  };
}

export async function executeGuestImport(
  accountId: string,
  selectedCategories: readonly ImportCategory[],
  options?: { batchSize?: number },
): Promise<ImportManifest> {
  const db = new AccountDatabase(accountId);
  const batchSize = Math.max(1, options?.batchSize ?? 25);

  const existingManifest = await db.getImportManifest();
  const manifest: ImportManifest =
    existingManifest && existingManifest.status === "in_progress"
      ? { ...existingManifest }
      : {
          version: 1,
          accountId,
          selectedCategories: [...selectedCategories],
          status: "in_progress",
          processedKeys: [],
          importedCount: 0,
          skippedIdentical: 0,
          skippedTombstones: 0,
          quarantined: [],
          startedAt: Date.now(),
        };

  const processedSet = new Set(manifest.processedKeys);
  const candidates = await snapshotGuestCandidates(manifest.selectedCategories);

  // Validate/import sessions before solves.
  const ordered = [
    ...candidates.filter((c) => c.kind === "session"),
    ...candidates.filter((c) => c.kind !== "session"),
  ];

  // Track known valid session IDs in the account DB.
  const existingSessions = await db.listEntities("session");
  const validSessionIds = new Set(existingSessions.map((s) => s.entityId));
  for (const c of ordered) {
    if (c.kind === "session") validSessionIds.add(c.entityId);
  }

  for (let i = 0; i < ordered.length; i += batchSize) {
    const slice = ordered.slice(i, i + batchSize);
    const batchMutations: BatchMutationInput[] = [];
    const sliceProcessed: string[] = [];
    const sliceQuarantined: ImportQuarantineItem[] = [];

    for (const item of slice) {
      if (processedSet.has(item.key)) continue;

      if (
        item.kind === "solve" &&
        item.parentSessionId &&
        !validSessionIds.has(item.parentSessionId)
      ) {
        // Ensure a valid fallback session if parent was not selected/present.
        const tombstone = await db.getCanonical(
          "session",
          item.parentSessionId,
        );
        if (tombstone?.deleted) {
          manifest.skippedTombstones += 1;
          sliceProcessed.push(item.key);
          processedSet.add(item.key);
          continue;
        }
      }

      const canonical = await db.getCanonical(item.kind, item.entityId);
      if (canonical?.deleted) {
        manifest.skippedTombstones += 1;
        sliceProcessed.push(item.key);
        processedSet.add(item.key);
        continue;
      }

      const existing = await db.getEntity(item.kind, item.entityId);
      if (existing && !existing.deleted) {
        if (stablePayloadEquals(existing.payload, item.payload)) {
          manifest.skippedIdentical += 1;
          sliceProcessed.push(item.key);
          processedSet.add(item.key);
          continue;
        }
        // Differing content with same ID -> quarantine without overwriting.
        sliceQuarantined.push({
          kind: item.kind,
          entityId: item.entityId,
          reason: "Existing account record has different content for this ID.",
        });
        sliceProcessed.push(item.key);
        processedSet.add(item.key);
        continue;
      }

      batchMutations.push({
        kind: item.kind,
        entityId: item.entityId,
        mutation: "create",
        payload: item.payload,
        updatedAt: item.updatedAt,
      });
      manifest.importedCount += 1;
      sliceProcessed.push(item.key);
      processedSet.add(item.key);
    }

    manifest.processedKeys = [...manifest.processedKeys, ...sliceProcessed];
    manifest.quarantined = [...manifest.quarantined, ...sliceQuarantined];

    await db.commitBatchAndOutbox(batchMutations, {
      importManifest: { ...manifest },
    });
  }

  manifest.status = "completed";
  manifest.completedAt = Date.now();
  await db.commitBatchAndOutbox([], { importManifest: { ...manifest } });
  return manifest;
}
