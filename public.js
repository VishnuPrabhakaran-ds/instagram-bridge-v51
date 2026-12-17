const P=require('./parser'),{result}=require('./host');
function metadata(html,code,data){
 const url=html.match(/<meta\s+property="og:url"\s+content="([^"]+)"/i)?.[1];
 if(!url)return;
 let p;try{p=P.parseURL(url)}catch{return}
 if(p.code!==code)return;
 if(p.owner&&!data.account_name)data.account_name=p.owner;
 if(p.route==='reel')data.content_type='Reel';
}
async function check(){
 const url='https://www.instagram.com/p/DgOX_ajsBu4/',p=P.parseURL(url);
 const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const html=await r.text(),data={content_type:'Post'};
 for(const m of html.matchAll(/<script[^>]*application\/json[^>]*>([\s\S]*?)<\/script>/gi))P.capture(m[1],p.code,data);
 metadata(html,p.code,data);
 console.log(JSON.stringify({url,at:new Date().toISOString(),mode:'public HTML only',...result(data)},null,2));
}
module.exports=metadata;
if(require.main===module)check().catch(e=>{console.error(e.message);process.exitCode=1});
