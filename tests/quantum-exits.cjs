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
for(const mobile of [false,true]){
 const tag='Exit • '+(mobile?'mobile ':'desktop ');
 function target(state){return m=>{m.flight.masterMode='NAV';m.quantum={state,dest:'OM-1',calibration:1,spool:1}}}
 for(const mode of ['COOLDOWN','ALIGNING'])test(tag+mode+' new marker on exit preserves previous target, then releases',()=>{
  const r=replay(mobile);r.jump();
  const first=r.next(outside,target(mode));
  assert.equal(first.horizon?.kind,'arrival');assert.equal(first.horizon.target,'Levski');
  const later=r.cruise(36,outside,target('ALIGNING'));
  assert.equal(later.horizon?.kind,'arrival');assert.equal(later.horizon.start,first.horizon.start);
  assert.equal(r.cruise(60,outside,target('ALIGNING')).key,'align');
  assert.equal(r.sequence.filter(x=>x==='arrival').length,1)
 });
 test(tag+'cooldown stays on flight with server FPS, then folds',()=>{
  const r=replay(mobile);r.jump();
  const cool=m=>{target('COOLDOWN')(m);m.telemetry.serverFps=14};
  const s=r.cruise(160,outside,cool);
  assert.equal(s.key,'flight');assert.ok(s.extra.cooldown);assert.ok(s.brief.fps);assert.ok(!s.extra.layer);
  assert.ok(r.next().extra.cooldown?.end);assert.equal(r.cruise(9).extra.cooldown,null);
  assert.ok(!r.sequence.includes('cool'))
 });
 for(const scenario of ['missile','jump','far','stale','epoch','mid','early'])test(tag+scenario+' cannot be hidden by retarget protection',()=>{
  const r=replay(mobile);
  r.jump((q,j)=>{if(scenario==='far')q.remainingM+=2e6;if(scenario==='mid'&&j===2)q.dest='Other';if(scenario==='early')q.etaSeconds+=3});
  const s=r.next(outside,m=>{target('COOLDOWN')(m);if(scenario==='epoch')m.context.epoch=77},scenario==='stale'?600:50);
  if(['missile','jump'].includes(scenario)){
    assert.equal(s.horizon?.kind,'arrival');
    const n=r.next(outside,m=>{target(scenario==='jump'?'TRAVELING':'ALIGNING')(m);if(scenario==='missile')m.context.lamps.misl='MAJOR_FLASHING'});
    assert.notEqual(n.horizon?.kind,'arrival');if(scenario==='jump')assert.equal(n.key,'tunnel')
  }else assert.notEqual(s.horizon?.kind,'arrival')
 })
}
for(const mobile of [false,true]){
 const tag='Exit • '+(mobile?'mobile ':'desktop ');
 test(tag+'rounded last second needs explicit confirmation',()=>{
  for(const state of ['COOLDOWN','IDLE']){
   const r=replay(mobile);r.jump(q=>q.etaSeconds=Math.ceil(q.etaSeconds));
   const s=r.next(outside,m=>m.quantum={state});
   assert.equal(s.horizon?.kind==='arrival',state==='COOLDOWN')
  }
 });
 test(tag+'IDLE new marker waits briefly for actual cooling and reuses start',()=>{
  for(const [gap,dest,ok] of [[50,'OM-1',true],[475,'OM-1',false],[50,'OM-2',false]]){
   const r=replay(mobile);r.jump();
   const a=r.next(outside,m=>m.quantum={state:'IDLE',dest:'OM-1'});
   assert.equal(a.horizon?.kind,'exit');
   const s=r.next(outside,m=>m.quantum={state:'COOLDOWN',dest},gap);
   assert.equal(s.horizon?.kind==='arrival',ok);if(ok)assert.equal(a.horizon.start,s.horizon.start)
  }
 });
}
