'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const app=process.env.MERIDIAN_TEST_APP||path.resolve(__dirname,'../app');
const {QTDrive:qt}=require(path.join(app,'src/renderer/v5/director.js'));
const source={source:'live',ship:{code:'ORIG_m80'},resources:{qf:92},quantum:{remainingM:54e9}};
const m=()=>structuredClone(source);
const hull=qt.lookup(source),xl=qt.models.find(d=>d.name==='XL-1');
test('catalogue, aliases, unknown hull',()=>{
 assert.equal(qt.models.length,59);assert.equal(hull[1],4.6);
 assert.equal(qt.lookup({ship:{name:'Origin M80'}}),hull);
 assert.equal(qt.estimate({...m(),ship:{name:'UNKNOWN'}}),null);
 assert.equal(qt.estimate({...m(),resources:{qf:null}}),null)
});
test('M80 factory fallback and calibration range with no destination',()=>{
 const a=m();a.quantum={};const f=qt.estimate(a);assert.equal(f.name,'Torrent');assert.equal(f.burn,null);
 assert.ok(Math.abs(f.range-192.3636)<.03)
});
test('XL-1 distance model and percent units',()=>{
 const f=qt.estimate(m(),{first:source.quantum.remainingM,fit:{lock:xl}});
 assert.ok(Math.abs(f.range-201.52381)<.001);assert.ok(Math.abs(f.burn-24.652174)<.001);
 assert.ok(Math.abs(f.arrival-67.347826)<.001);assert.ok(Math.abs(f.edge-.06336365)<1e-6);
 assert.ok(Math.abs(xl.seconds(xl.edge)-27.5461)<.001)
});
test('actual zero fuel, short triangular curve, stale distance',()=>{
 const a=m();a.resources.qf=0;a.quantum.remainingM=1e6;
 const r={first:1e6,fit:{lock:xl}};let f=qt.estimate(a,r);
 assert.equal(f.arrival,0);assert.equal(f.low,true);assert.equal(f.edge,.5);
 a.quantum.remainingM=null;assert.equal(qt.estimate(a,r).burn,null)
});
test('no inference from partial travel or two tiny samples',()=>{
 const r={at:0,first:6e10,launched:false};
 for(let i=0;i<20;i++)qt.update(m(),r,i*1100);
 assert.ok(!r.fit);r.launched=true;qt.update(m(),r,0);qt.update(m(),r,100);
 assert.ok(!r.fit.lock)
});
function simulate(d,withEta=true){
 const r={first:6e10,at:0,launched:true},a=m();
 const total=2*d.seconds(r.first/2);
 for(let i=1;i<=40;i++){
  const time=i*1.04;
  let lo=0,hi=r.first/2;
  for(let j=0;j<42;j++){let mid=(lo+hi)/2;if(d.seconds(mid)<time)lo=mid;else hi=mid}
  a.quantum.remainingM=r.first-hi;a.quantum.etaSeconds=withEta?total-time:null;
  qt.observe(r,a,time*1000,['synthetic'+d.size,1,d.index,''])
 }
 return r.fit
}
test('identification without ETA',()=>assert.equal(simulate(xl,false).lock?.name,'XL-1'));
for(const d of qt.models)test('profile '+d.name+' respects candidate separation',()=>{
 const f=simulate(d);assert.ok(f.samples.length<=12);
 if(f.lock)assert.equal(f.lock.name,d.name);
 else assert.ok(f.margin<=.08||f.votes<3)
});
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const env=vm.createContext({document:{body:{dataset:{mode:'demo'},append(){}},createElement:()=>({getContext:()=>({})})},window:{},console,Path2D:class{}});
for(const [,src] of read('demo.html').matchAll(/script src="(.*?)"/g))if(!src.endsWith('/player.js'))vm.runInContext(read(src),env,{filename:src});
const {Motion,horizonCheck,sampleFrame}=vm.runInContext('({Motion,horizonCheck,sampleFrame})',env);
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
for(const mobile of [false,true]){
 const name=mobile?'mobile':'desktop';
 function run(mode){
  const steps=[],e=new Motion(),project=mobile?gauges():m=>m;
  for(let i=0;i<=300;i++){
   const u=i*.05,seat=u<4||mode==='return'&&u>=7;
   const a=seat?horizonCheck(950):sampleFrame(120);
   a.source='live';a.frameSeq=i+1;a.context.epoch=1;a.telemetry.serverFps=28;
   a.location={hierarchy:[mode==='arrive'&&u>12?'Crusader':'400i']};a.nav={system:'STANTON'};a.contract={tracked:false};
   a.flight.masterMode='NAV';a.context.op='QUANTUM_NAVIGATION';a.resources.qf=78;
   a.quantum={state:u<1?'IDLE':'TRAVELING',dest:'Crusader',calibration:1,spool:1,etaSeconds:12-u,remainingM:Math.max(0,12-u)*1e8};
   if(!seat){a.quantum={};a.resources.qf=null;a.ship=null;a.context.motion='ON_FOOT';a.flags.hasVehicle=false;a.flags.onFoot=true}
   if(mode==='eva'&&u>=6)a.context.motion='EVA';
   e.step(project(a),i*50);e.step(null,i*50);const s=e.sample(i*50).current;
   steps.push({cabin:!!s.v.cabin,kind:s.horizon?.kind,first:s.v.transit?.first,home:s.v.home})
  }
  return steps
 }
 test(name+' cabin estimate expires without false arrival',()=>{const x=run('wait');assert.ok(x[105].cabin);assert.ok(!x.at(-1).cabin);assert.ok(!x.some(a=>a.kind==='arrival'))});
 test(name+' cabin confirmed location',()=>{const x=run('arrive');assert.equal(x[250].kind,'arrival')});
 test(name+' reseat preserves departure distance',()=>{const x=run('return');assert.equal(x[150].home,'quantum');assert.equal(x[150].first,x[70].first);assert.ok(!x[150].cabin)});
 test(name+' EVA removes cabin strip',()=>assert.ok(!run('eva')[135].cabin))
}
test('distance markers survive fuel dropout without inventing fuel or an unknown drive',()=>{
 const r={at:0,first:12.5e9,fit:{lock:xl}},a=m();
 a.resources.qf=null;
 for(const [p,phase] of [[.2,0],[.4,1],[.8,2]]){
  a.quantum.remainingM=r.first*(1-p);
  qt.update(a,r,p*1e5);
  assert.equal(r.forecast,null);
  assert.equal(r.phase,phase);
  assert.equal((r.profileEdge*100).toFixed(1),'27.4')
 }
 const unknown={first:r.first};
 qt.update({...a,ship:{name:'UNKNOWN'}},unknown,0);
 assert.equal(unknown.profileEdge,null);
 assert.equal(unknown.phase,undefined)
});
