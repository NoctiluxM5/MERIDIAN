'use strict';
// One remembered browser per Windows user. Only the verifier goes to disk.
// HTTP on a trusted private subnet, same as the dashboard transport.
const fs=require('node:fs'),net=require('node:net');
const {randomBytes,createHash,timingSafeEqual}=require('node:crypto');
const lifetime=30*24*60*60;
const digest=s=>createHash('sha256').update(s).digest('hex');
function valid(value){return typeof value==='string'&&/^[\w-]{32}$/.test(value)}
function matches(d,s){
 return valid(s)&&typeof d==='string'&&/^[a-f0-9]{64}$/.test(d)&&
   timingSafeEqual(Buffer.from(d,'hex'),Buffer.from(digest(s),'hex'))
}
function cookie(header,port){
 const name='meridian_display_'+port+'=';
 return String(header||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name))?.slice(name.length)
}
function receipt(port,value,age){
 return 'meridian_display_'+port+'='+value+'; Path=/display; Max-Age='+age+'; HttpOnly; SameSite=Strict'
}
class RememberedDisplay {
 constructor(file,clock=Date.now){
  this.file=file;this.clock=clock;
  if(!file)return;
  try{
   const row=JSON.parse(fs.readFileSync(file,'utf8'));
   if(row?.version===1&&typeof row.verifier==='string'&&/^[a-f0-9]{64}$/.test(row.verifier)&&
      net.isIPv4(row.address)&&Number.isInteger(row.port)&&row.port>0&&row.port<=65535&&
      typeof row.adapter==='string'&&Number.isSafeInteger(row.until))this.record=row
  }catch{} // No file or incomplete content must never grant access.
 }
 get saved(){return this.record?.until>this.clock()?this.record:null}
 accepts(header,host){
  const row=this.saved;
  return !!row&&row.address===host.net.address&&row.port===host.port&&
    row.adapter===(host.net.name||'')&&matches(row.verifier,cookie(header,host.port))
 }
 forget(){
  this.proposal=null;
  if(this.record&&this.file){
   try{fs.unlinkSync(this.file)}catch(e){if(e.code!=='ENOENT')return false}
  }
  this.record=null;
  return true
 }
 remember(host,header){
  const p=this.proposal;
  if(!p||p.peer!==host.peer||p.until<=this.clock()||!matches(p.verifier,cookie(header,host.port)))return false;
  const row={version:1,adapter:host.net.name||'',address:host.net.address,port:host.port,
    verifier:p.verifier,until:this.clock()+lifetime*1000};
  const tmp=this.file+'.tmp';
  try{
   fs.writeFileSync(tmp,JSON.stringify(row),{mode:0o600});
   fs.renameSync(tmp,this.file)
  }catch{try{fs.unlinkSync(tmp)}catch{}return false}
  this.record=row;this.proposal=null;return true
 }
 // One socket-specific permit, sent only after authentication, authorizes
 // local cookie management. A blocked cookie cannot silently enable auto-login.
 handle(host,req,res){
  const reply=(status,cookieValue)=>{
   res.writeHead(status,{'Cache-Control':'no-store',Connection:'close',
    ...(cookieValue?{'Set-Cookie':cookieValue}:{})});res.end()
  };
  if(!this.file||!host.active||!host.accept(req,'POST')||req.headers.origin!==host.origin||
    req.headers['transfer-encoding']||Number(req.headers['content-length']||0)!==0||
    !valid(host.permit)||!matches(digest(host.permit),req.headers['x-meridian-link']))return reply(403);
  if(req.url==='/display/remember'){
   if(this.saved)return reply(409);
   const value=randomBytes(24).toString('base64url');
   this.proposal={peer:host.peer,verifier:digest(value),until:this.clock()+15000};
   return reply(204,receipt(host.port,value,lifetime))
  }
  if(req.url==='/display/confirm'){
   if(!this.remember(host,req.headers.cookie))return reply(409,receipt(host.port,'',0));
   host.change('trust');return reply(204)
  }
  if(req.url==='/display/forget'){
   if(!this.forget())return reply(503);
   host.change('trust');return reply(204,receipt(host.port,'',0))
  }
  reply(404)
 }
}
module.exports={RememberedDisplay};
