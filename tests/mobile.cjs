'use strict';
// Socket tests run only on ephemeral loopback ports with synthetic data.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events'),path=require('node:path'),http=require('node:http');
const root=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const load=require('node:module').createRequire(path.join(root,'package.json'));
const {MobileHost,networks}=load('./src/mobile-host.cjs');
const {gauges,hardware}=load('./src/mobile-model.cjs');
const WS=load('ws');
const local={address:'127.0.0.1',netmask:'255.0.0.0'};
function suite(title,fn){
 test(title,{timeout:8000},async t=>{
  const s={demo:false,kind:'connected',tour:false},events=[];
  let now=1000;
  const h=new MobileHost({clock:()=>now,state:()=>s,change:v=>events.push(v)});
  t.after(()=>h.stop());await h.open(local,0);
  await fn(h,s,ms=>{now+=ms},events)
 })
}
function read(h,path,headers={}){
 return new Promise((ok,bad)=>http.get(h.origin+path,{headers,agent:false},r=>{
  const parts=[];r.on('data',v=>parts.push(v));r.on('end',()=>ok({code:r.statusCode,headers:r.headers,body:Buffer.concat(parts)}))
 }).on('error',bad))
}
const wire=(h,origin=h.origin)=>new WS(h.origin.replace('http:','ws:')+'/display',{origin});
async function login(h,obj,denied=false){
 const w=wire(h);
 await once(w,'open');const event=once(w,denied?'close':'message');
 w.send(JSON.stringify(obj));const [value]=await event;
 if(denied){assert.equal(value,denied===true?(obj.pair?4408:4003):denied);return}
 const [topic,state]=JSON.parse(value);
 assert.equal(topic,'hello');assert.equal(h.active,true);
 return [w,state]
}
suite('manual pairing and QR consume the same two-minute invitation',async(h,s,tick)=>{
 const invite=h.invite();
 assert.match(invite.digits,/^[0-9]{6}$/);
 const [peer]=await login(h,{digits:invite.digits});
 await login(h,{pair:invite.key},4408);
 assert.ok(h.active);
 peer.terminate();
 const next=h.invite();
 tick(120000);
 await login(h,{digits:next.digits},4408)
});
test('network choice excludes public, link-local and loopback, real NIC before virtual',()=>{
 const addr=x=>({address:x,netmask:'255.255.255.0'});
 const picks=networks(()=>({Virtual:[addr('10.0.0.7')],Ethernet:[addr('192.168.8.6')],Bad:['127.0.0.1','172.32.0.1','192.0.2.1','169.254.0.12','::1'].map(addr)}));
 assert.deepEqual(picks.map(p=>p.name),['Ethernet','Virtual']);
 const linux=networks(()=>Object.fromEntries(['wt0','docker0','br0','enp8s0','tun0','wlan0'].map((n,i)=>[n,[addr('10.0.'+i+'.2')]])));
 assert.deepEqual(linux.map(p=>p.name),['enp8s0','wlan0','br0','wt0','docker0','tun0']);
 const h=new MobileHost();h.net=picks[0];assert.ok(h.local('192.168.8.97'));assert.ok(!h.local('192.168.9.97'))
});
suite('allowlist, live/demo separation and same-origin checks',async(h,s)=>{
 const page=await read(h,'/');assert.equal(page.code,200);
 assert.match(page.headers['content-security-policy'],/media-src blob:;/);
 for(const asset of ['screen-layout.js','screen-awake.js']){
  assert.ok(page.body.toString().includes('src="'+asset+'"'));
  assert.equal((await read(h,'/'+asset)).code,200)
 }
 for(const url of ['/src/main.cjs','/telemetry-auth.bin','/pair.html','/v5/feed.js','/settings.html','/fonts/../../main.cjs'])assert.equal((await read(h,url)).code,404);
 for(const headers of [{Origin:'http://example.invalid'},{Host:'example.invalid'}])assert.equal((await read(h,'/',headers)).code,404);
 const ws=wire(h,'http://example.invalid');ws.on('error',()=>{});await new Promise(ok=>ws.on('close',ok));assert.equal(h.active,false);
 const [peer,res]=await login(h,{pair:h.invite().key});assert.ok(!res.code.includes('v5/feed.js'));
 assert.equal(res.code.at(-1),'v5/mobile-player.js');assert.equal(res.code.at(-2),'v5/mobile-view.js');
 for(const f of res.code)assert.equal((await read(h,'/'+f)).code,200,f);
 s.demo=true;assert.equal((await read(h,'/v5/feed.js')).code,200);peer.terminate()
});
suite('two-minute one-shot invitation, authenticated resume, device replacement, idle expiry',async(h,s,tick)=>{
 const first=h.invite();assert.ok(first.modules.length>20);assert.equal(new URL(first.url).search,'');
 assert.equal(new URL(first.url).hash,'#pair='+first.key);
 tick(120000);await login(h,{pair:first.key},true);assert.ok(!h.active);
 const next=h.invite(),token=h.invite().key;await login(h,{pair:next.key},true);
 const [p,a]=await login(h,{pair:token});assert.notEqual(a.key,token);
 await login(h,{pair:token},true);assert.ok(h.active);
 const closed=once(p,'close'),[r]=await login(h,{resume:a.key});assert.equal((await closed)[0],4001);
 const switchPeer=once(r,'close'),[w,b]=await login(h,{pair:h.invite().key});
 assert.equal((await switchPeer)[0],4003);await login(h,{resume:a.key},true);
 // The server arms its idle deadline on close, potentially after the client
 // has finished. Observe both endpoints before jumping the injected clock.
 const closedBoth=Promise.all([once(w,'close'),once(h.peer,'close')]);
 w.close();await closedBoth;
 assert.equal(h.active,false);assert.equal(h.peer,null);
 assert.equal(h.session.until,h.clock()+43200000);
 tick(43200001);await login(h,{resume:b.key},true)
});
suite('mobile protocol is read-only, local sensors only on standby, stop frees the port',async(h,s,tick,events)=>{
 const [w]=await login(h,{pair:h.invite().key});
 let r=once(w,'message');h.sample({cpuLoadPct:43,cpuName:'never'});assert.deepEqual(JSON.parse((await r)[0]),['hardware',{cpuLoadPct:43}]);
 w.send('flight');
 for(let i=0;i<20&&h.idle;i++)await new Promise(ok=>setTimeout(ok,5));
 assert.equal(h.idle,false);assert.deepEqual(events,['paired','scene']);
 r=once(w,'message');h.sample({cpuLoadPct:21});h.frame({frameSeq:'17',defense:{faces:[1,2,3,4]}});
 const [name,msg]=JSON.parse((await r)[0]);assert.equal(name,'telemetry');assert.equal(msg.frameSeq,'17');
 const closed=once(w,'close');w.send('trigger');assert.equal((await closed)[0],1008);
 const server=h.server;h.stop();assert.equal(server.listening,false);assert.equal(h.active,false);
 assert.equal(h.listening,false);assert.equal(h.clients.size,0);assert.equal(h.session,null)
});
suite('busy default port uses an ephemeral local port, rapid stop is safe',async h=>{
 const b=new MobileHost();
 try{
  await b.open(local,h.port);assert.ok(b.port>0&&b.port!==h.port);b.stop();
  const task=b.open(local,0);b.stop();await task;assert.equal(b.listening,false)
 }finally{b.stop()}
});
test('telemetry allowlist rejects credentials, local files and original contract identifiers',()=>{
 const redact=gauges(),secret='REDACT_THIS',a={password:secret,profile:secret,raw:secret,context:{lamps:{prox:'MINOR_ON',private:secret}},
 contract:{id:secret,objective:'Return to hangar'},flight:{heading:0,private:secret},defense:{faces:[40,null,30,90]},location:{hierarchy:[secret,'MICROTECH']}};
 a.weapons={list:[{powered:true,ready:false,preset:true,private:secret}]};
 const m=redact(a);assert.deepEqual(m.weapons.list,[{powered:true,ready:false,preset:true}]);assert.ok(!JSON.stringify(m).includes(secret));assert.equal(m.flight.heading,0);assert.deepEqual(m.defense.faces,[]);
 assert.equal(m.contract.id,redact(a).contract.id);assert.notEqual(m.contract.id,redact({contract:{id:'changed'}}).contract.id);
 assert.deepEqual(hardware({cpuName:secret,filename:secret,mem:0}),{mem:0})
})

suite('explicit sign-out invalidates resume, output off sends shutdown before closing',async h=>{
 const [w,hello]=await login(h,{pair:h.invite().key});
 const ending=once(w,'close');w.send('leave');await ending;assert.ok(!h.active&&!h.session);
 await login(h,{resume:hello.key},true);
 const [p]=await login(h,{pair:h.invite().key});
 const goodbye=once(p,'message');h.stop();assert.deepEqual(JSON.parse((await goodbye)[0]),['disabled',true]);assert.ok(!h.listening)
});
