'use strict';
// Run the actual two travel renderers. The forecast may add paint inside the
// dial but it must not move the destination, countdown or approach captions.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const scripts=[...read('demo.html').matchAll(/script src="(.*?)"/g)]
 .map(m=>m[1]).filter(f=>!f.endsWith('/player.js')).concat('screen-layout.js','v5/mobile-view.js')
 .map(f=>new vm.Script(read(f),{filename:f}));

function fixture(theme,width,height){
 const noop=()=>{},gradient=()=>({addColorStop:noop}),stack=[],sky=[],base=[];
 const ctx=new Proxy({globalAlpha:1,measureText:s=>({width:String(s).length*14}),
  getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),save(){stack.push(this.globalAlpha)},
  restore(){this.globalAlpha=stack.pop()},createLinearGradient:gradient,createRadialGradient:gradient
 },{get:(obj,k)=>obj[k]??noop});
 const env=vm.createContext({window:{screen:{},addEventListener:noop},navigator:{},console,
  document:{body:{append:noop,dataset:{mode:'demo'}},createElement:()=>({style:{},getContext:()=>ctx}),
   getElementById:()=>null,addEventListener:noop},matchMedia:()=>({}),innerWidth:width,innerHeight:height,
  devicePixelRatio:1,Path2D:class{},getComputedStyle:()=>({}),sky,base});
 for(const script of scripts)script.runInContext(env);
 const api=vm.runInContext(`{
   let list=base;
   const draw=qtDestinationSky;
   qtDestinationSky=(...args)=>{list=sky;try{draw(...args)}finally{list=base}};
   const track=fn=>(...args)=>{if(ctx.globalAlpha>.01)list.push(args);return fn(...args)};
   shape=track(shape);type=track(type);nums=track(nums);roll=track(roll);
  }
  ({Motion,horizonCheck,stage,MobileView,DisplayTheme,qtDestinationSky})`,env);
 api.DisplayTheme.set(theme);
 return {...api,sky,base}
}
const phases=[['DAYLIGHT',735,'12:15'],['SUNSET',1081,'18:01'],['NIGHT',0,'00:00'],['SUNRISE',359,'05:59']];
for(const theme of ['dark','light'])for(const [screen,w,h] of [['desktop',960,640],['phone',844,390],['portrait',390,844]]){
 test(theme+' '+screen+' | forecast shares the travel dial without changing existing type or ETA',()=>{
  const a=fixture(theme,w,h),e=new a.Motion(),mobile=screen!=='desktop',project=mobile?gauges():m=>m;
  const icons=new Set();
  for(let i=0;i<=260;i++){
   const m=a.horizonCheck(950);m.source='live';m.frameSeq=i+1;m.context.epoch=1;
   const ms=i*50;
   if(i>=40){
    const eta=(280-i)/20;
    m.quantum={state:'TRAVELING',dest:'ArcCorp Mining Area 157',etaSeconds:eta,remainingM:eta*eta*110000};
    const [phase,minute]=phases[Math.max(0,Math.ceil((i-80)/60))];
    m.solarForecast={minute,phase}
   }
   e.step(project(m),ms);
   if(i<80||(i-80)%60)continue;
   const state=e.sample(ms),model=state.current.v.model;
   const [phase,,clock]=phases[(i-80)/60];
   const paint=()=>{
    a.sky.length=a.base.length=0;
    if(mobile)assert.equal(a.MobileView.draw(state,ms/1000,ms).layout,'quantum');
    else a.stage(state,ms/1000)
   };
   paint();
   assert.equal(a.sky.length,3);
   const [mark,time,label]=a.sky;
   icons.add(mark[0]);assert.equal(time[0],clock);assert.equal(label[0],phase);
   const name=a.base.find(t=>String(t[0]).startsWith('ARCCORP MINING'));
   assert.ok(name&&label[2]<name[2]-24);
   const baseline=a.base.slice();
   delete model.solarForecast;paint();
   assert.deepEqual(a.sky,[]);assert.deepEqual(a.base,baseline)
  }
  assert.equal(icons.size,4)
 })
}
test('solar forecast | stale, unknown, missing ETA, alarm and exit frames stay clear',()=>{
 const a=fixture('dark',960,640),solarForecast={minute:0,phase:'NIGHT'};
 const quantum={state:'TRAVELING',dest:'Benson Mining Outpost',etaSeconds:8};
 const v={model:{quantum,solarForecast}};
 for(const edit of [{stale:true},{arrivalBlocked:true},{model:{solarForecast,quantum:{...quantum,etaSeconds:null}}},
  {model:{quantum,solarForecast:{minute:1440,phase:'NIGHT'}}},{model:{quantum,solarForecast:{minute:123,phase:'UNKNOWN'}}}])
  a.qtDestinationSky({key:'tunnel',v:{...v,...edit}},480,299);
 a.qtDestinationSky({key:'closing',v},480,299);
 a.qtDestinationSky({key:'tunnel',v,extra:{ann:{major:true}}},480,299);
 assert.deepEqual(a.sky,[])
});
