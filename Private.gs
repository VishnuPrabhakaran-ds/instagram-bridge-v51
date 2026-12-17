// Keep in a private, standalone project. Never bind to the shared spreadsheet.
const BOOK='1HhPtNOzgTPVMCiVVkbUtfaeDQaL_7UBaA1Pt44ciwZ4';
const BASE='__RENDER__', WAKE='__WAKE__', INITIAL='__SEALED__';
function install51(){
 if(!/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(BASE)||!/^[0-9a-f]{64}$/.test(WAKE))throw Error('Use the locally generated private script');
 const s=tab51_();
 if(s.getRange('A1').getValue()!=='Instagram URL'||s.getRange('K1').getValue()!=='Job Token')throw Error('Check V4.4 headers');
 stop51();
 const p=PropertiesService.getScriptProperties();
 if(INITIAL)save51_(p,INITIAL);
 else p.deleteProperty('active');
 p.deleteProperty('paused');
 ScriptApp.newTrigger('work51').timeBased().everyMinutes(1).create();
}
function stop51(){ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='work51').forEach(t=>ScriptApp.deleteTrigger(t))}
function resume51(){const p=PropertiesService.getScriptProperties();p.deleteProperty('fail52');p.deleteProperty('paused')}
function tab51_(){return SpreadsheetApp.openById(BOOK).getSheetByName('Instagram Extractor')}
function save51_(p,box){
 if(!box||box.length>180000||!/^[A-Za-z0-9+/=]+$/.test(box))throw Error('Invalid encrypted state');
 const slot=p.getProperty('active')==='a'?'b':'a',chunks=box.match(/.{1,7500}/g),values={};
 chunks.forEach((v,i)=>values[slot+i]=v);values[slot+'count']=String(chunks.length);
 p.setProperties(values);p.setProperty('active',slot);
}
function load51_(p){
 const slot=p.getProperty('active');if(!slot)return '';
 const all=p.getProperties();let s='';
 for(let i=0;i<Number(all[slot+'count']);i++){if(!all[slot+i])throw Error('Missing state chunk');s+=all[slot+i]}
 if(!s)throw Error('Missing state');return s;
}

