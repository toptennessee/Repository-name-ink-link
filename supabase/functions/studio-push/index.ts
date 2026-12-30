import webpush from "npm:web-push@3.6.7";
declare const Deno: any;
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
const equal=(a:string,b:string)=>{if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0};
const allowed=(p:string)=>/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com)\/[A-Za-z0-9_./~%+=?&:-]+$/.test(p)&&p.length<=2048;
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"method"},405);
 const env=(k:string)=>Deno.env.get(k);
 const secret=env("STUDIO_PUSH_WORKER_SECRET"),pub=env("STUDIO_VAPID_PUBLIC"),priv=env("STUDIO_VAPID_PRIVATE"),subject=env("STUDIO_VAPID_SUBJECT"),url=env("SUPABASE_URL"),service=env("SUPABASE_SERVICE_ROLE_KEY");
 if(!secret||!pub||!priv||!subject||!url||!service)return json({configured:false},503);
 if(!equal(req.headers.get("x-studio-push-secret")||"",secret))return json({error:"unauthorized"},401);
 const rpc=async(name:string,body:unknown={})=>{const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(body)});if(!r.ok)throw Error("database operation failed");const s=await r.text();return s.trim()?JSON.parse(s):null};
 let sent=0,failed=0;
 for(let i=0;i<8;i++){
  let job:any;try{job=await rpc("studio_push_claim");if(!job)break}catch{return json({error:"queue unavailable",sent},502)}
  // Lock screen copy deliberately reveals no client, artwork or medical details.
  const message=job.artist?"You have a studio update.":"Your tattoo pass has an update.";
  let result="failed";
  try{
   if(!allowed(job.endpoint))throw Error("Untrusted push endpoint");
   const payload=JSON.stringify({title:"Ink Link",body:message,route:job.artist?"studio.html#request-"+job.request_id:"pass.html",tag:"ink-link-"+job.kind});
   const request=webpush.generateRequestDetails({endpoint:job.endpoint,keys:{p256dh:job.p256dh,auth:job.auth}},payload,{vapidDetails:{subject,publicKey:pub,privateKey:priv},TTL:600,urgency:"normal"});
   const response=await fetch(request.endpoint,{method:"POST",headers:request.headers,body:request.body,redirect:"error",signal:AbortSignal.timeout(15000)});
   result=response.ok?"sent":[404,410].includes(response.status)?"gone":"failed";
  }catch{/* do not retry an uncertain send */}
  try{await rpc("studio_push_finish",{p_id:job.id,p_status:result})}catch{return json({error:"receipt uncertain",sent},502)}
  if(result==="sent")sent++;else failed++;
 }
 return json({configured:true,sent,failed});
});
