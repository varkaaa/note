// Deploy with JWT verification enabled. An exact HTTPS feed allowlist prevents an open SSRF proxy.
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
Deno.serve(async req=>{if(req.method==='OPTIONS')return new Response(null,{headers:cors});if(req.method!=='POST')return json({error:'Method not allowed'},405);try{
 const auth=req.headers.get('Authorization');if(!auth)return json({error:'Unauthorized'},401);
 const user=await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`,{headers:{Authorization:auth,apikey:Deno.env.get('SUPABASE_ANON_KEY')||''}});if(!user.ok)return json({error:'Unauthorized'},401);const account=await user.json();const allowedUsers=JSON.parse(Deno.env.get('ICAL_ALLOWED_USER_IDS')||'[]');if(!Array.isArray(allowedUsers)||!allowedUsers.includes(account.id))return json({error:'Account is not allowlisted'},403);
 const {url}=await req.json();if(typeof url!=='string')return json({error:'Invalid URL'},400);
 const allowed=JSON.parse(Deno.env.get('ICAL_ALLOWED_URLS')||'[]');if(!Array.isArray(allowed)||!allowed.includes(url)||new URL(url).protocol!=='https:')return json({error:'Feed is not allowlisted'},403);
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'text/calendar, text/plain'}});if(!r.ok||!r.body)return json({error:'Feed unavailable'},502);
 const reader=r.body.getReader(),decoder=new TextDecoder();let size=0,ical='';while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>2_000_000){await reader.cancel();return json({error:'Feed too large'},413);}ical+=decoder.decode(value,{stream:true});}ical+=decoder.decode();return json({ical});
 }catch{return json({error:'Failed to load feed'},502);}});
