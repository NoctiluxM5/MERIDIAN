'use strict';
// Exercise the desktop and paired mobile projections with fake telemetry only.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const app=process.env.MERIDIAN_TEST_APP||path.resolve(__dirname,'../app');
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const env=vm.createContext({document:{body:{dataset:{mode:'demo'},append(){}},createElement:()=>({getContext:()=>({})})},window:{},console,Path2D:class{}});
for(const [,src] of read('demo.html').matchAll(/script src="(.*?)"/g))if(!src.endsWith('/player.js'))vm.runInContext(read(src),env,{filename:src});
const {Motion,horizonCheck}=vm.runInContext('({Motion,horizonCheck})',env);
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
function rig(mobile,start=472){
 const e=new Motion(),project=mobile?gauges():m=>m;
 let i=start-1;
 function frame(adjust=()=>{}){
   i++;const m=horizonCheck(i);m.source='live';adjust(m,i);
   e.step(project(m),i*50);e.step(null,i*50);
   return e.sample(i*50).current
 }
 function through(n,adjust){let z;while(i<n)z=frame(adjust);return z}
 return {e,frame,through}
}
const hole=m=>m.quantum={};
for(const mobile of [false,true]){
 const prefix=mobile?'mobile • ':'desktop • ';
 test(prefix+'confirmed exit carries the original travel ring, clock and destination exactly once',()=>{
   const r=rig(mobile);const last=r.through(599);assert.equal(last.key,'tunnel');
   const exit=r.frame();const a=exit.horizon;
   assert.equal(exit.key,'planet');assert.equal(a.kind,'arrival');assert.equal(a.target,'microTech');
   assert.equal(a.start,30000);assert.equal(a.trip.exit,a.start);assert.equal(a.trip.at,last.at);
   assert.equal(a.trip.v.model.frameSeq,last.v.model.frameSeq);
   for(let k=1;k<65;k++){
     const s=r.frame();assert.equal(s.horizon,a);assert.equal(s.extra.layer,null);
     assert.equal(r.e.sample(a.start+k*50+32).current.horizon,a)
   }
   const z=r.through(670);assert.equal(z.horizon,undefined);assert.equal(z.key,'flight')
 });
 test(prefix+'one missing drive packet at exit preserves the last ring, sustained loss cannot declare arrival',()=>{
   const r=rig(mobile);r.through(599);
   const waiting=r.frame(hole);assert.equal(waiting.key,'tunnel');assert.equal(waiting.v.model.frameSeq,599);
   const a=r.frame().horizon;assert.equal(a.kind,'arrival');assert.equal(a.trip.v.model.frameSeq,599);
   const b=rig(mobile);b.through(599);
   const late=b.through(604,hole);assert.notEqual(late.key,'tunnel');assert.equal(late.horizon,undefined);
   assert.notEqual(b.frame().horizon?.kind,'arrival')
 });
 test(prefix+'short state gap mid-flight never restarts the tunnel or creates an extra arrival',()=>{
   const r=rig(mobile);const start=r.through(559);
   for(let i=0;i<2;i++){
     const mid=r.frame(hole);assert.equal(mid.key,'tunnel');assert.equal(mid.at,start.at)
   }
   assert.equal(r.frame().at,start.at);assert.equal(r.through(600).horizon?.kind,'arrival')
 });
 test(prefix+'a threat preempts a reveal with no late replay',()=>{
   const r=rig(mobile);const first=r.through(603);assert.equal(first.horizon?.kind,'arrival');
   const attack=r.frame(m=>{m.context.lamps.misl='MAJOR_ON'});
   assert.equal(attack.horizon,undefined);assert.ok(attack.v.alarms.includes('MISSILE'));
   for(let i=0;i<66;i++)assert.equal(r.frame().horizon,undefined)
 });
 test(prefix+'cross-system handoff remains one continuous system scene, missing distance cannot claim an arrival',()=>{
   const r=rig(mobile,682);assert.equal(r.through(792).key,'tunnel');const a=r.frame().horizon;
   assert.equal(a.kind,'system');assert.equal(a.to,'PYRO');assert.equal(a.trip.exit,a.start);
   for(let i=0;i<98;i++)assert.equal(r.frame().horizon,a);
   const b=rig(mobile);b.through(599,m=>{m.quantum.remainingM=undefined});
   const z=b.frame();assert.equal(z.key,'ended');assert.equal(z.horizon?.kind,'exit');assert.equal(z.horizon.target,'microTech')
 })
}
