'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {Briefing}=require(path.join(app,'src/renderer/v5/briefing.js'));
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));

function run(mobile=false){
 const b=new Briefing(),project=mobile?gauges():m=>m;
 let time=0;
 function tick(values={},count=1,edit=()=>{}){
  for(let i=0;i<count;i++){
   const m={context:{game:'IN_GAME'},source:'live',flags:{hasVehicle:true,landed:true},
    ship:{code:'A'},vitals:{health:100,hunger:88,thirst:89,...values},
    resources:{h2:80,qf:80,...values}};
   edit(m,i);time+=50;b.ingest(project(m),time)
  }
  return b.refills.active?.label??null
 }
 return {b,tick,skip:ms=>time+=ms}
}
for(const mobile of [false,true]){
 const id=mobile?'Mobile':'Desktop';
 for(const [field,label] of Object.entries({health:'HEALTH',hunger:'FOOD',thirst:'WATER',qf:'Q-FUEL',h2:'H-FUEL'})){
  test(id+' | '+label+' requires a rise, stable full, expiry and re-arm',()=>{
   const {tick}=run(mobile),at=(value,n)=>tick({[field]:value},n);
   assert.equal(at(100,40),null);
   at(68,20);assert.equal(at(99.15,20),null);
   at(100,3);assert.equal(at(95,20),null);
   assert.equal(at(99.9,15),null);
   assert.equal(at(100,1),label);
   assert.equal(at(100,39),label);
   assert.equal(at(100,1),null);
   at(99.6,16);assert.equal(at(100,35),null);
   at(95,20);
   for(let i=1;i<=50;i++)assert.equal(at(95+i/10,1),null);
   assert.equal(at(100,16),label)
  });
  test(id+' | '+label+' rejects stale, missing and out-of-range baselines',()=>{
   for(const v of [null,undefined,NaN,-1,101]){
    const {tick}=run(mobile);
    tick({[field]:70},20);tick({[field]:v});
    assert.equal(tick({[field]:100},30),null)
   }
   const {tick,skip}=run(mobile);
   tick({[field]:70},20);skip(500);assert.equal(tick({[field]:100},30),null)
  })
 }
 test(id+' | two fuel readings converge once, including staggered updates',()=>{
  for(const skew of [0,3,11]){
   const {tick}=run(mobile);
   tick({},20);
   for(let i=0;i<skew;i++)assert.equal(tick({h2:100}),null);
   for(let i=0;i<15;i++)assert.equal(tick({qf:100,h2:100}),null);
   assert.equal(tick({qf:100,h2:100}),'FUEL');
   assert.equal(tick({qf:100,h2:100},40),null)
  }
 });
 test(id+' | first power, in-flight recovery and changing hull are silent',()=>{
  for(const edit of [m=>m.flags.landed=false,m=>m.ship.code='B',m=>m.flags.hasVehicle=false,
   m=>m.resources={h2:0},m=>m.resources={h2:0,qf:0},m=>m.context.game='LOADING']){
   const {tick}=run(mobile);
   tick({h2:65,qf:90},25,edit);assert.equal(tick({h2:100,qf:100},24),null)
  }
 });
 test(id+' | invalidation and life events prevent post-respawn celebration',()=>{
  for(const edit of [m=>m.vitals.health=0,m=>m.life={phase:'RESPAWN',serial:1,age:0},m=>m.source='offline']){
   const {tick}=run(mobile);
   tick({health:70},20);tick({},1,edit);assert.equal(tick({health:100},30),null)
  }
 });
 test(id+' | distinct vital recoveries are serialized without repeated events',()=>{
  const {tick}=run(mobile);
  tick({health:80},30);
  const all={health:100,hunger:100,thirst:100};
  assert.equal(tick(all,16),'HEALTH');
  assert.equal(tick(all,40),'WATER');assert.equal(tick(all,40),'FOOD');
  assert.equal(tick(all,40),null)
 })
}
