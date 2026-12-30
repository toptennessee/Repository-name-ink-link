const {test}=require('node:test');
const assert=require('node:assert/strict');
test('worker accepts empty void RPC receipt without reporting false failure',async()=>{
  let handler,claims=0,sends=0,finished=0;
  global.Deno={env:{get:k=>({STUDIO_WORKER_SECRET:'test-secret',RESEND_API_KEY:'test',STUDIO_MAIL_FROM:'test@example.invalid',SUPABASE_URL:'https://db.example.invalid',SUPABASE_SERVICE_ROLE_KEY:'test'})[k]},serve:f=>{handler=f}};
  const oldFetch=global.fetch;
  global.fetch=async(url,options)=>{
    if(url.endsWith('studio_claim_mail'))return Response.json(claims++?null:{id:'dummy',kind:'prep',to:'pilot@example.invalid',appointment:{starts_at:'2027-01-01T00:00:00Z',time_zone:'America/Chicago',prep:'Test'}});
    if(url.endsWith('studio_finish_mail')){finished++;assert.equal(JSON.parse(options.body).p_sent,true);return new Response(null,{status:204})}
    if(url==='https://api.resend.com/emails'){sends++;return Response.json({id:'synthetic'})}
    throw Error('Unexpected fetch');
  };
  try{
    await import('./supabase/functions/studio-mail/index.ts');
    const result=await handler(new Request('https://example.invalid',{method:'POST',headers:{'x-studio-worker-secret':'test-secret'}}));
    assert.equal(result.status,200);assert.deepEqual(await result.json(),{configured:true,sent:1,failed:0});assert.equal(sends,1);assert.equal(finished,1);assert.equal(claims,2);
  }finally{global.fetch=oldFetch;delete global.Deno;}
});
