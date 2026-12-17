const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const {seal,open}=require('./session'),{service}=require('./server');
const random=()=>crypto.randomBytes(32).toString('hex');
const wake=random(),key=random(),link='https://www.instagram.com/p/DgOX_ajsBu4/';
const fake=v=>({cookies:[{name:'sample',domain:'.instagram.com',value:v},{name:'ignored',domain:'other.com',value:'wrong'}],origins:[]});
const box=seal(fake('example, fake'),key);
assert.throws(()=>open(box,random()));
assert.throws(()=>open('AAAA'+box.slice(4),key));
assert.equal(open(box,key).cookies.length,1);
const props={},p={getProperties:()=>({...props}),getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v,setProperties:o=>Object.assign(props,o),deleteProperty:k=>delete props[k]};
const code=fs.readFileSync(__dirname+'/Private.gs','utf8');
function restart(){const g={};vm.runInNewContext(code,g);return g}
restart().save51_(p,box);
assert.equal(open(restart().load51_(p),key).cookies[0].value,'example, fake');
const large=seal(fake(crypto.randomBytes(64000).toString('base64')),key);
restart().save51_(p,large);assert.equal(restart().load51_(p),large);
const make=url=>[url,'','','','','','','','PENDING','',''];
const rows=[make(link),make(link+'?utm_tag=x'),make(link.replace('/p/','/reel/')),make(link+'#x'),make(link.replace('DgOX_ajsBu4','ABC'))];
const sh={getLastRow:()=>rows.length+1,getRange:(r,c,n,m)=>({
 getValue:()=>r==='A1'?'Instagram URL':'Job Token',
 getDisplayValues:()=>rows.slice(r-2,r-2+n).map(a=>a.slice(c-1,c-1+m).map(String)),
 setValues:vs=>vs.forEach((v,j)=>v.forEach((x,i)=>rows[r+j-2][c-1+i]=x))})};
const dash={getRange:()=>({getValue:()=>'Instagram Bridge 5.2',setValues:()=>{}})};
const g=restart();let sent=0,answer={done:false,results:[]},status=200,submitted;
Object.assign(g,{SpreadsheetApp:{openById:()=>({getSheetByName:t=>t==='Bridge 5.2'?dash:sh}),flush(){}},Utilities:{getUuid:crypto.randomUUID},
 LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},PropertiesService:{getScriptProperties:()=>p},
 UrlFetchApp:{fetch:(url,o)=>{sent++;const j=JSON.parse(o.payload);if(j.urls)submitted=j;return {getResponseCode:()=>status,getContentText:()=>JSON.stringify(answer)}}}});
g.work51();assert.equal(submitted.urls.length,2);assert.equal(submitted.box,large);
rows[3]=make('https://www.instagram.com/p/edited/');
const out={status:'COMPLETE',data:{account_name:'test',plays:324,comments:0},at:new Date().toISOString()};
answer={done:false,results:[out],box};g.work51();
assert.deepEqual(rows.map(x=>x[8]),['COMPLETE','COMPLETE','COMPLETE','PENDING','PROCESSING']);
assert.equal(rows[1][5],324);assert.equal(rows[2][7],0);assert.equal(g.load51_(p),box);
answer={done:true,results:[out,{status:'STOP: Verify',data:{}}]};g.work51();assert.equal(props.paused,'1');assert.equal(rows[4][8],'STOP: Verify');
g.work51();assert.equal(sent,3);g.resume51();answer={done:false,results:[]};g.work51();
status=404;g.work51();assert.equal(rows[3][8],'PENDING');status=200;
for(let i=0;i<16;i++)rows.push(make('https://www.instagram.com/p/x'+i+'/'));
g.work51();assert.equal(submitted.urls.length,12);
answer={done:true,results:Array(12).fill(out)};g.work51();assert.equal(submitted.urls.length,5);
answer.results=Array(5).fill(out);g.work51();const before=sent;g.work51();assert.equal(sent,before);
props.usage52=JSON.stringify({[Math.floor(Date.now()/3600000)]:4400000});rows.push(make(link));g.work51();assert.equal(sent,before);
props.usage52='{"1":9000000}';answer={done:false,results:[]};g.work51();assert.equal(sent,before+1);
console.log('PASS: encrypted restore, tampering, duplicates, edited rows, partial progress, STOP, recovery, batching, idle, budget and rollover.');
let finish;
const s=service(async j=>({status:'PARTIAL',data:{},box:seal(open(j.box,key),key)}),wake,key,async(job,k,emit)=>{
 emit(out,box);await new Promise(r=>finish=r);
});
s.listen(0,'127.0.0.1',async()=>{
 try{
  const url='http://127.0.0.1:'+s.address().port;
  const call=(path,data,t=wake)=>fetch(url+path,{method:'POST',headers:{Authorization:'Bearer '+t},body:JSON.stringify(data)});
  assert.equal((await call('/job',{url:link},random())).status,403);
  const r=await call('/job',{url:link,box});assert.equal(r.status,200);assert.deepEqual(open((await r.json()).box,key),open(box,key));
  const job={id:crypto.randomUUID(),urls:[link],box};
  assert.equal((await call('/batch',job,random())).status,403);
  assert.equal((await call('/batch',{...job,urls:[link,link]})).status,400);
  assert.equal((await call('/batch',job)).status,202);
  assert.equal((await call('/batch',{...job,id:crypto.randomUUID()})).status,409);
  assert.equal((await call('/batch',job)).status,200);
  const partial=await (await call('/poll',job)).json();assert.equal(partial.done,false);assert.equal(partial.box,box);
  finish();const done=await (await call('/poll',{id:job.id,seen:1})).json();assert(done.done);assert(!done.box);
  assert.equal((await call('/poll',{id:crypto.randomUUID()})).status,404);
  console.log('PASS: legacy HTTP, authentication, background jobs, conflicts, idempotence, polling and restart detection.');
 }catch(e){console.error(e);process.exitCode=1}finally{s.close()}
});

