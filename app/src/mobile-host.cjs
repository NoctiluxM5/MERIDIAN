'use strict';
const http=require('node:http'),fs=require('node:fs'),net=require('node:net'),os=require('node:os'),path=require('node:path');
const {randomBytes,randomInt,timingSafeEqual}=require('node:crypto');
const {WebSocketServer,WebSocket}=require('ws');
const QRCode=require('qrcode-terminal/vendor/QRCode');
const {RememberedDisplay}=require('./remembered-display.cjs');
const {gauges,hardware}=require('./mobile-model.cjs');
const dir=path.join(__dirname,'renderer');
const allowed=new Map([['/','mobile.html'],['/mobile.js','mobile.js'],['/mobile-pair.js','mobile-pair.js'],['/pair-numerals.js','pair-numerals.js'],['/screen-awake.js','screen-awake.js'],['/screen-layout.js','screen-layout.js'],['/mobile.css','mobile.css'],['/v5/mobile-view.js','v5/mobile-view.js']]);
const scripts=mode=>[...fs.readFileSync(path.join(dir,mode+'.html'),'utf8').matchAll(/<script src="(v5\/[A-Za-z0-9_-]+\.js)"/g)].map(m=>m[1]);
const lists={live:scripts('index'),demo:scripts('demo')};
for(const f of lists.demo)if(f!=='v5/player.js')allowed.set('/'+f,f);
allowed.set("/v5/mobile-player.js","v5/mobile-player.js");
for(const f of fs.readdirSync(path.join(dir,'fonts')))if(/^[\w-]+\.ttf$/.test(f))allowed.set('/fonts/'+f,'fonts/'+f);
const mime={'.css':'text/css','.html':'text/html','.js':'text/javascript','.ttf':'font/ttf'};
const private4=a=>net.isIPv4(a)&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a);
const num=a=>a.split('.').reduce((s,v)=>(s<<8)|Number(v),0);
function networks(get=os.networkInterfaces){
 const list=[];
 try{
  for(const [name,rows] of Object.entries(get()))for(const row of rows||[]){
   const {address,netmask,internal}=row;
   if(internal||!private4(address)||!net.isIPv4(netmask)||!num(netmask))continue;
   // Linux: physical cards first, VPN and container links last.
   const score=/^(wg|wt|tun|tap|ppp|zt|nb-|docker|podman|cni|veth|virbr|lxc|br-)/.test(name)?9:/^(en[opsx]|eth|wl)[a-z0-9]*$/.test(name)?0:/(vpn|vmware|hyper-v|vbox|virtual|tun|tailscale|vethernet|zerotier|wsl|虚拟)/i.test(name)?9:/wi.?fi|ethernet|wlan|以太网|无线/i.test(name)?0:1;
   list.push({name,address,netmask,score})
  }
 }catch{}
 return list.sort((a,b)=>a.score-b.score)
}
const token=()=>randomBytes(24).toString('base64url');
function match(a,b){
 return typeof a==='string'&&typeof b==='string'&&/^[\w-]{32}$/.test(a)&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
}
const PAIR_MS=120000,IDLE_MS=12*60*60*1000;
class MobileHost{
 constructor({change=()=>{},state=()=>({}),clock=Date.now,remembered=new RememberedDisplay(null,clock)}={}){
  this.trust=remembered;
  this.change=change;this.state=state;this.clock=clock;this.session=null;this.peer=null;this.port=0;this.idle=true;
  if(gauges)this.gauges=gauges();
  this.pending=new Set();this.clients=new Set();this.generation=0
 }
 get remembered(){return !!this.trust.saved}
 get active(){return !!this.peer&&this.peer.readyState===WebSocket.OPEN}
 get listening(){return !!this.server?.listening}
 get origin(){return this.listening?'http://'+this.net.address+':'+this.port:''}
 ticket(){
  return this.pin&&this.pin.until>this.clock()?this.pin:null
 }
 invite(){
  if(!this.listening)return null;
  const key=token(),url=this.origin+'/#pair='+key;
  const q=new QRCode(-1,0);q.addData(url);q.make();
  // The QR is independent of the six digits. Both consume the same invitation.
  let digits;
  do{digits=String(randomInt(1000000)).padStart(6,'0')}while(digits===this.pin?.digits);
  this.pin={key,url,digits,tries:5,until:this.clock()+PAIR_MS,modules:q.modules};
  return this.pin
 }
 forget(){
  if(!this.trust.forget())return false;
  this.revoke();return true
 }
 revoke(){
  this.pin=null;this.session=null;
  this.kick(4003);
 }
 kick(code){
  const peer=this.peer;this.permit=null;this.trust.proposal=null;
  this.peer=null;this.idle=true;clearInterval(this.pulse);
  if(peer){peer.close(code);const task=setTimeout(()=>peer.terminate(),300);task.unref();peer.once('close',()=>clearTimeout(task))}
 }
 async open(row,port=42880){
  this.stop();
  if(!row||!(private4(row.address)||row.address==='127.0.0.1')||!net.isIPv4(row.netmask)||!num(row.netmask))throw Error('NO_LAN');
  this.net=row;
  const seq=this.generation;
  const server=this.server=http.createServer({maxHeaderSize:8192,headersTimeout:6000,requestTimeout:8000,keepAliveTimeout:4000},(req,res)=>this.serve(req,res));
  const hub=this.hub=new WebSocketServer({noServer:true,clientTracking:true,perMessageDeflate:false,maxPayload:512});
  server.maxConnections=40;
  server.on('connection',socket=>{
   this.clients.add(socket);socket.once('close',()=>this.clients.delete(socket));
   if(!this.local(socket.remoteAddress))socket.destroy()
  });
  server.on('upgrade',(req,socket,head)=>{
   if(this.server!==server||!this.accept(req)||req.url!=='/display'||req.headers.origin!==this.origin||
      req.headers['sec-websocket-protocol']||this.pending.size>=6){socket.destroy();return}
   hub.handleUpgrade(req,socket,head,ws=>this.attach(ws,req.headers.cookie))
  });
  const bind=n=>new Promise((ok,bad)=>{
    const clear=()=>{server.off('error',fail);server.off('listening',done);server.off('close',stopped)};
    const stopped=()=>{clear();bad(Error('STOPPED'))};
    const done=()=>{clear();ok()};
    const fail=e=>{clear();bad(e)};
    server.once('close',stopped);server.once('error',fail);server.once('listening',done);
    server.listen({host:row.address,port:n,exclusive:true})
  });
  try{
   try{await bind(port)}catch(err){
    if(seq!==this.generation||!port||!['EADDRINUSE','EACCES'].includes(err.code))throw err;
    await bind(0)
   }
   if(this.server!==server||seq!==this.generation){server.close();return false}
   this.port=server.address().port;
   server.on('error',()=>{if(this.server===server){this.stop();this.change('error')}});return true
  }catch(err){
   if(seq!==this.generation){if(server.listening)server.close();return false}
   this.stop();throw err
  }
 }
 local(ip){
  const {address,netmask}=this.net;
  return !!ip&&net.isIPv4(ip)&&(private4(ip)||ip===address)&&((num(ip)^num(address))&num(netmask))===0
 }
 accept(req,method='GET'){
  return req.method===method&&req.headers.host===this.origin.slice(7)&&this.local(req.socket.remoteAddress)&&
   (!req.headers.origin||req.headers.origin===this.origin)
 }
 serve(req,res){
  if(req.method==='POST'&&this.listening&&['/display/remember','/display/confirm','/display/forget'].includes(req.url)){
   this.trust.handle(this,req,res);return
  }
  const asset=allowed.get(req.url);
  if(!asset||!this.listening||!this.accept(req)){res.writeHead(404,{Connection:'close'});res.end();return}
  if(asset==='v5/feed.js'&&!this.state().demo){res.writeHead(404);res.end();return}
  const data=fs.createReadStream(path.join(dir,asset));
  res.on('close',()=>data.destroy());
  data.on('error',()=>{if(!res.headersSent)res.writeHead(404);res.end()});
  data.on('open',()=>{
   res.writeHead(200,{'Content-Type':mime[path.extname(asset)],'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer','Cache-Control':asset.endsWith('.ttf')?'private, max-age=3600':'no-store',
    'Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'DENY',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy':"default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self'; font-src 'self'; media-src blob:; connect-src 'self' ws://"+this.net.address+":"+this.port});
   data.pipe(res)
  })
 }
 attach(ws,cookie){
  const g=this.generation;
  this.pending.add(ws);const timeout=setTimeout(()=>ws.terminate(),4700);timeout.unref();
  const settled=()=>{clearTimeout(timeout);this.pending.delete(ws)};
  ws.on('error',()=>ws.terminate());
  ws.once('close',()=>{
   settled();
   if(this.peer===ws){this.peer=null;this.permit=null;this.trust.proposal=null;this.idle=true;clearInterval(this.pulse);if(this.session)this.session.until=this.clock()+IDLE_MS;this.change('idle')}
  });
  ws.once('message',(data,binary)=>{
   settled();
   if(binary||this.generation!==g||ws.readyState!==WebSocket.OPEN){ws.terminate();return}
   let auth;try{auth=JSON.parse(data.toString())}catch{}
   const ticket=this.ticket(),manual=Object.hasOwn(auth||{},'digits');
   const scanned=Object.hasOwn(auth||{},'pair');
   if(manual){
    if(!ticket){ws.close(4408);return}
    if(!ticket.tries){ws.close(4429);return}
    if(typeof auth.digits!=='string'||!/^[0-9]{6}$/.test(auth.digits)||
       !timingSafeEqual(Buffer.from(auth.digits),Buffer.from(ticket.digits))){
     ticket.tries--;
     if(!ticket.tries)this.change('locked');
     ws.close(ticket.tries?4401:4429);return
    }
   }
   if(scanned&&!match(auth.pair,ticket?.key)){ws.close(4408);return}
   const fresh=scanned||manual;
   if(fresh){
    // A replacement remains provisional until a valid code is actually used.
    if(!this.forget()){ws.close(4503);return}
    this.session={key:token(),until:Infinity}
   }else if(this.session&&this.session.until>this.clock()&&match(auth?.resume,this.session.key)){
    this.kick(4001);this.session.until=Infinity
   }else if(auth?.saved===true&&this.trust.accepts(cookie,this)){
    this.kick(4001);this.session={key:token(),until:Infinity}
   }else{ws.close(4003);return}
   this.permit=token();
   this.peer=ws;this.idle=true;
   let pong=true,stamp=0;
   ws.on('pong',()=>{pong=true});
   ws.on('message',(msg,isBin)=>{
    if(isBin||this.peer!==ws)return;
    const value=msg.toString();
    if(value==='leave'){
     if(!this.trust.forget()){this.send('forgetFailed',true);return}
     this.session=null;this.kick(4003);this.change('leave');return
    }
    if(value!=='clock'&&value!=='flight'){ws.close(1008);return}
    if(this.idle!==(value==='clock')){
     this.idle=value==='clock';this.change('scene')
    }
   });
   const pulse=this.pulse=setInterval(()=>{
    if(this.peer!==ws){clearInterval(pulse);return}
    if(!pong){ws.terminate();return}
    pong=false;ws.ping();this.send('beat',++stamp);
   },4000);pulse.unref();
   const {demo,steady,highlights,tour,fleet,horizon,kind,review,suite,pin,study}=this.state();
   const code=lists[demo?'demo':'live'].slice();code.splice(-1,1,'v5/mobile-view.js','v5/mobile-player.js');
   this.send('hello',{key:this.session.key,permit:this.permit,remembered:this.remembered,demo,steady,highlights,tour,fleet,horizon,kind,code,suite,pin,study,review:demo?review:undefined});
   this.change(fresh?'paired':'resumed')
  })
 }
 send(type,value){
  const p=this.peer;
  if(!p||p.readyState!==WebSocket.OPEN)return;
  if(p.bufferedAmount>65536){p.terminate();return}
  p.send(JSON.stringify([type,value]))
 }
 frame(m){if(this.active&&!this.state().demo)this.send('telemetry',this.gauges(m))} // @flight-only
 sample(s){if(this.active&&this.idle)this.send('hardware',hardware(s))}
 stop(){
  this.generation++;
  if(this.active)this.send('disabled',true);
  this.revoke();this.port=0;
  const server=this.server,hub=this.hub;this.server=null;this.hub=null;
  if(server){server.close();server.closeAllConnections?.()}
  if(hub){for(const ws of hub.clients)if(ws.readyState!==WebSocket.CLOSING)ws.terminate();hub.close()}
  for(const s of this.clients){
   if(s.writableLength>0){s.end();const task=setTimeout(()=>s.destroy(),300);task.unref();s.once('close',()=>clearTimeout(task))}
   else s.destroy()
  }
  this.clients.clear();this.pending.clear();
 }
}
module.exports={MobileHost,networks,private4};
