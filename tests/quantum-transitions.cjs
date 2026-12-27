'use strict';
// Levski quantum exit, actual director and display projections. Synthetic telemetry only.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const app=process.env.MERIDIAN_TEST_APP||path.resolve(__dirname,'../app');
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const env=vm.createContext({document:{body:{dataset:{mode:'demo'},append(){}},createElement:()=>({getContext:()=>({})})},window:{},console,Path2D:class{}});
for(const [,src] of read('demo.html').matchAll(/script src="(.*?)"/g))if(!src.endsWith('/player.js'))vm.runInContext(read(src),env,{filename:src});
const {Motion,horizonCheck}=vm.runInContext('({Motion,horizonCheck})',env);
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
const {navigation}=require(path.join(app,'src/telemetry/navigation.cjs'));
const {withContext}=require(path.join(app,'src/telemetry/context.cjs'));
const {buildLiveModel}=require(path.join(app,'src/telemetry/live-service.cjs'));
const outside=['Nyx'],port=['Nyx','Delamar','Levski'];
const absent=()=>{};
function replay(mobile){
 const e=new Motion(),project=mobile?gauges():m=>m;
 let index=0,now=-50,prev;
 const states=[],sequence=[];
 function next(rows=outside,edit=absent,gap=50){
    now+=gap;const m=horizonCheck(950);m.frameSeq=++index;m.source='live';
    m.nav=navigation(rows);m.location={hierarchy:rows.slice()};edit(m);
    e.step(project(m),now);e.step(null,now);
    const s=e.sample(now).current,a=s.horizon;
    const view=a?.kind||s.extra.layer?.id||s.key;
    states.push({view,time:now,target:a?.target,sceneAt:a?.start});
    if(view!==prev){sequence.push(view);prev=view}
    return s
 }
 function cruise(count=50,rows=outside,fn=absent){let s;for(let i=0;i<count;i++)s=next(rows,fn);return s}
 function jump(edit=absent,rows=outside){
   let last;
   for(let j=80;j>0;j--){
     last=next(rows,m=>{
       const eta=j/20;
       m.quantum={state:'TRAVELING',dest:'Levski',etaSeconds:eta,remainingM:Math.round(110000*eta**2)};
       edit(m.quantum,j,m)
     })
   }
   assert.equal(last.key,'tunnel');return last
 }
 cruise();return {e,sequence,states,jump,next,cruise,time:()=>now}
}
const cutoff=(q,j)=>{if(j<6){q.dest=undefined;q.etaSeconds=null;q.remainingM=null}};
for(const mobile of [false,true]){
 const tag=mobile?'mobile ':'desktop ';
 const q=(state,dest,extra={})=>m=>m.quantum={state,dest,...extra};
 const end=q('COOLDOWN');
 test(tag+'long leg, rounded ETA and early target clear',()=>{
  for(const dest of ['Levski','Orison','OM-4','Area18','New Babbage','Lorville','Checkmate']){
   const r=replay(mobile);
   for(let i=600;i>0;i--)r.next(outside,q('TRAVELING',i>5?dest:null,{remainingM:i*i*15000,etaSeconds:Math.ceil(i/20)}));
   const s=r.next(outside,end);assert.equal(s.horizon?.kind,'arrival');assert.equal(s.horizon.target,dest);
   r.cruise(80,outside,end);assert.equal(r.sequence.filter(x=>x==='arrival').length,1)
  }
 });
 test(tag+'stay READY until real cancellation',()=>{
   const r=replay(mobile),ready=q('ALIGNING','Levski',{spool:1,calibration:1});
   assert.equal(r.cruise(240,outside,ready).key,'align');
   assert.equal(r.next(outside,q('OFF')).key,'flight')
 });
 test(tag+'fuel during travel',()=>{
  const r=replay(mobile);
  r.cruise(16,outside,m=>{m.resources.qf=80});
  for(const n of [76,74,51,49,26,24]){
    let s=r.next(outside,m=>{q('TRAVELING','Orison',{etaSeconds:34})(m);m.resources.qf=n});
    if(n%25===24)assert.equal(s.extra.qFuel?.band,n+1)
  }
 });
 test(tag+'20 cycles each of terminal dropout, early abort, seat loss, link hold, late cooldown, ship change, reordered frame',()=>{
  for(let i=0;i<20;i++)for(const mode of ['drop','abort','seat','link','cool','ship','order']){
   const r=replay(mobile);
   r.jump((q,j,m)=>{if(mode==='drop'&&j<5)cutoff(q,j);
    if(mode==='abort'){q.etaSeconds+=10;q.remainingM+=2e6}
    if(mode==='order'&&j===2)m.frameSeq-=4;
    if(mode==='cool')q.remainingM=null
   });
   if(mode==='cool')r.next(outside,q(undefined));
   const s=r.next(outside,m=>{end(m);if(mode==='seat')m.context.role='CREW';if(mode==='ship')m.ship.code='other'},mode==='link'?750:50);
   assert.equal(s.horizon?.kind==='arrival',['drop','order','cool'].includes(mode),mode)
  }
 });
}
const sensors=require(path.join(app,'src/sensor-manager.cjs')), {EventEmitter}=require('node:events');
for(const code of [0,2,3,4,5])test('sensor process ownership '+code,()=>{
 let launched=0,ok=code===0;
 const child=Object.assign(new EventEmitter(),{unref(){}});
 const s=sensors.create({check:()=>ok,start(){launched++;return child},log(){},changed(){},delay:()=>({})});
 s.ensure();s.ensure();assert.equal(launched,ok?0:1);
 if(!ok){child.emit('exit',code);s.ensure();assert.equal(launched,1);assert.ok(s.message('zh-CN'))}
});
test('sensor becomes ready without a second permission request',()=>{
 let fresh=false,fire;
 const child=Object.assign(new EventEmitter(),{unref(){}});
 const s=sensors.create({check:()=>fresh,start:()=>child,log(){},changed(){},delay:fn=>{fire=fn;return {}}});
 s.ensure();fresh=true;fire();assert.equal(s.state,'ready')
});
for(const mobile of [true,false]){
 const name=mobile?'mobile ':'desktop ';
 test(name+'rounded approach → IDLE → delayed cooldown confirms once',()=>{
  const r=replay(mobile);r.jump((q,j)=>{q.etaSeconds=Math.ceil(j/20);q.remainingM=j*j*j*8000});
  let s=r.next();assert.notEqual(s.horizon?.kind,'arrival');
  const start=s.v.notice.start;
  s=r.next(outside,m=>m.quantum.state='COOLDOWN');
  assert.equal(s.horizon?.kind,'arrival');assert.equal(s.horizon.start,start);
  r.cruise(110);assert.equal(r.sequence.filter(x=>x==='arrival').length,1)
 });
 test(name+'approaching, rebound and terminal pulse are separate',()=>{
  const r=replay(mobile);
  const tick=eta=>r.next(outside,m=>m.quantum={state:'TRAVELING',dest:'Levski',etaSeconds:eta});
  assert.ok(tick(13).v.transit.approach==null);
  const stamp=tick(12).v.transit.approach;assert.ok(stamp>0);
  assert.equal(tick(12.5).v.transit.approach,stamp);
  assert.equal(tick(7).v.cue,null);assert.ok(tick(4.5).v.cue>0);
  const first=tick(1.05).v.transit.fireAt;assert.equal(tick(.98).v.transit.fireAt,first)
 });
 test(name+'target reset, brief hole, READY, then genuine OFF',()=>{
   const r=replay(mobile),lock=m=>{m.flight.masterMode='NAV';m.quantum={state:'ALIGNING',dest:'Levski',spool:1,calibration:1}};
   let s=r.cruise(16,outside,lock);
   const at=s.at;
   s=r.next(outside,m=>{lock(m);m.quantum.state=undefined});assert.equal(s.key,'align');
   s=r.cruise(160,outside,m=>{lock(m);m.quantum.state='IDLE';m.quantum.dest='Orison'});
   assert.equal(s.at,at);assert.equal(s.v.model.quantum.dest,'Orison');
   assert.equal(r.next(outside,m=>m.quantum={state:'OFF'}).key,'flight')
 });
 test(name+'fuel multi-step, no page replay or false restore',()=>{
  const r=replay(mobile);r.cruise(15,outside,m=>m.resources.qf=82);
  const fuel=q=>r.next(outside,m=>{m.quantum={state:'TRAVELING',dest:'Levski',etaSeconds:26};m.resources.qf=q});
  assert.equal(fuel(23).extra.qFuel.band,25);
  for(let i=0;i<44;i++)fuel(i%2?24:26);
  assert.equal(fuel(24).extra.qFuel,null);
  fuel(undefined);assert.equal(fuel(10).extra.qFuel,null);
  for(let i=0;i<16;i++)fuel(80);
  assert.equal(fuel(73).extra.qFuel.band,75);
  assert.equal(r.next().extra.qFuel,null)
 });
}
for(const mobile of [true,false])test((mobile?'mobile':'desktop')+' unconfirmed range outside final fraction does not count',()=>{
 const r=replay(mobile);r.jump((q,j)=>{q.etaSeconds=Math.ceil(j/20);q.remainingM=j*j*12000});
 r.next();const s=r.next(outside,m=>m.quantum.state='COOLDOWN');
 assert.notEqual(s.horizon?.kind,'arrival')
});
