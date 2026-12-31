'use strict';
// Local regression suite. Never open a real game profile or connect to a live game.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const load=require('node:module').createRequire(path.join(app,'package.json'));
const {LiveService,buildLiveModel}=load('./src/telemetry/live-service.cjs');
const {withContext}=load('./src/telemetry/context.cjs');
const {pick,physical}=load('./src/displays.cjs');
const root=path.join(app,'src/renderer');
const read=x=>fs.readFileSync(path.join(root,x),'utf8');
const list=x=>Array.from(read(x+'.html').matchAll(/script src="(.*?)"/g),m=>m[1]);
function boot(demo){
 const document={body:{append(){},dataset:{mode:demo?'demo':'live'}},createElement:()=>({getContext:()=>({})})};
 const context=vm.createContext({document,window:{},Path2D:class{},console});
 for(const f of list(demo?'demo':'index')){
   if(f==='v5/player.js')continue;
   vm.runInContext(read(f),context,{filename:f});
 }
 return vm.runInContext('({Motion,FuelSteps,AutoDirector,Afterburner,MeridianMasterModes,CFG,lengthFor,endLight,steady:v=>noFlash=v,'+
   (demo?'sampleFrame,flightCheck,DURATION':'')+'})',context);
}
const api=boot(true),{sampleFrame,Motion,FuelSteps}=api;
test('LIVE loads production scripts in order, without demo fixtures',()=>{
 assert.ok(!list('index').includes('v5/feed.js'));
 assert.deepEqual(list('index'),list('demo').filter(s=>s!=='v5/feed.js'));
 assert.ok(boot(false).MeridianMasterModes.debug().installed);
});
test('automatic display selection matches physical pixels and excludes primary',()=>{
 const main={id:1,bounds:{width:960,height:640}},ext={id:2,bounds:{width:768,height:512},scaleFactor:1.25};
 assert.deepEqual(physical(ext),[960,640]);assert.equal(pick([main,ext],main),ext);
 assert.equal(pick([main],main),null);assert.equal(pick([main,ext],main,'window'),null);
});
test('descending fuel edges use raw values only, including precise boundaries',()=>{
 const f=new FuelSteps();
 const xs=[96,75.01,75,74,75.5,74.99,50.1,50,49,25,10,0,0];
 assert.deepEqual(xs.map((p,i)=>f.observe(p,50*i)).filter(Boolean),[75,50,25]);
});
test('do not replay refuel jitter, initial low tank or discontinuity',()=>{
 const f=new FuelSteps();
 const xs=[41,39,32,NaN,22,25,24,25.2,24.8,26,24,undefined,0,-1];
 for(const [i,p] of xs.entries())assert.equal(f.observe(p,i*123),null);
 f.reset();f.observe(92,0);assert.equal(f.observe(22,50),25);
 f.observe(77,100);f.observe(78,550);assert.equal(f.observe(74,600),null);
 f.observe(79,650);f.observe(80,1150);assert.equal(f.observe(75,1200),75);
});
function pilot(seed=()=>{}){
 const engine=new Motion();let n=0;
 const step=(apply=()=>{})=>{
   const m=sampleFrame(420);m.frameSeq=++n;apply(m);engine.step(m,n*50);
   return engine.sample(n*50).current;
 };
 for(let i=0;i<20;i++)step(seed);
 return step;
}
test('a cleared major fault releases a pending milestone, even with minor alarms',()=>{
 const step=pilot();const alarm=m=>{m.resources.h2=75;m.context.lamps.thr='MAJOR_ON'};
 assert.equal(step(alarm).extra.layer,null);
 let s;for(let i=0;i<23;i++)s=step(m=>{m.resources.h2=74;m.context.lamps.wpn='MINOR_ON'});
 assert.equal(s.extra.layer?.band,75);assert.equal(s.extra.ann?.major,false);
});
test('missing hydrogen never creates an edge, QF is independent, changing ship clears both',()=>{
 const step=pilot();
 for(const h of [undefined,60,60,55])assert.equal(step(m=>{m.resources.h2=h}).extra.layer,null);
 const q=step(m=>{m.resources.h2=undefined;m.resources.qf=10}).extra.layer;
 assert.equal(q?.tank,'qf');assert.equal(q?.band,25);
 for(let i=0;i<45;i++)assert.equal(step(m=>{m.ship.name='Second';m.resources.h2=10;m.resources.qf=10}).extra.layer,null);
});
test('competing tank notifications collapse to one with the lowest band and a stable tie-break',()=>{
 for(const [h2,qf,primary,band] of [[75,50,'qf',50],[50,75,'h2',50],[25,25,'h2',25]]){
   const step=pilot(),views=[];
   for(let i=0;i<179;i++){
     const page=step(m=>Object.assign(m.resources,{h2,qf})).extra.layer;
     if(page?.id==='fuel'&&views.at(-1)!==page)views.push(page)
   }
   assert.equal(views.length,1);assert.equal(views[0].tank,primary);
   assert.equal(views[0].band,band);assert.equal(views[0].end-views[0].start,2790)
 }
});
test('a second tank level during an active low reserve is coalesced, not queued',()=>{
 const step=pilot();let seen=0;
 for(let i=0;i<180;i++){
   const page=step(m=>{m.resources.h2=25;m.resources.qf=i<19?80:75}).extra.layer;
   if(page?.id==='fuel'){
     assert.equal(page.band,25);assert.equal(page.tank,'h2');seen++
   }
 }
 assert.equal(seen,56)
});
test('a missing reading, a refill or excessive delay invalidates the pending fuel page',()=>{
 for(const next of [undefined,86,74]){
   const step=pilot(),blocked=next===74?175:8;
   for(let i=0;i<blocked+28;i++){
     const page=step(m=>{
       m.resources.qf=i===0?75:next;
       if(i<blocked)m.context.lamps.thr='MAJOR_ON'
     }).extra.layer;
     assert.notEqual(page?.id,'fuel')
   }
 }
});
test('a fuel page yields immediately to an incoming missile or the boost control',()=>{
 for(const kind of ['missile','boost']){
   const step=pilot();
   assert.equal(step(m=>m.resources.qf=75).extra.layer?.tank,'qf');
   const next=step(m=>{m.resources.qf=75;if(kind==='missile')m.context.lamps.misl='MAJOR_ON';else m.flight.boost.engaged=true});
   assert.equal(next.extra.layer?.id,kind==='missile'?'missile':undefined)
 }
});
test('a QF crossing during travel appears in transit and is never replayed after cooldown',()=>{
 const e=new Motion();let n=0,first=0,lastCool=0,seen=0;
 for(let i=0;i<720;i++){
   // Hold the travel state and a valid fuel reading for over ten seconds.
   const m=sampleFrame(i<64?1600+i:i<364?1708:1862+i-364);
   m.frameSeq=++n;m.resources.h2=60;m.resources.qf=i<110?77:75;
   e.step(m,n*50);const cur=e.sample(n*50).current,page=cur.extra.layer;
   assert.notEqual(page?.id,'cool');if(cur.extra.cooldown)lastCool=n;
   assert.notEqual(page?.id,'fuel');
   if(cur.extra.qFuel){
     assert.equal(cur.extra.qFuel.band,75);assert.equal(cur.key,'tunnel');seen++;
   }
 }
 assert.ok(lastCool>364);assert.equal(seen,42)
});
test('shield rings use real face order, group hits and cap residence at 3.2s',()=>{
 for(const [faces,ix,face] of [[[94],0,'ALL'],[[93,93],1,'REAR'],[[95,96,97,98],2,'LEFT'],[[95,96,97,98],3,'RIGHT']]){
  const apply=m=>m.defense.faces=faces.slice(),step=pilot(apply);
  step(apply);faces[ix]-=5;
  const page=step(apply).extra.layer;
  assert.equal(page.id,'hit');assert.equal(page.face,face);assert.equal(page.end-page.start,2450);
  for(let i=1;i<=72;i++){if(i%6===0)faces[ix]-=4;const s=step(apply);
   if(i>64)assert.equal(s.extra.layer,null);
  }
  assert.equal(page.end-page.start,3200);
 }
});
test('shield-off and NAV transitions never fake a breach',()=>{
 for(const fn of [m=>m.flags.shieldPowered=false,m=>m.flight.masterMode='NAV']){
  const step=pilot(),s=step(m=>{m.defense.faces=[0,0,0,0];fn(m)});
  assert.equal(s.extra.rim,null);assert.equal(s.extra.layer,null);
 }
});
test('boost output alone is not engagement and an initial zero is not depletion',()=>{
 const step=pilot(),s=step(m=>{m.resources.boost=0;m.flight.boost.output=1});
 assert.equal(s.boost.held,false);assert.equal(s.boost.lock,0);
 step(m=>{m.resources.boost=4;m.flight.boost.engaged=true});
 const ended=step(m=>{m.resources.boost=0;m.flight.boost.critical=true});
 assert.equal(ended.boost.empty,0);assert.equal(ended.boost.lock,1);
});
test('a 25g spike and continuously armed cruise do not switch the page',()=>{
 const step=pilot();
 for(let i=0;i<130;i++){
  const s=step(m=>{m.flight.gForce=i===55?25:1.2;m.context.op='COMBAT'});
  assert.equal(s.key,'flight');assert.ok(s.g<1.6);
 }
});
test('missile takes priority, broken shields retain a bearing until restored',()=>{
 const step=pilot(),broken=m=>m.defense.faces[0]=0;
 assert.ok(step(broken).extra.layer.broken);
 for(let j=0;j<60;j++)step(broken);
 let s=step(m=>{broken(m);m.context.lamps.misl='MAJOR_ON'});
 assert.equal(s.extra.layer.id,'missile');assert.ok(s.extra.rim?.down);
 assert.equal(step().extra.rim.down,false);
});
test('duplicate frames do not keep the link alive or re-trigger alerts',()=>{
 const r=new api.AutoDirector();
 for(let j=0;j<=10;j++){const m=sampleFrame(420);m.frameSeq=j;r.ingest(m,j*50)}
 const m=sampleFrame(420);m.frameSeq=10;r.ingest(m,900);
 m.frameSeq=9;r.ingest(m,940);
 assert.equal(r.last,500);assert.equal(r.view(1000).stale,true);assert.equal(r.view(3000).home,'standby');
});
test('arrival lights fill continuously, flash exactly three times and can stay steady',()=>{
 let high=false,count=0,p=0;
 for(let i=0;i<=4500;i++){
  const eta=4.5-i*.001;const bar=api.lengthFor(eta);assert.ok(bar>=p);p=bar;
  const on=api.endLight(eta)>.5;if(on&&!high)count++;high=on;
 }
 assert.equal(count,3);assert.equal(p,1);
 api.steady(true);assert.equal(api.endLight(.96),0);api.steady(false);
});
test('an aborted quantum jump is not reported as arrival',()=>{
 const r=new api.AutoDirector();
 for(let j=0;j<12;j++)r.ingest(sampleFrame(1730+j),j*50);
 r.ingest(sampleFrame(1870),600);assert.equal(r.view(600).notice.id,'ended');
});
test('real model mapper rejects invalid altitude, fuel and malformed faces',()=>{
 const raw={header:{sequence:'6000000000'},vehicle:{state:{flight:{instruments:{radarAltitude:3.4028235e38,hydrogenFuel:-1}},shields:{faces:[NaN,1]}}}};
 const m=withContext(buildLiveModel(raw),raw);
 assert.equal(m.frameSeq,'6000000000');assert.equal(m.flight.radarAltitude,undefined);assert.equal(m.resources.h2,undefined);assert.deepEqual(m.defense.faces,[]);
});
test('220s continuous drive, 20 Hz input and 60 Hz animation clock',()=>{
 const e=new Motion(),tracker=new api.MeridianMasterModes.Tracker(),seen=new Set(),bands=[],modes=[];
 let prior=null,previous=null;
 for(let frame=0;frame<Math.round(api.DURATION*60);frame++){
  const now=frame/60*1000;e.step(frame%3===0?sampleFrame(frame/3):null,now);
  const h=e.sample(now),s=h.current,x=s.extra,q=x.layer;
  tracker.sample(h,now/1000);
  if(tracker.event&&previous!==tracker.event){modes.push(tracker.event.to);previous=tracker.event}
  seen.add(s.overlay?.kind||q?.id||s.key);
  // Coupling and proximity now leave the primary instrument in place.
  assert.notEqual(q?.id,'clutch');
  assert.notEqual(q?.id,'proximity');
  if(x.cooldown)seen.add('cool');if(x.clutch?.id==='clutch')seen.add('clutch');
  if(s.v.proxBand)seen.add('proximity');
  if(s.brief.contract?.kind==='advance'&&s.brief.contract.data.objective==='Return to hangar')seen.add('mission');
  if(s.key==='tunnel'&&s.v.cue!=null)assert.equal(x.qFuel,null);
  if(q?.id==='fuel'&&q!==prior)bands.push([q.tank,q.band]);
  if(s.boost.ready>.75)seen.add('ready');if(s.boost.empty<100)seen.add('empty');
  if(q?.broken)seen.add('breach');if(x.chaff?.after===21)seen.add('decoy');
  if(s.v.stale)seen.add('hold');if(x.lowO2)seen.add('oxygen');
  if(x.ann?.major)seen.add('major');if(x.restore>0)seen.add('restore');
  prior=q;
 }
 assert.deepEqual(bands,[['h2',75],['h2',50],['h2',25]]);assert.deepEqual(modes,['NAV','SCM']);
 for(const id of 'clock pulse health welcome park lift flight clutch empty ready major hit breach missile decoy weapons proximity hold restore align tunnel planet cool approach land mission pressure oxygen thermal road diagnostics'.split(' '))
  assert.ok(seen.has(id),'Missing '+id);
});
test('loopback gRPC → LiveService → production motion controller, with synthetic stream only',{timeout:7000},async()=>{
 const grpc=load('@grpc/grpc-js'),proto=load('@grpc/proto-loader');
 const spec=proto.loadSync('sc/game/telemetry/v1/api.proto',{keepCase:false,longs:String,enums:String,defaults:true,oneofs:true,includeDirs:[path.join(app,'src/telemetry/proto')]});
 const {GameTelemetryService}=grpc.loadPackageDefinition(spec).sc.game.telemetry.v1;
 const srv=new grpc.Server(),tanks=[],headers=[],e=new Motion();
 let auth=false,service,timer;
 srv.addService(GameTelemetryService.service,{telemetryStream(call){
  auth=call.metadata.get('authorization').length===1;
  for(let i=0;i<516;i++){
   const fuel=i<12?.97:i<77?.75:i<143?.50:.25;
   const state={name:'Sample',manufacturer:'Example',type:'VEHICLE_TYPE_SPACESHIP',health:1,
    masterMode:{mode:'VEHICLE_MASTER_MODE_SCM',spooled:true},flight:{instruments:{speed:145,radarAltitude:920,quantumFuel:i<247?.81:i<337?.75:i<427?.5:.25,hydrogenFuel:fuel,boost:{reserves:1}},settings:{ifcsCoupled:{active:true}}},
    power:{shieldGenerators:true,shieldEmitters:true},shields:{level:1,faces:[1,1,1,1]}};
   call.write({header:{sequence:String(i+1)},vehicle:{state},game:{state:'GAME_STATE_IN_GAME'},actor:{state:{locomotion:'ACTOR_LOCOMOTION_STATE_SEATED',crewRole:'ACTOR_CREW_ROLE_PILOT'}}});
  }
 }});
 try{
  const port=await new Promise((res,rej)=>srv.bindAsync('127.0.0.1:0',grpc.ServerCredentials.createInsecure(),(err,n)=>err?rej(err):res(n)));
  await new Promise((res,rej)=>{
   timer=setTimeout(()=>rej(Error('Loopback timeout')),5000);
   service=new LiveService({address:'127.0.0.1:'+port,password:'synthetic-test-only',onFrame:m=>{
    const t=headers.length*50;headers.push(m.frameSeq);
    try{
     assert.equal(m.source,'live');assert.equal(m.flight.masterMode,'SCM');assert.equal(m.flight.ifcs.coupled,true);
     e.step(m,t);const ev=e.sample(t).current.extra.layer;
     if(ev?.id==='fuel'&&ev.start===t)tanks.push([ev.tank,ev.band]);
     if(headers.length===516)res();
    }catch(err){rej(err)}
   }});
   service.start();
  });
  assert.ok(auth);assert.equal(headers.at(-1),'516');assert.deepEqual(tanks,[['h2',75],['h2',50],['h2',25],['qf',75],['qf',50],['qf',25]]);
 }finally{clearTimeout(timer);service?.stop();srv.forceShutdown()}
});
test('MERIDIAN LIVE metadata, window names and the dual peak master agree',()=>{
 const appInfo=load('./package.json'),lock=load('./package-lock.json');
 assert.match(appInfo.version,/^\d+\.\d+\.\d+(-dev)?$/);assert.equal(appInfo.productName,'MERIDIAN');
 assert.equal(lock.version,appInfo.version);assert.equal(lock.name,appInfo.name);
 assert.equal(lock.packages[''].name,appInfo.name);assert.equal(lock.packages[''].version,appInfo.version);
 const displayVersion=[appInfo.version,appInfo.buildRevision].filter(Boolean).join(' ');
 assert.ok(read('index.html').includes('<title>MERIDIAN '+displayVersion+' LIVE</title>'));
 assert.ok(read('demo.html').includes('<title>MERIDIAN '+displayVersion+' DEMO</title>'));
 assert.ok(read('settings.html').includes('MERIDIAN '+displayVersion+' LIVE'));
 assert.ok(read('setup.html').includes('MERIDIAN '+displayVersion));
 const vector=fs.readFileSync(path.join(app,'assets/mark.svg'),'utf8');
 const m=vm.runInNewContext(read('v5/meridian.js')+';Meridian',{Path2D:class{}});
 assert.equal(m.letters().map(x=>x.c).join(''),'MERIDIAN');
 assert.ok(vector.includes(m.symbol));assert.ok(read('settings.html').includes(m.symbol));
 assert.equal(list('index')[0],'v5/meridian.js');
 const ico=fs.readFileSync(path.join(app,'assets/icon.ico'));
 assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),10);
 for(let i=0;i<10;i++){const h=6+16*i;assert.ok(ico.readUInt32LE(h+12)+ico.readUInt32LE(h+8)<=ico.length)}
});
test('profile resolution supports clean install, in-place upgrade and two profiles without touching real data',()=>{
 const {profileLocation}=load('./src/profile.cjs');
 const root=path.resolve('synthetic-directory'),a=path.join(root,'MERIDIAN Flight Instruments'),b=path.join(root,'StarDeck Signal v3 Portable');
 for(const [files,expected] of [[[],a],[[b],b],[[a],a],[[a,b],a]])assert.equal(profileLocation(root,f=>files.includes(f)),expected)
});
test('the twin peaks draw symmetrically, use a short lift and restore canvas state',()=>{
 const id=vm.runInNewContext(read('v5/meridian.js')+';Meridian',{Path2D:class{}});
 let depth=0,n=0;
 const g=new Proxy({save(){depth++},restore(){depth--},stroke(){n++}},{get:(o,k)=>o[k]||function(...v){assert.ok(!v.some(x=>typeof x==='number'&&!Number.isFinite(x)))}});
 for(const w of [7.5,18,200]){
  for(let i=0;i<=100;i++){
   const t=i/100;
   id.emblem(g,66,60,w,'#ff612d',t,Math.sin(Math.PI*t)**2);
   id.word(g,480,355,w,'#f5f4ef',t);
   assert.equal(depth,0)
  }
 }
 assert.ok(n>1000)
});

