const assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),{connect}=require('./host');
const session=new EventEmitter();
session.detach=async()=>{};
session.send=async method=>{
 if(method==='Page.navigate'){
  session.emit('Network.responseReceived',{requestId:'test',response:{url:'https://www.instagram.com/sample',mimeType:'application/json',status:200}});
  session.emit('Network.loadingFinished',{requestId:'test',encodedDataLength:100});
 }
 if(method==='Network.getResponseBody')return {body:JSON.stringify({code:'DgOX_ajsBu4',play_count:123,like_count:22,comment_count:0})};
 if(method==='Runtime.evaluate')return {result:{value:{reel:true,json:[JSON.stringify({code:'DgOX_ajsBu4',taken_at:1700000000,user:{username:'demo',pk:'12'}})]}}};
 return {};
};
(async()=>{const b=await connect(null,session),o=await b.extract({url:'https://www.instagram.com/p/DgOX_ajsBu4/'});
 assert.equal(o.status,'COMPLETE');assert.equal(o.data.plays,123);assert.equal(o.data.content_type,'Reel');b.close();console.log('PASS: Playwright adapter with synthetic data for the supplied URL.')})().catch(e=>{console.error(e);process.exitCode=1});
