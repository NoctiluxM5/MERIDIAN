'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {EventStream}=require(app+'/src/telemetry/event-stream.cjs');
const {withContext}=require(app+'/src/telemetry/context.cjs');
const {buildLiveModel}=require(app+'/src/telemetry/flight-model.cjs');
const {navigation,surfaceTarget,solarTime}=require(app+'/src/telemetry/navigation.cjs');
const {gauges}=require(app+'/src/mobile-model.cjs');
const base=Date.parse('2026-12-29T11:12:00Z'),moon=['Stanton','Crusader','Yela'];
const a='Benson Mining Outpost',b='ArcCorp Mining Area 157',nyx=['Nyx','Nyx I'];
const named=x=>typeof x==='string'?{displayName:x}:x;

function stream(where=moon){
 const ingest=new EventStream(),mobile=gauges();
 let ms=-50,seq=0;
 function frame(state='IDLE',dest,eta,left,o={}){
  ms+=o.dt??50;
  const raw={header:{sequence:String(o.seq??++seq),gameTimeUnixMs:String(base+ms)},
   game:{state:'GAME_STATE_'+(o.game||'IN_GAME'),debug:{shardId:o.shard||'test'}},
   actor:{state:{location:{hierarchy:(o.where||where).map(named)},
    crewRole:'ACTOR_CREW_ROLE_'+(o.foot?'UNSPECIFIED':'PILOT'),
    locomotion:'ACTOR_LOCOMOTION_STATE_'+(o.motion||(o.foot?'ON_FOOT':'SEATED'))}}};
  if(Object.hasOwn(o,'utc'))raw.header.gameTimeUnixMs=o.utc;
  if(!o.foot)raw.vehicle={state:{className:o.ship||'TEST_SIM',type:'VEHICLE_TYPE_SPACESHIP',
   flight:{state:{isLanded:!!o.landed},instruments:{speed:o.speed??80}},
   quantumTravel:{state:'QUANTUM_TRAVEL_STATE_'+state,destination:named(dest),etaSeconds:eta,remainingDistanceM:left}}};
  if(o.event)raw.events={events:[{type:'GAME_EVENT_TYPE_ACTOR_'+o.event}]};
  const m=withContext(buildLiveModel(raw,base+ms+(o.skew??200000)),raw);
  const actor=m.nav,travel=m.quantum;
  const result=ingest.push(m,raw,ms);
  if(!result)return null;
  assert.equal(m.nav,actor);assert.equal(m.quantum,travel);
  const mobileFrame=mobile(m);
  assert.equal(mobileFrame.nav?.minute,m.nav?.minute);
  assert.equal(mobileFrame.solarEstimate,undefined);assert.equal(m.solarEstimate,undefined);
  assert.deepEqual(mobileFrame.solarForecast,m.solarForecast);
  return result
 }
 function jump(name=a,exit={}){
  frame('ALIGNING',name);
  frame('TRAVELING',name,5,300000);
  frame('TRAVELING',name,.15,2000);
  frame('TRAVELING',undefined,.05,320);
  return frame('COOLDOWN',undefined,undefined,undefined,exit)
 }
 return {frame,jump,now:()=>base+ms,after:o=>frame('IDLE',null,null,null,o)}
}

test('Solar | 1167 surface targets agree with actor clocks across names, localized labels and stable IDs',()=>{
 const rows=require(app+'/data/sky/site-aliases.json');
 for(const [system,body,name,ids,other,zh] of rows){
  const actor=navigation([system,body,name],base);
  for(const rec of [{displayName:name},...ids.map(id=>({id,displayName:'unmapped translation'})),
    ...[...other,...zh].map(named),named('译名 ('+name+')')]){
   const s=surfaceTarget(rec);
   assert.ok(s,name);assert.equal(s.site,actor.site);assert.equal(s.b.name,actor.body);
   assert.equal(s.b.system,system);assert.equal(solarTime(s,base).minute,actor.minute)
  }
 }
 for(const rec of [{id:a,displayName:b},named('小地块 (Covalex Main Site J6IT41)'),named('OM-5'),
   named('Yela'),named('Port Tressler'),named('Levski'),named('Route to '+a),
   named('cluster_ht_a_agriculture_l_003_remote_low'),{}])assert.equal(surfaceTarget(rec),undefined)
});

