'use strict';
// Fixed UTC inputs, production position resolver, actual model projection and draw calls.
const {test}=require('node:test'),assert=require('node:assert/strict');
// Render in an isolated VM using the same scripts as the instrument. The
// source test must also work in a clean checkout without the replay toolkit.
const vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const scripts=[...read('demo.html').matchAll(/script src="(.*?)"/g)]
 .map(m=>m[1]).filter(src=>!src.endsWith('/player.js'))
 .map(src=>new vm.Script(read(src),{filename:src}));
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
function driver(mobile=false,seed=1605){
 const env=vm.createContext({document:{body:{dataset:{mode:'demo'},append(){}},
  createElement:()=>({getContext:()=>({})})},window:{},console,Path2D:class{}});
 const math=vm.runInContext('Math',env);
 math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(const script of scripts)script.runInContext(env);
 const {Motion,horizonCheck}=vm.runInContext('({Motion,horizonCheck})',env);
 const engine=new Motion(),project=mobile?gauges():m=>m;
 let seq=0;
 return {engine,env,project,frame(){
   const m=structuredClone(horizonCheck(950));
   m.source='live';m.frameSeq=++seq;m.context.epoch=1;
   return m;
  },tick(now,model){
   if(!Number.isFinite(now))throw new Error('Expected a finite clock in milliseconds');
   if(model)engine.step(project(model),now);
   engine.step(null,now);
   return engine.sample(now).current;
  }
 }
}
function recorder(r,mobile){
 const env=r.sim.env,noop=()=>{},stack=[];
 const {ctx,c}=vm.runInContext('({ctx,c})',env);
 const gradient=()=>({addColorStop:noop});
 const log=[];
 r.fonts=new Map();let header=false;
 c.style={};
 Object.assign(ctx,{globalAlpha:1,createLinearGradient:gradient,createRadialGradient:gradient,
   save(){stack.push({alpha:this.globalAlpha,font:this.font})},
   restore(){const v=stack.pop();if(v){this.globalAlpha=v.alpha;this.font=v.font}},
   getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),
   measureText(t){const size=Number(this.font?.match(/([\d.]+)px/)?.[1]||24),width=String(t).length*size*.55;
    return {width,actualBoundingBoxLeft:0,actualBoundingBoxRight:width,actualBoundingBoxAscent:size*.72,actualBoundingBoxDescent:size*.15}},
   fillText(s){
    if(this.globalAlpha<=.01)return;
    log.push(String(s));
    if(header)r.fonts.set(String(s),this.font.split(',')[0])
   }
 });
 for(const k of 'translate scale stroke fill moveTo lineTo fillRect beginPath closePath arc rect clip ellipse rotate resetTransform setTransform bezierCurveTo quadraticCurveTo drawImage setLineDash'.split(' '))ctx[k]=noop;
 env.document.createElement=()=>({getContext:()=>({getTransform:ctx.getTransform,setTransform:noop,translate:noop,scale:noop,fill:noop,stroke:noop,clearRect:noop,drawImage:noop,getImageData:()=>({data:[0,0,0,255]})})});
 if(mobile){
  Object.assign(env.window,{addEventListener:noop,screen:{}});
  Object.assign(env.document,{addEventListener:noop,getElementById:()=>null});
  Object.assign(env,{matchMedia:()=>({}),innerWidth:1300,innerHeight:600,navigator:{},devicePixelRatio:1,getComputedStyle:()=>({})});
  for(const f of ['screen-layout.js','v5/mobile-view.js']){
   vm.runInContext(fs.readFileSync(path.join(app,'src/renderer',f),'utf8'),env,{filename:f});
  }
 }
 env.headerActive=on=>{header=on};
 env.captureString=s=>{if(ctx.globalAlpha>.01)log.push(String(s))};
 vm.runInContext(`{
  const draw=JourneyStrip.draw;
  JourneyStrip.draw=function(...args){
   headerActive(true);
   try{return draw(...args)}finally{headerActive(false)}
  };
  const original=nums;
  nums=function(s,...args){captureString(s);return original(s,...args)};
 }`,env);
 return (theme='dark')=>{
  log.length=0;r.fonts.clear();
  Object.assign(env,{testState:r.state,testTime:r.now,testTheme:theme});
  vm.runInContext('DisplayTheme.set(testTheme);'+(mobile?
   'MobileView.draw({current:testState,p:1,old:null},testTime/1000,testTime)':
   'stage({current:testState,p:1,old:null},testTime/1000); JourneyStrip.draw(testState,testTime/1000); FlightUI.proximityBand(testState,testTime/1000);'),env);
  return log.slice()
 };
}
const {navigation}=require(app+'/src/telemetry/navigation.cjs');
const {withContext}=require(app+'/src/telemetry/context.cjs');
const {buildLiveModel}=require(app+'/src/telemetry/live-service.cjs');
const epoch=Date.UTC(2020,0,1),day=8928000;
const planet=['Nyx','Nyx I'],ground=[...planet,'Covalex Main Site J6IT41'];
test('Nyx I | UTC period, phase, aliases, starmap ID, zero crossing and solar day',()=>{
 for(const name of ['Nyx I','NYX_1','Nyx1','Nyx 01','尼克斯 I',{id:'2a8a3554-b2f2-489d-a50c-5adff46cbf1b'}]){
  const p=['Nyx','Nyx',name],v=navigation(p,epoch);
  assert.deepEqual(v,{system:'NYX',body:'NYX I',site:'NYX I',minute:591,reference:true,phase:'REF TIME'});
  assert.deepEqual(navigation(p,epoch+day),v);
  assert.equal(navigation(p,epoch+day/2).minute,1311);
  assert.equal(navigation(p,Date.UTC(2026,11,27)).minute,265);
  assert.equal(navigation(p,epoch+5263000).minute,1439);
  assert.equal(navigation(p,epoch+5264000).minute,0)
 }
});
test('Nyx I | actor hierarchy alone controls the clock, independent of selected destination',()=>{
 const raw={actor:{state:{location:{hierarchy:planet.map(displayName=>({displayName}))}}},
   vehicle:{state:{quantumTravel:{destination:{displayName:'Levski'}}}}};
 const live=()=>withContext(buildLiveModel(raw,1000),raw);
 assert.equal(live().nav.reference,true);
 raw.actor.state.location.hierarchy=[{displayName:'Nyx'}];
 raw.vehicle.state.quantumTravel.destination.displayName='Nyx I';
 assert.equal(live().nav.minute,undefined);
 for(const p of [['Nyx'],['Nyx','Nyx II'],['Nyx','Nyx III'],['Nyx','Delamar'],['Nyx','Levski'],
    ['Nyx','Nyx I','Delamar'],['Stanton','Nyx I'],['Pyro','Nyx I'],['Nyx','Route to Nyx I'],
    ['Nyx','Covalex Main Site J6IT41'],['Pyro','Fuego']])
   assert.equal(navigation(p,epoch)?.minute,undefined,p.join('/'));
 assert.equal(navigation(planet,NaN)?.minute,undefined)
});
test('Nyx I | 734 distinct local sites, longitude, fallback, and previous bodies',()=>{
 const list=require(app+'/data/sky/nyx-i.json');
 assert.equal(list.length,734);
 assert.equal(navigation(ground,epoch).minute,547);
 assert.equal(navigation([...planet,'Little Tract'],epoch).minute,184);
 for(const [name] of list){
   const out=navigation([...planet,name],epoch);
   assert.equal(out.reference,false,name);
   assert.equal(out.site,name.toUpperCase());
   assert.ok(out.minute>=0&&out.minute<1440)
 }
 assert.equal(navigation([...planet,'unknown'],epoch).reference,true);
 for(const [system,names] of [['Stanton','ArcCorp,Crusader,Hurston,microTech,Aberdeen,Arial,Calliope,Cellin,Clio,Daymar,Euterpe,Ita,Lyria,Magda,Wala,Yela'],
    ['Pyro','Pyro I,Monox,Bloom,Pyro V,Pyro IV,Terminus,Ignis,Vatra,Adir,Fairo,Vuur']]){
   for(const name of names.split(','))assert.equal(navigation([system,name],epoch).reference,true,name)
 }
});
for(const mobile of [false,true])for(const theme of ['dark','light']){
 const id=(mobile?'mobile':'desktop')+' '+theme;
 test(id+' | disembark on Nyx I, then enter a named site, defer to alerts and leave',()=>{
  const sim=driver(mobile),r={sim,now:0},paint=recorder(r,mobile);
  const go=(place,changes=()=>{},n=56)=>{
   for(let i=0;i<n;i++){
    const m=sim.frame();m.context.lamps={};m.nav=navigation(place,epoch);m.location={hierarchy:place};
    m.ship=null;m.flags.hasVehicle=false;m.flags.onFoot=true;
    Object.assign(m.context,{role:'UNSPECIFIED',motion:'ON_FOOT',op:'NONE',kind:undefined});
    Object.assign(m.vitals,{health:100,pressure:1,breathable:true,oxygen:100});
    changes(m);r.state=sim.tick(r.now+=50,m);
    // The animation clock starts only when a frame actually has space.
    if(r.state.brief.refill&&!r.state.brief.refill.painted)paint(theme)
   }
   return paint(theme).filter(t=>/^\d\d:\d\d$|^REF$/.test(t)).join(' ')
  };
  const seated=m=>{m.flags.hasVehicle=true;m.flags.landed=true;m.flags.onFoot=false;
   m.ship={name:'Guardian MX Wikelo War Special',code:'MRAI_Guardian_MX_Collector_Military'};
   Object.assign(m.context,{kind:'SPACESHIP',role:'PILOT',motion:'SEATED',op:'FLIGHT',gear:'DEPLOYED'});
   Object.assign(m.flight,{speedMps:0,vsi:0,radarAltitude:0})};
  go(planet,seated,135);
  assert.equal(go(planet),'09:51 REF');assert.equal(r.state.v.home,'foot');
  // The time remains visible throughout the entire rolling refill cue.
  go(planet,m=>m.vitals.health=85,24);
  assert.equal(go(planet,undefined,23),'09:51 REF');
  assert.equal(r.state.brief.refill?.label,'HEALTH');
  const c=r.state.brief.refill;
  assert.deepEqual([c.from,c.to,c.full],[85,100,true]);
  assert.ok(paint(theme).includes('85'));
  assert.ok(!paint(theme).includes('FULL'));
  assert.match(r.fonts.get('HEALTH'),theme==='dark'?/^600 (22|24)px B$/:/^500 (22|24)px B$/);
  assert.equal(r.fonts.get('%'),'500 20px B');
  assert.equal(go(planet,undefined,9),'09:51 REF');
  assert.ok(paint(theme).includes('85'));
  assert.equal(go(planet,m=>m.vitals.oxygen=70,7),'');
  assert.equal(r.state.brief.refill,null);
  assert.ok(!paint(theme).includes('85'));
  go(planet,undefined,65);
  assert.equal(r.state.brief.refill,null);
  assert.ok(!paint(theme).includes('85'));
  // A single oxygen status leaves room for the water reading but
  // keeps the clock suppressed. A food reminder can share this header too.
  const water=(oxygen,thirst,hunger=85)=>m=>Object.assign(m.vitals,{oxygen,thirst,hunger});
  go(planet,water(87,39),24);
  assert.equal(go(planet,water(87,83),14),'');
  assert.equal(r.state.brief.refill?.label,'WATER');
  assert.ok(paint(theme).includes('LOW BLOOD O2'));
  assert.ok(r.fonts.has('WATER'));
  assert.equal(go(planet,water(87,83,12),4),'');
  assert.ok(r.fonts.has('WATER'));
  assert.ok(paint(theme).includes('LOW BLOOD O2'));
  assert.equal(go(planet,water(70,83,12),4),'');
  assert.equal(r.state.brief.refill,null);
  assert.ok(!r.fonts.has('WATER'));
  go(planet,water(100,83),80);
  assert.equal(go(ground),'09:07');
  assert.equal(go(['尼克斯','尼克斯Ⅰ',{id:'cluster_ht_a_agriculture_l_003_remote_low (Little Tract)',displayName:'新站名'}]),'03:04');
  assert.equal(go(['尼克斯','尼克斯Ⅰ','科瓦莱克斯主站J6IT41']),'09:07');
  assert.equal(go(ground,m=>m.vitals.oxygen=70),'');
  go(ground);assert.equal(go(ground),'09:07');
  assert.equal(go(['Nyx','Delamar','Levski']),'');
  go(planet,seated,145);
  assert.equal(go(planet,m=>{seated(m);m.context.lamps.wpn='MINOR_ON'},6),'');
  assert.equal(go(planet,m=>{seated(m);m.context.lamps.wpn='MINOR_ON'},65),'09:51 REF');
  assert.ok(r.state.v.alarms.includes('WPN'));
  assert.equal(go(planet,m=>{seated(m);m.context.lamps.wpn='MAJOR_ON'},4),'');
  assert.ok(r.state.extra.ann.major);
  assert.equal(go(planet,m=>{seated(m);m.context.lamps.prox='MINOR_ON'},6),'')
 })
}

