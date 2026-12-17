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
function resume51(){PropertiesService.getScriptProperties().deleteProperty('paused')}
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
function work51(){
 const lock=LockService.getScriptLock();if(!lock.tryLock(200))return;
 try{
  const p=PropertiesService.getScriptProperties();if(p.getProperty('paused'))return;
  const sh=tab51_(),n=sh.getLastRow()-1;if(n<1)return;
  if(sh.getRange('A1').getValue()!=='Instagram URL'||sh.getRange('K1').getValue()!=='Job Token')throw Error('Restore original columns');
  const rows=sh.getRange(2,1,n,11).getDisplayValues();
  const i=rows.findIndex(r=>r[8]==='PENDING'||(r[8]==='PROCESSING'&&Date.now()-Date.parse(r[9])>900000));
  if(i<0)return;
  const row=i+2,url=rows[i][0].trim(),token=Utilities.getUuid();
  if(!/^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(?:reel|p)\/[\w-]{1,40}\/?(?:[?#].*)?$/.test(url)){
   sh.getRange(row,9).setValue('INVALID INSTAGRAM URL');return;
  }
  const box=load51_(p);
  sh.getRange(row,9,1,3).setValues([['PROCESSING',new Date().toISOString(),token]]);
  SpreadsheetApp.flush();
  let out;
  try{
   const response=UrlFetchApp.fetch(BASE+'/job',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+WAKE},payload:JSON.stringify({url:url.split(/[?#]/)[0],box}),muteHttpExceptions:true,followRedirects:false});
   if(response.getResponseCode()!==200)throw Error('HTTP '+response.getResponseCode());
   out=JSON.parse(response.getContentText());
   if(!out.data||!out.status)throw Error('Invalid response');
   if(out.box)save51_(p,out.box);

   if(out.status.startsWith('STOP:'))p.setProperty('paused','1');
  }catch(e){
   const id='retry'+row,tries=Number(p.getProperty(id)||0)+1;
   if(tries<3)p.setProperty(id,String(tries));else p.deleteProperty(id);
   out={status:tries<3?'PENDING':'RETRY: check Render service or settings',data:{}};
  }
  const r=sh.getRange(row,1,1,11).getDisplayValues()[0];
  if(r[0].trim()!==url||r[8]!=='PROCESSING'||r[10]!==token)return;
  if(out.status!=='PENDING')p.deleteProperty('retry'+row);
  const d=out.data,text=x=>typeof x==='string'&&!/^[=+@-]/.test(x)?x.slice(0,250):'';
  const count=x=>Number.isSafeInteger(x)&&x>=0&&x<1e15?x:'';
  const plays=['Photo Post','Carousel Post'].includes(d.content_type)?'N/A':count(d.plays);
  sh.getRange(row,2,1,10).setValues([[text(d.account_id),text(d.account_name),text(d.published_date),text(d.content_type),plays,count(d.likes),count(d.comments),text(out.status),out.status==='PENDING'?'':new Date().toISOString(),'']]);
 }finally{lock.releaseLock()}
}
