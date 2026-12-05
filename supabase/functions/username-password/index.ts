// This endpoint translates a login identifier privately, then uses *normal*
// GoTrue password auth, never an admin-generated link, token or session.
// Do not log request payloads, email addresses, upstream bodies, or tokens.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
const invalid = () => reply(400,{error:"invalid_credentials",message:"Invalid username or password."});
const unavailable = () => reply(503,{error:"auth_unavailable",message:"Sign-in is temporarily unavailable."});
async function readBody(req: Request) {
  if (!req.body) throw Error();
  const reader=req.body.getReader(), decoder=new TextDecoder(); let n=0, text="";
  while(true){ const {value,done}=await reader.read(); if(done) break;
    n+=value.byteLength; if(n>16384){await reader.cancel(); throw Error();}
    text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers});
  if (req.method !== "POST") return reply(405,{error:"method_not_allowed"});
  let body;
  try { body=await readBody(req); } catch { return invalid(); }
  if(typeof body?.username !== "string" || !/^[A-Za-z0-9_]{3,24}$/.test(body.username.trim()) ||
     typeof body.password !== "string" || !body.password || body.password.length > 4096) return invalid();
  const url=Deno.env.get("SUPABASE_URL"), admin=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), anon=Deno.env.get("SUPABASE_ANON_KEY");
  if(!url||!admin||!anon) return unavailable();
  const post=(path:string,key:string,data:unknown) => fetch(url+path,{
    method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify(data),signal:AbortSignal.timeout(9000),redirect:"error"
  });
  try {
    const found=await post("/rest/v1/rpc/account_login_address",admin,{p_username:body.username.trim()});
    if(!found.ok) return unavailable();
    const email=await found.json();
    // Unknown and known names go through the same password-grant path. Never
    // pass an internal email address back on a failed login. No caller-supplied
    // headers/URLs are forwarded, and normal GoTrue throttling is retained.
    const known=typeof email==="string"&&email.length>0;
    const result=await post("/auth/v1/token?grant_type=password",anon,{
      email:known?email:crypto.randomUUID()+"@missing.invalid",password:body.password,
    });
    if(result.status===429) return reply(429,{error:"rate_limited",message:"Too many sign-in attempts. Try again later."});
    if(result.status>=500) return unavailable();
    if(!result.ok||!known) return invalid();
    const session=await result.json();
    if(typeof session.access_token!=="string"||typeof session.refresh_token!=="string") return unavailable();
    return reply(200,session);
  } catch { return unavailable(); }
});
