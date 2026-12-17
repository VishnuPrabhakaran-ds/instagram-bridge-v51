'use strict';
// Run locally only. Uses a fresh Playwright context, never an existing profile.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const rl=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout});
const key=()=>require('node:crypto').randomBytes(32).toString('hex');
async function setup(){
 const dir=fs.mkdtempSync(path.join(process.env.LOCALAPPDATA||os.tmpdir(),'Bridge51-private-'));
 const secret=key(),wake=key();
 const save=(name,v)=>fs.writeFileSync(path.join(dir,name),v,{mode:0o600});
 save('render.env','STATE_KEY='+secret+'\nWAKE_KEY='+wake+'\n');
 console.log('Private folder:',dir);
 console.log('Set both keys from render.env in your own Free Render service. Never commit this folder.');
 const base=(await rl.question('Your Render URL (https://NAME.onrender.com): ')).trim().replace(/\/$/,'');
 if(!/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(base))throw Error('Invalid Render URL');
 let box='';
 const consent=await rl.question('Use a dedicated Instagram session? This grants your Render service access to that account. Type YES or press Enter for public only. ');
 if(consent==='YES'){
  const browser=await require('playwright-core').chromium.launch({headless:false,channel:process.platform==='win32'?'msedge':'chrome'});
  try{
   const ctx=await browser.newContext(),page=await ctx.newPage();
   await page.goto('https://www.instagram.com/',{waitUntil:'domcontentloaded'});
   await rl.question('Sign in directly on Instagram, finish verification and press Enter when your feed is visible. ');
   if(new URL(page.url()).origin!=='https://www.instagram.com')throw Error('Return to Instagram and try again');
   const state=await ctx.storageState();
   if(!state.cookies.some(c=>c.name==='sessionid'&&c.value&&['.instagram.com','www.instagram.com','instagram.com'].includes(c.domain)))throw Error('Sign-in incomplete');
   box=require('./session').seal(state,secret);
  }finally{await browser.close()}
 }
 const code=fs.readFileSync(path.join(__dirname,'Private.gs'),'utf8').replace('__WAKE__',wake).replace('__RENDER__',base).replace('__SEALED__',box);
 save('Owner.gs',code);console.log('Copy Owner.gs into a new PRIVATE standalone Apps Script project. Run install51 once.');
}
setup().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>rl.close());
