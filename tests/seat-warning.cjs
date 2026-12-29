'use strict';
// Generated packets. Assert the accepted seat, warning timeline and actual
// header text independently. Pixel geometry is checked separately in Chromium.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'),'src');
const {gauges}=require(path.join(root,'mobile-model.cjs'));
const read=f=>fs.readFileSync(path.join(root,'renderer',f),'utf8');
const labels=[];
function canvas(){
 const stack=[],gradient=()=>({addColorStop(){}});
 const ctx={globalAlpha:1,save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
  createLinearGradient:gradient,createRadialGradient:gradient,
  fillText(str){if(this.globalAlpha>.01)labels.push(str)},
  getImageData(){return {data:[0,0,0,255]}},
  measureText(t){const width=String(t).length*15;
   return {width,actualBoundingBoxRight:width,actualBoundingBoxLeft:0,actualBoundingBoxAscent:15,actualBoundingBoxDescent:2}}
 };
 for(const key of 'setTransform clearRect arc beginPath bezierCurveTo clip closePath drawImage ellipse fill fillRect lineTo moveTo quadraticCurveTo rect rotate scale stroke translate'.split(' '))ctx[key]=()=>{};
 return {getContext:()=>ctx}
}
const env=vm.createContext({window:{},Path2D:class{},document:{body:{dataset:{mode:'demo'},append(){}},createElement:canvas}});
for(const [,src] of read('demo.html').matchAll(/script src="(.*?)"/g))
 if(src!=='v5/player.js')vm.runInContext(read(src),env,{filename:src});
const {Motion,horizonCheck,stage,JourneyStrip,DisplayTheme}=vm.runInContext('({Motion,horizonCheck,stage,JourneyStrip,DisplayTheme})',env);
env.recordClock=s=>labels.push(s);
vm.runInContext("const originalNums=nums;nums=(s,...args)=>{if(s==='10:58'&&ctx.globalAlpha>.01)recordClock(s);return originalNums(s,...args)}",env);
function flight(mobile,home='GUNNER'){
 const e=new Motion(),project=mobile?gauges():m=>m;
 let now=0,seq=0,history;
 function send({role=home,ship='ANVL_Liberator',lamp='OFF',hp=98,hull=100,travel=false,
                faults={},duplicate=false,ammo=24,dt=50}={}){
  const m=horizonCheck(950),turret=role==='GUNNER';
  m.ship={name:ship,code:ship};m.source='live';m.frameSeq=String(duplicate?seq:++seq);
  Object.assign(m.context,{role,turret,epoch:1,motion:'SEATED',op:turret?'TURRET':role==='PILOT'?'FLIGHT':'NONE',
   missileKnown:lamp!=='UNSPECIFIED',lamps:{misl:lamp,...faults}});
  m.vitals.health=hp;m.defense.hull=hull;
  m.weapons.countermeasures=[{type:'DECOY',amount:ammo}];
  m.nav={site:'LITTLE TRACT',system:'NYX',body:'NYX I',reference:false,minute:658};
  if(travel)m.quantum={state:'TRAVELING',dest:'Levski',etaSeconds:8.3,remainingM:800000};
  now+=dt;e.step(project(m),now);e.step(null,now);history=e.sample(now);
  return history.current
 }
 function draw(theme){
  DisplayTheme.set(theme);labels.length=0;
  stage(history,now/1000);JourneyStrip.draw(history.current,now/1000);
  return labels.join('|')
 }
 function hold(n,options){let state;for(let i=0;i<n;i++)state=send(options);return state}
 hold(100);
 return {send,hold,draw}
}
const wpn={wpn:'MAJOR_ON'},missile={role:'CREW',lamp:'MAJOR_ON',ammo:9};
for(const mobile of [false,true]){
 const tag=mobile?'mobile':'desktop';
 for(const home of ['GUNNER','PILOT'])test(tag+' | '+home+' holds the instrument but not the missile lamp during seat confirmation',()=>{
  const f=flight(mobile,home);
  const alert=s=>home==='GUNNER'?s.brief.fc.threat:s.extra.flight.threat;
  for(let i=0;i<19;i++){
   const s=f.send(missile);
   assert.equal(s.v.home,home.toLowerCase());
   assert.equal(s.v.model.weapons.countermeasures[0].amount,24);
   assert.ok(s.v.alarms.includes('MISSILE'));
   assert.equal(alert(s).start,5050);
   assert.equal((s.brief.fc||s.extra.flight).volleys.length,0)
  }
  if(home==='GUNNER')assert.match(f.draw('dark'),/MISSILE/);
  assert.equal(alert(f.send({role:'CREW',lamp:'UNSPECIFIED'})).clear,null);
  const off=f.send({role:'CREW'});
  assert.ok(!off.v.alarms.includes('MISSILE'));assert.equal(alert(off).clear,6050);
  assert.equal(f.hold(7,{role:'CREW'}).v.home,'crew')
 });
 test(tag+' | a duplicate, different ship or stale candidate cannot inject a missile',()=>{
  for(const different of [{duplicate:true},{ship:'ORIG_400i'},{dt:550}]){
   const s=flight(mobile).send({...missile,...different});
   assert.ok(!s.v.alarms.includes('MISSILE'));assert.ok(!s.brief.fc?.threat)
  }
 });
 for(const theme of ['dark','light'])test(tag+' | '+theme+' fire control yields to missile, health, hull, then weapons',()=>{
  const f=flight(mobile),faults=wpn;
  assert.match(f.draw(theme),/10:58/);
  f.hold(16,{faults,hp:24,hull:21,lamp:'MAJOR_ON'});
  let text=f.draw(theme);
  assert.match(text,/MISSILE/);assert.doesNotMatch(text,/LOW HEALTH|LOW HULL|WEAPONS FAULT|10:58|REF/);
  f.hold(16,{faults,hp:24,hull:21});
  text=f.draw(theme);assert.match(text,/LOW HEALTH.*24%/);assert.doesNotMatch(text,/LOW HULL|WEAPONS FAULT|10:58|REF/);
  f.hold(16,{faults,hull:21});
  text=f.draw(theme);assert.match(text,/LOW HULL.*21%/);assert.doesNotMatch(text,/WEAPONS FAULT|10:58|REF/);
  f.hold(16,{faults});
  text=f.draw(theme);assert.match(text,/WEAPONS FAULT/);assert.doesNotMatch(text,/10:58|REF|GUNNER/);
  f.hold(24);text=f.draw(theme);assert.match(text,/10:58/);assert.match(text,/GUNNER/);
  assert.doesNotMatch(text,/MISSILE|LOW HEALTH|LOW HULL|WEAPONS FAULT/)
 });
 for(const home of ['GUNNER','CREW'])test(tag+' | '+home+' suppresses only travel THR and restores it on exit',()=>{
  const f=flight(mobile,home),faults={thr:'MAJOR_ON'};
  assert.ok(f.send({faults}).v.alarms.includes('THR'));
  const cut=f.send({faults,travel:true});
  assert.ok(!cut.v.alarms.includes('THR'));assert.ok(!cut.extra.ann?.keys.includes('THR'));
  const s=f.hold(16,{faults:{...faults,...wpn},travel:true});
  assert.deepEqual(Array.from(s.v.alarms),['WPN']);
  if(home==='GUNNER'){
   const text=f.draw('dark');assert.match(text,/WEAPONS FAULT/);assert.doesNotMatch(text,/THRUSTER|ETA|10:58|REF/);
   f.hold(22,{faults,travel:true});assert.match(f.draw('dark'),/ETA/)
  }
  assert.ok(f.send({faults}).v.alarms.includes('THR'))
 });
}
