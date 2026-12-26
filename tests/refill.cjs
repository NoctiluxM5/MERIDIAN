'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {Briefing}=require(path.join(app,'src/renderer/v5/briefing.js'));
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));

function run(mobile){
 const b=new Briefing(),project=mobile?gauges():m=>m;
 let time=0,prev=null;
 const events=[];
 function tick(values={},count=1,edit=()=>{}){
  for(let i=0;i<count;i++){
   const m={context:{game:'IN_GAME'},source:'live',flags:{hasVehicle:true,landed:true},
    ship:{code:'A'},vitals:{health:100,hunger:88,thirst:89,...values},
    resources:{h2:80,qf:80,...values}};
   edit(m,i);time+=50;b.ingest(project(m),time);
   const c=b.refills.active;
   if(!c){prev=null;continue}
   if(c.at!==prev?.at)events.push([c.label,c.from,c.at]);
   const n=b.refills.constructor.value(c,time);
   assert.ok(n>=c.from&&n<=c.to&&c.from<c.to);
   if(prev?.at===c.at){
    assert.equal(c.from,prev.from);
    assert.ok(n>=prev.n,'rolling digits reversed')
   }
   prev={at:c.at,n,from:c.from}
  }
  return b.refills.active
 }
 return {tick,skip:ms=>time+=ms,events}
}
for(const mobile of [false,true]){
 const id=mobile?'Mobile':'Desktop';
 for(const [field,label] of Object.entries({health:'HEALTH',hunger:'FOOD',thirst:'WATER',qf:'Q-FUEL',h2:'H-FUEL'})){
  test(id+' | '+label+' tracks partial gains, holds 99, confirms 100 and re-arms',()=>{
   const {tick,events}=run(mobile),at=(value,n)=>tick({[field]:value},n);
   assert.equal(at(100,40),null);
   at(35,20);
   const c=at(85);
   assert.deepEqual([c.label,c.from,c.to,c.full],[label,35,85,false]);
   at(99.15,20);
   assert.equal(c.to,99);
   assert.equal(at(99.9,15).full,false);
   assert.equal(at(100).full,true);
   assert.equal(c.to,100);
   assert.equal(at(100,80),null);
   assert.equal(events.length,1);
   at(95,20);
   for(let i=1;i<=50;i++)at(95+i/10);
   assert.equal(at(100,16).full,true);
   assert.equal(events.length,2)
  });
  test(id+' | '+label+' rejects stale, missing and out-of-range baselines',()=>{
   for(const v of [null,undefined,NaN,-1,101]){
    const {tick,events}=run(mobile);
    tick({[field]:70},20);tick({[field]:v});tick({[field]:100},30);
    assert.equal(events.length,0)
   }
   const {tick,skip,events}=run(mobile);
   tick({[field]:70},20);skip(500);tick({[field]:100},30);
   assert.equal(events.length,0)
  })
 }
 test(id+' | two tanks keep their own endpoints even if they fill together',()=>{
  for(const skew of [0,3,11]){
   const {tick,events}=run(mobile);
   tick({qf:35,h2:69},20);tick({qf:35,h2:100},skew);
   const both={qf:85,h2:100};
   tick(both,200);
   assert.deepEqual(events.map(([label,from])=>[label,from]),skew?
    [['H-FUEL',69],['Q-FUEL',35]]:[['Q-FUEL',35],['H-FUEL',69]])
  }
 });
 test(id+' | first power, in-flight recovery and changing hull are silent',()=>{
  for(const edit of [m=>m.flags.landed=false,m=>m.ship.code='B',m=>m.flags.hasVehicle=false,
   m=>m.resources={h2:0},m=>m.resources={h2:0,qf:0},m=>m.context.game='LOADING']){
   const {tick,events}=run(mobile);
   tick({h2:65,qf:90},25,edit);tick({h2:100,qf:100},50);
   assert.equal(events.length,0)
  }
 });
 test(id+' | invalidation and life events prevent post-respawn celebration',()=>{
  for(const edit of [m=>m.vitals.health=0,m=>m.life={phase:'RESPAWN',serial:1,age:0},m=>m.source='offline']){
   const {tick,events}=run(mobile);
   tick({health:70},20);tick({},1,edit);tick({health:100},30);
   assert.equal(events.length,0)
  }
 });
 test(id+' | distinct vital recoveries are serialized without repeated events',()=>{
  const {tick,events}=run(mobile);
  tick({health:80},30);
  tick({health:100,hunger:100,thirst:100},220);
  assert.deepEqual(events.map(v=>v[0]),['HEALTH','WATER','FOOD'])
 });
 test(id+' | preserve the start of a drink, including the fractional first sip',()=>{
  const {tick,events}=run(mobile);
  const foot=m=>{m.flags={onFoot:true};m.ship=null};
  let c;
  for(const thirst of [38.96,39.12,48.06,57.07,66.16,75.01,83.13])c=tick({thirst},20,foot);
  assert.deepEqual([c.label,c.from,c.to,c.full],['WATER',39,83,false]);
  assert.equal(events.length,1)
 });
 test(id+' | idle jitter, isolated drops and unstable full readings',()=>{
  const {tick,events}=run(mobile);
  tick({thirst:65,qf:35.45,h2:99.85},20);
  tick({thirst:0,qf:35.55,h2:99.95});
  tick({thirst:65,qf:35.55,h2:99.95},80);
  assert.equal(events.length,0);
  assert.ok(tick({thirst:100,qf:35.55,h2:99.95},20).full);
  assert.equal(tick({thirst:99.6,qf:35.55,h2:99.95},1),null)
 });
 test(id+' | rebase a waiting tank after its original gain gets stale',()=>{
  const {tick,events}=run(mobile);
  tick({qf:35,h2:50},20);
  tick({},200,(m,i)=>{m.resources={qf:36+i/5,h2:i<170?63:85}});
  tick({qf:76,h2:85},150);
  assert.deepEqual(events.map(([label,from])=>[label,from]),[['Q-FUEL',35],['H-FUEL',63]])
 });
 test(id+' | a slow top-up stays in one slot through repeated rounding',()=>{
  const {tick,events}=run(mobile);
  tick({h2:35},20);
  tick({},200,(m,i)=>m.resources.h2=35+(i+1)/50);
  assert.equal(tick({h2:39}).to,39);
  assert.equal(tick({h2:39},80),null);
  assert.equal(events.length,1)
 })
}
