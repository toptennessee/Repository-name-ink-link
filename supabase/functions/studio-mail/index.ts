import "../_shared/calendar.js";

declare const Deno: any;
const env=(name:string)=>Deno.env.get(name);
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
const equal=(a:string,b:string)=>{if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0};
function base64(s:string){const bytes=new TextEncoder().encode(s);let binary="";for(const b of bytes)binary+=String.fromCharCode(b);return btoa(binary)}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"method"},405);
 const secret=env("STUDIO_WORKER_SECRET"),key=env("RESEND_API_KEY"),from=env("STUDIO_MAIL_FROM"),url=env("SUPABASE_URL"),service=env("SUPABASE_SERVICE_ROLE_KEY");
 if(!secret||!key||!from||!url||!service)return json({configured:false},503);
 if(!equal(req.headers.get("x-studio-worker-secret")||"",secret))return json({error:"unauthorized"},401);
 const rpc=async(name:string,body:unknown={})=>{const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(body)});if(!r.ok)throw Error("database operation failed");const result=await r.text();return result.trim()?JSON.parse(result):null};
 let count=0,failed=0;
 for(let i=0;i<8;i++){
  let job:any;
  try{job=await rpc("studio_claim_mail");if(!job)break}catch{return json({error:"queue unavailable",sent:count},502)}
  const a=job.appointment,when=new Date(a.starts_at).toLocaleString("en-US",{timeZone:a.time_zone,timeZoneName:"short"});
  const kind=job.kind,care=a.aftercare||"Contact your artist for personalized written and verbal aftercare instructions.",prep=a.prep||"Contact your artist for preparation instructions.";
  const map:Record<string,[string,string]>={
   confirmation:["Tattoo appointment confirmed",`Your appointment with ${a.artist_name}: ${when}, ${a.duration_minutes} minutes, ${a.address}.\nPreparation: ${prep}\nBring photo ID. Ask the artist for the private arrival link.\nImport the attached calendar file to add it to your calendar; alarm support depends on your calendar app.`],
   prep:["Tattoo appointment preparation",`Appointment: ${when}.\n${prep}`],
   arrival:["Tattoo appointment arrival",`Appointment: ${when}. Studio: ${a.address}. Bring photo ID and ask the artist for your private arrival form.`],
   aftercare:["Your tattoo aftercare",care],
   checkin:["Tattoo aftercare check-in",`Check in with your artist if you have questions or concerns.\n${care}`]
  };
  const [subject,text]=map[kind];
  const payload:any={from,to:[job.to],subject,text};
  if(kind==="confirmation")payload.attachments=[{filename:"ink-link-appointment.ics",content:base64((globalThis as any).InkCalendar.calendar(a)),content_type:"text/calendar"}];
  let sent=false;
  try{const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"ink-link/"+job.id},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});sent=response.ok}catch{/* uncertain send stays failed; never auto retry */}
  try{await rpc("studio_finish_mail",{p_id:job.id,p_sent:sent})}catch{return json({error:"receipt uncertain",sent:count},502)}
  if(sent)count++;else failed++;
 }
 return json({configured:true,sent:count,failed});
});
