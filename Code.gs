const TAB = 'Instagram Extractor';
const HEADERS = ['Instagram URL','Account ID','Account Name','Published Date (UTC)','Content Type','Total Plays (exact)','Total Likes','Total Comments','Status','Extracted At (UTC)','Job Token'];
function setupInstagramExtractor() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  props.setProperty('SHEET_ID', ss.getId());
  if (!props.getProperty('BRIDGE_SECRET')) props.setProperty('BRIDGE_SECRET', Utilities.getUuid()+Utilities.getUuid());
  let sh = ss.getSheetByName(TAB);
  if (!sh) sh = ss.insertSheet(TAB);
  if (sh.getLastRow() && !['Reel URL',HEADERS[0]].includes(sh.getRange('A1').getValue())) throw new Error('Existing tab has different headers. Rename it first.');
  sh.getRange(1,1,1,HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#a6192e').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  sh.getRange('B:B').setNumberFormat('@');
  sh.getRange('D:D').setNumberFormat('@');
  sh.getRange('F:H').setNumberFormat('0');
  sh.getRange('J:J').setNumberFormat('@');
  sh.setColumnWidth(1,340); sh.setColumnWidth(9,290); sh.setColumnWidth(4,200); sh.setColumnWidth(10,200);
  sh.hideColumns(11);
  SpreadsheetApp.getUi().alert('Use this existing bridge secret in the V5 host. Keep it private:\n\n'+props.getProperty('BRIDGE_SECRET'));
}
function validInstagram_(s) {return /^https:\/\/(?:www\.)?instagram\.com\/(?:[A-Za-z0-9_.]+\/)?(?:reel|p)\/[A-Za-z0-9_-]+\/?(?:[?#].*)?$/.test(s);}
function onEdit(e) {
  if (!e || e.range.getSheet().getName()!==TAB || e.range.getColumn()!==1) return;
  const sh=e.range.getSheet(), start=Math.max(2,e.range.getRow()), end=e.range.getLastRow();
  if(end<start) return;
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const urls=sh.getRange(start,1,end-start+1,1).getDisplayValues();
    sh.getRange(start,2,urls.length,10).setValues(urls.map(([u])=>['','','','','','','',u.trim()?(validInstagram_(u.trim())?'PENDING':'INVALID INSTAGRAM URL'):'','','']));
  } finally {lock.releaseLock();}
}
function json_(obj) {return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);}
function doPost(e) {
  try {
    const req=JSON.parse(e.postData.contents);
    const props=PropertiesService.getScriptProperties();
    const secret=props.getProperty('BRIDGE_SECRET');
    if(!secret || req.secret!==secret) return json_({ok:false,error:'Unauthorized'});
    const sh=SpreadsheetApp.openById(props.getProperty('SHEET_ID')).getSheetByName(TAB);
    const lock=LockService.getScriptLock(); lock.waitLock(10000);
    try {
      if(req.action==='claim') {
        const n=sh.getLastRow(); if(n<2) return json_({ok:true,job:null});
        const rows=sh.getRange(2,1,n-1,11).getDisplayValues();
        for(let i=0;i<rows.length;i++) {
          const [url,,,,,,,,status,when]=rows[i];
          const stale=status==='PROCESSING' && Number.isFinite(Date.parse(when)) && Date.now()-Date.parse(when)>15*60*1000;
          if((status==='PENDING'||stale)&&validInstagram_(url.trim())) {
            const token=Utilities.getUuid();
            sh.getRange(i+2,9,1,3).setValues([['PROCESSING',new Date().toISOString(),token]]);
            SpreadsheetApp.flush();
            return json_({ok:true,job:{row:i+2,url:url.trim(),token}});
          }
        }
        return json_({ok:true,job:null});
      }
      if(req.action==='complete') {
        const row=Number(req.row);
        if(!Number.isInteger(row)||row<2||row>sh.getLastRow()) return json_({ok:false,error:'Invalid row'});
        const current=sh.getRange(row,1,1,11).getDisplayValues()[0];
        if(current[0].trim()!==req.url||current[10]!==req.token||current[8]!=='PROCESSING') return json_({ok:false,error:'Row changed; discarded old result'});
        const d=req.data||{};
        const str=(v)=>typeof v==='string'&&!/^[=+@-]/.test(v)?v.slice(0,300):'';
        const num=(v)=>Number.isSafeInteger(v)&&v>=0?v:'';
        const allowedTypes=['Reel','Photo Post','Video Post','Carousel Post','Post'];
        const isReel=/\/reel\/[A-Za-z0-9_-]+\/?$/.test(req.url.split(/[?#]/)[0]);
        const type=isReel?'Reel':(allowedTypes.includes(d.content_type)?d.content_type:'Post');
        const plays=['Photo Post','Carousel Post'].includes(type)?'N/A':num(d.plays);
        sh.getRange(row,2,1,10).setValues([[str(d.account_id),str(d.account_name),str(d.published_date),type,plays,num(d.likes),num(d.comments),str(req.status)||'PARTIAL',new Date().toISOString(),'']]);
        return json_({ok:true});
      }
      return json_({ok:false,error:'Unknown action'});
    } finally {lock.releaseLock();}
  } catch(err) {return json_({ok:false,error:String(err.message||err)});}
}
