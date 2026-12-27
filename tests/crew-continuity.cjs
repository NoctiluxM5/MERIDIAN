'use strict';
// Gunner and crew recovery. Generated frames only, no recording or user identifiers.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const app=process.env.MERIDIAN_TEST_APP||path.resolve(__dirname,'../app');
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const env=vm.createContext({document:{body:{dataset:{mode:'demo'},append(){}},createElement:()=>({getContext:()=>({})})},window:{},console,Path2D:class{}});
for(const [,src] of read('demo.html').matchAll(/script src="(.*?)"/g))if(!src.endsWith('/player.js'))vm.runInContext(read(src),env,{filename:src});
const {Motion,horizonCheck}=vm.runInContext('({Motion,horizonCheck})',env);
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
const WeaponNames=require(path.join(app,'src/renderer/v5/weapon-names.js'));
const arrivalMonitor=require(path.join(app,'src/renderer/v5/playback.js'));
const {EventEmitter}=require('node:events'),sensor=require(path.join(app,'src/sensor-manager.cjs'));
const barrel='KLWE_LaserRepeater_S5_Turret';
const seat=(mobile,role='GUNNER')=>{
 const engine=new Motion(),project=mobile?gauges():m=>m;
 let seq=0,ms=0;
 function next(edit=()=>{},dt=50){
  ms+=dt;
  const m=horizonCheck(950);
  m.source='live';m.frameSeq=++seq;m.ship={name:'Liberator',code:'ANVL_Liberator'};
  Object.assign(m.context,{game:'IN_GAME',role,epoch:1,turret:role==='GUNNER',op:role==='GUNNER'?'TURRET':'NONE',motion:'SEATED',lamps:{}});
  m.flags.hasVehicle=true;m.flags.onFoot=false;
  m.quantum={state:'TRAVELING',etaSeconds:11,remainingM:1100000,dest:'Nyx I'};
  m.weapons={...m.weapons,available:true,groupIndex:0,list:[1,2].map(i=>({
    name:barrel+'_1000000000'+i,preset:true,ready:true,powered:i===1
  }))};
  m.nav={system:'NYX',minute:1439,site:'TEST',reference:true};edit(m);
  engine.step(project(m),ms);engine.step(null,ms);return engine.sample(ms).current
 }
 for(let i=0;i<80;i++)next();
 return next
};
function leave(m){
 Object.assign(m.context,{role:'UNSPECIFIED',motion:'SEATED',op:'NONE',turret:false});
 m.flags.hasVehicle=false;m.ship={};m.quantum={}
}
test('weapon classes accept instance suffixes only after exact lookup',()=>{
 const cls=WeaponNames.resolve('EntityClassDefinition.'+barrel+'_10000000002');
 assert.equal(cls.name,'CF-557 Galdereen Repeater');assert.equal(cls.size,5);
 assert.equal(WeaponNames.resolve(barrel.toUpperCase()).key,cls.key);
 assert.notEqual(WeaponNames.resolve(barrel+'_123').key,cls.key);
 assert.notEqual(WeaponNames.resolve(barrel+'_A_10000000001').key,cls.key);
 const a=['Unknown_10000000001','Unknown_10000000002',barrel+'_10000000001',barrel+'_10000000002','KLWE_LaserRepeater_S5'];
 assert.deepEqual(WeaponNames.group(a.map(name=>({name}))).map(r=>r.count),[1,1,3])
});
test('verified mount aliases share rows without merging paint, calibre or unrelated classes',()=>{
 const group=(...names)=>WeaponNames.group(names.map(name=>({name})));
 const bank=group('HRST_LaserRepeater_S3','HRST_LaserRepeater_S3_Turret_10000000001',
                  'KLWE_LaserRepeater_S3','KLWE_LaserRepeater_S3_mr01');
 assert.deepEqual(bank.map(x=>x.count),[2,1,1]);
 assert.deepEqual(group('BEHR_LaserCannon_S7','BEHR_LaserCannon_S7_Turret','BEHR_LaserCannon_S8')
    .map(x=>[x.name,x.count]),[['M9A Cannon / S7',2],['M9A Cannon / S8',1]]);
 assert.equal(group('BEHR_LaserCannon_S7','BEHR_JavelinBallisticCannon_S7').length,2);
 assert.equal(group('CF-557 Galdereen Laser Repeater',barrel)[0].count,2);
 assert.equal(WeaponNames.resolve('M7A').name,'M7A')
});
test('unknown weapons show only a safe label and never merge by generic size',()=>{
 const ids=['TEST_Cannon_S5_10000000001','EntityClassDefinition.TEST_Cannon_S5_10000000002',
  'TEST_Cannon_S5_Mk2_10000000003','OTHER_Cannon_S5_10000000004'];
 const rows=WeaponNames.group(ids.map(name=>({name})));
 assert.deepEqual(rows.map(x=>x.count),[2,1,1]);
 for(const item of rows)assert.match(item.name,/^WEAPON\s+\/\s+S5$/);
 for(const name of ['','UNNAMED WEAPON','EntityClassDefinition.Fake','@loc_gun','Unmapped_10000000003','123456789'])
   assert.equal(WeaponNames.resolve(name).name,'UNKNOWN WEAPON');
 assert.equal(WeaponNames.resolve('New Repeater Mk II').name,'New Repeater Mk II')
});
for(const mobile of [false,true]){
 const id=mobile?'mobile':'desktop';
 test(id+' | same-seat swaps, aliases, mixed mounts, missing membership and recovery',()=>{
   const next=seat(mobile);
   const load=(names,flags=[true,true])=>next(m=>{
     m.weapons.list=names.map((name,i)=>({name,preset:flags[i],powered:i!==1,ready:true}))
   }).brief.gun;
   const pair=[barrel+'_10000000001','KLWE_LaserRepeater_S5'];
   const first=load(pair);
   assert.equal(WeaponNames.group(first.bank)[0].count,2);
   assert.equal(first.ready,1);
   const mix=['BEHR_LaserCannon_S5','BEHR_BallisticGatling_S5',barrel];
   const current=load(mix,[true,true,false]);
   assert.notEqual(current.signature,first.signature);
   assert.deepEqual(Array.from(current.bars,x=>x.level),[0,2]);
   assert.deepEqual(WeaponNames.group(current.bank).map(x=>x.name),['AD5B Ballistic Gatling','M7A Cannon']);
   for(const mask of [[],[false,false]]){
     const none=load(pair,mask);
     assert.equal(none.bank.length,0);assert.equal(none.bars.length,0);
     assert.equal(none.ready,0)
   }
   assert.equal(load(pair).signature,first.signature)
 });
 test(id+' | grouped guns preserve per-barrel power and readiness',()=>{
   const next=seat(mobile),g=next().brief.gun;
   assert.equal(g.ready,1);assert.equal(g.bank.length,2);
   const signature=g.signature;
   assert.equal(next(m=>m.weapons.list.reverse()).brief.gun.signature,signature);
   assert.equal(next(m=>m.weapons.list.forEach(x=>x.ready=false)).brief.gun.ready,0);
   assert.equal(next(m=>m.weapons.available=false).brief.gun.bank.length,0)
 });
 test(id+' | local midnight, reference, invalid time and site loss',()=>{
   const next=seat(mobile);
   const c=next(m=>m.nav.minute=0).brief.clock;
   assert.equal(c.prior,1439);assert.equal(c.minute,0);assert.equal(c.ref,true);
   assert.equal(next(m=>m.nav.reference=false).brief.clock.ref,false);
   for(const minute of [-1,1440,1.4,null,NaN])assert.equal(next(m=>m.nav.minute=minute).brief.clock,null);
   assert.equal(next(m=>delete m.nav.site).brief.clock,null)
 });
 test(id+' | short travel stays in fire control without a full countdown',()=>{
   const next=seat(mobile);
   next(m=>m.quantum={state:'IDLE'});
   const s=next(m=>m.quantum.etaSeconds=.82);
   assert.equal(s.v.home,'gunner');assert.ok(s.v.crewQt.total<1);assert.equal(s.key,'weapons');
   assert.equal(next(leave).v.crewQt,null)
 });
 test(id+' | duplicated telemetry at an epoch boundary holds only the layout',()=>{
   const next=seat(mobile);
   const frozen=next(m=>{m.context.epoch=2;m.frameSeq--},518);
   assert.equal(frozen.v.stale,true);assert.ok(frozen.brief.sync);
   assert.equal(frozen.v.crewQt,null);assert.equal(frozen.brief.clock,undefined);
   const s=next(m=>m.context.epoch=2,71);
   assert.equal(s.v.home,'gunner');assert.ok(s.brief.gun.interrupted);
   assert.equal(s.v.crewQt.est,false);assert.equal(s.v.stale,false)
 });
 test(id+' | long gap, hull change and new system must not resume the previous gunner',()=>{
   for(const change of ['long','hull','system']){
    const next=seat(mobile),s=next(m=>{
     m.context.epoch=2;
     if(change==='hull')m.ship.code='OTHER';
     if(change==='system')m.nav.system='OTHER'
    },change==='long'?1800:540);
    assert.equal(s.v.home,'standby');assert.ok(!s.brief.gun)
   }
 });
 for(const role of ['GUNNER','CREW'])test(id+' | '+role+' to seated gap, walking, then return to live ETA',()=>{
   const next=seat(mobile,role);
   const prior=next().v.crewQt,first=next(leave).v.crewQt;
   assert.equal(first.est,true);assert.equal(first.due,prior.due);
   const walk=m=>{leave(m);m.context.motion='ON_FOOT';m.flags.onFoot=true};
   for(let i=0;i<20;i++)assert.equal(next(walk).v.crewQt.due,prior.due);
   const again=next(m=>m.quantum.etaSeconds=4);
   assert.equal(again.v.crewQt.est,false);assert.ok(again.v.crewQt.due<prior.due)
 });
 test(id+' | no destination guessing, no estimate from missing ETA or interrupted data',()=>{
   const next=seat(mobile);
   assert.equal(next(m=>delete m.quantum.dest).v.crewQt.name,undefined);
   assert.equal(next(m=>m.quantum.etaSeconds=null).v.crewQt.due,null);
   assert.equal(next(leave).v.crewQt,null);
   for(const edit of [m=>m.context.motion='EVA',m=>m.quantum.state='COOLDOWN',m=>m.nav.system='STANTON',
      m=>m.source='offline',m=>m.context.epoch=3,m=>m.quantum.dest='Other']){
      for(let i=0;i<10;i++)next();
      assert.ok(next(m=>{leave(m);edit(m)}).v.crewQt==null,String(edit))
   }
   next();assert.equal(next(leave,600).v.crewQt,null)
 });
 test(id+' | estimates expire without creating a pilot arrival',()=>{
   const next=seat(mobile,'CREW');
   next(m=>m.quantum.etaSeconds=1.2);assert.ok(next(leave).v.crewQt.est);
   for(let i=0;i<24;i++)next(leave);
   const s=next(leave);assert.equal(s.v.crewQt,null);assert.ok(!s.horizon);assert.ok(!s.v.notice)
 })
}
test('sensor rechecks are bounded, late data recovers without a second UAC prompt',()=>{
 let launches=0,ok=false;const work=[];
 const proc=Object.assign(new EventEmitter(),{unref(){}});
 const s=sensor.create({check:()=>ok,start(){launches++;return proc},log(){},changed(){},delay(fn){work.push(fn);return {}}});
 s.ensure();proc.emit('exit',5);assert.equal(s.state,'retry1');
 while(work.length){work.shift()();s.ensure()}
 assert.equal(launches,1);assert.equal(s.state,'stale');
 ok=true;s.observe(true);assert.equal(s.state,'shared');assert.equal(s.canRetry,false)
});
test('animation diagnostics require first paint and a recent frame at the actual end',()=>{
 for(const ok of [false,true]){
  const codes=[],probe=arrivalMonitor(x=>codes.push(x.playback)),trace=[{from:'quantum',to:'planet'}];
  const view={v:{},horizon:{kind:'arrival',end:2800}};
  assert.ok(probe.select(trace,view,true,10));assert.equal(probe.stage,'selected');
  probe.draw(10);
  if(ok&&probe.select(trace,view,true,2730))probe.draw(2730);
  probe.select(trace,{v:{}},false,2810);
  assert.deepEqual(codes,['confirmed','selected','drawn',ok?'complete':'interrupted'])
 }
});
