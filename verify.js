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
const row=[link,'','','','','','','','PENDING','',''];
const sh={getLastRow:()=>2,getRange:(r,c,n,m)=>({
 getValue:()=>r==='A1'?'Instagram URL':'Job Token',
 getDisplayValues:()=>[row.slice(c-1,c-1+m)],
 setValues:([v])=>v.forEach((x,i)=>row[c-1+i]=x)})};
const g=restart();let sent=0;
Object.assign(g,{SpreadsheetApp:{openById:()=>({getSheetByName:()=>sh}),flush(){}},Utilities:{getUuid:random},
 LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},PropertiesService:{getScriptProperties:()=>p},
 UrlFetchApp:{fetch:(url,o)=>{sent++;const j=JSON.parse(o.payload);assert.equal(j.url,link);assert.equal(j.box,large);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({data:{account_name:'zuck',content_type:'Reel'},box,status:'PARTIAL'})}}}});
g.work51();g.work51();assert.equal(row[8],'PARTIAL');assert.equal(row[5],'');assert.equal(sent,1);assert.equal(restart().load51_(p),box);
console.log('PASS: encrypted session restoration, wrong keys, tampering, chunking, private queue and idle sleep.');
const s=service(async j=>({status:'PARTIAL',data:{},box:seal(open(j.box,key),key)}),wake,key);
s.listen(0,'127.0.0.1',async()=>{
 try{
  const url='http://127.0.0.1:'+s.address().port+'/job';
  const call=t=>fetch(url,{method:'POST',headers:{Authorization:'Bearer '+t},body:JSON.stringify({url:link,box})});
  assert.equal((await call(random())).status,403);
  const r=await call(wake);assert.equal(r.status,200);assert.deepEqual(open((await r.json()).box,key),open(box,key));
  console.log('PASS: authenticated local HTTP request and encrypted response with synthetic state.');
 }catch(e){console.error(e);process.exitCode=1}finally{s.close()}
});
