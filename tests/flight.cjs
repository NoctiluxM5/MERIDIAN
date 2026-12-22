'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {AdaptivePilot}=require(require('node:path').resolve(process.env.MERIDIAN_TEST_APP||__dirname+'/../app','src/renderer/v5/adaptive.js'));
function fixture(){
 const p=new AdaptivePilot();let t=-50;
 const model={ship:{name:'simulated'},source:'live',flags:{landed:false,hasVehicle:true},context:{game:'IN_GAME',motion:'SEATED',kind:'SPACESHIP',role:'PILOT',lamps:{}},flight:{speedMps:110,gForce:.2,heading:80,radarAltitude:590,altitude:880,vsi:0,boost:{engaged:false}}};
 const f=model.flight;
 function frame(ms=50,accept=true){t+=ms;model.frameSeq=String(t);return p.step(model,t,accept)}
 function hold(n){let a;for(let i=0;i<n;i++)a=frame();return a}
 return {model,f,p,frame,hold}
}
test('250 metre gate, 350 metre exit and a broken dwell',()=>{
 const {f,frame,hold}=fixture();assert.equal(frame().mode,'PLANET');f.radarAltitude=250;
 assert.equal(hold(7).mode,'PLANET');f.radarAltitude=251;frame();f.radarAltitude=249;assert.equal(hold(7).mode,'PLANET');
 assert.equal(frame().mode,'LOW');f.radarAltitude=350;assert.equal(hold(35).mode,'LOW');
 f.radarAltitude=351;assert.equal(hold(24).mode,'LOW');assert.equal(frame().mode,'PLANET')
});
test('120 m and −30 m/s, no early warning. Alert overrides delayed low-altitude mode',()=>{
 const {f,frame,hold}=fixture();frame();f.radarAltitude=120;f.vsi=-30;
 assert.equal(hold(3).risk,false);const a=frame();assert.ok(a.risk);assert.equal(a.mode,'LOW');
 f.vsi=-5;assert.equal(hold(5).risk,true);assert.equal(frame().risk,false)
});
test('does not use MSL or a sentinel for ground clearance',()=>{
 const {f,hold}=fixture();f.altitude=12;f.vsi=-52;
 for(const h of [undefined,0,NaN,-12,3.4028235e38]){
  f.radarAltitude=h;const a=hold(10);assert.equal(a.risk,false);assert.equal(a.altitudeSource,'MSL');assert.equal(a.agl,null)
 }
});
test('slow landing and fast but distant descent remain quiet',()=>{
 const {f,hold}=fixture();for(const [agl,vsi] of [[100,-20],[6,-4],[121,-44],[20,6],[11,NaN],[12,-3.4e38]]){
  f.radarAltitude=agl;f.vsi=vsi;assert.equal(hold(12).risk,false);
 }
});
test('touchdown cancels risk and keeps a zero reading',()=>{
 const {f,model,hold,frame}=fixture();f.radarAltitude=56;f.vsi=-22;assert.equal(hold(6).risk,true);
 model.flags.landed=true;f.radarAltitude=0;const a=frame();assert.equal(a.mode,'PARK');assert.equal(a.agl,0);assert.equal(a.risk,false)
});
test('a constant heading alone is no fault, even due north',()=>{
 const {f,hold}=fixture();f.heading=0;const a=hold(200);assert.equal(a.mode,'PLANET');assert.equal(a.bearing,0);assert.equal(a.headingValid,true)
});
test('suspected stagnant bearing needs a second signal and recovered changes for one second',()=>{
 const {f,hold,frame}=fixture();hold(120);f.speedMps=152;assert.equal(frame().mode,'ALT');
 for(let i=0;i<20;i++){f.heading=(355+i)%360;assert.equal(frame().mode,'ALT')}
 f.heading=15;assert.equal(frame().mode,'PLANET')
});
test('invalid heading becomes backup, low altitude wins and stale heading stays hidden',()=>{
 const {f,hold,frame}=fixture();frame();f.heading=undefined;assert.equal(hold(10).mode,'PLANET');
 assert.equal(frame().mode,'ALT');f.radarAltitude=112;const a=hold(8);assert.equal(a.mode,'LOW');assert.equal(a.bearing,null)
});
test('deep space persists with valid heading, steady flight exits on boost',()=>{
 const {f,frame,hold}=fixture();frame();delete f.altitude;delete f.radarAltitude;f.atmosphere=.01;
 assert.equal(hold(60).mode,'PLANET');delete f.atmosphere;assert.equal(hold(40).mode,'PLANET');
 assert.equal(frame().mode,'DEEP');assert.equal(hold(159).quiet,false);assert.ok(frame().quiet);
 f.boost.engaged=true;assert.equal(frame().quiet,false)
});
test('short 120 G samples are rejected but sustained 21 G is retained',()=>{
 const {f,hold,frame}=fixture();f.gForce=2;hold(7);f.gForce=120;assert.equal(hold(4).g,2);
 f.gForce=2;hold(5);f.gForce=21;assert.ok(hold(20).g>19);f.gForce=undefined;assert.equal(frame().g,null)
});
test('signed speed slope and bounded history ignore long gaps',()=>{
 const {f,p,frame}=fixture();for(let j=0;j<230;j++){f.speedMps=225-.4*j;frame()}
 assert.ok(Math.abs(p.current.acceleration+8)<.01);assert.ok(p.speedTrace().length<=201);
 assert.equal(p.speedTrace().at(0)[0],-10000);assert.equal(frame(850).acceleration,null);assert.equal(p.speedTrace().length,1)
});
test('rendering an old or unaccepted frame cannot create a terrain alert',()=>{
 const {f,p,model,frame}=fixture();f.radarAltitude=39;f.vsi=-32;frame();
 assert.ok(!p.step(model,300).risk);assert.ok(!p.step(model,400,false).risk);assert.equal(p.step(null,550,false),null)
});
test('seat transfer, surface vehicles and quantum transit yield the entire display',()=>{
 const {model,frame}=fixture();for(const [key,val] of [['role','GUNNER'],['motion','EVA'],['op','TURRET'],['kind','GROUND'],['role','CREW']]){
   const prev=model.context[key];assert.ok(frame());model.context[key]=val;assert.equal(frame(),null);model.context[key]=prev
 }
 model.quantum={state:'TRAVELING'};assert.equal(frame(),null)
});
test('accepted sample clock cannot run backwards',()=>{
 const {model,p,frame}=fixture();frame();const last=frame();model.frameSeq='800';assert.strictEqual(p.step(model,40),last)
});
