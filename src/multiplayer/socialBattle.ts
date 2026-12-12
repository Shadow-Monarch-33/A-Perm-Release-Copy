import { getSupabaseClient, getSupabaseConfig } from "../accounts/supabaseClient";
import { generateCubingHandle } from "../core/pseudonym";
import { createRoomHttp, joinRoomHttp, loadSavedNickname, resolveMultiplayerBaseUrl, saveCredentials, saveNickname } from "./client";

const isolatedSocialBattle = import.meta.env.DEV &&
  getSupabaseConfig()?.url === "http://127.0.0.1:56421" &&
  resolveMultiplayerBaseUrl() === "http://127.0.0.1:6143";
const hostedSocialBattle = import.meta.env.VITE_SOCIAL_BATTLE_ENABLED === "true" &&
  typeof window !== "undefined" && window.location.protocol === "https:" &&
  getSupabaseConfig()?.url.startsWith("https://") &&
  Boolean(resolveMultiplayerBaseUrl()?.startsWith("https://"));
export const socialBattleAvailable = isolatedSocialBattle || Boolean(hostedSocialBattle);
export const socialBattleUnavailableReason =
  "Friend invitations aren’t available here. You can still start or join a room in Race.";

let invitePending = false;
async function handleInvite(action: "send" | "join", subject: string): Promise<string> {
  if (!socialBattleAvailable) throw new Error(socialBattleUnavailableReason);
  if (invitePending) throw new Error("An invitation is already in progress.");
  invitePending = true;
  try {
    const client = await getSupabaseClient();
    const { data: { session } } = await client.auth.getSession();
    if (!session) throw new Error("Sign in to use friend invitations.");
    const nickname = (loadSavedNickname() || generateCubingHandle()).trim().slice(0, 24);
    const invoke = async (payload: Record<string, unknown>) => {
      const { data, error } = await client.functions.invoke("social-battle", { body: payload });
      if (error) {
        const context = "context" in error ? error.context : undefined;
        const result = context instanceof Response ? await context.json().catch(() => null) : null;
        throw new Error(typeof result?.error === "string" ? result.error : "The invitation service is unavailable.");
      }
      return data;
    };
    let data;
    if (import.meta.env.VITE_SOCIAL_ROOM_PROOF === "true" && hostedSocialBattle) {
      if (action === "send") {
        await invoke({ action: "preflight_send", subject, nickname });
        data = await createRoomHttp(nickname, "333", { actor: session.user.id, recipient: subject });
        if (!data.socialProof) throw new Error("This Race server cannot verify friend invitations.");
        await invoke({ action: "publish_room", subject, nickname, room: data.roomCode, proof: data.socialProof });
      } else {
        const info = await invoke({ action: "lookup_room", subject, nickname });
        if (!info || !/^[A-Z0-9]{6}$/.test(info.roomCode)) throw new Error("This invitation is no longer available.");
        data = await joinRoomHttp(info.roomCode, nickname);
        await invoke({ action: "finish_join", subject, nickname, room: data.roomCode });
      }
    } else {
      data = await invoke({ action, subject, nickname });
    }
    if (!data || !/^[A-Z0-9]{6}$/.test(data.roomCode) || typeof data.participantId !== "string" || typeof data.participantToken !== "string")
      throw new Error("Battle did not return a valid room.");
    const { data: { session: current } } = await client.auth.getSession();
    if (current?.user.id !== session.user.id) throw new Error("Your account changed. Open Race to continue.");
    saveNickname(nickname);
    saveCredentials({ roomCode: data.roomCode, participantId: data.participantId, participantToken: data.participantToken, nickname });
    return data.roomCode;
  } finally { invitePending = false; }
}
export const challengeSocialFriend = (userId: string) => handleInvite("send", userId);
export const acceptSocialBattleInvite = (notificationId: string) => handleInvite("join", notificationId);