for(const mobile of [false,true])for(const theme of ['dark','light']){
 const id=(mobile?'mobile':'desktop')+' '+theme;
 test(id+' | survival reminders replace the header once, yield to a drink and release REF',()=>{
  const sim=driver(mobile),r={sim,now:0},paint=recorder(r,mobile);
  function go(thirst,hunger,frames){
   for(let i=0;i<frames;i++){
    const m=sim.frame();
    m.context.lamps={};m.nav=navigation(planet,epoch);m.location={hierarchy:planet};
    m.ship=null;m.flags.hasVehicle=false;m.flags.onFoot=true;
    Object.assign(m.context,{role:'UNSPECIFIED',motion:'ON_FOOT',op:'NONE',kind:undefined});
    Object.assign(m.vitals,{health:100,pressure:1,breathable:true,oxygen:100,thirst,hunger});
    r.state=sim.tick(r.now+=50,m);
    if(r.state.brief.refill&&!r.state.brief.refill.painted)paint(theme)
   }
   return paint(theme)
  }
  assert.ok(go(30,30,90).includes('REF'));
  assert.ok(!go(20,20,30).includes('LOW RESERVES'));
  const alert=go(9,16,33);
  assert.ok(alert.includes('LOW RESERVES')&&!alert.includes('REF'));
  assert.equal(r.state.brief.warn.mask,3);
  go(17,16,12);
  assert.ok(!r.state.brief.warn);
  const c=r.state.brief.refill;
  assert.deepEqual([c.label,c.from,c.to],['WATER',9,17]);
  assert.ok(c.painted);
  assert.ok(!go(17,16,100).includes('LOW RESERVES'));
  assert.ok(go(40,40,160).includes('REF'));
  assert.ok(go(40,18,28).includes('LOW FOOD'));
  go(40,40,96);
  assert.ok(go(18,40,28).includes('LOW WATER'))
 })
}

