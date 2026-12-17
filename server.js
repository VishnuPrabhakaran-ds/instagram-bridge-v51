'use strict';
const http=require('node:http'),crypto=require('node:crypto');
const P=require('./parser'),{connect}=require('./host'),{open,seal}=require('./session');
const origin='https://www.instagram.com';
async function run({url,box},key){
 const p=P.parseURL(url);
 if(p.code.length>40||p.owner?.length>30)throw Error('Invalid link');
 const state=box?open(box,key):undefined;
 const browser=await require('playwright-core').chromium.launch({executablePath:'/usr/bin/chromium',headless:true,
 env:{PATH:process.env.PATH,HOME:'/home/node',LANG:'C.UTF-8'},args:['--disable-dev-shm-usage']});
 try{
  const ctx=await browser.newContext({storageState:state,serviceWorkers:'block',acceptDownloads:false});
  await ctx.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.protocol!=='https:'||!/(^|\.)(instagram\.com|cdninstagram\.com|fbcdn\.net)$/.test(u.hostname)||['media','font','image'].includes(req.resourceType()))return route.abort();
   if(req.isNavigationRequest()&&u.origin!==origin)return route.abort();
   return route.continue();
  });
  const page=await ctx.newPage();
  const b=await connect(null,await ctx.newCDPSession(page));
  try{
   const out=await b.extract({url});
   if(box&&!out.status.startsWith('STOP:')&&out.data.account_name){
    const updated=await ctx.storageState();
    if(updated.cookies.some(c=>c.name==='sessionid'&&c.value))out.box=seal(updated,key);
    else out.status='STOP: Sign in again';
   }
   return out;
  }finally{b.close()}
 }finally{await browser.close()}
}
function service(worker,auth,key){
 if(!/^[a-f0-9]{64}$/.test(auth)||!/^[a-f0-9]{64}$/.test(key)||auth===key)throw Error('Configure two distinct 64-character hex keys');
 let busy=false;
 return http.createServer(async(req,res)=>{
  function reply(status,x){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(x))}
  if(req.method==='GET'&&req.url==='/health')return reply(200,{version:'5.1'});
  const token=Buffer.from(req.headers.authorization||''),expected=Buffer.from('Bearer '+auth);
  if(req.method!=='POST'||req.url!=='/job'||token.length!==expected.length||!crypto.timingSafeEqual(token,expected))return reply(403,{});
  if(busy)return reply(409,{});
  busy=true;
  try{
   let body='';for await(const chunk of req){body+=chunk;if(body.length>190000)return reply(413,{})}
   const job=JSON.parse(body);P.parseURL(job.url);
   const out=await worker(job,key);reply(200,out);
  }catch(e){console.error('Job failed',e.name);reply(503,{error:'Check browser and key configuration'})}
  finally{busy=false}
 });
}
module.exports={service,run};
if(require.main===module)service(run,process.env.WAKE_KEY,process.env.STATE_KEY).listen(Number(process.env.PORT||10000),'0.0.0.0');
