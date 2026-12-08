const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const code=/^[A-Z0-9]{6}$/;
const battle="http://host.docker.internal:6143";
class Failure extends Error { constructor(readonly status:number,message:string){super(message);} }
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS") return new Response(null,{status:204,headers});
 if(req.method!=="POST") return reply(405,{error:"Use POST."});
 const db=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(Deno.env.get("APERM_ISOLATED_SOCIAL_BATTLE")!=="true"||!db||!key||new URL(db).hostname!=="kong")return reply(503,{error:"Friend Battle invitations are not configured."});
 const Authorization=req.headers.get("Authorization");
 if(!Authorization||!/^Bearer [^\s]+$/i.test(Authorization))return reply(401,{error:"Sign in first."});
 const timeout=()=>({signal:AbortSignal.timeout(6500),redirect:"error" as const});
 try{
   const raw=await req.text();
   if(raw.length>500)return reply(413,{error:"Request too large."});
   const input=JSON.parse(raw);
   if(!input||!["send","join"].includes(input.action)||typeof input.subject!=="string"||!uuid.test(input.subject)||typeof input.nickname!=="string"||!input.nickname.trim()||input.nickname.length>24)return reply(400,{error:"Invalid invitation."});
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
   const send=input.action==="send";
   const context=await rpc(send?"prepare":"read");
   if(!send&&!code.test(context.room))throw new Failure(409,"Invitation unavailable.");
   const url=send?battle+"/api/rooms":battle+"/api/rooms/"+context.room+"/join";
   const res=await fetch(url,{...timeout(),method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(send?{nickname:input.nickname,eventId:"333"}:{nickname:input.nickname})});
   if(!res.ok)throw new Failure(res.status>=500?503:409,send?"Could not create a Battle room.":"This Battle room is no longer available.");
   const data=await res.json();
   if(!code.test(data.roomCode)||typeof data.participantId!=="string"||typeof data.participantToken!=="string"||(!send&&data.roomCode!==context.room))throw new Failure(503,"Battle returned invalid room credentials.");
   await rpc(send?"send":"consume",send?data.roomCode:null);
   return reply(200,{roomCode:data.roomCode,participantId:data.participantId,participantToken:data.participantToken,nickname:input.nickname});
 }catch(e){return reply(e instanceof Failure?e.status:e instanceof SyntaxError?400:503,{error:e instanceof Failure?e.message:e instanceof SyntaxError?"Invalid invitation.":"Could not reach the invitation service."});}
});
