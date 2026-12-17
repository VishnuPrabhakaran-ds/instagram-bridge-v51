// Run inside the built Docker image. No Google account, session or sheet write.
const {run}=require('./server');
const url='https://www.instagram.com/p/DgOX_ajsBu4/';
run({url},'').then(({data,status})=>console.log(JSON.stringify({url,at:new Date().toISOString(),data,status},null,2))).catch(e=>{console.error(e.name,e.message);process.exitCode=1});
