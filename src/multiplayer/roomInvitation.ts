import { getSupabaseClient } from "../accounts/supabaseClient";
import { resolveMultiplayerBaseUrl } from "./client";
import { socialBattleAvailable } from "./socialBattle";
import type { RoomCredentials } from "./types";

export const roomInvitationAvailable =
  socialBattleAvailable && import.meta.env.VITE_SOCIAL_ROOM_PROOF === "true";

export async function sendRoomInvitation(
  room: RoomCredentials,
  actor: string,
  recipient: string,
) {
  if (!roomInvitationAvailable) throw new Error("Friend invitations aren’t available here.");
  const baseUrl = resolveMultiplayerBaseUrl();
  if (!baseUrl) throw new Error("Battle is unavailable.");
  const client = await getSupabaseClient();
  const { data: { session } } = await client.auth.getSession();
  if (session?.user.id !== actor) throw new Error("Sign in again to send an invite.");
  const response = await fetch(`${baseUrl}/api/rooms/${room.roomCode}/invite-proof`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      participantToken: room.participantToken,
      socialActor: actor,
      socialRecipient: recipient,
    }),
    signal: AbortSignal.timeout(6500),
  }).catch(() => null);
  const proof = await response?.json().catch(() => null);
  if (!response?.ok || typeof proof?.socialProof !== "string") {
    const message = response?.status === 409 || response?.status === 410
      ? "This room is no longer open for invites."
      : response?.status === 429 ? "Too many invites. Try again in a moment."
      : "Couldn’t reach the Battle invitation service. Try again or copy the link.";
    throw new Error(message);
  }
  const { data, error } = await client.functions.invoke("social-battle", {
    body: { action: "publish_room", subject: recipient, nickname: room.nickname,
      room: room.roomCode, proof: proof.socialProof },
    // Keep account identity bound to the same session used to retrieve the proof.
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error || data?.sent !== true) {
    const context = error && "context" in error ? error.context : undefined;
    const message = context instanceof Response && context.status === 409
      ? "Invite unavailable. An invitation to this friend may already be active."
      : "Couldn’t send that invite. Try again or copy the link.";
    throw new Error(message);
  }
}
