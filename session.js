'use strict';
const crypto=require('node:crypto'),z=require('node:zlib');
function cipher(key,iv,read){
 if(!/^[0-9a-f]{64}$/i.test(key))throw Error('Invalid key');
 const c=crypto[read?'createDecipheriv':'createCipheriv']('aes-256-gcm',Buffer.from(key,'hex'),iv);
 c.setAAD(Buffer.from('ig-bridge-v5.1'));return c;
}
function seal(state,key){
 const iv=crypto.randomBytes(12),c=cipher(key,iv,false);
 const minimal={cookies:state.cookies.filter(x=>['instagram.com','.instagram.com','www.instagram.com','.www.instagram.com'].includes(x.domain)),origins:state.origins.filter(x=>x.origin==='https://www.instagram.com')};
 const body=Buffer.concat([c.update(z.gzipSync(JSON.stringify(minimal))),c.final()]);
 const out=Buffer.concat([iv,c.getAuthTag(),body]).toString('base64');
 if(out.length>180000)throw Error('State too large');return out;
}
function open(text,key){
 const b=Buffer.from(text,'base64'),c=cipher(key,b.subarray(0,12),true);
 c.setAuthTag(b.subarray(12,28));
 return JSON.parse(z.gunzipSync(Buffer.concat([c.update(b.subarray(28)),c.final()]),{maxOutputLength:8000000}));
}
module.exports={seal,open};