test('four independent channels are required, small successive hits add up and recent hits keep one layer',()=>{
 const step=pilot(m=>m.defense.faces=[100,100,100,100]);
 let input=[100,100,99.6,100],tick=()=>step(m=>m.defense.faces=input.slice());
 assert.equal(tick().extra.layer,null);
 input[2]=99.2;
 const hit=tick().extra.layer;
 assert.equal(hit.face,'LEFT');
 input[3]=71;
 const quad=tick().extra.layer;
 assert.equal(quad.id,'quad');assert.equal(quad.from,hit);
 for(let j=0;j<120;j++){
   if(j%13===0)input[j%4]-=4;
   assert.equal(tick().extra.layer,quad);
 }
 input=[90,91];assert.equal(tick().extra.layer,null);
 input=[44,55];assert.equal(tick().extra.layer.id,'hit');
 input=[2,3,4];assert.equal(tick().extra.layer,null);
 input=[];assert.equal(tick().extra.layer,null);
 input=[10,20,30,40];assert.equal(tick().extra.layer,null);
 input=[.2,20,30,20];assert.equal(tick().extra.layer.id,'quad')
});
test('simultaneous quad + threat, inventory change, clear and release have independent clocks',()=>{
 const step=pilot();let held=true,amount=94,threat=true,rounds=24,known=true;
 const tick=()=>step(m=>{
   m.defense.faces=[70,43,92,94];m.context.missileKnown=known;
   if(threat)m.context.lamps.misl='MAJOR_ON';
   m.flight.boost.engaged=held;m.resources.boost=amount;
   m.weapons.countermeasures[0].amount=rounds
 });
 const s=tick(),q=s.extra.layer,fc=s.extra.flight;
 assert.equal(q.id,'quad');assert.ok(fc.threat);
 for(let j=0;j<145;j++)assert.equal(tick().extra.layer,q);
 rounds=22;tick();rounds=19;tick();assert.equal(fc.volleys.length,2);
 assert.equal(fc.chaff.after,19);assert.equal(fc.threat.clear,null);
 amount=20;tick();assert.ok(fc.boost.low>0&&fc.boost.empty<0);
 amount=.1;tick();assert.ok(fc.boost.empty<0);
 amount=0;tick();assert.ok(fc.boost.empty>0);
 known=threat=false;for(let j=0;j<16;j++)tick();
 assert.ok(fc.threat);assert.equal(fc.threat.clear,null);
 known=true;tick();assert.ok(fc.threat.clear>0);
 for(let j=0;j<64;j++){assert.equal(tick().extra.layer,q);assert.equal(fc.height(fc.boost,fc.last),1)}
 assert.equal(fc.threat,null);
 held=false;amount=4;tick();assert.ok(fc.boost.regen===fc.boost.release);
 for(let i=0;i<6;i++)tick();
 assert.equal(fc.height(fc.boost,fc.last),0);
 amount=100;tick();for(let j=0;j<4;j++)tick();
 assert.ok(fc.boost.full<0);
 tick();const ready=fc.boost.full;
 assert.ok(ready>0);
 for(let j=0;j<15;j++){assert.equal(tick().extra.layer,q);assert.equal(fc.boost.full,ready)}
 for(let j=0;j<45;j++)tick();
 assert.equal(tick().extra.layer,null);
});
test('no fake decoy animations after equipment changes, stale data or reload',()=>{
 const step=pilot(),frame=values=>step(m=>{
  m.context.lamps.misl='MINOR_FLASHING';m.weapons.countermeasures=values.map(amount=>({type:'DECOY',amount}))
 });
 let event=frame([24]).extra.flight;
 assert.equal(event.threat.id,'missile');
 for(const v of [[18,1],[6,2],[7,1],[7,undefined],[],[8],[12]])assert.equal(frame(v).extra.chaff,null);
 assert.equal(frame([10]).extra.chaff.before,12);
 assert.equal(event.volleys.length,1);
 const next=step(m=>{m.ship.name='Other ship';m.context.lamps.misl='MAJOR_ON';m.weapons.countermeasures[0].amount=1});
 assert.notEqual(next.extra.flight,event);assert.equal(next.extra.chaff,null)
});
test('recharge threshold, interruptions, initial full and re-engage without a flash at 100%',()=>{
 const step=pilot(),tick=(n,held=false)=>step(m=>{m.resources.boost=n;m.flight.boost.engaged=held}).extra.flight;
 const z=tick(100).boost;assert.ok(z.full<0);
 tick(60,true);tick(81);tick(99.7);tick(98);
 for(let j=0;j<10;j++)tick(98);
 assert.ok(z.full<0);tick(88,true);assert.ok(z.held&&z.resumed&&z.regen<0);
 tick(100);for(let j=0;j<6;j++)tick(100);
 const stamp=z.full;assert.ok(stamp>0);
 for(let j=0;j<70;j++)tick(100);
 assert.equal(z.full,stamp);tick(99,true);assert.ok(z.full<0);
});
test('every collapsed face recovers separately, including instantaneous full',()=>{
 const step=pilot(),send=(a,b)=>step(m=>m.defense.faces=[a,b,92,94]).extra.flight;
 const fc=send(0,0);assert.ok(fc.faces[0].broken&&fc.faces[1].broken);
 send(3,0);assert.ok(!fc.faces[0].broken&&fc.faces[1].broken);
 assert.ok(fc.faces[0].regen>0);send(17,100);assert.ok(fc.faces[1].full>0&&fc.faces[0].full==null);
 for(let j=0;j<32;j++)send(34,100);
 assert.equal(fc.faces[1].regen,null);assert.ok(fc.faces[0].regen>0);
});
test('real gear transitions and reversals, sustained climb, then actual touchdown only',()=>{
 const step=pilot();let gear='DEPLOYING',alt=700,vs=2,land=false;
 const tick=()=>step(m=>{m.flight.radarAltitude=alt;m.flight.vsi=vs;m.flags.landed=land;m.context.gear=gear});
 const ev=tick().extra.layer;
 assert.equal(ev.id,'gear');assert.equal(ev.out,true);
 for(let j=0;j<8;j++)tick();
 gear='RETRACTING';const f=tick().extra.flight;
 assert.ok(f.gearAt(f.last)>0&&f.gearAt(f.last)<1);
 assert.equal(f.gearEvent.out,false);
 gear='RETRACTED';for(let j=0;j<60;j++)tick();
 gear='DEPLOYING';alt=55;vs=-2;
 assert.equal(tick().extra.layer,null);
 for(let j=0;j<38;j++)tick();
 gear='DEPLOYED';assert.equal(tick().extra.layer.id,'approach');
 vs=2;for(let j=0;j<7;j++)assert.equal(tick().extra.layer.id,'approach');
 for(let j=0;j<6;j++)tick();
 assert.equal(tick().extra.layer.id,'go');
 for(let j=0;j<60;j++)tick();
 assert.equal(tick().extra.layer,null);
 vs=-2;for(let j=0;j<10;j++)tick();assert.equal(tick().extra.layer.id,'approach');
 vs=0;alt=0;assert.notEqual(tick().extra.layer.id,'land');
 land=true;assert.equal(tick().extra.layer.id,'land');
 land=false;vs=4;assert.equal(tick().extra.layer.id,'lift');
 for(let j=0;j<26;j++)tick();assert.equal(f.gearAt(f.last),1);
});
test('one minute highlights, continuous clock, no fake cruise between related events',()=>{
 const engine=new Motion();let seen=[];
 for(let frame=0;frame<3600;frame++){
  const now=frame*1000/60;
  engine.step(frame%3===0?api.flightCheck(frame/3):null,now);
  const s=engine.sample(now).current;
  const id=s.overlay?.kind||s.extra.layer?.id||s.key;
  if(id!==seen.at(-1))seen.push(id);
 }
 assert.deepEqual(seen,['clock','welcome','park','lift','flight','hit','quad','flight','missile','flight','hit','flight','gear','approach','go','flight','approach','land','park']);
});
test('missing boost samples retain the held state without guessing empty or full',()=>{
 const step=pilot(),apply=(n,held)=>step(m=>{m.flight.boost.engaged=held;m.resources.boost=n}).extra.flight.boost;
 const z=apply(37,true);apply(undefined,true);
 assert.ok(z.held&&z.value===null&&z.empty<0&&z.low<0);
 for(let j=0;j<20;j++)apply(100,false);
 assert.ok(z.full<0)
});
test('raw annunciator, gear and reserve presence survive normalization',()=>{
 const model=(misl)=>{
 const raw={vehicle:{state:{annunciators:{misl},flight:{state:{gear:'VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTING'},instruments:{boost:{engaged:true,reserves:0}}}}},
     weapons:{countermeasures:[{type:'COUNTERMEASURE_TYPE_DECOY',amount:9}]}};
 return withContext(buildLiveModel(raw,100),raw)
 };
 const x=model('ANNUNCIATOR_STATE_MAJOR_FLASHING');
 assert.equal(x.context.gear,'RETRACTING');assert.equal(x.context.lamps.misl,'MAJOR_FLASHING');
 assert.equal(x.context.missileKnown,true);assert.equal(x.resources.boost,0);assert.equal(x.flight.boost.engaged,true);
 assert.equal(x.weapons.countermeasures[0].amount,9);assert.equal(x.weapons.countermeasures[0].type,'DECOY');
 assert.equal(model('ANNUNCIATOR_STATE_UNSPECIFIED').context.missileKnown,false);
 assert.equal(model().context.missileKnown,false);assert.equal(model('ANNUNCIATOR_STATE_NOMINAL').context.missileKnown,true)
});