// V5.2 keeps the installed trigger name and the encrypted V5.1 properties.
const LIMIT52=12, BUDGET52=72*60000;
function link52_(v){
 const m=v.trim().match(/^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]{1,30}\/)?(reel|p)\/([\w-]{1,40})\/?(?:[?#].*)?$/);
 return m?{code:m[2],url:'https://www.instagram.com/'+m[1]+'/'+m[2]+'/'}:null;
}
function request52_(path,body){
 const res=UrlFetchApp.fetch(BASE+path,{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+WAKE},payload:JSON.stringify(body),muteHttpExceptions:true,followRedirects:false});
 const code=res.getResponseCode();
 if(code===404||code===409)return {lost:true};
 if(code!==200&&code!==202)throw Error('Render returned HTTP '+code);
 const out=JSON.parse(res.getContentText());
 if(!Array.isArray(out.results)||typeof out.done!=='boolean')throw Error('Unexpected Render response');
 return out;
}
function metrics52_(out){
 const d=out.data||{},text=x=>typeof x==='string'&&!/^[=+@-]/.test(x)?x.slice(0,250):'';
 const count=x=>Number.isSafeInteger(x)&&x>=0&&x<1e15?x:'';
 const plays=['Photo Post','Carousel Post'].includes(d.content_type)?'N/A':count(d.plays);
 return [text(d.account_id),text(d.account_name),text(d.published_date),text(d.content_type),plays,count(d.likes),count(d.comments),text(out.status),text(out.at),''];
}
// One hourly bucket per clock hour, including the oldest partial hour for headroom.
function budget52_(p,now){
 const hour=Math.floor(now/3600000),usage=JSON.parse(p.getProperty('usage52')||'{}');
 for(const k in usage)if(Number(k)<hour-24)delete usage[k];
 return {hour,usage,total:Object.values(usage).reduce((a,b)=>a+b,0)};
}
function dashboard52_(book,p,label,rows,used){
 const title='Bridge 5.2',counts={};
 for(const r of rows){const k=r[8].split(':')[0];counts[k]=(counts[k]||0)+1}
 const signature=JSON.stringify([label,counts,Math.floor(used/300000)]);
 if(p.getProperty('shown52')===signature)return;
 let sh=book.getSheetByName(title);
 if(!sh){
  sh=book.insertSheet(title);
  sh.setColumnWidth(1,250);sh.setColumnWidth(2,345);
  sh.getRange('A1:B1').setBackground('#15334b').setFontColor('#ffffff').setFontWeight('bold');
  sh.getRange('A2:A10').setBackground('#e6f4f1').setFontWeight('bold');
  sh.setFrozenRows(1);
 }else if(sh.getRange('A1').getValue()!=='Instagram Bridge 5.2')return;
 sh.getRange('A1:B10').setValues([
  ['Instagram Bridge 5.2','Free service'],['Queue',label],['Pending',counts.PENDING||0],
  ['In progress',counts.PROCESSING||0],['Complete rows',counts.COMPLETE||0],['Partial rows',counts.PARTIAL||0],
  ['Retry or stopped rows',(counts.RETRY||0)+(counts.STOP||0)],
  ['Estimated trigger minutes used',Math.round(used/6000)/10],
  ['Estimated minutes left in budget',Math.max(0,Math.floor((BUDGET52-used)/60000))],
  ['Updated (UTC)',new Date().toISOString()]]);
 p.setProperty('shown52',signature);
}
function work51(){
 const start=Date.now(),lock=LockService.getScriptLock();if(!lock.tryLock(200))return;
 const p=PropertiesService.getScriptProperties(),clock=budget52_(p,start);
 try{
  // After reaching the reserve, avoid sheet and network calls until a bucket expires.
  if(clock.total>=BUDGET52&&p.getProperty('cool52'))return;
  const book=SpreadsheetApp.openById(BOOK),sh=book.getSheetByName('Instagram Extractor');
  const n=sh.getLastRow()-1;if(n<1)return;
  if(sh.getRange('A1').getValue()!=='Instagram URL'||sh.getRange('K1').getValue()!=='Job Token')throw Error('Restore original columns');
  const rows=sh.getRange(2,1,n,11).getDisplayValues(),time=new Date(start).toISOString();
  function display(label){dashboard52_(book,p,label,rows,clock.total+Date.now()-start)}
  if(clock.total>=BUDGET52){display('Waiting for runtime budget');p.setProperty('cool52','1');return}
  if(p.getProperty('cool52'))p.deleteProperty('cool52');
  if(p.getProperty('paused')){display('Paused - check STOP or service');return}
  let job=JSON.parse(p.getProperty('job52')||'null');
  function apply(out){
   if(out.box)save51_(p,out.box);
   const results=out.results||[],stopped=results.some(o=>o.status.startsWith('STOP:'));
   const lost=out.lost||out.failed;
   const attempts=lost?Number(p.getProperty('fail52')||0)+1:0;
   const end=out.done||lost||stopped;
   // Read again after the network call. Never write over an edited URL or a replaced claim.
   const fresh=sh.getRange(2,1,n,11).getDisplayValues();
   const writes=[];
   fresh.forEach((r,i)=>{
    rows[i]=r;
    if(r[8]!=='PROCESSING'||r[10]!==job.id)return;
    const link=link52_(r[0]),idx=link?job.urls.findIndex(u=>link52_(u).code===link.code):-1;
    if(idx>=0&&results[idx])writes.push([i,metrics52_(results[idx])]);
    else if(end||idx<0)writes.push([i,['','','','','','','','PENDING','','']]);
   });
   for(let i=0;i<writes.length;){
    const first=writes[i][0],vals=[];
    while(i<writes.length&&writes[i][0]===first+vals.length){
     const [k,v]=writes[i++];rows[k].splice(1,10,...v);vals.push(v);
    }
    sh.getRange(first+2,2,vals.length,10).setValues(vals);
   }
   SpreadsheetApp.flush();
   if(stopped||attempts>=3)p.setProperty('paused','1');
   if(end){
    p.setProperty('fail52',String(attempts));p.deleteProperty('job52');job=null;
   }else{
    job.seen=results.length;p.setProperty('job52',JSON.stringify(job));
   }
   return stopped||lost;
  }
  if(job){
   let out;
   try{out=request52_('/poll',{id:job.id,seen:job.seen})}
   catch(e){
    if(start-job.start<900000){display('Waiting for Render');return}
    out={lost:true};
   }
   if(!out.done&&start-job.start>900000)out.lost=true;
   const wait=apply(out);
   if(wait||job){display(p.getProperty('paused')?'Paused - check STOP or service':job?'Processing':'Recovering batch');return}
  }
  const links=new Map(),claims=[];
  for(let i=0;i<rows.length&&claims.length<100;i++){
   const r=rows[i];
   if(r[8]!=='PENDING'&&!(r[8]==='PROCESSING'&&start-Date.parse(r[9])>900000))continue;
   const link=link52_(r[0]);
   if(!link){sh.getRange(i+2,9).setValue('INVALID INSTAGRAM URL');r[8]='INVALID INSTAGRAM URL';continue}
   if(!links.has(link.code)&&links.size===LIMIT52)break;
   if(!links.has(link.code))links.set(link.code,link.url);
   claims.push(i);
  }
  if(!claims.length){display('Ready');return}
  const box=load51_(p);
  job={id:Utilities.getUuid(),urls:Array.from(links.values()),start,seen:0};
  p.setProperty('job52',JSON.stringify(job));

  for(let i=0;i<claims.length;){
   const first=claims[i],vals=[];
   while(i<claims.length&&claims[i]===first+vals.length){
    const k=claims[i++],v=['PROCESSING',time,job.id];rows[k].splice(8,3,...v);vals.push(v);
   }
   sh.getRange(first+2,9,vals.length,3).setValues(vals);
  }
  SpreadsheetApp.flush();
  let out;
  try{out=request52_('/batch',{id:job.id,urls:job.urls,box})}
  catch(e){display('Checking submission next minute');return}
  if(out.lost||out.done||out.results.length)apply(out);
  display(job?'Processing':'Checking queue');
 }finally{
  try{
   clock.usage[clock.hour]=(clock.usage[clock.hour]||0)+Date.now()-start+150;
   p.setProperty('usage52',JSON.stringify(clock.usage));
  }finally{lock.releaseLock()}
 }
}

