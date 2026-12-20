import { getSupabaseClient } from "../../accounts/supabaseClient";
import { observePeople } from "./relationshipState";
import type { CuberActivity } from "../me/publicCuberCards";
export type Audience = "everyone" | "followers" | "friends" | "only_me";
export type Settings = {
  id: string;
  handle: string;
  username?: string;
  sharingPolicy?: "legacy" | "profile";
  profileSummarySharing?: boolean;
  friendAnalyticsSharing?: boolean;
  friendAnalyticsDefault?: boolean;
  displayName: string;
  visibility: "public" | "private";
  discoverable: boolean;
  statsAudience: Audience;
  calendarAudience: Audience;
  presenceAudience: Audience;
  listsAudience: Audience;
  requests: "everyone" | "followers" | "nobody";
};
export type Relation = {
  following: "none" | "pending" | "accepted";
  followsYou: "none" | "pending" | "accepted";
  friend: "none" | "sent" | "received" | "friends";
  isSelf: boolean;
  legacyFriend?: boolean;
};
export type Person = {
  id: string;
  handle: string;
  username?: string;
  displayName: string;
  visibility?: "public" | "private";
  avatarPath?: string | null;
  activity?: CuberActivity | null;
  relationship: Relation;
};
export type ListKind =
  | "search"
  | "friends"
  | "following"
  | "followers"
  | "incoming_friends"
  | "outgoing_friends"
  | "incoming_follows"
  | "outgoing_follows"
  | "blocked";
export type Action =
  | "follow"
  | "unfollow"
  | "accept_follow"
  | "decline_follow"
  | "remove_follower"
  | "request_friend"
  | "accept_friend"
  | "decline_friend"
  | "cancel_friend"
  | "remove_friend"
  | "block"
  | "unblock";
export type ProfileStatsPeriod = "all" | "30d" | "7d";
export type FriendAnalytics = {
  events: { eventId: string; weeks: { weeksAgo: number; count: number; averageMs: number }[] }[];
};
export type PublicStatsEvent = {
  eventId: string;
  count: number;
  pbMs: number | null;
  ao5Ms: number | null;
  ao12Ms: number | null;
};
export type PublicProfile = Person & {
  visibility: "public" | "private";
  limited: boolean;
  profileAccess?: "full" | "summary" | "limited";
  bio?: string;
  mainMethod?: string;
  favoriteEvent?: string;
  weeklyTarget?: number | null;
  statusNote?: string;
  statusColor?: string | null;
  counts: { followers: number; following: number; friends: number } | null;
  stats: {
    events: (PublicStatsEvent & { trendMs: number[] })[];
    periods?: Record<ProfileStatsPeriod, PublicStatsEvent[]>;
    practiceSessions: number;
  } | null;
  calendar: { day: string; count: number }[] | null;
};
export type Notice = {
  id: string;
  kind: string;
  actor: Person;
  createdAt: string;
  readAt: string | null;
  roomCode?: string | null;
  expiresAt?: string | null;
};
export type FollowNoticeAction = "accept" | "decline" | "follow_back";
export type FollowNoticeUpdate = { dismissed: true } | {
  kind: "follow_request_approved";
  readAt: string;
  relationship: Relation;
};
async function call<T>(
  name: string,
  args: Record<string, unknown> = {},
  retryTransient = false,
): Promise<T> {
  const c = await getSupabaseClient();
  for (let attempt = 0; ; attempt++) {
    const { data, error, status } = await c.rpc(name, args);
    if (!error) return data as T;
    // Zero is a transport failure from postgrest-js. Don't retry auth,
    // permissions, invalid input, or writes that aren't safe to repeat.
    const temporary = status === 0 || status === 408 ||
      status === 500 || status === 502 || status === 503 || status === 504;
    if (!retryTransient || !temporary || attempt >= 2) {
      throw new Error(friendlyRpcError(error));
    }
    await new Promise(resolve => setTimeout(resolve, 250 * 2 ** attempt));
  }
}

/**
 * Keep messages our own database functions raise (like "handle taken"), but
 * never show people raw server internals such as "Could not find the
 * function public.social_profile(p_handle) in the schema cache".
 */
export function friendlyRpcError(error: { message?: string; code?: string }): string {
  const message = error.message ?? "";
  if (error.code === "PGRST202" || /schema cache/i.test(message)) {
    return "This feature isn’t available on the server yet. Try again later.";
  }
  if (!message || /failed to fetch|networkerror|load failed/i.test(message)) {
    return "Couldn’t reach A Perm. Check your connection and try again.";
  }
  return message;
}
export const socialApi = {
  me: () => call<Settings | null>("social_me"),
  ensurePrivate: () => call<Settings | null>("social_ensure_private", {}, true),
  setDiscoverable: (enabled: boolean) =>
    call<boolean>("social_set_discoverable", { p_enabled: enabled }),
  setFriendAnalytics: (enabled: boolean) =>
    call<boolean>("social_set_friend_analytics", { p_enabled: enabled }),
  friendAnalytics: (handle: string) =>
    call<FriendAnalytics | null>("social_friend_analytics", { p_handle: handle }),
  save: (settings: Partial<Omit<Settings, "id" | "sharingPolicy" | "profileSummarySharing" | "friendAnalyticsSharing" | "friendAnalyticsDefault">> & { useProfileSharing?: boolean; useProfileSummarySharing?: boolean }) =>
    call<Settings>("social_save", { p_settings: settings }),
  profile: (handle: string) =>
    observePeople(() => call<PublicProfile | null>("social_profile", { p_handle: handle }), p => p ? [p] : []),
  people: (
    kind: ListKind,
    query = "",
    offset = 0,
    owner: string | null = null,
  ) =>
    observePeople(() => call<Person[]>("social_people", {
      p_kind: kind,
      p_query: query,
      p_offset: offset,
      p_owner: owner,
    }, true), people => people),
  act: (target: string, action: Action) =>
    call<void>("social_act", { p_target: target, p_action: action }),
  declineInvite: (id: string) => call<void>("social_decline_invite", { p_id: id }),
  followNotice: (id: string, action: FollowNoticeAction) =>
    call<FollowNoticeUpdate | null>("social_act_on_follow_notice", { p_id: id, p_action: action }),
  unreadCount: () => call<number>("social_unread_count"),
  inbox: (offset = 0) => observePeople(() => call<Notice[]>("social_inbox", { p_offset: offset }), notices => notices.map(n => n.actor)),
  read: (id: string | null) => call<void>("social_mark_read", { p_id: id }),
};
