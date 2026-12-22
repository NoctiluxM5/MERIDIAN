'use strict';
// Levski location, display, and preemption. Synthetic telemetry only.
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
const here=['Nyx','Delamar','Levski'],parent=['Nyx','Delamar'];
function resolve(rows){
 const raw={actor:{state:{location:{hierarchy:rows}}},vehicle:{state:{}}};
 return withContext(buildLiveModel(raw,1000),raw)
}
test('Levski | bare port, localized names, starmap ID and nested actor hierarchy map without a fabricated local clock',()=>{
 for(const rows of [here,['Nyx','Levski'],['Levski'],['NYX System','DELAMAR',{displayName:'LEVSKI',id:'unknown'}],
   [{displayName:'尼克斯星系'},{displayName:'列夫斯基'}],['Nyx',{id:'Nyx_Delamar_LandingZone_Levski'}],
   ['Nyx',{id:'468d4102-a210-47b5-8bc3-084f791a173c'},'Hangar']]){
    const m=resolve(rows),out=gauges()(m);
    for(const nav of [m.nav,out.nav]){
      assert.equal(nav.city,'LEVSKI');assert.equal(nav.body,'DELAMAR');assert.equal(nav.site,'LEVSKI');
      assert.equal(nav.system,rows.length===1?undefined:'NYX');
      for(const key of ['minute','rise','set','phase','reference','id','hierarchy'])assert.ok(!(key in nav))
    }
 }
});
test('Levski | conflicts, station names, gateway, parent asteroid and incidental text cannot substitute for the actual site',()=>{
 for(const rows of [[],parent,['Nyx'],['Delamar'],['Stanton','Levski'],['Pyro','Levski'],['Hurston','Levski'],
   ['Nyx','Levski Gateway'],['Nyx',{displayName:'Levski Station'}],['Nyx','Route to Levski'],['Nyx','Levski Jump Point']]){
   assert.notEqual(navigation(rows)?.city,'LEVSKI')
 }
});
function rig(mobile,deep=false){
 const e=new Motion(),project=mobile?gauges():m=>m;let i=-1,prior='',events=[],views=[];
 function go(n,rows=here,adjust){
   let s;for(let j=0;j<n;j++){
     const m=horizonCheck(950);m.frameSeq=++i;m.source='live';
     if(deep){delete m.flight.radarAltitude;delete m.flight.altitude;delete m.flight.vsi}
     m.nav=navigation(rows);m.location={hierarchy:rows.slice()};
     if(adjust)adjust(m,j);
     const t=i*50;e.step(project(m),t);e.step(null,t);s=e.sample(t).current;
     const a=s.horizon,k=a?.kind||'';
     if(k&&k!==prior)events.push(k);
     prior=k;views.push(k)
   }return s
 }
 return {go,events,e,views}
}
for(const mobile of [false,true]){
 const label='Levski | '+(mobile?'phone':'desktop')+' | ';
 test(label+'stable planetary and vacuum entry, 5.3 s once, no second visit or invented solar dial',()=>{
   for(const vacuum of [false,true]){
     const {go,events,views}=rig(mobile,vacuum);
     go(90,parent);assert.equal(go(12).horizon,undefined);
     const s=go(1);assert.equal(s.adaptive.mode,vacuum?'DEEP':'PLANET');
     const a=s.horizon;assert.equal(a?.city,'LEVSKI');assert.equal(a.end-a.start,5300);
     assert.equal(go(105).horizon,a);assert.equal(go(1).horizon,undefined);
     go(32,parent);go(450);assert.deepEqual(events,['city']);assert.equal(views.filter(k=>k==='city').length,106)
   }
 });
 test(label+'dwell requires continuous evidence, short missing name during playback does not flicker, sustained loss drops city',()=>{
   const {go,events}=rig(mobile);go(90,parent);go(1);go(10,parent);go(7);go(9,parent);
   assert.deepEqual(events,[]);const a=go(14).horizon;assert.equal(a?.city,'LEVSKI');
   assert.equal(go(1,parent).horizon,a);assert.equal(go(1).horizon,a);
   assert.equal(go(14,parent).horizon,undefined);go(45);assert.deepEqual(events,['city'])
 });
 test(label+'a destination alone is insufficient, a confirmed stop follows an existing QT exit',()=>{
   for(const reached of [false,true]){
    const {go,events}=rig(mobile);
    go(50,parent);
    go(45,parent,(m,j)=>m.quantum={state:'TRAVELING',dest:'Levski',etaSeconds:(45-j)*.05,remainingM:(44-j)*1480});
    const rows=reached?here:parent;
    assert.equal(go(1,rows).horizon?.kind,'arrival');go(211,rows);
    assert.deepEqual(events,reached?['arrival','city']:['arrival'])
   }
 });
 test(label+'cross system scene precedes the landing zone, naming only the star never shows a port',()=>{
   const {go,events}=rig(mobile);go(80,['Stanton']);go(150,parent);
   assert.deepEqual(events,['system']);go(130);assert.deepEqual(events,['system','city'])
 });
 test(label+'gear, low altitude, hangar and trigger proximity keep priority',()=>{
   for(const adjust of [m=>m.context.gear='DEPLOYED',m=>m.flight.radarAltitude=100,
    m=>{m.flags.landed=true;m.context.gear='DEPLOYED';m.flight.speedMps=0},
    m=>m.context.lamps.prox='MAJOR_FLASHING']){
     const {go,events}=rig(mobile);go(90,parent,adjust);go(132,here,adjust);
     assert.ok(!events.includes('city'))
   }
 });
 test(label+'missile, gear extension and loss of link preempt a running scene, no delayed replay',()=>{
   for(const what of ['missile','gear','link']){
     const {go,e,events}=rig(mobile);go(80,parent);const a=go(22).horizon;assert.equal(a?.city,'LEVSKI');
     if(what==='link'){
       e.step(null,5800);assert.equal(e.sample(5800).current.horizon,undefined)
     }else{
       const s=go(1,here,m=>{if(what==='gear')m.context.gear='DEPLOYING';else m.context.lamps.misl='MAJOR_FLASHING'});
       assert.equal(s.horizon,undefined);go(145);assert.deepEqual(events,['city'])
     }
   }
 });
}
test('Levski | complete demo keeps the four other visits and shows Levski once on both projections',()=>{
 for(const mobile of [false,true]){
   const e=new Motion(),project=mobile?gauges():m=>m,cities=[];let last=null;
   for(let i=0;i<2160;i++){
     const t=i*50;e.step(project(horizonCheck(i)),t);
     const a=e.sample(t).current.horizon;
     if(a?.kind==='city'&&last!==a.start){cities.push([a.city,t]);last=a.start}
   }
   assert.deepEqual(cities.map(x=>x[0]),['LORVILLE','AREA18','ORISON','NEW BABBAGE','LEVSKI']);
   assert.equal(cities.at(-1)[1],92400)
 }
});
