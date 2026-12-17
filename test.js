const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),p=require('./parser'),h=require('./host');
const rows=[[],['https://www.instagram.com/p/DgOX_ajsBu4/']];
const sh={getName:()=>'Instagram Extractor',getLastRow:()=>rows.length,getRange:(r,c,n,m)=>({
 getDisplayValues:()=>rows.slice(r-1,r-1+n).map(a=>Array.from({length:m},(_,i)=>String(a[c-1+i]??''))),
 setValues:vals=>vals.forEach((a,i)=>a.forEach((v,k)=>rows[r+i-1][c-1+k]=v))
})};
let token=0;
const g={SpreadsheetApp:{openById:()=>({getSheetByName:()=>sh}),flush(){}},PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'mock'})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{getUuid:()=>String(++token)},ContentService:{MimeType:{},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})}};
vm.runInNewContext(fs.readFileSync(__dirname+'/Code.gs','utf8'),g);
const edit=()=>g.onEdit({range:{getSheet:()=>sh,getColumn:()=>1,getRow:()=>2,getLastRow:()=>2}});
const request=(action,x={})=>g.doPost({postData:{contents:JSON.stringify({action,secret:'mock',...x})}});
(async()=>{
 edit();assert.equal(rows[1][8],'PENDING');
 assert.equal(request('claim',{secret:'wrong'}).ok,false);
 const job=request('claim').job;
 assert.equal(request('claim').job,null);
 rows[1][9]=new Date(Date.now()-16*60000).toISOString();
 const replacement=request('claim').job;
 assert.notEqual(replacement.token,job.token);
 assert.equal(request('complete',job).ok,false);
 edit();assert.equal(request('complete',replacement).ok,false);
 const data={};
 p.capture('{"code":"Other","play_count":10}', 'DgOX_ajsBu4',data);
 p.capture('{"code":"DgOX_ajsBu4","play_count":"1.2K","view_count":100}', 'DgOX_ajsBu4',data);
 assert.equal(data.plays,undefined);
 p.capture('{"code":"DgOX_ajsBu4","product_type":"clips","owner":{"username":"sample","pk":123456789012345678},"taken_at":1700000000,"play_count":345678,"like_count":321,"comment_count":0}', 'DgOX_ajsBu4',data);
 assert.equal(data.account_id,'123456789012345678');
 await h.cycle(request,{extract:async()=>h.result(data)});
 assert.deepEqual(rows[1].slice(5,9),[345678,321,0,'COMPLETE']);
 p.capture('{"code":"DgOX_ajsBu4","like_and_view_counts_disabled":true}', 'DgOX_ajsBu4',data);
 assert.equal(data.plays,undefined);assert.equal(data.likes,undefined);
 assert.equal(h.result(data).status,'PARTIAL: missing plays, likes');
 assert.equal(await h.cycle(request,{}),'idle');
 assert.throws(()=>h.bridge('https://example.org','secret'));
 assert.equal(h.result({content_type:'Photo Post',plays:10}).data.plays,undefined);
 console.log('PASS: queue, duplicate claims, expired claims, row edits, exact counts, IDs, hidden metrics, photo, invalid endpoint.');
})().catch(e=>{console.error(e);process.exitCode=1});