test('an explicit alignment gets a bounded grace period into travel, never reopens on timeout',()=>{
 const prepare=m=>{
  m.flight.masterMode='NAV';m.quantum={state:'ALIGNING',calibration:1,spool:1};
  m.flags.landed=false;m.context.op='QUANTUM_NAVIGATION'
 };
 for(const jump of [true,false]){
  const tick=pilot();let n=0;
  while(tick(prepare).key!=='align')assert(++n<22);
  for(let i=0;i<110;i++)assert.equal(tick(prepare).key,'align');
  if(jump){
   assert.equal(tick(m=>{prepare(m);m.quantum.state='TRAVELING';m.quantum.etaSeconds=26;m.quantum.remainingM=850000}).key,'tunnel')
  }else{
   for(let i=0;i<16;i++)tick(prepare);
   for(let i=0;i<50;i++)assert.equal(tick(prepare).key,'flight')
  }
 }
});
test('an idle NAV calibration has the original short time limit',()=>{
 let n=0;const tick=pilot(),prep=m=>{
  m.flight.masterMode='NAV';m.flags.landed=false;
  m.quantum={state:'IDLE',spool:1,calibration:Math.min(1,++n/160)}
 };
 for(let i=0;i<30;i++)tick(prep);
 assert.equal(tick(prep).key,'align');
 for(let i=0;i<89;i++)tick(prep);
 assert.equal(tick(prep).key,'flight')
});

