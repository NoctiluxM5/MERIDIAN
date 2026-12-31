'use strict';
// Exercise both real clock renderers and the minute that coincides with the
// standby -> performance handoff. Capture canvas commands in artboard units.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const read=file=>fs.readFileSync(path.join(app,'src/renderer',file),'utf8');
const {hardware}=require(path.join(app,'src/mobile-model.cjs'));

function fixture(mobile){
 const text=[],tips=[],dots=[],arcs=[],digits=[],stack=[];
 const ctx=new Proxy({
  globalAlpha:1,
  save(){stack.push({...this})},restore(){Object.assign(this,stack.pop())},
  createLinearGradient(){return {addColorStop(){}}},measureText(s){return {width:s.length*12}},
  fillText(s){text.push(s)},
  lineTo(x,y){if(this.lineWidth===3.1)tips.push([x,y])},
  arc(x,y,r,a,b){if(r===7)dots.push([x,y]);if(r===168&&b-a>6.28)arcs.push(r)}
 },{get:(obj,k)=>obj[k]??(()=>{})});
 const document={body:{append(){},dataset:{mode:'live'}},createElement:()=>({getContext:()=>ctx})};
 const env=vm.createContext({document,window:{},Path2D:class{},performance:{now:()=>10000},digitsSeen:digits});
 for(const [,file] of read('index.html').matchAll(/script src="(.*?)"/g)){
  if(file!=='v5/player.js')vm.runInContext(read(file),env,{filename:file})
 }
 if(mobile){
  const noop=()=>{};
  Object.assign(env.window,{addEventListener:noop,screen:{}});
  Object.assign(document,{addEventListener:noop,getElementById:()=>null});
  Object.assign(env,{innerWidth:mobile[0],innerHeight:mobile[1],navigator:{},devicePixelRatio:1,
   matchMedia:()=>({}),getComputedStyle:()=>({})});
  vm.runInContext('c.style={}',env);
  for(const file of ['screen-layout.js','v5/mobile-view.js'])vm.runInContext(read(file),env,{filename:file})
 }
 const api=vm.runInContext(`
  const drawRoll=roll;
  roll=function(...args){if(args[5]===47)digitsSeen.push(args.slice(0,3));return drawRoll(...args)};
  ({SystemDisplay,signals,DisplayTheme,Meridian,form,ornament})`,env);
 const {SystemDisplay:display,signals}=api;
 const phone=mobile&&vm.runInContext('MobileView',env);
 const clock={key:'clock',v:{model:{}},at:0};
 function paint(sec,p=0,width=960,height=640,status='failed',flight=false,readings={}){
  text.length=tips.length=dots.length=arcs.length=digits.length=0;
  signals.time=60*60*17+28*60+sec;
  const sample={...readings,sensorState:status,cpuLoadPct:22,gpuLoadPct:31,mem:.4};
  display.sample(phone?hardware(sample):sample);
  const base=display.select(10000,'clock',false,false,0);
  const f=display.resolve(10000,base,{},false,'clock',null,false);
  if(flight){
   for(let i=0;i<96;i++)assert.ok(Number.isFinite(api.form(clock,10,i).opacity));
   api.ornament(clock,10);
  }else{
   if(p>0)Object.assign(f,{a:'stand',b:'game',p,u:p,dialSec:sec-60,sleep:true});
   if(phone)phone.system(f);else display.draw(f,width,height)
  }
  assert.equal(stack.length,0);
  return {text,tips,dots,arcs,digits}
 }
 return {paint,...api}
}
test('The smooth seconds hand shares the moving centre across 59 → 00 and on the flight clock',()=>{
 const {paint,DisplayTheme}=fixture();
 for(const theme of ['dark','light']){
  DisplayTheme.set(theme);
  for(let i=-1;i<=16;i++){
   const sec=60+(i-5)/60;
   const {tips,dots,arcs,digits}=paint(sec,Math.max(0,i/60/1.92));
   assert.equal(arcs.length,0);
   assert.equal(tips.length,1);
   assert.deepEqual(tips[0],dots.at(-1));
   if(i===10){
    assert.equal(digits[0][0],'59');assert.equal(digits[0][1],'00');
    assert.ok(digits[0][2]>0&&digits[0][2]<1)
   }
  }
  const {tips,dots,arcs}=paint(7.33,0,960,640,'',true);
  assert.equal(tips.length,1);assert.deepEqual(tips[0],dots.at(-1));assert.equal(arcs.length,0)
 }
});
test('CPU sensor status survives the native 3:2 shelf and the responsive shelf exactly once',()=>{
 const {paint}=fixture();
 for(const [w,h] of [[960,640],[959,640],[1152,648],[390,844]]){
  for(const [sensor,badge] of [['failed','UNAVAILABLE'],['missing','HELPER MISSING'],['ready','PARTIAL']]){
   const {text}=paint(7.33,0,w,h,sensor);
   assert.equal(text.filter(s=>s===badge).length,1,w+'×'+h+' '+badge)
  }
 }
});
test('SensorBridge | desktop and phone show one launch diagnostic, cleared on recovery',()=>{
 const labels={consent:'CHECK UAC',marked:'CHECK FILE',starting:'STARTING',nodata:'NO DATA',
  blocked:'BLOCKED',launchTimeout:'CHECK OS',integrity:'CHECK ZIP',review:'CHECK TRAY'};
 const badges=[...Object.values(labels),'PARTIAL'];
 const full={cpuPowerW:119,cpuTempC:63};
 for(const mobile of [null,[844,390],[390,844]]){
  const {paint,DisplayTheme,SystemDisplay}=fixture(mobile);
  for(const theme of ['dark','light']){
   DisplayTheme.set(theme);
   const show=(state,readings,p=0)=>paint(7.33,p,960,640,state,false,readings).text.filter(t=>badges.includes(t));
   for(const [state,label] of Object.entries(labels)){
    assert.deepEqual(show(state,{}),[label]);
    // A cached sample cannot mask the new diagnosis on the performance page.
    assert.deepEqual(show(state,full,1),[label]);
    assert.equal(SystemDisplay.select(10000,'flight',false,false,0),null)
   }
   assert.deepEqual(show('ready',{cpuTempC:63}),['PARTIAL']);
   assert.deepEqual(show('ready',full),[]);
   assert.deepEqual(show('constructor',{}),[])
  }
 }
});
test('Performance wipes directly into the instrument without surfacing a hidden standby pose',()=>{
 const {SystemDisplay:display}=fixture(),canvas={width:960,height:640};
 const before=(time,old,key,face)=>{
  const history={current:{key,v:{}},old,p:.2};
  display.before(canvas,time,!!face,false,false,history,face);
  return history
 };
 const clock=Object.freeze({key:'clock'});
 let t=0;
 for(const page of ['game','cpu','gpu','ram','both']){
  before(t,null,'clock',{a:page,b:page,u:1});
  for(const dt of [10,130,370,690]){
   const h=before(t+dt,clock,'flight');
   assert.equal(h.old,null);
   assert.equal(h.p,1)
  }
  const other=before(t+700,{key:'clock'},'flight');
  assert.equal(other.old.key,'clock');
  assert.equal(other.p,.2);
  before(t+710,null,'clock',{a:'stand',b:'stand',u:1});
  assert.equal(before(t+720,clock,'flight').old,clock);
  before(t+730,null,'clock',{a:page,b:page,u:1});
  assert.equal(before(t+740,{key:'flight'},'align').old.key,'flight');
  t+=750
 }
});

test('Standby | complete CPU readings are quiet, stale values still show the actual fault',()=>{
 const {paint,DisplayTheme}=fixture(),full={cpuPowerW:119,cpuTempC:63};
 for(const theme of ['dark','light']){
  DisplayTheme.set(theme);
  for(const [w,h] of [[960,640],[845,391],[390,844]]){
   const text=(state,src=full)=>paint(7.33,0,w,h,state,false,src).text;
   for(const state of ['ready','shared']){
    assert.ok(!text(state).some(t=>t==='ONLINE'||t==='PARTIAL'));
    assert.ok(text(state,{cpuPowerW:119}).includes('PARTIAL'))
   }
   for(const [state,label] of Object.entries({pending:'CONNECTING',retry1:'RETRY  01',retry2:'RETRY  02',
     denied:'PERMISSION',missing:'HELPER MISSING',failed:'UNAVAILABLE',stale:'NO SIGNAL'})){
    assert.equal(text(state).filter(t=>t===label).length,1)
   }
  }
 }
});
