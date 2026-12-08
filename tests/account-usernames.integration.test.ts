import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";

it.skipIf(process.env.RUN_SOCIAL_DB_TESTS!=="1")("claims username at signup privately; enforces identity constraints; signs in without publishing email",async()=>{
  const url=process.env.SOCIAL_TEST_URL??"http://127.0.0.1:56421", anon=process.env.SOCIAL_TEST_ANON_KEY, key=process.env.SOCIAL_TEST_SERVICE_KEY;
  if(url!=="http://127.0.0.1:56421" || !anon || !key) throw Error("Isolated Social lab only");
  const conf={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
  const admin=createClient(url,key,conf), user=createClient(url,anon,conf), guest=createClient(url,anon,conf);
  const stamp=randomUUID().slice(0,8), name="Cube_"+stamp, email=stamp+"@identity.local.test", password=randomUUID(), ids:string[]=[];
  const login=async (username:string,password:string)=>{
    const r=await fetch(url+"/functions/v1/username-password",{method:"POST",headers:{"Content-Type":"application/json",apikey:anon},body:JSON.stringify({username,password})});
    return {status:r.status,body:await r.json()};
  };
  try{
    const registered=await user.auth.signUp({email,password,options:{data:{aperm_username:name,display_name:"Test Cuber"}}});
    expect(registered.error?.message).toBeUndefined();
    const id=registered.data.user!.id; ids.push(id);
    expect(registered.data.session).toBeNull();
    const absent=await login("Absent_"+stamp,password);
    expect(absent).toEqual({status:400,body:{error:"invalid_credentials",message:"Invalid username or password."}});
    expect(await login(name,password)).toEqual(absent); // no bypass for unconfirmed addresses
    const confirmed=await admin.auth.admin.updateUserById(id,{email_confirm:true}); expect(confirmed.error).toBeNull();
    const success=await login(name.toUpperCase(),password);
    expect(success.status).toBe(200);
    expect(success.body.user.id).toBe(id);
    const {error}=await user.auth.setSession({access_token:success.body.access_token,refresh_token:success.body.refresh_token});
    expect(error).toBeNull();
    expect(await login(name,"not-the-password")).toEqual(absent);
    const get=await user.rpc("account_identity");
    expect(get.error).toBeNull(); expect(get.data).toMatchObject({username:name,displayName:"Test Cuber"});
    expect(Date.parse(get.data.nextUsernameChangeAt)).toBeGreaterThan(Date.now()+6*86400000);
    expect((await user.rpc("social_me")).data).toBeNull();
    expect((await guest.rpc("social_profile",{p_handle:name})).data).toBeNull();
    for(const c of [user,guest]) expect((await c.rpc("account_login_address",{p_username:name})).error).not.toBeNull();
    expect((await guest.rpc("account_set_username",{p_username:"ignored"})).error).not.toBeNull();
    const casename=name.toUpperCase();
    const caseEdit=await user.rpc("account_set_username",{p_username:casename});
    expect(caseEdit.data).toEqual({...get.data,username:casename});
    expect((await user.rpc("account_set_username",{p_username:"Other_"+stamp})).error?.message).toBe("username_change_too_soon");
    await user.auth.updateUser({data:{aperm_username:"Fake_"+stamp}});
    expect((await user.rpc("account_identity")).data.username).toBe(casename);
    const social=await user.rpc("social_save",{p_settings:{handle:name.toLowerCase(),displayName:"Test Cuber",visibility:"public"}});
    expect(social.error).toBeNull(); expect(social.data).toMatchObject({handle:name.toLowerCase(),username:casename,discoverable:false});
    const visible=await guest.rpc("social_profile",{p_handle:name});
    expect(visible.data).toMatchObject({handle:name.toLowerCase(),username:casename});
    expect(JSON.stringify(visible.data)).not.toContain(email);
    expect((await user.rpc("social_save",{p_settings:{handle:"Other_"+stamp}})).error?.message).toBe("username_change_too_soon");
    const dup=await admin.auth.admin.createUser({email:"another-"+email,password,email_confirm:true,user_metadata:{aperm_username:name.toLowerCase(),display_name:"Other"}});
    if(dup.data.user) ids.push(dup.data.user.id);
    expect(dup.error).not.toBeNull();
    expect((await guest.auth.signInWithPassword({email,password})).error).toBeNull();
  }finally{for(const id of ids) await admin.auth.admin.deleteUser(id);}
},45000);
