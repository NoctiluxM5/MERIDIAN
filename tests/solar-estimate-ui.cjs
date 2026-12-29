'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {Briefing}=require(path.join(app,'src/renderer/v5/briefing.js'));
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
const ref={system:'STANTON',body:'YELA',site:'YELA',minute:17,reference:true};
const hint={site:'BENSON MINING OUTPOST',minute:1439};
const located={...ref,site:hint.site,minute:1,reference:false};

test('Clock | one source per minute, midnight roll, malformed data and site switch',()=>{
 const b=new Briefing();
 let ms=0;
 function tick(solarEstimate,nav=ref){
  b.ingest({context:{game:'IN_GAME'},source:'live',nav,solarEstimate},ms+=50);
  return b.clock
 }
 assert.equal(tick(),null);
 assert.equal(tick(hint),null);
 assert.equal(tick(hint,{...located,minute:1439}).prior,null);
 assert.equal(tick(hint,{...located,minute:0}).prior,1439);
 assert.equal(tick(hint,located).minute,1);
 assert.equal(tick(hint,{...located,site:'OTHER',minute:2}).prior,null);
 assert.equal(tick(hint),null);
 assert.equal(tick(hint,located).prior,null);
 for(const bad of [{site:''},{site:' '},{site:'YELA'},{reference:undefined},{body:null},
   ...[-1,1440,1.1,null,NaN].map(minute=>({minute}))]){
   assert.equal(tick(hint,{...located,...bad}),null)
 }
 assert.equal(tick(hint,{}),null);
 assert.equal(tick(hint,{...ref,minute:null}),null);
 assert.equal(ref.site,'YELA');assert.equal(ref.minute,17)
});

// Exercise the desktop header and actual mobile layout, recording only the
// digits and label drawn by the shared strip, not unrelated page text.
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const compile=f=>new vm.Script(read(f),{filename:f});
const base=[...read('demo.html').matchAll(/script src="(.*?)"/g)].map(m=>m[1])
 .filter(f=>!f.endsWith('/player.js')).map(compile);
const phone=['screen-layout.js','v5/mobile-view.js'].map(compile);
function replay(mobile,width,height,theme){
 const noop=()=>{},gradient=()=>({addColorStop:noop}),labels=[];
 let header=false;
 const ctx=new Proxy({globalAlpha:1,measureText:t=>({width:String(t).length*12}),
  getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),createLinearGradient:gradient,createRadialGradient:gradient,
  fillText(t){if(header)labels.push([t,this.fillStyle,this.font.split(',')[0]])}},
  {get:(o,k)=>o[k]??noop});
 const env=vm.createContext({window:{screen:{},addEventListener:noop},navigator:{},console,Path2D:class{},
  document:{body:{append:noop,dataset:{mode:'demo'}},createElement:()=>({style:{},getContext:()=>ctx}),
   getElementById:()=>null,addEventListener:noop},matchMedia:()=>({}),innerWidth:width,innerHeight:height,
  devicePixelRatio:1,getComputedStyle:()=>({}),markHeader:on=>header=on,captureTime:s=>{if(header)labels.push(s)}});
 for(const f of mobile?[...base,...phone]:base)f.runInContext(env);
 const api=vm.runInContext(`(()=>{
   const strip=JourneyStrip.draw,number=nums;
   JourneyStrip.draw=(...args)=>{markHeader(true);try{strip(...args)}finally{markHeader(false)}};
   nums=(s,...args)=>{captureTime(s);return number(s,...args)};
   return {Motion,horizonCheck,DisplayTheme,paint:(frame,ms,mobile)=>{
    if(mobile)MobileView.draw(frame,ms/1000,ms);
    else JourneyStrip.draw(frame.current,ms/1000)
   }}
 })()`,env);
 const project=mobile?gauges():m=>m,engine=new api.Motion();
 api.DisplayTheme.set(theme);
 let now=0,frame;
 return (solarEstimate,nav=ref,alert=false)=>{
  for(let i=0;i<32;i++){
   const m=api.horizonCheck(950);
   m.source='live';m.context.epoch=1;m.frameSeq=String(now);m.ship=null;
   m.nav=nav;m.solarEstimate=solarEstimate;m.location={hierarchy:['Stanton','Yela']};
   Object.assign(m.flags,{hasVehicle:false,onFoot:true});
   Object.assign(m.context,{motion:'ON_FOOT',op:'NONE',role:'UNSPECIFIED',lamps:{}});
   Object.assign(m.vitals,{health:100,oxygen:alert?70:100,pressure:1,breathable:true});
   now+=50;engine.step(project(m),now);engine.step(null,now);frame=engine.sample(now)
  }
  labels.length=0;api.paint(frame,now,mobile);return labels.slice()
 }
}
for(const [mobile,w,h] of [[false,960,640],[true,844,390],[true,390,844]])for(const theme of ['dark','light']){
 test('Clock | '+w+'×'+h+' '+theme+' | confirmed site only, clear on alerts or fix loss',()=>{
  const draw=replay(mobile,w,h,theme);
  assert.deepEqual(draw(),[]);
  assert.deepEqual(draw(hint),[]);
  assert.deepEqual(draw(hint,located),['00:01']);
  assert.deepEqual(draw(hint,located,true),[]);
  assert.deepEqual(draw(hint,located),['00:01']);
  assert.deepEqual(draw(hint),[]);
  assert.deepEqual(draw(),[])
 })
}

