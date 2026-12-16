import { specialPracticeStats } from "./specialPracticeStats";
import {
  readSpecialHistory, SPECIAL_PRACTICE_CHANGED, SPECIAL_PRACTICE_STORAGE_KEY,
  specialEventNames, specialResult, type SpecialAttempt,
} from "../solve/special/specialHistory";
import { ChoiceAutocomplete, ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  Award,
  Flame,
  Pencil,
  Settings as SettingsIcon,
  Trash2,
  User,
} from "lucide-react";
import { useOptionalAccount } from "../../accounts/AccountProvider";
import {
  createScopedExecutionRepository,
  createScopedPracticeRepository,
} from "../../accounts/scopedRepositories";
import type { AccountScope } from "../../accounts/types";
import { PUZZLES, getPuzzle, type EventId } from "../../core/events";
import { formatStatistic } from "../../core/statistics";
import { formatTime } from "../../core/timer";
import {
  listCompletedBattles,
  type CompletedBattleRecord,
} from "../../data/battles";
import type { SolvingSession } from "../../data/sessions";
import type { Solve } from "../../data/solves";
import type { ExecutionAttempt } from "../../execution/records";
import type { Session as PracticeSession } from "../../practice/session";
import type { AuthModalMode } from "./AccountDialog";
import { AvatarCropModal } from "./AvatarCropModal";
import { AccountUsernameEditor } from "./AccountUsernameEditor";
import { useAccountIdentity } from "./accountUsername";
import { PracticeActivityCalendar } from "./PracticeActivityCalendar";
import {
  loadImageFromDataUrl,
  loadImageFromFile,
  validateAvatarDimensions,
  validateAvatarFile,
} from "./avatarCrop";
import { computeMeInsights, formatSignedDelta } from "./meInsights";
import {
  computePracticeActivity,
  computeProfileDashboard,
  practiceActivityYears,
  type ProfilePeriod,
} from "./profileInsights";
import {
  profileScopeKey,
  readCachedAvatarDataUrl,
  readCachedProfilePreferences,
  removeSavedAvatar,
  saveCroppedAvatar,
  saveProfilePreferences,
  subscribeProfileChanges,
  type ProfilePreferences,
} from "./profileStorage";
import { accountProfileName, getAccountInitials } from "./profileIdentity";
import { CuberPresenceMenu, CuberStatusEditor, ProfileActivityAvatar, ProfileDialog, PublicCuberCardEditor } from "./PublicCuberCard";
import { ACTIVITY_LABEL, useOwnedStatusNote, type CuberActivity, type CuberActivityPreference } from "./publicCuberCards";

import { methodsForPuzzle } from "./profileMethodPresets";
import "./profileWorkspace.css";
import { ProfileTrendChart } from "./ProfileTrendChart";

