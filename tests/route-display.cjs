'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'),'src');
const {routeDisplay}=require(path.join(root,'telemetry/route-display.cjs'));
const {gauges}=require(path.join(root,'mobile-model.cjs'));
const m=(left,state='TRAVELING')=>({source:'live',ship:{code:'400i'},flags:{hasVehicle:true},context:{session:1,epoch:1,game:'IN_GAME',role:'PILOT'},quantum:{state,dest:'microTech',remainingM:left}});
function launch(){
 const r=routeDisplay();r.stamp(m(null,'ALIGNING'),0);r.stamp(m(10000),50);r.stamp(m(9000),100);return r
}
test('resume over 1.5s gap restores only cosmetic percentage, no distance or ETA synthesis',()=>{
 const r=launch(),sample=m(2500);sample.context.epoch++;
 const original=JSON.stringify(sample),out=r.stamp(sample,1600);
 assert.equal(out.routeFraction,.75);assert.equal(gauges()(out).routeFraction,.75);
 assert.equal(JSON.stringify(sample),original);
 assert.equal(r.stamp(m(null),1700).routeFraction,.75);assert.equal(r.stamp(m(null),2450).routeFraction,undefined)
});
test('no restart, reuse or synthetic percentage on unobserved departure',()=>{
 assert.equal(routeDisplay().stamp(m(4000),1000).routeFraction,undefined);
 for(const edit of [x=>x.context.session++,x=>x.ship.code='Fury',x=>x.quantum.dest='Pyro',x=>x.flags.hasVehicle=false,x=>x.context.role='GUNNER',x=>x.quantum.remainingM=10000]){
  const r=launch(),x=m(4000);edit(x);assert.equal(r.stamp(x,200).routeFraction,undefined)
 }
 assert.equal(launch().stamp(m(100),4000).routeFraction,undefined);
 const r=launch();r.stamp(m(null,'IDLE'),150);assert.equal(r.stamp(m(2000),200).routeFraction,0)
});