test('Solar | live server time plus ETA predicts different light on one moon, never mutates current location',()=>{
 for(const [name,minute,phase] of [[a,763,'DAYLIGHT'],[b,1437,'NIGHT']]){
  const {frame}=stream();
  const align=frame('ALIGNING',name);assert.equal(align.solarForecast,undefined);
  const m=frame('TRAVELING',name,30,400000);
  assert.deepEqual(m.solarForecast,{minute,phase});
  assert.deepEqual(m.nav,navigation(moon,base+50));
  assert.equal(m.solarEstimate,undefined);
  assert.equal(m.quantum.etaSeconds,30);
  for(const t of [undefined,-1,Infinity,NaN,1e10])assert.equal(frame('TRAVELING',name,t,300000).solarForecast,undefined)
 }
});

test('Solar | Nyx I stable ID, forecast with missing range, bilingual label and no raw target ID on mobile',()=>{
 const {frame}=stream(nyx);
 const id='cluster_ht_a_agriculture_l_003_remote_low (Little Tract)';
 const m=frame('TRAVELING',{id,displayName:'未知名称'},5);
 assert.equal(m.solarForecast.minute,navigation([...nyx,'Little Tract'],base+5000).minute);
 assert.ok(!JSON.stringify(gauges()(m)).includes(id));
 assert.ok(frame('TRAVELING','小地块 (Little Tract)',2).solarForecast);
 assert.equal(frame('COOLDOWN').solarEstimate,undefined)
});

test('Solar | no inferred time through landing and disembarkation until a real fix',()=>{
 for(const [where,name] of [[moon,b],[nyx,'Little Tract']]){
  const r=stream(where),exit=r.jump(name);
  assert.ok(exit.nav.reference);assert.equal(exit.solarForecast,undefined);
  assert.equal(exit.solarEstimate,undefined)
  for(let i=0;i<160;i++){
   const m=r.after({dt:400,landed:i>=10&&i<20,foot:i>=20});
  assert.equal(m.solarEstimate,undefined)
  }
  const real=r.after({foot:true,where:[...where,name]});
  assert.equal(real.nav.reference,false);assert.equal(real.solarEstimate,undefined);
  assert.equal(r.after({foot:true}).solarEstimate,undefined)
 }
});

test('Solar | early, changed, mismatched, unobserved, rounded and incomplete exits',()=>{
 for(const attempt of ['early','off','retarget','changed','unobserved','incomplete','separate','opening','replay','gap','far','idleRounded']){
  const {frame}=stream();
  if(attempt!=='unobserved')frame('ALIGNING',a);
  frame('TRAVELING',a,2,attempt==='opening'?100:300000);
  const last=frame('TRAVELING',attempt==='changed'?b:a,
   attempt==='early'?1.9:attempt==='idleRounded'?1:.05,attempt==='far'||attempt==='separate'?18000:attempt==='incomplete'?undefined:200,
   attempt==='gap'?{dt:501}:attempt==='replay'?{seq:1}:{});
  if(attempt==='replay')assert.equal(last,null);
  if(attempt==='changed')assert.equal(last.solarForecast,undefined);
  if(attempt==='separate')frame('TRAVELING',a,.01);
  const out=frame(attempt==='off'?'OFF':attempt==='idleRounded'?'IDLE':'COOLDOWN',attempt==='retarget'?b:undefined);
  assert.equal(out.solarEstimate,undefined,attempt);assert.equal(out.solarForecast,undefined)
 }
 const {frame}=stream();frame();frame('TRAVELING',a,2,100000);frame('TRAVELING',a,1,400);
 assert.ok(!frame('COOLDOWN').solarEstimate)
});

test('Solar | same-body re-jump never reuses an earlier site',()=>{
 const r=stream();assert.ok(!r.frame('ALIGNING',b).solarEstimate);assert.ok(!r.frame().solarEstimate);
  assert.equal(r.jump(a).solarEstimate,undefined)
  assert.equal(r.frame('ALIGNING',b).solarEstimate,undefined)
 assert.ok(!r.frame('TRAVELING',b,6,90000).solarEstimate);
 r.frame('TRAVELING',b,.05,130);
  assert.equal(r.frame('IDLE').solarEstimate,undefined)
 assert.ok(!r.frame('TRAVELING','OM-1',5,2000).solarForecast);
 assert.ok(!r.frame().solarEstimate)
});

