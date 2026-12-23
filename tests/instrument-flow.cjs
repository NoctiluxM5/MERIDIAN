'use strict';
// Exercise the desktop and paired mobile projections with fake telemetry only.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const app=process.env.MERIDIAN_TEST_APP||path.resolve(__dirname,'../app');
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const env=vm.createContext({document:{body:{dataset:{mode:'demo'},append(){}},createElement:()=>({getContext:()=>({})})},window:{},console,Path2D:class{}});
for(const [,src] of read('demo.html').matchAll(/script src="(.*?)"/g))if(!src.endsWith('/player.js'))vm.runInContext(read(src),env,{filename:src});
const {Motion,horizonCheck,sampleFrame,FlightUI,InstrumentFlow}=vm.runInContext('({Motion,horizonCheck,sampleFrame,FlightUI,InstrumentFlow})',env);
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
function scripted(i,mode){
 const m=sampleFrame(mode==='foot'?210:260);m.frameSeq=i;m.source='live';m.contract={tracked:false};m.location={hierarchy:['STANTON']}; m.nav={system:'STANTON'};
 m.vitals.health=98;m.vitals.heartRate=72;
 if(mode==='foot')return m;
 m.ship={name:'Idris-M',manufacturer:'Aegis Dynamics',code:'AEGS_Idris_M'};
 m.flags.landed=false;m.flags.shieldPowered=true;m.defense.faces=[100,100,100,100];m.defense.hull=100;
 const f=m.flight,a=m.context; a.gear='RETRACTED';a.landingKnown=true;a.op='FLIGHT';a.lamps={};
 f.masterMode='SCM';f.boost.engaged=false;f.ifcs.coupled=true;
 f.heading=67.9;f.gForce=1.04;f.speedMps=480+Math.round(20*Math.sin(i*.06));
 f.radarAltitude=undefined;f.altitude=undefined;f.atmosphere=undefined;f.vsi=undefined;
 if(mode==='qt')m.quantum={state:'TRAVELING',dest:'Pyro',remainingM:7e6-(i-140)*47000,etaSeconds:9-(i-140)*.05,calibration:1,spool:1};
 if(mode==='abort')m.quantum={state:'COOLDOWN',spool:0,calibration:0};
 if(mode==='gun'){a.role='GUNNER';a.op='TURRET';a.turret=true;m.weapons.list=m.weapons.list.map((o,k)=>({...o,name:'M7A',powered:true,preset:k<2}))}
 if(mode==='quad'){m.defense.faces=[84,100,73,100];m.defense.shield=89}
 if(mode==='low'||mode==='gear'){f.radarAltitude=80;f.altitude=680;f.vsi=-26;f.speedMps=130;if(mode==='gear')a.gear='DEPLOYING'}
 if(mode==='planet'){f.radarAltitude=980;f.altitude=1590;f.vsi=1}
 return m
}
function rig(mobile,start=0){
 const e=new Motion(),project=mobile?gauges():m=>m;
 let i=start-1;
 function tick(mode,modify=()=>{}){
   ++i;const m=mode==='tour'?horizonCheck(i):scripted(i,mode);
   m.source='live';modify(m);e.step(project(m),i*50);e.step(null,i*50);
   return e.sample(i*50)
 }
 function through(end,mode,modify){
   let result;
   while(i<end)result=tick(mode,modify);
   return result
 }
 return {e,tick,through}
}
test('the G arc grows monotonically from the dial to the actual ETA radius, independent of aspect ratio',()=>{
 for(const g of [{x:832,y:351,cx:480,cy:299,k:1,zoom:1},{x:690,y:1230,cx:480,cy:935,k:1.71,zoom:1.55}]){
   let a=InstrumentFlow.orbit(0,g);
   assert.equal(a.x,g.x);assert.equal(a.y,g.y);assert.equal(a.r,76*g.k);assert.equal(a.a,2.045);
   for(let i=1;i<=120;i++){
     const b=InstrumentFlow.orbit(i/120,g);
     assert.ok(b.x<=a.x&&b.r>=a.r&&b.a>=a.a);a=b
   }
   assert.equal(a.x,g.cx);assert.equal(a.y,g.cy);assert.equal(a.r,187*g.zoom);assert.equal(a.a,Math.PI)
 }
});
for(const mobile of [false,true]){
 const side=mobile?'mobile':'desktop';
 test(side+' | MICROTECH exit → Pyro receives the displayed dial, never the fallback compass',()=>{
   const r=rig(mobile,452);
   const flight=r.through(686,'tour').current;
   assert.equal(flight.adaptive.mode,'DEEP');
   const h=r.tick('tour');
   assert.equal(h.current.key,'tunnel');assert.equal(h.old.transfer,'load');assert.equal(h.p,0);
   assert.equal(h.old.adaptive.g,flight.adaptive.g);assert.ok(h.old.brief.trace.length>1);
   assert.equal(h.old.frozen,34300);
   const first=h.current.v.model.quantum.remainingM;
   const travel=r.through(695,'tour');
   assert.ok(travel.current.v.model.quantum.remainingM<first);
   assert.ok(travel.p>0&&travel.p<1);
   assert.equal(r.through(710,'tour').old,null)
 });
 test(side+' | an unconfirmed exit cannot reset the mounted pilot instrument',()=>{
   const r=rig(mobile);const a=r.through(132,'deep').current;
   const b=r.tick('foot').current;
   assert.equal(b.v.home,'pilot');assert.equal(b.adaptive.mode,'DEEP');
   assert.equal(b.brief.modeAt,a.brief.modeAt);
   assert.equal(r.tick('deep').current.adaptive.mode,'DEEP');
   assert.equal(r.through(141,'foot').old.transfer,'pulse')
 });
 test(side+' | a missing G reading stays missing and a short hop goes straight to live guidance',()=>{
   const r=rig(mobile);r.through(139,'deep',m=>{m.flight.gForce=undefined});
   const h=r.tick('qt',m=>{m.quantum.etaSeconds=.91});
   assert.equal(h.old.transfer,'direct');assert.equal(h.old.adaptive.g,null);
   assert.equal(h.current.v.model.quantum.etaSeconds,.91);
   const n=r.tick('abort');
   assert.notEqual(n.current.key,'tunnel');assert.ok(!n.old?.transfer)
 });
 test(side+' | interrupted travel carries the split tunnel only on a confirmed dismount',()=>{
   const r=rig(mobile);r.through(139,'deep');r.through(203,'qt');
   assert.equal(r.through(230,'abort').current.horizon.kind,'interrupt');
   assert.equal(r.tick('foot').current.v.home,'pilot');
   const h=r.through(237,'foot');
   assert.equal(h.current.key,'pulse');assert.equal(h.old.transfer,'pulse');
   assert.equal(h.old.horizon.kind,'interrupt');assert.equal(r.through(254,'foot').old,null);
   const b=rig(mobile);b.through(139,'deep');b.through(203,'qt');
   const stayed=b.through(270,'abort');
   assert.equal(stayed.current.v.home,'pilot');assert.equal(stayed.old,null)
 });
 test(side+' | fire control passes 96 live marks to an actual impact on its first packet',()=>{
   const r=rig(mobile);r.through(139,'gun');
   const seat=r.through(146,'planet');
   assert.equal(seat.old.transfer,'fire');assert.equal(seat.current.extra.layer,null);
   const marks=InstrumentFlow.seatMarks(seat.current,0,seat.old.v.model.defense.faces);
   assert.equal(marks.length,96);assert.equal(marks.filter(Boolean).length,96);
   for(const a of marks)assert.ok(a.point(0).every(Number.isFinite)&&a.point(1).every(Number.isFinite));
   r.through(150,'planet');
   const hit=r.tick('quad'),e=hit.current.extra.layer;
   assert.equal(e.id,'quad');assert.equal(e.start,7550);assert.equal(hit.old,null);
   assert.ok(e.seatPhase>0&&e.seatPhase<1);assert.equal(hit.current.v.model.defense.faces[0],84);
   const c=rig(mobile);c.through(139,'gun');assert.equal(c.through(146,'foot').old.transfer,'fire')
 });
 test(side+' | no hit is invented during the seat change or retained after a ship change',()=>{
   const r=rig(mobile);r.through(139,'gun');
   const h=r.through(171,'planet');assert.equal(h.old,null);assert.equal(h.current.extra.layer,null);
   const z=rig(mobile);z.through(139,'gun');
   const swapped=z.through(146,'planet',m=>{m.ship.code='ORIG_400i';m.ship.name='400i'});
   assert.ok(!swapped.old?.transfer)
 });
 test(side+' | risk clears immediately on deployment and only the readout eases back',()=>{
   const r=rig(mobile);assert.ok(r.through(139,'low').current.brief.risk);
   const s=r.tick('gear').current;
   assert.equal(s.brief.risk,false);assert.equal(s.adaptive.risk,false);
   assert.equal(s.brief.releaseAt,7000);
   const z=FlightUI.pilotState(s,7.15);
   assert.equal(z.alert.u,0);assert.ok(z.alert.restore>0&&z.alert.restore<1);
   assert.equal(r.through(147,'gear').current.brief.releaseAt,null);
   assert.equal(r.tick('gear').current.extra.layer.id,'approach')
 });
 test(side+' | epoch change, stale link, interruption and incoming alarms abort ornamental motion',()=>{
   for(const kind of ['stale','abort','epoch','alert','vessel']){
     const r=rig(mobile);r.through(139,'deep',m=>{m.context.epoch=1});
     assert.equal(r.tick('qt',m=>{m.context.epoch=1}).old.transfer,'load');
     let n;
     if(kind==='stale'){r.e.step(null,7590);n=r.e.sample(7590)}
     else n=r.tick(kind==='abort'?'abort':'qt',m=>{
       m.context.epoch=kind==='epoch'?2:1;
       if(kind==='alert')m.context.lamps.prox='MAJOR_FLASHING';
       if(kind==='vessel'){m.ship.name='400i';m.ship.code='ORIG_400i'}
     });
     assert.ok(!n.old?.transfer,kind)
   }
 })
}
test('near arrival preempts a launch, an incomplete gauge blends, and reduced motion goes straight to live output',()=>{
 const r=rig(false);r.through(139,'deep');
 const h=r.tick('qt');assert.equal(h.old.transfer,'load');
 assert.equal(r.tick('qt',m=>{m.quantum.etaSeconds=.83}).old,null);
 const b=rig(false);b.through(52,'deep');
 assert.equal(b.tick('qt').old.transfer,'blend');
 const early=rig(false);early.through(29,'gun');
 assert.equal(early.through(36,'planet').old.transfer,'blend');
 let draws=0;
 vm.runInContext('quiet=true',env);
 try{
   InstrumentFlow.paint({...h,p:.3},7.3,()=>assert.fail('outgoing'),()=>{draws++});
   assert.equal(draws,1)
 }finally{vm.runInContext('quiet=false',env)}
});