for(const mobile of [false,true])for(const kind of ['normal','major','late','align','reverse','boost','missile','fault','hit']){
 test('NAV to SCM '+(mobile?'mobile ':'desktop ')+kind,()=>{
  const e=new Motion(),track=new api.MeridianMasterModes.Tracker();
  const project=mobile?load('./src/mobile-model.cjs').gauges():m=>m;
  const events=new Set(),screens=new Set();
  for(let i=-90;i<95;i++){
   const m=sampleFrame(700),nav=i<0&&(kind!=='reverse'||i>=-16),t=(i+90)*50;
   m.frameSeq=i+100;m.source='live';m.contract={tracked:false};
   m.flight.masterMode=nav?'NAV':'SCM';m.context.op='FLIGHT';m.context.lamps={};
   m.flags.landed=false;m.context.gear='RETRACTED';m.flags.shieldPowered=!nav;
   let n=nav?0:Math.min(100,i*3);
   if(kind==='hit')n=i<4?90:40;
   m.defense.faces=[n,n,n,n];m.defense.shield=n;
   m.quantum=kind==='align'&&nav?{state:'ALIGNING',dest:'Hurston',spool:1,calibration:.77}:{state:'OFF'};
   if(i>=0&&i<8&&kind==='major')m.context.lamps.shld='MAJOR_ON';
   if((kind==='late'&&i>=5&&i<11)||(kind==='fault'&&i>=0&&i<65))m.context.lamps.shld='MAJOR_ON';
   if(kind==='boost'&&i>=-7&&i<1)m.flight.boost.engaged=true;
   if(kind==='missile'&&i>=0&&i<6)m.context.lamps.misl='MAJOR_ON';
   e.step(project(m),t);
   const h=e.sample(t),s=h.current,q=track.sample(h,t/1000);
   screens.add(s.extra?.layer?.id||s.key);
   if(q?.ev.to==='SCM'){
    assert.ok(!s.extra?.ann?.major && !s.extra?.layer);
    events.add(Math.round(q.ev.start*1000)-4500)
   }
   if(i===94)assert.ok(!q)
  }
  if(kind==='hit')assert.ok(screens.has('quad'));
  else assert.deepEqual([...events],({normal:[100],major:[700],late:[100,850],align:[750],reverse:[1250],boost:[600],fault:[],missile:[]})[kind])
 })
}
