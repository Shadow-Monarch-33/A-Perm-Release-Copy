const baseHeaders={"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const code=/^[A-Z0-9]{6}$/;
function httpsOrigin(raw: string | undefined) {
 if(!raw)return null;
 try {
   const url=new URL(raw);
   return url.protocol==="https:"&&raw===url.origin?url.origin:null;
 } catch { return null; }
}
async function validRoomProof(secret: string, proof: unknown, actor: string, recipient: string, room: string) {
 if(typeof proof!=="string")return false;
 const match=/^(\d{10})\.([0-9a-f]{64})$/.exec(proof);
 if(!match)return false;
 const now=Math.floor(Date.now()/1000), expires=Number(match[1]);
 if(expires<now||expires>now+125)return false;
 const encoder=new TextEncoder();
 const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
 const signature=Uint8Array.from(match[2].match(/../g)!, b=>parseInt(b,16));
 return crypto.subtle.verify("HMAC",key,signature,encoder.encode([actor.toLowerCase(),recipient.toLowerCase(),room,expires].join(":")));
}
class Failure extends Error { constructor(readonly status:number,message:string){super(message);} }
Deno.serve(async(req:Request)=>{
 const db=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const isolated=Deno.env.get("APERM_ISOLATED_SOCIAL_BATTLE")==="true" && !!db && new URL(db).hostname==="kong";
 const site=httpsOrigin(Deno.env.get("APERM_SOCIAL_BATTLE_ORIGIN"));
 const worker=httpsOrigin(Deno.env.get("APERM_SOCIAL_BATTLE_WORKER_URL"));
 const battle=isolated?"http://host.docker.internal:6143":worker;
 const requestOrigin=req.headers.get("Origin");
 const headers={...baseHeaders, "Vary":"Origin", ...(isolated?{"Access-Control-Allow-Origin":"*"}:
   site&&requestOrigin===site?{"Access-Control-Allow-Origin":site}:{})};
 const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
 if(!db||!key||!battle||(!isolated&&!site))return reply(503,{error:"Friend Battle invitations are not configured."});
 if(!isolated&&requestOrigin&&requestOrigin!==site)return reply(403,{error:"Origin not allowed."});
 if(req.method==="OPTIONS") return new Response(null,{status:204,headers});
 if(req.method!=="POST") return reply(405,{error:"Use POST."});
 const Authorization=req.headers.get("Authorization");
 if(!Authorization||!/^Bearer [^\s]+$/i.test(Authorization))return reply(401,{error:"Sign in first."});
 const timeout=()=>({signal:AbortSignal.timeout(6500),redirect:"error" as const});
 try{
   const raw=await req.text();
   if(raw.length>500)return reply(413,{error:"Request too large."});
   const input=JSON.parse(raw);
   if(!input||!["send","join","preflight_send","publish_room","lookup_room","finish_join"].includes(input.action)||typeof input.subject!=="string"||!uuid.test(input.subject)||typeof input.nickname!=="string"||!input.nickname.trim()||input.nickname.length>24)return reply(400,{error:"Invalid invitation."});
   const verified=await fetch(db+"/auth/v1/user",{...timeout(),headers:{apikey:key,Authorization}});
   if(!verified.ok)return reply(verified.status>=500?503:401,{error:"Could not verify your account."});
   const {id}=await verified.json();
   if(!uuid.test(id))return reply(401,{error:"Could not verify your account."});
   const rpc=async(action:string,room:string|null=null)=>{
     const res=await fetch(db+"/rest/v1/rpc/social_battle_bridge",{...timeout(),method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({actor_id:id,subject_id:input.subject,action,room})});
     const data=await res.json();
     if(!res.ok)throw new Failure(res.status>=500?503:409,"Invitation expired, unavailable, or already active.");
     return data;
   };
   const proofKey=Deno.env.get("APERM_SOCIAL_ROOM_PROOF_KEY");
   if(["preflight_send","publish_room","lookup_room","finish_join"].includes(input.action)) {
     if(!proofKey||isolated)throw new Failure(503,"The invitation service is not configured.");
     if(input.action==="preflight_send"){await rpc("prepare");return reply(200,{ready:true});}
     if(input.action==="publish_room"){
       if(typeof input.room!=="string"||!code.test(input.room)||!await validRoomProof(proofKey,input.proof,id,input.subject,input.room))
         throw new Failure(409,"This Race room could not be verified. Try again.");
       await rpc("prepare");
       await rpc("send",input.room);
       return reply(200,{sent:true});
     }
     if(input.action==="lookup_room"){
       const context=await rpc("read");
       if(!code.test(context.room))throw new Failure(409,"Invitation unavailable.");
       return reply(200,{roomCode:context.room});
     }
     await rpc("consume");
     return reply(200,{joined:true});
   }
   const send=input.action==="send";
   const context=await rpc(send?"prepare":"read");
   if(!send&&!code.test(context.room))throw new Failure(409,"Invitation unavailable.");
   const url=send?battle+"/api/rooms":battle+"/api/rooms/"+context.room+"/join";
   const res=await fetch(url,{...timeout(),method:"POST",headers:{"Content-Type":"application/json",...(site&&!isolated?{Origin:site}:{})},body:JSON.stringify(send?{nickname:input.nickname,eventId:"333"}:{nickname:input.nickname})});
   if(!res.ok) {
     const upstreamType=res.headers.get("Content-Type")||"";
     const upstream=upstreamType.includes("application/json")?await res.json().catch(()=>null):null;
     const reason=typeof upstream?.error==="string"&&/^[A-Z_]{2,40}$/.test(upstream.error)?upstream.error:"unavailable";
     console.warn("Friend Battle Worker rejected request", {action:input.action,status:res.status,reason});
     throw new Failure(res.status>=500?503:409,send?"Could not create a Battle room.":"This Battle room is no longer available.");
   }
   const data=await res.json();
   if(!code.test(data.roomCode)||typeof data.participantId!=="string"||typeof data.participantToken!=="string"||(!send&&data.roomCode!==context.room))throw new Failure(503,"Battle returned invalid room credentials.");
   await rpc(send?"send":"consume",send?data.roomCode:null);
   return reply(200,{roomCode:data.roomCode,participantId:data.participantId,participantToken:data.participantToken,nickname:input.nickname});
 }catch(e){return reply(e instanceof Failure?e.status:e instanceof SyntaxError?400:503,{error:e instanceof Failure?e.message:e instanceof SyntaxError?"Invalid invitation.":"Could not reach the invitation service."});}
});
