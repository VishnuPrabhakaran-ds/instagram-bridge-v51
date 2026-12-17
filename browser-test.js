// Tests run entirely in memory. No sign-in, network or spreadsheet access.
const assert=require('node:assert/strict'),h=require('./host');
let pages=[],blocked=false;
global.WebSocket=class {
 constructor(){this.readyState=1;queueMicrotask(()=>this.onopen())}
 close(){this.readyState=3;this.onclose()}
 send(message){
  const {id,method,params}=JSON.parse(message);
  const emit=m=>queueMicrotask(()=>this.onmessage({data:JSON.stringify(m)}));
  let result={};
  if(method==='Page.navigate'){
   pages.push(params.url);
   emit({method:'Network.responseReceived',params:{requestId:'A',response:{url:'https://www.instagram.com/sample',mimeType:'application/json',status:blocked?429:200}}});
   emit({method:'Network.loadingFinished',params:{requestId:'A',encodedDataLength:180}});
  }
  if(method==='Network.getResponseBody')result={body:JSON.stringify({code:'CODE1',play_count:7654321,comment_count:0,like_count:4})};
  if(method==='Runtime.evaluate')result={result:{value:{json:[JSON.stringify({shortcode:'CODE1',owner:{username:'demo',pk:'1234'},taken_at:1700000000})]}}};
  emit({id,result})
 }
};
(async()=>{
 const b=await h.connect('mock'),job={url:'https://www.instagram.com/reel/CODE1/'};
 const r=await b.extract(job);
 assert.equal(r.status,'COMPLETE');assert.equal(r.data.plays,7654321);
 blocked=true;assert.match((await b.extract(job)).status,/^STOP:/);assert.equal(pages.length,2);
 b.close();console.log('PASS: simulated browser responses, embedded JSON, exact plays and rate-limit stop.');
})().catch(e=>{console.error(e);process.exitCode=1});
