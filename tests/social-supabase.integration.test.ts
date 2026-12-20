import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// This suite only creates its own temporary test accounts on the isolated lab.
const enabled = process.env.RUN_SOCIAL_DB_TESTS === "1";
const url = process.env.SOCIAL_TEST_URL ?? "http://127.0.0.1:56421";
const key = process.env.SOCIAL_TEST_ANON_KEY ?? "";
const service = process.env.SOCIAL_TEST_SERVICE_KEY ?? "";
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
type User = { id:string; handle:string; c:SupabaseClient };
describe.skipIf(!enabled)("Social V1 · real local Auth, PostgREST, Storage and RLS", () => {
  let admin:SupabaseClient, guest:SupabaseClient;
  let a:User, b:User, c:User, d:User;
  const ids = new Set<string>();
  async function rpc(client:SupabaseClient, name:string, args:Record<string,unknown>={}) {
    const r = await client.rpc(name,args);
    if(r.error) throw Error(name+": "+r.error.message);
    return r.data;
  }
  const save = (u:User, settings:Record<string,unknown>) => rpc(u.c,"social_save",{p_settings:settings});
  const act = (u:User,v:User,op:string) => rpc(u.c,"social_act",{p_target:v.id,p_action:op});
  const profile = (client:SupabaseClient,u:User) => rpc(client,"social_profile",{p_handle:u.handle});
  const people = (u:User,kind:string,more:Record<string,unknown>={}) => rpc(u.c,"social_people",{p_kind:kind,...more});
  const inbox = (u:User) => rpc(u.c,"social_inbox");
  const signal = async(u:User) => (await u.c.from("social_inbox_signals").select("revision").eq("recipient_id",u.id).maybeSingle()).data?.revision ?? 0;
  beforeAll(async () => {
    if(!/^http:\/\/(127\.0\.0\.1|localhost):56421$/.test(url) || !key || !service) throw Error("Only the Social V1 isolated loopback stack is allowed.");
    admin=createClient(url,service,options); guest=createClient(url,key,options);
    const run=randomUUID().slice(0,8);
    async function user(label:string):Promise<User> {
      const handle=label+"_"+run;
      const email=handle+"@social-v1.local.test", password=randomUUID();
      const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true});
      if(error||!data.user) throw error??Error("test account not created"); ids.add(data.user.id);
      const client=createClient(url,key,options);
      const session=await client.auth.signInWithPassword({email,password});
      if(session.error) throw session.error;
      return {id:data.user.id,handle,c:client};
    }
    [a,b,c,d]=await Promise.all(["alpha","bravo","charlie","delta"].map(user));
  },30_000);
  afterAll(async () => {
    if(admin) for(const id of ids) { const r=await admin.auth.admin.deleteUser(id); if(r.error) throw r.error; }
  });
  it("does not backfill a directory, keeps old opt-in cards, and makes private accounts minimal",async()=>{
    expect(await rpc(a.c,"social_me")).toBeNull();
    const share=await rpc(b.c,"save_cuber_profile_link",{p_owner_id:b.id,p_name:"Old Card"});
    await rpc(b.c,"set_cuber_status_note",{p_owner_id:b.id,p_note:"Cubing now",p_duration_minutes:60});
    expect((await rpc(guest,"read_cuber_card",{p_share_id:share}))[0].status_note).toBe("Cubing now");
    for(const u of [a,b,c,d]) await save(u,{handle:u.handle,displayName:u.handle.split("_")[0]});
    expect(await rpc(guest,"read_cuber_card",{p_share_id:share})).toEqual([]);
    expect(await profile(guest,b)).toBeNull();
    expect(await profile(a.c,b)).toMatchObject({limited:true,stats:null,calendar:null,activity:null,counts:null,statusNote:""});
    expect(await people(a,"search",{p_query:b.handle})).toEqual([]);
    await save(b,{visibility:"public",discoverable:true,statsAudience:"friends",calendarAudience:"followers",presenceAudience:"followers",listsAudience:"friends"});
    expect((await people(a,"search",{p_query:b.handle}))[0].id).toBe(b.id);
    expect((await people(a,"search",{p_query:"%_"}))).toEqual([]);
    expect((await profile(guest,b)).statusNote).toBe("");
    expect((await rpc(guest,"read_cuber_card",{p_share_id:share}))[0]).toMatchObject({display_name:"Old Card",status_note:""});
    expect(JSON.stringify(await profile(guest,b))).not.toMatch(/email|last_seen|avatar_updated|access_token|@social-v1/i);
    expect((await guest.rpc("social_act",{p_target:b.id,p_action:"follow"})).error).toBeTruthy();
    expect((await a.c.rpc("social_act",{p_target:a.id,p_action:"request_friend"})).error).toBeTruthy();
    expect((await a.c.from("user_profiles").select("*").eq("account_id",b.id)).data).toEqual([]);
    expect((await a.c.schema("aperm_social").from("profiles").select("*")).error).toBeTruthy();
    expect((await a.c.from("social_inbox_signals").insert({recipient_id:b.id})).error).toBeTruthy();
    expect((await a.c.from("public_cuber_cards").select("*").eq("owner_id",b.id)).data).toEqual([]);
  });
  it("makes accepted reciprocal follows friends; preserves approvals, presence, and recipient-only invalidation",async()=>{
    await save(b,{visibility:"private"});
    await Promise.all([act(a,b,"follow"),act(a,b,"follow")]);
    expect((await profile(a.c,b)).relationship.following).toBe("pending");
    expect((await profile(a.c,b)).calendar).toBeNull();
    const notices=await inbox(b);
    expect(notices.filter((n:{kind:string})=>n.kind==="follow_request")).toHaveLength(1);
    expect(await inbox(c)).toEqual([]);
    const before=await signal(b); await rpc(b.c,"social_mark_read",{p_id:notices[0].id});
    expect(await signal(b)).toBeGreaterThan(before);
    expect((await c.c.from("social_inbox_signals").select("*").eq("recipient_id",b.id)).data).toEqual([]);
    await act(b,a,"accept_follow");
    expect((await profile(a.c,b))).toMatchObject({limited:true,statusNote:"",stats:null,calendar:null,relationship:{following:"accepted",friend:"none"}});
    await act(b,a,"follow");
    expect((await profile(b.c,a)).relationship).toMatchObject({following:"pending",followsYou:"accepted",friend:"none"});
    await act(a,b,"accept_follow");
    expect((await profile(a.c,b))).toMatchObject({limited:false,statusNote:"Cubing now",stats:null,calendar:[],relationship:{following:"accepted",followsYou:"accepted",friend:"friends",legacyFriend:false}});
    expect((await people(a,"friends")).filter((p:{id:string})=>p.id===b.id)).toHaveLength(1);
    await act(a,b,"unfollow");
    expect((await profile(a.c,b))).toMatchObject({limited:true,relationship:{following:"none",followsYou:"accepted",friend:"none"},calendar:null});
    await act(a,b,"follow");
    expect((await profile(a.c,b)).relationship).toMatchObject({following:"pending",followsYou:"accepted",friend:"none"});
    await act(b,a,"accept_follow");
    expect((await people(b,"friends")).filter((p:{id:string})=>p.id===a.id)).toHaveLength(1);
    await rpc(b.c,"set_cuber_activity",{p_owner_id:b.id,p_mode:"invisible"});
    expect((await profile(a.c,b)).activity).toBe("offline");
  });
  it("projects only synced results, with correct penalties, DNF trim, and separate calendar/stat audiences",async()=>{
    await save(b,{visibility:"public",statsAudience:"followers",calendarAudience:"everyone"});
    const base=Date.now()-60000;
    const ops=Array.from({length:5},(_,i)=>({opId:randomUUID(),kind:"solve",entityId:"s"+i,mutation:"create",
      payload:{id:"s"+i,eventId:"333",duration:(i+10)*1000,completedAt:base+i,
        scramble:"NEVER_RETURN_SCRAMBLE",manualPenalty:i===4?"dnf":i===2?"+2":"none",inspectionPenalty:"none"}}));
    await rpc(b.c,"sync_push",{ops});
    const got=await profile(a.c,b);
    expect(got.stats.events[0]).toMatchObject({eventId:"333",count:5,pbMs:10000,ao5Ms:12667,ao12Ms:null,trendMs:[10000,11000,14000,13000]});
    expect(got.calendar[0].count).toBe(5);
    expect(JSON.stringify(got)).not.toContain("NEVER_RETURN_SCRAMBLE");
    expect((await profile(c.c,b)).stats).toBeNull(); expect((await profile(c.c,b)).calendar[0].count).toBe(5);
    await rpc(b.c,"sync_push",{ops:[{opId:randomUUID(),kind:"solve",entityId:"s2",mutation:"delete"}]});
    expect((await profile(a.c,b)).stats.events[0]).toMatchObject({count:4,ao5Ms:null});
    await save(b,{calendarAudience:"only_me"});
    expect((await profile(a.c,b)).calendar).toBeNull(); expect((await profile(a.c,b)).stats).not.toBeNull();
    await act(b,a,"remove_follower");
    expect((await profile(a.c,b)).stats).toBeNull();
    await save(b,{visibility:"private"});
    await act(a,b,"follow");
  });
  it("filters selected avatar, applies bilateral blocks to projection/list/search/old links, and preserves handle redirects",async()=>{
    const image=b.id+"/avatar-12345.png";
    const put=await b.c.storage.from("avatars").upload(image,new Blob([new Uint8Array([137,80,78,71])],{type:"image/png"}));
    if(put.error) throw put.error;
    try {
      const update=await b.c.from("user_profiles").upsert({account_id:b.id,avatar_path:image,bio:"Cubing for fun"});
      if(update.error) throw update.error;
      expect((await profile(a.c,b)).avatarPath).toBe(image);
      expect((await a.c.storage.from("avatars").download(image)).error).toBeNull();
      // Hosted Storage also checks authenticated metadata before returning bytes.
      expect((await a.c.storage.from("avatars").info(image)).error).toBeNull();
      expect((await c.c.storage.from("avatars").info(image)).error).toBeTruthy();
      expect((await a.c.storage.from("avatars").list(b.id)).data).toEqual([]);
      expect((await a.c.storage.from("avatars").createSignedUrl(image,86400)).error).toBeTruthy();
      expect((await c.c.storage.from("avatars").download(image)).error).toBeTruthy();
      const old=b.handle, h=old+"_v2";
      // Advance only this test account's rename clock; no real account or
      // production database can be targeted by the expiry-boundary fixture.
      const lab=readFileSync("/tmp/aperm-social-v1-lab-path","utf8").trim();
      expect(readFileSync(lab+"/supabase/config.toml","utf8")).toMatch(/^project_id = "aperm_social_v1_test"$/m);
      expect(ids.has(b.id)).toBe(true); expect(b.id).toMatch(/^[a-f0-9-]{36}$/);
      await expect(save(b,{handle:h})).rejects.toThrow("username_change_too_soon");
      const advanced=execFileSync("docker",["exec","-i","supabase_db_aperm_social_v1_test","psql","-XAt","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1","-v","actor="+b.id],{
        input:"update aperm_social.account_usernames n set changed_at=now()-interval '168 hours' from auth.users u where u.id=n.account_id and u.id=:'actor'::uuid and u.email like '%@social-v1.local.test' returning 1;","encoding":"utf8"});
      expect(advanced.trim()).toContain("UPDATE 1");
      await save(b,{handle:h}); b.handle=h;
      await expect(save(b,{handle:old})).rejects.toThrow("username_change_too_soon");
      expect((await rpc(a.c,"social_profile",{p_handle:old})).handle).toBe(h);
      await expect(save(c,{handle:old})).rejects.toThrow(/unavailable/i);
      await act(b,a,"block");
      expect(await profile(a.c,b)).toBeNull(); expect(await profile(b.c,a)).toBeNull();
      expect(await people(a,"search",{p_query:h})).toEqual([]); expect(await people(b,"friends")).toEqual([]);
      expect((await inbox(a)).find((n:{actor:{id:string}})=>n.actor.id===b.id)).toBeUndefined();
      expect((await a.c.storage.from("avatars").download(image)).error).toBeTruthy();
      expect((await a.c.storage.from("avatars").info(image)).error).toBeTruthy();
      await expect(act(a,b,"follow")).rejects.toThrow(/unavailable/i);
      expect((await people(b,"blocked"))[0].id).toBe(a.id); await act(b,a,"unblock");
      expect((await profile(a.c,b)).relationship).toMatchObject({following:"none",followsYou:"none",friend:"none"});
      await expect(act(a,b,"request_friend")).rejects.toThrow(/Follow each other/i);
      await Promise.all([act(a,b,"follow"),act(b,a,"follow")]);
      expect((await profile(a.c,b)).relationship).toMatchObject({following:"pending",followsYou:"pending",friend:"none"});
      await Promise.all([act(a,b,"accept_follow"),act(b,a,"accept_follow")]);
      expect((await profile(a.c,b)).relationship).toMatchObject({following:"accepted",followsYou:"accepted",friend:"friends",legacyFriend:false});
    } finally { await b.c.storage.from("avatars").remove([image]); }
  });
  it("does not expose private lists; public lists omit people who opted out of discovery, and blocks beat public access",async()=>{
    await save(a,{visibility:"public",discoverable:true,listsAudience:"everyone"});
    await save(c,{visibility:"public",discoverable:true}); await act(c,a,"follow"); await act(d,a,"follow");
    const visibleFollowers = (await people(b,"followers",{p_owner:a.handle})).map((p:{id:string})=>p.id);
    expect(visibleFollowers).toContain(c.id);
    expect(visibleFollowers).not.toContain(d.id);
    expect((await profile(b.c,a)).counts.followers).toBe(visibleFollowers.length);
    await act(a,c,"block"); expect(await profile(c.c,a)).toBeNull(); expect(await people(c,"followers",{p_owner:a.handle})).toEqual([]);
    expect((await profile(guest,a)).bio).toBe(""); // signed-out visitors only have the intentional public projection
    const deletedHandle=d.handle;
    const del=await admin.auth.admin.deleteUser(d.id); if(del.error) throw del.error; ids.delete(d.id);
    expect((await people(a,"followers")).map((p:{id:string})=>p.id)).not.toContain(d.id);
    expect(await rpc(a.c,"social_profile",{p_handle:deletedHandle})).toBeNull();
    await expect(save(c,{handle:deletedHandle})).rejects.toThrow(/unavailable/i);
  });
  it("delivers an actual Realtime invalidation only to the recipient; payload contains no social content",async()=>{
    const events:Record<string,unknown>[][]=[[],[]];
    const pairs=[b,c].map((u,index)=> {
      const ch=u.c.channel("social-proof-"+randomUUID());
      ch.on("postgres_changes",{event:"UPDATE",schema:"public",table:"social_inbox_signals",filter:"recipient_id=eq."+b.id}, m=>{
        events[index].push(m.new as Record<string,unknown>);
      });
      return {client:u.c,ch};
    });
    try {
      await Promise.all(pairs.map(({ch})=>new Promise<void>((ok,fail)=>{
        ch.subscribe(status=>{ if(status==="SUBSCRIBED")ok(); else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")fail(Error(status)); });
      })));
      await act(c,b,"follow");
      for(let i=0;i<60&&!events[0].length;i++) await new Promise(r=>setTimeout(r,100));
      expect(events[0].length).toBeGreaterThan(0);
      expect(Object.keys(events[0][0]).sort()).toEqual(["recipient_id","revision","signal_id"]);
      await new Promise(r=>setTimeout(r,200));
      expect(events[1]).toEqual([]);
    } finally { await Promise.all(pairs.map(({client,ch})=>client.removeChannel(ch))); }
  },15_000);
  it("enforces server-side search limiting independent of UI debounce",async()=>{
    let denied=false;
    for(let i=0;i<65&&!denied;i++) {
      const res=await c.c.rpc("social_people",{p_kind:"search",p_query:"br"});
      if(res.error) {expect(res.error.message).toMatch(/Please wait/);denied=true;}
    }
    expect(denied).toBe(true);
  },20_000);
});
