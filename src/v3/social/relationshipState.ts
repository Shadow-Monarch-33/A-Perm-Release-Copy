import type { Action, Person, Relation } from "./socialApi";

/** Temporary UI state only. Never use this projection to authorize data or Battle. */
export function predictRelationship(person: Pick<Person, "relationship" | "visibility">, action: Action): Relation {
  const r = person.relationship;
  const mutual = r.following === "accepted" && r.followsYou === "accepted";
  const legacy = r.legacyFriend ?? (r.friend === "friends" && !mutual);
  switch (action) {
    case "follow": {
      const following = r.following === "accepted" || person.visibility === "public" ? "accepted" : "pending";
      return { ...r, following, friend: following === "accepted" && r.followsYou === "accepted" ? "friends" : r.friend };
    }
    case "unfollow": return { ...r, following: "none", friend: mutual && !legacy ? "none" : r.friend };
    case "accept_follow": return { ...r, followsYou: "accepted", friend: r.following === "accepted" ? "friends" : r.friend };
    case "decline_follow": case "remove_follower": return { ...r, followsYou: "none", friend: mutual && !legacy ? "none" : r.friend };
    case "request_friend": return { ...r, friend: r.friend === "received" ? "friends" : "sent" };
    case "accept_friend": return { ...r, friend: "friends", legacyFriend: true };
    case "cancel_friend": case "decline_friend": case "remove_friend": return { ...r, friend: mutual ? "friends" : "none", legacyFriend: false };
    default: return r;
  }
}
type Working = Readonly<{ next: Relation; action: Action; committedAt?: number }>;
let revision = 0;
const readAt = new WeakMap<Person, number>();
/** Disambiguates a read that finished after an action but started before it. */
export async function observePeople<T>(read: () => Promise<T>, people: (result: T) => Person[]): Promise<T> {
  const started = revision;
  const result = await read();
  people(result).forEach(p => readAt.set(p, started));
  return result;
}
const pending = new Map<string, Working>();
const listeners = new Set<() => void>();
const key = (viewer: string, target: string) => viewer + ":" + target;
export function subscribeRelations(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
export function workingRelation(viewer: string | null, person: Person) {
  const work = viewer ? pending.get(key(viewer, person.id)) : undefined;
  if (work?.committedAt !== undefined && (readAt.get(person) ?? -1) >= work.committedAt) return undefined;
  return work;
}
export async function mutateRelationship(
  viewer: string, person: Person, action: Action, persist: () => Promise<void>,
) {
  const id = key(viewer, person.id);
  if (workingRelation(viewer, person)) throw new Error("An action is already in progress.");
  pending.set(id, { action, next: predictRelationship(person, action) });
  listeners.forEach(fn => fn());
  try {
    await persist();
    const committed = { action, next: predictRelationship(person, action), committedAt: ++revision };
    pending.set(id, committed);
    // Late, older snapshots cannot erase this action while the fresh read runs.
    // Keep no people, handles or profile data, and bound memory if a route unmounts.
    setTimeout(() => {
      if (pending.get(id) === committed) {
        pending.delete(id);
        listeners.forEach(fn => fn());
      }
    }, 60_000);
  } catch (err) {
    pending.delete(id);
    throw err;
  } finally {
    listeners.forEach(fn => fn());
  }
}

// Only send a cache invalidation pulse. Never send a name, relationship, avatar or profile data.
export const socialChannel = (viewer: string) => "aperm:people:" + viewer;
const tabPulse = Math.random().toString(36).slice(2);
export const isOtherTabPulse = (data: unknown): boolean => typeof data === "object" && data !== null &&
  "type" in data && data.type === "refresh" && "sender" in data && typeof data.sender === "string" && data.sender !== tabPulse;
export function notifyOtherTabs(viewer: string) {
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(socialChannel(viewer));
      channel.postMessage({ type: "refresh", sender: tabPulse });
      channel.close();
    } catch { /* focus refresh remains available */ }
  }
}