export function ProfileView({
  publicDisplayName,
  profileActivity,
  activityPreference,
  allSolves = [],
  sessions = [],
  currentEvent = "333",
  onBack,
  onOpenSettings,
  onOpenAuth,
  onOpenAccount,
  onGoToSolve,
  onGoToLearn,
  socialActions,
  children,
}: {
  publicDisplayName: string;
  profileActivity: CuberActivity;
  activityPreference: CuberActivityPreference;
  allSolves?: Solve[];
  sessions?: SolvingSession[];
  currentEvent?: EventId;
  onBack: () => void;
  onOpenSettings: () => void;
  onOpenAuth: (mode: AuthModalMode) => void;
  onOpenAccount?: () => void;
  onGoToSolve?: () => void;
  onGoToLearn?: () => void;
  socialActions?: ReactNode;
  children?: ReactNode;
}) {
  const account = useOptionalAccount();
  const scope: AccountScope = account?.scope ?? { kind: "guest" };
  const isSignedIn = scope.kind === "account";
  const activeScope = scope.kind === "account" ? scope : null;
  const { identity, updateIdentity, retry: retryIdentity } = useAccountIdentity(activeScope?.accountId ?? null);
  const { text: statusNote, color: statusColor } = useOwnedStatusNote(activeScope?.accountId);
  const [statusOpen, setStatusOpen] = useState(false);
  const statusTrigger = useRef<HTMLElement | null>(null);
  function openStatus() {
    statusTrigger.current = document.activeElement as HTMLElement | null;
    setStatusOpen(true);
  }
  function closeStatus() {
    setStatusOpen(false);
    requestAnimationFrame(() => statusTrigger.current?.focus());
  }
  const scopeKey = profileScopeKey(scope);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const dataVersion = account?.dataVersion ?? 0;

  const savedDisplayName = activeScope?.displayName ?? "";
  const profileName = activeScope ? accountProfileName(activeScope) : "Guest";

  const [prefs, setPrefs] = useState<ProfilePreferences>(() =>
    readCachedProfilePreferences(scopeKey),
  );
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(() =>
    readCachedAvatarDataUrl(scopeKey),
  );

  // Editable form drafts
  const [draftName, setDraftName] = useState(savedDisplayName);
  const [draftFavEvent, setDraftFavEvent] = useState<EventId>(prefs.favoriteEvent);
  const [draftMethod, setDraftMethod] = useState(prefs.mainMethod);
  const methodDrafts = useRef<Partial<Record<EventId, string>>>({});
  const [draftWeeklyTarget, setDraftWeeklyTarget] = useState(
    String(prefs.weeklyTarget),
  );
  const [draftBio, setDraftBio] = useState(prefs.bio);

  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [photoPickerScope, setPhotoPickerScope] = useState<string | null>(null);
  const photoPickerOpen = photoPickerScope === scopeKey;
  const openPhotoScopeRef = useRef(photoPickerScope);
  openPhotoScopeRef.current = photoPickerScope;
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [avatarError, setAvatarError] = useState("");

  // Cropper state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const editSectionRef = useRef<HTMLElement | null>(null);
  const firstEditInputRef = useRef<HTMLInputElement | null>(null);
  const firstGuestSelectRef = useRef<HTMLButtonElement | null>(null);
  const [cropImage, setCropImage] = useState<HTMLImageElement | null>(null);
  const [cropScope, setCropScope] = useState<string | null>(null);
  const cropModalOpen = cropScope === scopeKey;

  function handleJumpToEdit() {
    editSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (isSignedIn) {
      firstEditInputRef.current?.focus({ preventScroll: true });
    } else {
      firstGuestSelectRef.current?.focus({ preventScroll: true });
    }
  }

  // Dashboard filters
  const [period, setPeriod] = useState<ProfilePeriod>("all");
  const [practiceYearChoice, setPracticeYearChoice] = useState<{ scopeKey: string; year: number } | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventId>(currentEvent);

  // Training & Battle data for current scope
  const scopedPracticeRepo = useMemo(
    () => createScopedPracticeRepository(() => scopeRef.current),
    [],
  );
  const scopedExecutionRepo = useMemo(
    () => createScopedExecutionRepository(() => scopeRef.current),
    [],
  );
  const [practiceSessions, setPracticeSessions] = useState<PracticeSession[]>([]);
  const [executionAttempts, setExecutionAttempts] = useState<ExecutionAttempt[]>([]);
  const [battles, setBattles] = useState<CompletedBattleRecord[]>([]);

  const reloadLocalProfileCache = useCallback(() => {
    const cachedPrefs = readCachedProfilePreferences(scopeKey);
    const cachedAvatar = readCachedAvatarDataUrl(scopeKey);
    setPrefs(cachedPrefs);
    setAvatarDataUrl(cachedAvatar);
    methodDrafts.current = {};
    setDraftFavEvent(cachedPrefs.favoriteEvent);
    setDraftMethod(cachedPrefs.mainMethod);
    setDraftWeeklyTarget(String(cachedPrefs.weeklyTarget));
    setDraftBio(cachedPrefs.bio);
  }, [scopeKey]);

  const scopeKeyRef = useRef(scopeKey);
  scopeKeyRef.current = scopeKey;

  useEffect(() => {
    setDraftName(savedDisplayName);
  }, [savedDisplayName]);

  useEffect(() => {
    setNotice("");
    setError("");
    setAvatarError("");
    setPhotoPickerScope(null);
    setCropScope(null);
    setCropImage(null);
    reloadLocalProfileCache();

    return subscribeProfileChanges((refresh) => {
      if (scopeKeyRef.current !== scopeKey) return;
      if (refresh?.scopeKey === scopeKey) {
        setPrefs(refresh.prefs);
        setAvatarDataUrl(refresh.avatarDataUrl);
        methodDrafts.current = {};
        setDraftFavEvent(refresh.prefs.favoriteEvent);
        setDraftMethod(refresh.prefs.mainMethod);
        setDraftWeeklyTarget(String(refresh.prefs.weeklyTarget));
        setDraftBio(refresh.prefs.bio);
      } else if (!refresh) {
        setAvatarDataUrl(readCachedAvatarDataUrl(scopeKey));
      }
    });
  }, [scopeKey, reloadLocalProfileCache]);

  // Load scoped training & battle data
  useEffect(() => {
    let stale = false;
    void Promise.all([
      scopedPracticeRepo.listAll().then((r) => r.sessions),
      scopedExecutionRepo.list(),
      Promise.resolve(listCompletedBattles(activeScope?.accountId)),
    ]).then(([pList, eList, bList]) => {
      if (stale) return;
      setPracticeSessions(pList);
      setExecutionAttempts(eList);
      setBattles(bList);
    });
    return () => {
      stale = true;
    };
  }, [scopeKey, dataVersion, scopedPracticeRepo, scopedExecutionRepo]);

  const dashboard = useMemo(
    () => computeProfileDashboard(allSolves, period),
    [allSolves, period],
  );

  // Ensure selectedEvent always points to an event that has solves (when any exist)
  useEffect(() => {
    if (dashboard.eventRows.length === 0) {
      setSelectedEvent(prefs.favoriteEvent);
      return;
    }
    const hasSelected = dashboard.eventRows.some(
      (r) => r.eventId === selectedEvent,
    );
    if (!hasSelected) {
      const hasFav = dashboard.eventRows.some(
        (r) => r.eventId === prefs.favoriteEvent,
      );
      setSelectedEvent(
        hasFav ? prefs.favoriteEvent : dashboard.eventRows[0].eventId,
      );
    }
  }, [dashboard.eventRows, selectedEvent, prefs.favoriteEvent]);

  const [specialAttempts, setSpecialAttempts] = useState<SpecialAttempt[]>([]);
  useEffect(() => {
    const refresh = () => {
      try { setSpecialAttempts(readSpecialHistory(window.localStorage)); }
      catch { setSpecialAttempts([]); }
    };
    const refreshFromStorage = (event: StorageEvent) => {
      if (event.key === SPECIAL_PRACTICE_STORAGE_KEY || event.key === null) refresh();
    };
    refresh();
    window.addEventListener(SPECIAL_PRACTICE_CHANGED, refresh);
    window.addEventListener("storage", refreshFromStorage);
    return () => {
      window.removeEventListener(SPECIAL_PRACTICE_CHANGED, refresh);
      window.removeEventListener("storage", refreshFromStorage);
    };
  }, []);
  const specialTimes = useMemo(() => specialAttempts.map((attempt) => attempt.recordedAt), [specialAttempts]);
  const specialStats = useMemo(() => specialPracticeStats(specialAttempts), [specialAttempts]);
  const now = new Date();
  const currentYear = now.getFullYear();
  const practiceYears = practiceActivityYears(
    now,
    activeScope ? activeScope.createdAt ?? "" : null,
    allSolves,
    specialTimes,
  );
  const practiceYear = practiceYearChoice?.scopeKey === scopeKey &&
    practiceYears.includes(practiceYearChoice.year)
    ? practiceYearChoice.year
    : currentYear;
  const practiceRange = practiceYear === currentYear ? undefined : practiceYear;
  const activity = useMemo(
    () => computePracticeActivity(allSolves, Date.now(), practiceRange, specialTimes),
    [allSolves, practiceRange, specialTimes],
  );
  const activityRangeLabel = practiceRange === undefined ? "in the last year" : `in ${practiceRange}`;

  const selectedEventRow = useMemo(
    () =>
      dashboard.eventRows.find((r) => r.eventId === selectedEvent) ?? null,
    [dashboard.eventRows, selectedEvent],
  );

  const selectedEventInsights = useMemo(
    () =>
      computeMeInsights({
        eventId: selectedEvent,
        solves: allSolves,
        sessions,
        practiceSessions,
        executionAttempts,
        battles,
      }),
    [
      selectedEvent,
      allSolves,
      sessions,
      practiceSessions,
      executionAttempts,
      battles,
    ],
  );

  if (account && !account.bootReady) {
    return (
      <section
        className="v3-stage-container v3-profile-page"
        data-testid="v3-screen-profile"
      >
        <p role="status">Completing account transition…</p>
      </section>
    );
  }

  const trimmedDraftName = draftName.trim().slice(0, 60);
  const parsedWeeklyTarget = Math.max(
    0,
    Math.min(10000, Math.round(Number(draftWeeklyTarget) || 0)),
  );
  const trimmedMethod = draftMethod.trim().slice(0, 32);
  const trimmedBio = draftBio.trim().slice(0, 160);

  const isNameDirty = isSignedIn && trimmedDraftName !== savedDisplayName;
  const isPrefsDirty =
    draftFavEvent !== prefs.favoriteEvent ||
    trimmedMethod !== prefs.mainMethod ||
    parsedWeeklyTarget !== prefs.weeklyTarget ||
    trimmedBio !== prefs.bio;
  const isDirty = isNameDirty || isPrefsDirty;

  const initials = activeScope ? getAccountInitials(profileName) : "";
  const weeklyGoalPct =
    prefs.weeklyTarget > 0
      ? Math.min(100, Math.round((dashboard.solvesThisWeek / prefs.weeklyTarget) * 100))
      : 0;

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let savedNameValue = savedDisplayName;
      if (isSignedIn && account && isNameDirty) {
        savedNameValue = await account.updateDisplayName(trimmedDraftName);
        setDraftName(savedNameValue);
      }
      const expectedKey = scopeKey;
      const isStillActive = () => scopeKeyRef.current === expectedKey;
      const nextPrefs = await saveProfilePreferences(
        scope,
        {
          favoriteEvent: draftFavEvent,
          mainMethod: trimmedMethod,
          weeklyTarget: parsedWeeklyTarget,
          bio: trimmedBio,
        },
        isStillActive,
      );
      if (!isStillActive()) return;
      setPrefs(nextPrefs);
      setNotice(
        isNameDirty && !isPrefsDirty
          ? savedNameValue
            ? "Display name saved."
            : "Display name cleared."
          : "Profile saved.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save profile.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleAvatarFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const expectedKey = scopeKey;
    setAvatarError("");
    const fileErr = validateAvatarFile(file);
    if (fileErr) {
      setAvatarError(fileErr);
      return;
    }
    try {
      const img = await loadImageFromFile(file);
      if (scopeKeyRef.current !== expectedKey || openPhotoScopeRef.current !== expectedKey) return;
      const dimErr = validateAvatarDimensions(img.naturalWidth, img.naturalHeight);
      if (dimErr) {
        setAvatarError(dimErr);
        return;
      }
      setPhotoPickerScope(null);
      setCropImage(img);
      setCropScope(expectedKey);
    } catch (err) {
      if (scopeKeyRef.current !== expectedKey || openPhotoScopeRef.current !== expectedKey) return;
      setAvatarError(
        err instanceof Error ? err.message : "Could not open image file.",
      );
    }
  }

  async function handleAdjustAvatar() {
    if (avatarBusy || !avatarDataUrl || !photoPickerOpen) return;
    const expectedKey = scopeKey;
    const stillInPicker = () => scopeKeyRef.current === expectedKey && openPhotoScopeRef.current === expectedKey;
    setAvatarBusy(true);
    setAvatarError("");
    try {
      const image = await loadImageFromDataUrl(avatarDataUrl);
      if (!stillInPicker()) return;
      setPhotoPickerScope(null);
      setCropImage(image);
      setCropScope(expectedKey);
    } catch {
      if (stillInPicker()) setAvatarError("Could not open your saved photo. Choose the original image to try again.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleCropSave({
    blob,
    dataUrl,
  }: {
    blob: Blob;
    dataUrl: string;
  }) {
    if (!cropModalOpen || avatarBusy) return;
    setAvatarBusy(true);
    setAvatarError("");
    const expectedKey = scopeKey;
    const isStillActive = () => scopeKeyRef.current === expectedKey;
    try {
      const updated = await saveCroppedAvatar({
        scope,
        blob,
        dataUrl,
        currentPrefs: prefs,
        isScopeActive: isStillActive,
      });
      if (!isStillActive()) return;
      setPrefs(updated);
      setAvatarDataUrl(dataUrl);
      setCropScope(null);
      setCropImage(null);
      setNotice("Profile photo updated.");
    } catch (err) {
      if (!isStillActive()) return;
      setAvatarError(
        err instanceof Error ? err.message : "Could not upload profile photo.",
      );
      setCropScope(null);
      setCropImage(null);
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleRemoveAvatar() {
    if (avatarBusy) return;
    setAvatarBusy(true);
    setAvatarError("");
    const expectedKey = scopeKey;
    const isStillActive = () => scopeKeyRef.current === expectedKey;
    try {
      const updated = await removeSavedAvatar({
        scope,
        currentPrefs: prefs,
        isScopeActive: isStillActive,
      });
      if (!isStillActive()) return;
      setPrefs(updated);
      setAvatarDataUrl(updated.avatarPath ? readCachedAvatarDataUrl(scopeKey) : null);
      setPhotoPickerScope(null);
      setNotice(updated.avatarPath ? "Synced newer photo from another device." : "Profile photo removed.");
    } catch (err) {
      if (!isStillActive()) return;
      setAvatarError(
        err instanceof Error ? err.message : "Could not remove profile photo.",
      );
    } finally {
      setAvatarBusy(false);
    }
  }

  const hasTrainingData =
    selectedEventInsights.training.practiceAttempts > 0 ||
    selectedEventInsights.training.executionAttempts > 0 ||
    selectedEventInsights.battles.total > 0;

  const hasSyncedProfile = Boolean(activeScope && account?.configured);
  const avatarContent = avatarDataUrl ? (
    <img src={avatarDataUrl} alt="Profile photo" className="v3-profile-avatar-img" data-testid="v3-profile-avatar-img" />
  ) : initials ? <span aria-hidden="true">{initials}</span>
    : <User size={24} strokeWidth={1.8} aria-hidden="true" />;

  const photoEdit = {
    disabled: avatarBusy,
    onClick: () => { setAvatarError(""); setPhotoPickerScope(scopeKey); },
  };

  return (
    <section
      className="v3-stage-container v3-profile-page"
      data-testid="v3-screen-profile"
    >
      <header className="v3-me-head">
        <div className="v3-title-back">
          <button type="button" className="v3-back-btn" onClick={onBack}
            aria-label="Back" title="Back to previous page">
            <ArrowLeft size={15} aria-hidden="true" />
          </button>
          <h1 data-v3-screen-heading>Profile</h1>
        </div>

        <div className="v3-me-head-controls">
          {socialActions}
          <button
            type="button"
            className="v3-pill-btn"
            onClick={onOpenSettings}
            data-testid="v3-profile-settings-btn"
          >
            <SettingsIcon size={14} aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      {/* 1. Compact Identity Hero */}
      <article className="v3-surface-card v3-profile-hero-card v3-owner-identity-card">
        <div className="v3-profile-hero-top">
          <div className="v3-profile-avatar-block">
            <ProfileActivityAvatar activity={profileActivity} testId="v3-profile-avatar" photoEdit={photoEdit}
              note={hasSyncedProfile ? statusNote : undefined} noteColor={statusColor} noteTestId="v3-profile-status-note"
              onStatus={hasSyncedProfile ? openStatus : undefined} showActivityDot={!hasSyncedProfile}>
              {avatarContent}
            </ProfileActivityAvatar>
            {hasSyncedProfile
              ? <CuberPresenceMenu preference={activityPreference} activity={profileActivity} note={statusNote} onStatus={openStatus} />
              : <span className="sr-only" role="status" data-testid="v3-profile-activity">{ACTIVITY_LABEL[profileActivity]}</span>}
          </div>

          <div className="v3-profile-hero-summary">
            <div className="v3-profile-identity-text">
              <div className="v3-profile-name-row">
                <h2 data-testid="v3-profile-heading-name">
                  {profileName}
                </h2>
                <span className="v3-profile-private-badge">Private</span>
              </div>
              {identity?.username && <p className="v3-profile-owner-handle" data-testid="v3-profile-username">@{identity.username}</p>}
              <p className="v3-profile-meta" data-testid="v3-profile-email">
                {activeScope ? activeScope.email : "On this device"}
              </p>
              {activeScope && account && (onOpenAccount ? (
                <button type="button" className="v3-profile-sync-link"
                  data-testid="v3-profile-sync-link" data-sync-state={account.syncStatus.state} onClick={onOpenAccount}>
                  <span aria-hidden="true" />{account.syncStatus.label}
                  <span className="v3-sr-only">. Open account and sync settings</span>
                </button>
              ) : (
                <span className="v3-profile-sync-link" data-sync-state={account.syncStatus.state}>
                  <span aria-hidden="true" />{account.syncStatus.label}
                </span>
              ))}
              {prefs.bio && <p className="v3-profile-bio-preview">{prefs.bio}</p>}
            </div>

            <div className="v3-profile-hero-badges">
              <span className="v3-profile-chip">
                Main: <strong>{getPuzzle(prefs.favoriteEvent).name}</strong>
              </span>
              {prefs.mainMethod && (
                <span className="v3-profile-chip">
                  Method: <strong>{prefs.mainMethod}</strong>
                </span>
              )}
            </div>

          </div>

          <div className="v3-owner-actions">
            <div className="v3-profile-actions" role="group" aria-label="Profile actions">
              <button
                type="button"
                className="v3-pill-btn v3-profile-edit-action"
                onClick={handleJumpToEdit}
                data-testid="v3-profile-edit-jump"
              >
                <Pencil size={13} aria-hidden="true" />
                <span>Edit profile</span>
              </button>
              {activeScope && hasSyncedProfile &&
                <PublicCuberCardEditor key={activeScope.accountId} accountId={activeScope.accountId} note={statusNote} activity={profileActivity} />}
            </div>
            {activityPreference.error && <p role="alert" className="v3-inline-error">Could not load or save your activity. Try again.</p>}
          </div>
        </div>
        {photoPickerOpen && (
          <ProfileDialog title="Profile photo" onClose={() => setPhotoPickerScope(null)}>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp"
              hidden data-testid="v3-profile-avatar-input" onChange={(event) => void handleAvatarFileSelected(event)} />
            <div className="v3-profile-photo-picker-actions">
              {avatarDataUrl && (
                <button type="button" className="v3-btn-primary" disabled={avatarBusy}
                  onClick={() => void handleAdjustAvatar()}>
                  <Pencil size={14} aria-hidden="true" /> Adjust photo
                </button>
              )}
              <button type="button" className="v3-pill-btn" disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}>
                Choose image
              </button>
              {avatarDataUrl && (
                <button type="button" className="v3-pill-btn is-danger" disabled={avatarBusy}
                  onClick={() => void handleRemoveAvatar()} data-testid="v3-profile-avatar-remove-btn">
                  <Trash2 size={15} aria-hidden="true" /> Remove photo
                </button>
              )}
            </div>
            {avatarDataUrl && (
              <p className="v3-profile-dialog-hint">Adjust your saved crop, or choose the original image to reframe it.</p>
            )}
            {avatarError && <p className="v3-inline-error" role="alert">{avatarError}</p>}
          </ProfileDialog>
        )}
        {!photoPickerOpen && avatarError && (
          <p className="v3-inline-error" role="alert" data-testid="v3-profile-avatar-error">{avatarError}</p>
        )}
        {activeScope && hasSyncedProfile && statusOpen &&
          <CuberStatusEditor key={activeScope.accountId} accountId={activeScope.accountId}
            onClose={closeStatus} activity={profileActivity}
            avatar={avatarDataUrl ? <img src={avatarDataUrl} alt="Profile photo" className="v3-profile-avatar-img" /> : avatarContent} />}
        {notice && (
          <p className="v3-inline-notice" role="status" data-testid="v3-profile-save-notice">
            {notice}
          </p>
        )}
      </article>

      {/* 2. Quick-read Personal Records & Period/Event Navigation */}
      <div className="v3-profile-controls-bar">
        <div
          className="v3-segmented"
          role="tablist"
          aria-label="Profile stats period"
        >
          {(
            [
              ["all", "All time"],
              ["30d", "30 days"],
              ["7d", "7 days"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={period === id}
              className={`v3-seg-btn ${period === id ? "is-active" : ""}`}
              onClick={() => setPeriod(id)}
              data-testid={`v3-profile-period-${id}`}
            >
              {label}
            </button>
          ))}
        </div>

        {dashboard.eventRows.length > 0 && (
          <div className="v3-profile-event-pills" aria-label="Select event">
            {dashboard.eventRows.map((row) => (
              <button
                key={row.eventId}
                type="button"
                className={`v3-pill-btn ${selectedEvent === row.eventId ? "is-active" : ""}`}
                onClick={() => setSelectedEvent(row.eventId)}
                data-testid={`v3-profile-event-${row.eventId}`}
              >
                {row.eventName}
              </button>
            ))}
          </div>
        )}
      </div>

      {allSolves.length === 0 ? (
        <article
          className="v3-surface-card v3-profile-empty-card"
          data-testid="v3-profile-empty"
        >
          <h2>{specialAttempts.length ? "No timed solves yet" : "No solves recorded yet"}</h2>
          <p className="v3-profile-hint">
            Complete your first timed solve to populate your personal bests,
            {specialAttempts.length ? "rolling averages, and timed solve history." : "rolling averages, and practice activity."}
          </p>
          <div className="v3-profile-actions">
            {onGoToSolve && (
              <button
                type="button"
                className="v3-btn-primary"
                onClick={onGoToSolve}
                data-testid="v3-profile-start-solve"
              >
                Start solving
              </button>
            )}
            {onGoToLearn && (
              <button
                type="button"
                className="v3-pill-btn"
                onClick={onGoToLearn}
              >
                Explore Learn
              </button>
            )}
          </div>
        </article>
      ) : (
        <div
          className="v3-profile-kpi-grid"
          data-testid="v3-profile-kpis"
        >
          <div className="v3-surface-card v3-profile-kpi">
            <span className="v3-profile-kpi-label">
              {getPuzzle(selectedEvent).name} Best Single
            </span>
            <strong
              className="v3-profile-kpi-value v3-mono"
              data-testid="v3-profile-kpi-single"
            >
              {formatStatistic(selectedEventRow?.bestSingle ?? null)}
            </strong>
          </div>

          <div className="v3-surface-card v3-profile-kpi">
            <span className="v3-profile-kpi-label">Best Ao5</span>
            <strong
              className="v3-profile-kpi-value v3-mono"
              data-testid="v3-profile-kpi-ao5"
            >
              {formatStatistic(selectedEventRow?.bestAo5 ?? null)}
            </strong>
          </div>

          <div className="v3-surface-card v3-profile-kpi">
            <span className="v3-profile-kpi-label">Best Ao12</span>
            <strong
              className="v3-profile-kpi-value v3-mono"
              data-testid="v3-profile-kpi-ao12"
            >
              {formatStatistic(selectedEventRow?.bestAo12 ?? null)}
            </strong>
          </div>

          <div className="v3-surface-card v3-profile-kpi">
            <span className="v3-profile-kpi-label">
              {period === "all" ? "Total Solves" : "Period Solves"}
            </span>
            <strong
              className="v3-profile-kpi-value v3-mono"
              data-testid="v3-profile-kpi-count"
            >
              {dashboard.totalSolvesAllEvents}
            </strong>
          </div>
        </div>
      )}

      <article className="v3-surface-card v3-profile-card v3-practice-calendar-card">
        <div className="v3-profile-card-head">
          <div>
            <h3>Practice activity</h3>
            <p className="v3-practice-calendar-subtitle">
              {activity.solvesLastYear} {activity.solvesLastYear === 1 ? "solve" : "solves"}
              {activity.specialAttemptsInRange > 0 && ` + ${activity.specialAttemptsInRange} special ${activity.specialAttemptsInRange === 1 ? "attempt" : "attempts"}`}
              {" "}{activityRangeLabel}
            </p>
          </div>
          <span className="v3-profile-streak">
            <Flame size={14} aria-hidden="true" />
            {practiceRange === undefined && `${activity.currentStreakDays}d streak · `}
            {activity.activeDaysLastYear} {activity.activeDaysLastYear === 1 ? "active day" : "active days"}
          </span>
        </div>

        <div className="v3-practice-calendar-with-years">
          <div className="v3-practice-calendar-year-list" role="group" aria-label="Practice activity year">
            {practiceYears.map((year) => (
              <button
                type="button"
                className="v3-practice-calendar-year"
                key={year}
                aria-pressed={year === practiceYear}
                onClick={() => setPracticeYearChoice({ scopeKey, year })}
              >
                {year}
              </button>
            ))}
          </div>
          <PracticeActivityCalendar
            key={`${scopeKey}:${practiceYear}`}
            days={activity.activityGrid}
            rangeLabel={practiceRange === undefined ? "the last 365 days" : String(practiceRange)}
          />
        </div>

        {allSolves.length > 0 && practiceRange === undefined && prefs.weeklyTarget > 0 && (
          <div className="v3-profile-goal-wrap">
            <div className="v3-profile-goal-label">
              <span>Weekly solve goal</span>
              <span className="v3-mono">
                {dashboard.solvesThisWeek} / {prefs.weeklyTarget} solves
              </span>
            </div>
            <div
              className="v3-profile-goal-track"
              role="progressbar"
              aria-label="Weekly solve goal"
              aria-valuenow={weeklyGoalPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="v3-profile-goal-fill"
                style={{ width: `${weeklyGoalPct}%` }}
              />
            </div>
          </div>
        )}
      </article>

      {specialAttempts.length > 0 && (
        <article className="v3-surface-card v3-profile-card" aria-label="Special event stats">
          <div className="v3-profile-card-head">
            <h3>Special events</h3>
            <span className="v3-profile-meta">All time · This device</span>
          </div>
          <div className="v3-profile-table-wrap">
            <table className="v3-profile-pb-table v3-profile-special-table">
              <thead><tr><th>Event</th><th>Personal best</th><th>Valid / total</th></tr></thead>
              <tbody>{specialStats.map(({ eventId, attempts, finished, best, points }) => (
                <tr key={eventId}>
                  <th scope="row">{specialEventNames[eventId]}</th>
                  <td className="v3-mono">{best ? specialResult(best) : "—"}{points !== undefined && ` · ${points} pts`}</td>
                  <td>{finished} / {attempts}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </article>
      )}

      {allSolves.length > 0 && (
        <>
          <div className="v3-profile-dashboard-grid">
            <article className="v3-surface-card v3-profile-card v3-profile-band-records">
              <div className="v3-profile-card-head">
                <h3>Personal Bests by Event</h3>
                <span className="v3-profile-meta">Local &amp; synced solves</span>
              </div>

              {dashboard.eventRows.length === 0 ? (
                <p className="v3-profile-hint">
                  No solves in this period yet. Switch to All time to see all
                  events.
                </p>
              ) : (
                <div className="v3-profile-table-wrap">
                  <table
                    className="v3-profile-pb-table"
                    data-testid="v3-profile-pb-table"
                  >
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Single</th>
                        <th>Ao5</th>
                        <th>Ao12</th>
                        <th>Solves</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.eventRows.map((row) => (
                        <tr
                          key={row.eventId}
                          className={
                            row.eventId === selectedEvent ? "is-selected" : ""
                          }
                          onClick={() => setSelectedEvent(row.eventId)}
                        >
                          <th scope="row">
                            <button
                              type="button"
                              className="v3-profile-ev-name"
                              aria-pressed={row.eventId === selectedEvent}
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelectedEvent(row.eventId);
                              }}
                            >
                              {row.eventName}
                              {row.eventId === prefs.favoriteEvent && (
                                <span className="v3-profile-fav-tag">Main</span>
                              )}
                            </button>
                          </th>
                          <td className="v3-mono">
                            {formatStatistic(row.bestSingle)}
                          </td>
                          <td className="v3-mono">
                            {formatStatistic(row.bestAo5)}
                          </td>
                          <td className="v3-mono">
                            {formatStatistic(row.bestAo12)}
                          </td>
                          <td className="v3-mono">{row.totalSolves}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            <article className="v3-surface-card v3-profile-card v3-profile-band-trend">
              <div className="v3-profile-card-head">
                <h3>{getPuzzle(selectedEvent).name} Trend</h3>
                {selectedEventInsights.trendDeltaMs !== null && (
                  <span className="v3-profile-meta v3-mono">
                    Last 10 vs prior 10:{" "}
                    {formatSignedDelta(selectedEventInsights.trendDeltaMs).label}
                  </span>
                )}
              </div>

              {selectedEventInsights.sparkline.length >= 2 ? (
                <ProfileTrendChart key={selectedEvent} points={selectedEventInsights.sparkline} />
              ) : (
                <p className="v3-profile-trend-empty">
                  Log 2 valid {getPuzzle(selectedEvent).name}{" "}
                  solves to plot your trend.
                </p>
              )}
            </article>

            {hasTrainingData && (
              <article className="v3-surface-card v3-profile-card v3-profile-band-snapshot">
                <h3>Training &amp; Battle Snapshot</h3>
                <dl className="v3-profile-training-stats">
                  {selectedEventInsights.training.practiceAttempts > 0 && (
                    <div>
                      <dt>Practice accuracy</dt>
                      <dd>
                        <strong className="v3-mono">
                          {selectedEventInsights.training.practiceAccuracyPercent ?? 0}%
                        </strong>
                        <span>
                          {selectedEventInsights.training.practiceSessions} practice{" "}
                          {selectedEventInsights.training.practiceSessions === 1 ? "session" : "sessions"}
                        </span>
                      </dd>
                    </div>
                  )}
                  {selectedEventInsights.training.executionAttempts > 0 && (
                    <div>
                      <dt>Execution</dt>
                      <dd>
                        <strong className="v3-mono">{selectedEventInsights.training.executionAttempts}</strong>
                        <span>timed reps</span>
                      </dd>
                    </div>
                  )}
                  {selectedEventInsights.battles.total > 0 && (
                    <div>
                      <dt>Battles</dt>
                      <dd>
                        <strong className="v3-mono">{selectedEventInsights.battles.wins}W · {selectedEventInsights.battles.losses}L</strong>
                        <span>{selectedEventInsights.battles.total} completed</span>
                      </dd>
                    </div>
                  )}
                </dl>
              </article>
            )}

            {dashboard.recentMilestones.length > 0 && (
              <article className="v3-surface-card v3-profile-card v3-profile-band-milestones">
                <div className="v3-profile-card-head">
                  <h3>Recent Milestones</h3>
                  <Award size={15} aria-hidden="true" />
                </div>
                <ul
                  className="v3-profile-milestones"
                  data-testid="v3-profile-milestones"
                >
                  {dashboard.recentMilestones.slice(0, 5).map((m) => (
                    <li key={m.solveId} className="v3-profile-milestone-row">
                      <div>
                        <strong>{m.eventName} PB</strong>
                        <span className="v3-profile-meta">
                          {" "}
                          · {new Date(m.completedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="v3-profile-milestone-right v3-mono">
                        <strong>{formatTime(m.ms)}</strong>
                        {m.improvementMs !== null && m.improvementMs > 0 && (
                          <span className="v3-profile-delta">
                            −{formatTime(m.improvementMs)}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </article>
            )}
          </div>
        </>
      )}

      {/* 4. Secondary Section: Editable Profile & Goals */}
      <article
        ref={editSectionRef}
        className="v3-surface-card v3-profile-card v3-profile-edit-section"
        aria-label="Edit profile and cubing goals"
      >
        <form
          className="v3-profile-edit-form"
          onSubmit={(e) => void handleSaveProfile(e)}
        >
          <div className="v3-profile-form-intro">
            <h3>Profile details &amp; goals</h3>
            {!isSignedIn && account?.configured && (
              <div className="v3-profile-actions">
                <button
                  type="button"
                  className="v3-pill-btn"
                  onClick={() => onOpenAuth("login")}
                  data-testid="v3-profile-login-btn"
                >
                  Log in
                </button>
                <button
                  type="button"
                  className="v3-pill-btn"
                  onClick={() => onOpenAuth("signup")}
                  data-testid="v3-profile-signup-btn"
                >
                  Sign up
                </button>
              </div>
            )}
          </div>
          <div className="v3-profile-form-grid">
            {isSignedIn && (
              <div className="v3-auth-field v3-profile-name-field">
                <label
                  className="v3-auth-label"
                  htmlFor="v3-profile-display-name"
                >
                  Display name
                </label>
                <input
                  ref={firstEditInputRef}
                  id="v3-profile-display-name"
                  type="text"
                  className="v3-input"
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    if (notice) setNotice("");
                    if (error) setError("");
                  }}
                  placeholder="Add a display name"
                  maxLength={60}
                  autoComplete="name"
                  disabled={busy}
                  data-testid="v3-profile-display-name-input"
                />
              </div>
            )}

            {activeScope && <AccountUsernameEditor key={activeScope.accountId}
              identity={identity} onSave={updateIdentity} onRetry={retryIdentity} />}

            <div className="v3-auth-field">
              <label className="v3-auth-label" htmlFor="v3-profile-fav-event">
                Main puzzle
              </label>
              <ChoiceSelect
                ref={firstGuestSelectRef}
                id="v3-profile-fav-event"
                className="v3-input"
                value={draftFavEvent}
                onValueChange={(value) => {
                  const next = value as EventId;
                  methodDrafts.current[draftFavEvent] = draftMethod;
                  const supported = methodsForPuzzle(next).find((method) => method === draftMethod);
                  setDraftFavEvent(next);
                  setDraftMethod(methodDrafts.current[next] ?? supported ?? "");
                  if (notice) setNotice("");
                }}
                disabled={busy}
                data-testid="v3-profile-fav-event-select"
              >
                {PUZZLES.map((ev) => (
                  <ChoiceOption key={ev.id} value={ev.id}>
                    {ev.name}
                  </ChoiceOption>
                ))}
              </ChoiceSelect>
            </div>

            <div className="v3-auth-field">
              <label className="v3-auth-label" htmlFor="v3-profile-method">
                Main method
              </label>
              <ChoiceAutocomplete
                id="v3-profile-method"
                aria-label="Main method"
                className="v3-input"
                value={draftMethod}
                onValueChange={(value) => {
                  setDraftMethod(value);
                  if (notice) setNotice("");
                }}
                placeholder="Choose or type a method"
                maxLength={32}
                disabled={busy}
                data-testid="v3-profile-method-input"
              >
                {methodsForPuzzle(draftFavEvent).map((method) => (
                  <ChoiceOption key={method} value={method}>{method}</ChoiceOption>
                ))}
              </ChoiceAutocomplete>
            </div>

            <div className="v3-auth-field">
              <label
                className="v3-auth-label"
                htmlFor="v3-profile-weekly-target"
              >
                Weekly solve goal
              </label>
              <input
                id="v3-profile-weekly-target"
                type="number"
                min={0}
                max={10000}
                step={5}
                className="v3-input"
                value={draftWeeklyTarget}
                onChange={(e) => {
                  setDraftWeeklyTarget(e.target.value);
                  if (notice) setNotice("");
                }}
                disabled={busy}
                data-testid="v3-profile-weekly-target-input"
              />
            </div>

            <div className="v3-auth-field v3-profile-bio-field">
              <label className="v3-auth-label" htmlFor="v3-profile-bio">
                About me
              </label>
              <textarea
                id="v3-profile-bio"
                rows={2}
                className="v3-input"
                value={draftBio}
                onChange={(e) => {
                  setDraftBio(e.target.value);
                  if (notice) setNotice("");
                }}
                placeholder="Mostly 3×3, learning full PLL, chasing sub-15."
                maxLength={160}
                disabled={busy}
                data-testid="v3-profile-bio-input"
              />
            </div>
          </div>

          <div className="v3-profile-form-footer">
            <p className="v3-profile-hint v3-profile-form-privacy">
              {publicDisplayName
                ? `Race handle: ${publicDisplayName}. Your goals stay private.`
                : isSignedIn ? "Your training goals stay private." : "Saved only on this device."}
            </p>
            <div className="v3-profile-actions">
              {error && (
                <p className="v3-inline-error" role="alert">
                  {error}
                </p>
              )}
              <button
                type="submit"
                className="v3-btn-primary"
                disabled={busy || !isDirty}
                data-testid="v3-profile-save-name"
              >
                {busy ? "Saving…" : "Save profile"}
              </button>
            </div>
          </div>
        </form>
      </article>

      {children}

      <AvatarCropModal
        open={cropModalOpen}
        image={cropModalOpen ? cropImage : null}
        onCancel={() => {
          setCropScope(null);
          setCropImage(null);
        }}
        onSave={handleCropSave}
      />
    </section>
  );
}