test('Ground clocks | localized names and record IDs through actor and mobile telemetry',()=>{
 const rows=require(app+'/data/sky/site-aliases.json'),project=gauges();
 assert.equal(rows.length,1167);
 let seq=0;
 for(const [system,body,name,ids,other,zh] of rows){
  const at=leaf=>navigation([system,body,leaf],epoch),ref=at(name);
  assert.equal(ref.site,name.toUpperCase());
  assert.equal(ref.reference,false);
  for(const id of ids)assert.deepEqual(at({id,displayName:'新名称'}),ref,id);
  for(const displayName of [...zh,...other,'中文译名 ('+name+')',name+' / 中文译名'])
   assert.deepEqual(at({displayName}),ref,displayName);
  for(const leaf of [{id:ids[0],displayName:ids.length?'未收录译名':name},{displayName:zh[0]},{displayName:'译名 ('+name+')'}]){
   const raw={header:{sequence:++seq},actor:{state:{location:{hierarchy:[{id:system},{displayName:body},leaf]}}},
    vehicle:{state:{quantumTravel:{destination:{displayName:'Levski'}}}}};
   const model=withContext(buildLiveModel(raw,1000),raw);
   assert.equal(model.nav.site,name.toUpperCase());
   assert.deepEqual(project(model).nav,JSON.parse(JSON.stringify(model.nav)));
  }
 }
});
test('Ground clocks | ambiguous, incomplete and off-body keys do not identify a site',()=>{
 assert.equal(navigation(['尼克斯','尼克斯Ⅰ','小地块'],epoch).minute,184);
 for(const name of ['cluster_ht_a_agriculture_l_003_remote_low','前往 Little Tract 完成任务','小地块 (Covalex Main Site J6IT41)'])
  assert.equal(navigation([...planet,name],epoch).reference,true);
 assert.equal(navigation(['Stanton','Hurston','Pyro3_Outpost_col_m_hmstd_indy_001'],epoch).reference,true);
});
