'use strict';
// Compare the actual geometry handed from the last READY frame to the first
// ignition frame. A new dial with the same text must not pass this test.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const scripts=[...read('demo.html').matchAll(/script src="(.*?)"/g)]
 .map(m=>m[1]).filter(f=>!f.endsWith('/player.js')).concat('screen-layout.js','v5/mobile-view.js')
 .map(f=>new vm.Script(read(f),{filename:f}));
function fixture(theme){
 const noop=()=>{},gradient=()=>({addColorStop:noop}),rings=[],stack=[];
 const ctx=new Proxy({globalAlpha:1,measureText:t=>({width:12*String(t).length}),
  getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),save(){stack.push(this.globalAlpha)},
  restore(){this.globalAlpha=stack.pop()},createLinearGradient:gradient,createRadialGradient:gradient,
  arc(x,y,r){if(r>70&&this.globalAlpha>.01)rings.push([r,r,this.strokeStyle,this.lineWidth])},
  ellipse(x,y,a,b){if(a>70&&this.globalAlpha>.01)rings.push([a,b,this.strokeStyle,this.lineWidth])}
 },{get:(o,k)=>o[k]??noop});
 const env=vm.createContext({window:{screen:{},addEventListener:noop},navigator:{},console,
  document:{body:{append:noop,dataset:{mode:'demo'}},createElement:()=>({style:{},getContext:()=>ctx}),
   getElementById:()=>null,addEventListener:noop},matchMedia:()=>({}),innerWidth:1300,innerHeight:600,
  devicePixelRatio:1,Path2D:class{},getComputedStyle:()=>({})});
 for(const script of scripts)script.runInContext(env);
 const api=vm.runInContext(`({Motion,horizonCheck,MobileView,form,COUNT,DisplayTheme,launchRings,
   colors:()=>({INK,HAIR})})`,env);
 api.DisplayTheme.set(theme);
 return {...api,rings}
}
function check(rings,n){
 assert.equal(rings.length,n);
 if(n===7)assert.ok(rings.every(([x,y])=>Math.abs(x-y)<1e-6),'READY is circular');
 else assert.ok(rings.some(([x,y])=>Math.abs(x-y)>30),'calibration still has open ellipses');
}
for(const theme of ['dark','light']){
 test(theme+' | desktop alignment closes into the exact ignition rings',()=>{
  const a=fixture(theme);
  function contours(spool,calibration){
   const frame={key:'align',at:0,v:{model:{quantum:{spool,calibration}}}};
   const result=[];
   for(let i=0;i<a.COUNT;i++){
    const l=a.form(frame,1,i);
    if(l.opacity<.001)continue;
    const r=t=>{const [x,y]=l.point(t);return Math.hypot(x-718,y-267)};
    result.push([r(0),r(.25),l.tint,l.width])
   }
   return result
  }
  check(contours(1,.5),32);check(contours(.5,1),32);
  const ready=contours(.995,.995);check(ready,7);
  a.launchRings(718,267,0);check(a.rings,7);
  const precision=rows=>rows.map(([x,y,...line])=>[x.toFixed(5),y.toFixed(5),...line]);
  assert.deepEqual(precision(ready),precision(a.rings))
 });
 test(theme+' | mobile alignment and ignition use identical hoops',()=>{
  const a=fixture(theme),motion=new a.Motion(),project=gauges();
  let ms=0;
  function frame(state,calibration,n){
   for(let i=0;i<n;i++){
    const m=a.horizonCheck(950);ms+=50;
    m.source='live';m.context.epoch=1;m.frameSeq=ms/50;m.ship.code='ORIG_m80';
    m.context.op='QUANTUM_NAVIGATION';m.flight.masterMode='NAV';
    m.quantum={state,spool:1,calibration,dest:'Crusader',etaSeconds:state==='TRAVELING'?45:null};
    motion.step(project(m),ms);motion.step(null,ms)
   }
   a.rings.length=0;
   const sample=motion.sample(ms);
   assert.equal(a.MobileView.draw(sample,ms/1000,ms).layout,'quantum');
   assert.equal(sample.current.key,state==='TRAVELING'?'tunnel':'align');
   return a.rings.slice()
  }
  check(frame('ALIGNING',.5,40),32);
  const ready=frame('ALIGNING',.995,40);check(ready,7);
  assert.deepEqual(frame('TRAVELING',1,1),ready)
 });
 test(theme+' | an explicitly unpowered weapon cannot light its ready segments',()=>{
  const a=fixture(theme),{INK,HAIR}=a.colors();
  const shade=powered=>a.form({key:'weapons',at:0,v:{model:{defense:{faces:[]},
   weapons:{list:[{preset:true,ready:true,powered}]}}}},0,0).tint;
  assert.equal(shade(false),HAIR);assert.equal(shade(true),INK);assert.equal(shade(undefined),INK)
 })
}
