import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";

it.skipIf(process.env.RUN_SOCIAL_BATTLE_TESTS !== "1")("sends a real local Battle invite only to its intended friend", async () => {
  const url = "http://127.0.0.1:56421";
  const origin = "http://127.0.0.1:6143";
  const admin = createClient(url, process.env.SOCIAL_TEST_SERVICE_KEY!, {auth:{persistSession:false}});
  const accounts: string[] = [];
  async function user(index: number) {
    const suffix = String(Date.now()) + index;
    const email = "battle"+suffix+"@test.example";
    const password = "TestOnly-Social-Battle01!";
    const {data,error} = await admin.auth.admin.createUser({email,password,email_confirm:true});
    if (error || !data.user) throw error ?? new Error("No local fixture");
    accounts.push(data.user.id);
    const client = createClient(url, process.env.SOCIAL_TEST_ANON_KEY!, {auth:{persistSession:false}});
    const signIn = await client.auth.signInWithPassword({email,password});
    if (signIn.error || !signIn.data.session) throw signIn.error ?? new Error("No local session");
    const save = await client.rpc("social_save",{p_settings:{handle:"turn"+suffix,displayName:"Swift Cuber"}});
    if (save.error) throw save.error;
    return {id:data.user.id,client,jwt:signIn.data.session.access_token};
  }
  try {
    const [a,b,c] = await Promise.all([user(1),user(2),user(3)]);
    expect((await a.client.rpc("social_act",{p_target:b.id,p_action:"request_friend"})).error).toBeNull();
    expect((await b.client.rpc("social_act",{p_target:a.id,p_action:"accept_friend"})).error).toBeNull();
    const send=(jwt:string,action:string,subject:string)=>fetch(url+"/functions/v1/social-battle",{method:"POST",headers:{Authorization:"Bearer "+jwt,"Content-Type":"application/json"},body:JSON.stringify({action,subject,nickname:"SwiftCuber123"})});
    expect((await send(a.jwt,"send",c.id)).status).toBe(409);
    const sent=await send(a.jwt,"send",b.id);
    const host=await sent.json();
    expect(host.error).toBeUndefined();
    expect(sent.status).toBe(200);
    const inbox=await b.client.rpc("social_inbox");
    const invite=inbox.data.find((n:{kind:string})=>n.kind==="battle_invite");
    expect(invite.roomCode).toBeNull();
    expect((await c.client.rpc("social_decline_invite",{p_id:invite.id})).error).toBeNull();
    expect((await b.client.rpc("social_inbox")).data.some((n:{id:string})=>n.id===invite.id)).toBe(true);
    expect((await send(c.jwt,"join",invite.id)).status).toBe(409);
    const joined=await send(b.jwt,"join",invite.id);
    expect(joined.status).toBe(200);
    const peer=await joined.json();
    expect(peer.roomCode).toBe(host.roomCode);
    expect(peer.participantId).not.toBe(host.participantId);
    expect((await send(b.jwt,"join",invite.id)).status).toBe(409);
    const reconnect=await fetch(origin+"/api/rooms/"+peer.roomCode+"/join",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nickname:peer.nickname,participantToken:peer.participantToken})});
    expect((await reconnect.json()).reconnected).toBe(true);
    expect((await send(a.jwt,"send",b.id)).status).toBe(200);
    const secondInbox=await b.client.rpc("social_inbox");
    const second=secondInbox.data.find((n:{kind:string})=>n.kind==="battle_invite");
    expect(second.id).not.toBe(invite.id);
    expect((await b.client.rpc("social_decline_invite",{p_id:second.id})).error).toBeNull();
    expect((await b.client.rpc("social_decline_invite",{p_id:second.id})).error).toBeNull();
    expect((await b.client.rpc("social_inbox")).data.some((n:{id:string})=>n.id===second.id)).toBe(false);
    expect((await send(b.jwt,"join",second.id)).status).toBe(409);
  } finally { await Promise.all(accounts.map((id)=>admin.auth.admin.deleteUser(id))); }
},30000);