test('Solar | short wait for actual body, no estimate for another body, orbital or unknown leaf',()=>{
 const r=stream();assert.ok(!r.jump(a,{where:['Stanton']}).solarEstimate);
 assert.ok(!r.after({dt:200}).solarEstimate);
 for(const where of [['Stanton','Daymar'],['Nyx','Nyx I'],[...moon,b],[...moon,'Unknown station'],[...moon,'GrimHEX']]){
  const s=stream();assert.ok(!s.jump(a,{where}).solarEstimate);assert.ok(!s.after({}).solarEstimate)
 }
 for(const dest of ['Port Tressler','OM-1','Yela','Levski','unknown',undefined]){
  const {frame}=stream();frame('ALIGNING',dest);
  assert.ok(!frame('TRAVELING',dest,5,100000).solarForecast);
  assert.ok(!frame('TRAVELING',dest,.05,210).solarForecast);
  assert.ok(!frame('COOLDOWN').solarEstimate)
 }
});

test('Solar | invalidate on lift, unconfirmed disembarkation, travel, lost stream, life or session change',()=>{
 for(const opts of [{dt:500},{ship:'DIFFERENT'},{shard:'other'},{foot:true},{motion:'EVA'},
   {event:'DEAD'},{event:'SPAWN'},{game:'LOADING'},{where:[]}]){
  const r=stream();assert.ok(!r.jump().solarEstimate);
  assert.ok(!r.after(opts).solarEstimate);assert.ok(!r.after({}).solarEstimate)
 }
 const r=stream();assert.ok(!r.jump().solarEstimate);assert.ok(!r.after({landed:true}).solarEstimate);
 assert.ok(!r.after({landed:false}).solarEstimate);
 const flight=stream();flight.jump();
 let m;for(let i=1;i<=200;i++){
  m=flight.after({speed:1000,dt:400});
  if(i===110||i===200)assert.ok(!m.solarEstimate);
 }
 assert.ok(!flight.after({speed:1000,dt:1}).solarEstimate)
});

test('Solar | only the last continuous calibration can seed an unnamed flight',()=>{
 for(const where of [moon,nyx]){
  const name=where===moon?a:'Little Tract';
  const {frame}=stream(where);
  frame('ALIGNING',name);frame('ALIGNING');
  assert.ok(frame('TRAVELING',undefined,1.5,40000).solarForecast);
  frame('TRAVELING',undefined,.05,250);
  assert.equal(frame('COOLDOWN').solarEstimate,undefined)
 }
 for(const why of ['cancel','ship','timeout','unknown','conflict','body','gap']){
  const {frame}=stream();
  frame('ALIGNING',a);
  if(why==='cancel')frame();
  if(why==='timeout')for(let i=0;i<5;i++)frame('ALIGNING',null,null,null,{dt:100});
  if(why==='unknown')frame('ALIGNING','OM-5');
  const opts=why==='ship'?{ship:'SECOND'}:{};
  frame('TRAVELING',why==='conflict'?b:undefined,2,50000,{...opts,dt:why==='gap'?500:50});
  frame('TRAVELING',undefined,.04,210,opts);
  const out=frame('COOLDOWN',null,null,null,why==='body'?{where:['Stanton','Daymar']}:opts);
  assert.equal(out.solarEstimate,undefined,why)
 }
 const walk=stream();
 assert.ok(walk.after({foot:true}));assert.ok(walk.after({foot:true}))
});

test('Solar | noisy or clean final packets never establish the current site',()=>{
 for(const [label,eta,left] of [
  ['flat',.03,350],['jitter',.07,200],['ETA only',.01,undefined],
  ['large rebound',.4,200],['range only',undefined,190],
  ['invalid range',.03,-1],['opening',.03,380],['still far',.01,undefined],
  ['repeated partial',.02,undefined],['frozen',.02,350],['early',.15,250]
 ]){
  const {frame}=stream();
  frame('ALIGNING',a);
  frame('TRAVELING',a,2,300000);
  frame('TRAVELING',a,label==='ETA only'?.2:.05,label==='still far'?9000:350);
  frame('TRAVELING',undefined,eta,left);
  if(label==='repeated partial')frame('TRAVELING',undefined,.01);
  if(label==='frozen')for(let i=0;i<4;i++)frame('TRAVELING',undefined,.02,350);
  assert.equal(!!frame('COOLDOWN').solarEstimate,false,label)
 }
 for(const early of [0,100]){
  const {frame}=stream();
  frame('ALIGNING',a);frame('TRAVELING',a,2,300000);
  frame('TRAVELING',a,(50+early)/1000,100);
  assert.equal(!!frame('IDLE').solarEstimate,false)
 }
});

