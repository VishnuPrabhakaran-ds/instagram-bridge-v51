'use strict';
const P=require('./parser'),delay=ms=>new Promise(r=>setTimeout(r,ms));
const log=(...a)=>console.log(new Date().toISOString(),...a);
function bridge(url,secret){
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)||!secret)throw Error('Check web app URL and secret.');
 return async(action,payload={})=>{
  for(let i=0;;i++){
   try{
    let r=await fetch(url,{method:'POST',body:JSON.stringify({secret,action,...payload}),redirect:'manual',signal:AbortSignal.timeout(30000)});
    if([302,303].includes(r.status)){
     const u=new URL(r.headers.get('location'));
     if(u.origin!=='https://script.googleusercontent.com')throw Error('Check web app access.');
     r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(30000)});
    }
    if(r.status>=500||r.status===429)throw Error('Temporary bridge failure');
    if(!r.ok)throw Error('Bridge HTTP '+r.status);
    const x=await r.json();
    if(!x.ok){
     if(action==='complete'&&/Row changed|Invalid row/.test(x.error)){log('Row already changed. Check sheet.');return {}}
     throw Error(String(x.error||'Bridge rejected request'));
    }
    return x;
   }catch(e){
    if(!/fetch failed|timeout|timed out|temporary|temporarily unavailable/i.test(e.message)||i>=5)throw e;
    log('Bridge unavailable. Retrying.');await delay(5000*2**i);
   }
  }
 };
}
async function connect(url,session){
 if(session){
  const adapter={readyState:1,close:()=>session.detach().catch(()=>{}),send:async raw=>{
   const {id,method,params}=JSON.parse(raw);
   try{const result=await session.send(method,params);adapter.onmessage({data:JSON.stringify({id,result})})}
   catch{adapter.onmessage({data:JSON.stringify({id,error:true})})}
  }};
  for(const method of ['Network.responseReceived','Network.loadingFinished'])
   session.on(method,params=>adapter.onmessage?.({data:JSON.stringify({method,params})}));
  return attach(adapter);
 }
 const ws=new WebSocket(url),waiting=new Map();let seq=0,active=null;
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=()=>reject(Error('Browser connection failed'))});
 return attach(ws);
}
async function attach(ws){
 const waiting=new Map();let seq=0,active=null;
 const send=(method,params={})=>new Promise((resolve,reject)=>{
  if(ws.readyState!==1)return reject(Error('Browser disconnected'));
  const id=++seq,t=setTimeout(()=>{waiting.delete(id);reject(Error('Browser timed out'))},12000);
  waiting.set(id,m=>{clearTimeout(t);m.error?reject(Error('Browser command failed')):resolve(m.result)});
  ws.send(JSON.stringify({id,method,params}));
 });
 ws.onclose=()=>{for(const cb of waiting.values())cb({error:true});waiting.clear()};
 ws.onmessage=({data})=>{
  const m=JSON.parse(data);
  if(m.id){waiting.get(m.id)?.(m);waiting.delete(m.id);return}
  const j=active;if(!j)return;
  const p=m.params||{},r=p.response;
  if(m.method==='Network.responseReceived'&&/^https:\/\/(www\.)?instagram\.com\//.test(r.url)){
   const json=/json/i.test(r.mimeType)||r.url.includes('/graphql');
   if((json||p.type==='Document')&&[401,403,429].includes(r.status))j.stop='Instagram access or rate limit';
   if(json&&r.status===200)j.ids.add(p.requestId);
  }
  if(m.method==='Network.loadingFinished'&&j.ids.delete(p.requestId)&&p.encodedDataLength<12000000){
   send('Network.getResponseBody',{requestId:p.requestId}).then(x=>{
    if(active===j&&!j.stop&&x.body.length<16000000)P.capture(x.base64Encoded?Buffer.from(x.body,'base64').toString():x.body,j.code,j.data);
   }).catch(()=>{});
  }
 };
 await send('Network.enable',{maxTotalBufferSize:30000000,maxResourceBufferSize:12000000});
 async function extract(job){
  const p=P.parseURL(job.url),j=active={code:p.code,data:{content_type:p.route==='reel'?'Reel':'Post'},ids:new Set()};
  async function visit(route,seconds){
   const nav=await send('Page.navigate',{url:'https://www.instagram.com/'+route});
   if(nav.errorText)throw Error('Navigation failed');
   const end=Date.now()+seconds*1000;
   while(Date.now()<end&&!j.stop){
    await delay(900);
    const expression='('+readPage.toString()+')('+JSON.stringify(j.code)+')';
    const x=(await send('Runtime.evaluate',{expression,returnByValue:true}).catch(()=>null))?.result?.value;
    if(!x)continue;
    if(x.blocked){j.stop='Login or verification required';break}
    for(const s of x.json)P.capture(s,j.code,j.data);
    if(x.reel)j.data.content_type='Reel';
    if(!j.data.account_name&&P.username(x.owner))j.data.account_name=x.owner;
    if(!j.data.published_date&&P.date(x.date))j.data.published_date=P.date(x.date);
    if(!P.missingFields(j.data).length)break;
   }
  }
  try{
   await visit(p.route+'/'+p.code+'/',15);
   const owner=P.username(j.data.account_name||p.owner);
   if(!j.stop&&owner&&P.missingFields(j.data).length)await visit(owner+(j.data.content_type==='Reel'?'/reels/':'/'),25);
   return result(j.data,j.stop);
  }catch(e){return result(j.data,e.message)}
  finally{active=null}
 }
 return {extract,alive:()=>ws.readyState===1,close:()=>ws.close()};
}
function readPage(code){
 if(location.href==='about:blank')return null;
 if(!['https://www.instagram.com','https://instagram.com'].includes(location.origin)||/^\/(accounts|challenge|checkpoint)\//.test(location.pathname)||document.querySelector('input[type=password],iframe[src*="recaptcha"],iframe[title*="challenge"]'))return {blocked:true};
 const links=[...document.links].filter(a=>a.pathname.split('/').includes(code));
 const canonical=document.querySelector('meta[property="og:url"]')?.content;
 if(canonical){const a=new URL(canonical,location.href);if(a.origin===location.origin&&a.pathname.split('/').includes(code))links.unshift(a)}
 const owner=links.map(a=>a.pathname.match(/^\/([\w.]+)\/(?:reel|p)\//)?.[1]).find(Boolean);
 const reel=links.some(a=>a.pathname.endsWith('/reel/'+code+'/'));
 const date=location.pathname.split('/').includes(code)?document.querySelector('meta[property="article:published_time"]')?.content:null;
 const json=[...document.querySelectorAll('script[type="application/json"]')].map(x=>x.textContent).filter(x=>x.length<12000000&&x.includes(code)).slice(0,20);
 return {owner,date,json,reel};
}
function result(data,stop){
 if(P.noPlays(data))delete data.plays;
 const missing=P.missingFields(data);
 return {data,status:stop?'STOP: '+stop:missing.length?'PARTIAL: missing '+missing.join(', '):'COMPLETE'};
}
async function cycle(post,b){
 const {job}=await post('claim');if(!job)return 'idle';
 log('Processing row',job.row);
 const out=await b.extract(job);
 await post('complete',{...job,...out});
 log('Row',job.row,out.status);
 return out.status.startsWith('STOP:')?'stop':'next';
}
module.exports={result,cycle,bridge,connect};