test('Clock | UTC loss suppresses a live solar page while untimed Levski and arrival cues remain available',()=>{
 const {HorizonTrack}=require(path.join(app,'src/renderer/v5/horizon-track.js'));
 const h=new HorizonTrack(),b=new Briefing();
 const m={nav:{...ref},context:{game:'IN_GAME'},source:'live'};
 const s={key:'flight',v:{model:m,home:'pilot'},adaptive:{mode:'PLANET'},extra:{}};
 h.active={id:'YELA/YELA',kind:'solar',start:0,end:5000,nav:m.nav};
 assert.equal(h.read(s,100),undefined);
 h.locations(ref,0);h.locations(ref,800);assert.equal(h.pending,null);
 m.nav=located;h.active.id=located.body+'/'+located.site;h.active.nav=located;
 assert.ok(h.read(s,100));
 b.ingest(m,100);assert.ok(b.clock);
 m.nav={...ref,minute:undefined};
 b.ingest(m,150);assert.equal(b.clock,null);assert.equal(h.read(s,150),undefined);
 h.active={kind:'arrival',start:0,end:1000};
 assert.equal(h.read(s,200).kind,'arrival');
 m.nav={system:'NYX',city:'LEVSKI',site:'LEVSKI',body:'DELAMAR'};
 h.active={kind:'city',id:'DELAMAR/LEVSKI',nav:m.nav,start:0,end:5000};
 h.siteAt=200;m.flags={landed:false};
 assert.equal(h.read(s,210).kind,'city')
});

test('Clock | all catalogued sites reach both headers, body-only frames clear immediately',()=>{
 const {navigation}=require(path.join(app,'src/telemetry/navigation.cjs'));
 const {HorizonTrack}=require(path.join(app,'src/renderer/v5/horizon-track.js'));
 const list=require(path.join(app,'data/sky/site-aliases.json'));
 const project=gauges(),headers=[new Briefing(),new Briefing()];
 let ms=0;
 for(const [system,body,name] of list){
  for(const confirmed of [true,false]){
   const nav=navigation(confirmed?[system,body,name]:[system,body],1798545600000);
   const m={context:{game:'IN_GAME'},source:'live',nav,solarEstimate:hint};
   const mobile=project(m);
   assert.equal(mobile.solarEstimate,undefined);
   for(const [index,frame] of [m,mobile].entries()){
    const header=headers[index];
    header.ingest(frame,ms);
    assert.equal(!!HorizonTrack.timedSite(frame.nav),confirmed,name);
    assert.equal(!!header.clock,confirmed,name);
    if(confirmed)assert.equal(header.clock.minute,nav.minute,name)
   }
   ms+=50
  }
 }
});