test('Solar | no estimate during prolonged approach or landing',()=>{
 const r=stream();r.jump();
 let m;
 for(let i=0;i<1500;i++)m=r.after({speed:90,dt:400});
 assert.ok(!m.solarEstimate);
 assert.equal(r.after({speed:90,dt:1}).solarEstimate,undefined);
 const landed=stream();landed.jump();
 for(let i=0;i<800;i++)m=landed.after({speed:150,dt:400});
 assert.ok(!landed.after({landed:true}).solarEstimate);
 for(let i=0;i<4500;i++)m=landed.after({foot:true,dt:400});
 assert.ok(!m.solarEstimate);
 assert.equal(landed.after({foot:true,dt:1}).solarEstimate,undefined)
});

test('Solar | untrusted UTC never creates a forecast, REF, EST or site clock from a skewed PC',()=>{
 for(const utc of [undefined,null,0,-1,NaN,Infinity,1.2,'bad',String(base/1000),base*1000]){
  const {frame}=stream(),opts={utc,skew:3600000};
  const start=frame('ALIGNING',a,null,null,opts);
  assert.equal(start.nav.body,'YELA');assert.equal(start.nav.minute,undefined);
  assert.equal(frame('TRAVELING',a,3,50000,opts).solarForecast,undefined);
  frame('TRAVELING',a,.05,50,opts);
  const exit=frame('COOLDOWN',null,null,null,opts);
  assert.equal(exit.solarEstimate,undefined);assert.equal(exit.nav.minute,undefined);
  const site=frame('IDLE',null,null,null,{...opts,where:[...moon,b]});
  assert.equal(site.nav.site,b.toUpperCase());assert.equal(site.nav.minute,undefined);
  assert.equal(site.nav.phase,undefined)
 }
});

test('Solar | trusted hold advances on elapsed time only and expires without refreshing itself',()=>{
 const s=stream(),bad={utc:'broken',dt:400,skew:-3600000};
 s.frame('ALIGNING',a);
 for(let i=0;i<5;i++){
  const m=s.frame('TRAVELING',a,5-i,10000-i*500,bad);
  assert.deepEqual(m.nav,navigation(moon,s.now()));
  assert.equal(m.solarForecast.minute,solarTime(surfaceTarget(named(a)),s.now()+(5-i)*1000).minute);
 }
 const missing=s.frame('TRAVELING',a,.05,200,{...bad,dt:1});
 assert.equal(missing.nav.minute,undefined);assert.equal(missing.solarForecast,undefined);
 assert.equal(s.frame('COOLDOWN',null,null,null,{utc:undefined}).solarEstimate,undefined);
 const fresh=s.after({});
 assert.equal(fresh.nav.minute,navigation(moon,s.now()).minute);
  assert.equal(fresh.solarEstimate,undefined)
 const real=s.after({...bad,where:[...moon,b]});
 assert.deepEqual(real.nav,navigation([...moon,b],s.now()));assert.equal(real.solarEstimate,undefined);
 const r=stream();r.jump();
 for(let i=0;i<5;i++)assert.ok(!r.after(bad).solarEstimate);
 const expired=r.after({...bad,dt:1});
 assert.equal(expired.nav.minute,undefined);assert.equal(expired.solarEstimate,undefined)
});

test('Solar | a replay, stream gap, shard switch or reconnect cannot seed a clock',()=>{
 for(const reset of ['replay','gap','shard','reconnect']){
  const r=stream();r.frame();
  if(reset==='replay'){
   for(let i=0;i<5;i++)r.after({dt:400,utc:null});
   assert.equal(r.after({seq:1}),null)
  }
  if(reset==='reconnect')r.after({game:'LOADING'});
  const m=r.after({dt:reset==='gap'?500:50,shard:reset==='shard'?'new':'test',utc:null});
  assert.equal(m.nav.minute,undefined,reset)
 }
});
