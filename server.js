'use strict';
const http=require('node:http'),crypto=require('node:crypto');
const P=require('./parser'),{connect}=require('./host'),{open,seal}=require('./session');
const origin='https://www.instagram.com';
const MAX=12;
function validate(url){
 const p=P.parseURL(url);
 if(p.code.length>40||p.owner?.length>30||url.length>200)throw Error('Invalid link');
 return p.code;
}
// Only a single browser lives on the free instance. Close each page to bound memory.
async function batch({urls,box},key,emit){
 const state=box?open(box,key):undefined;
 const browser=await require('playwright-core').chromium.launch({executablePath:'/usr/bin/chromium',headless:true,
 env:{PATH:process.env.PATH,HOME:'/home/node',LANG:'C.UTF-8'},args:['--disable-dev-shm-usage']});
 const watchdog=setTimeout(()=>browser.close().catch(()=>{}),660000);
 try{
  const ctx=await browser.newContext({storageState:state,serviceWorkers:'block',acceptDownloads:false});
  await ctx.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.protocol!=='https:'||!/(^|\.)(instagram\.com|cdninstagram\.com|fbcdn\.net)$/.test(u.hostname)||['media','font','image'].includes(req.resourceType()))return route.abort();
   if(req.isNavigationRequest()&&u.origin!==origin)return route.abort();
   return route.continue();
  });
  for(const url of urls){
   const page=await ctx.newPage();
   try{
    const b=await connect(null,await ctx.newCDPSession(page));
    try{
     const out=await b.extract({url});
     let next;
     if(box&&!out.status.startsWith('STOP:')){
      const updated=await ctx.storageState();
      if(updated.cookies.some(c=>c.name==='sessionid'&&c.value))next=seal(updated,key);
      else out.status='STOP: Sign in again';
     }
     emit({...out,at:new Date().toISOString()},next);
     if(out.status.startsWith('STOP:'))break;
    }finally{b.close()}
   }finally{await page.close()}
  }
 }finally{clearTimeout(watchdog);await browser.close()}
}
async function run({url,box},key){
 validate(url);
 let result;
 await batch({urls:[url],box},key,(out,state)=>{result={...out,box:state}});
 return result;
}
function service(worker,auth,key,processBatch=batch){
 if(!/^[a-f0-9]{64}$/.test(auth)||!/^[a-f0-9]{64}$/.test(key)||auth===key)throw Error('Configure two distinct 64-character hex keys');
 let busy=false,current;
 return http.createServer(async(req,res)=>{
  function reply(status,x){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(x))}
  if(req.method==='GET'&&req.url==='/health')return reply(200,{version:'5.2'});
  const token=Buffer.from(req.headers.authorization||''),expected=Buffer.from('Bearer '+auth);
  if(req.method!=='POST'||!['/job','/batch','/poll'].includes(req.url)||token.length!==expected.length||!crypto.timingSafeEqual(token,expected))return reply(403,{});
  try{
   let body='';for await(const chunk of req){body+=chunk;if(body.length>190000)return reply(413,{})}
   const job=JSON.parse(body);
   if(req.url==='/job'){
    if(busy)return reply(409,{});
    validate(job.url);busy=true;
    try{return reply(200,await worker(job,key))}finally{busy=false}
   }
   if(!/^[a-f0-9-]{36}$/i.test(job.id))return reply(400,{});
   if(current?.id===job.id){
    const {done,results,box,failed}=current;
    return reply(200,{done,results,failed,box:results.length>Number(job.seen||0)?box:undefined});
   }
   if(req.url==='/poll')return reply(404,{});
   if(busy)return reply(409,{});
   if(!Array.isArray(job.urls)||!job.urls.length||job.urls.length>MAX||
      new Set(job.urls.map(validate)).size!==job.urls.length)return reply(400,{});
   const record=current={id:job.id,done:false,results:[],failed:false};
   busy=true;
   reply(202,{done:false,results:[]});
   Promise.resolve().then(()=>processBatch(job,key,(out,next)=>{
    record.results.push(out);
    if(next)record.box=next;
   })).catch(()=>{record.failed=true}).finally(()=>{
    record.done=true;busy=false;
    setTimeout(()=>{if(current===record)current=null},1800000).unref();
   });
  }catch{reply(503,{error:'Check browser and key configuration'})}
 });
}
module.exports={service,run};
if(require.main===module)service(run,process.env.WAKE_KEY,process.env.STATE_KEY).listen(Number(process.env.PORT||10000),'0.0.0.0');
