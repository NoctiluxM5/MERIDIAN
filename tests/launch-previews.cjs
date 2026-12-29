'use strict';
// These two HTML previews ship in the source tree. Exercise their actual import
// order against the renderer under test, including the extracted Windows app.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const launch=path.join(__dirname,'../launch');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
function preview(name){
 const noop=()=>{},gradient=()=>({addColorStop:noop}),words=[];
 const stack=[];
 const ctx=new Proxy({globalAlpha:1,save(){stack.push(this.globalAlpha)},restore(){if(stack.length)this.globalAlpha=stack.pop()},measureText:t=>({width:String(t).length*12}),
   fillText:t=>words.push(t),createLinearGradient:gradient,createRadialGradient:gradient},
   {get:(o,k)=>o[k]??noop});
 const canvas={getContext:()=>ctx,style:{},parentNode:{}},events={};
 const document={body:{dataset:{mode:'demo'},append:noop},documentElement:{dataset:{}},
   getElementById:id=>id==='preview'?canvas:null,createElement:()=>canvas,
   addEventListener:(k,v)=>events[k]=v,fonts:{ready:{then:f=>f()}}};
 let tick;
 const env=vm.createContext({recordTime:s=>words.push(s),window:{screen:{},addEventListener:noop},document,navigator:{},performance:{now:()=>0},
   Path2D:class{},requestAnimationFrame:f=>{tick=f},console});
 const html=fs.readFileSync(path.join(launch,name+'.html'),'utf8');
 for(const [,f] of html.matchAll(/<script src="([^"]+)"/g)){
   if(f==='Motion/motion.js')continue; // Control panel needs a browser.
   const file=f.startsWith('../app/')?path.join(app,f.slice(7)):path.join(launch,f);
   vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:f})
 }
 return {evaluate:s=>vm.runInContext(s,env),document,words,
   frame:ms=>{words.length=0;tick(ms)},key:code=>events.keydown({code,preventDefault:noop})}
}
test('Motion preview | shared title painter is available to both palettes',()=>{
 const p=preview('Motion');
 p.evaluate('const title=pageTitle;pageTitle=(text,...args)=>{document.body.dataset.title=text;title(text,...args)}');
 for(const theme of ['dark','light']){
   delete p.document.body.dataset.title;
   p.evaluate(`DisplayTheme.set('${theme}'); SystemDisplay.rehearsal('game-gpu',88,{duration:0,ease:0,offset:0,tail:30},960,640)`);
   assert.equal(p.document.body.dataset.title,'GPU LOAD');
   p.words.length=0
 }
});
test('Quantum preview | calibration and ignition use the shared journey header',()=>{
 const p=preview('Quantum');
 p.evaluate('const drawJourney=JourneyStrip.draw; JourneyStrip.draw=(s,...args)=>{document.body.dataset.header=s.key;drawJourney(s,...args)}');
 p.frame(0);
 for(let i=1;i<=15;i++)p.frame(i*100);
 assert.equal(p.document.body.dataset.header,'align');
 assert.ok(p.words.includes('EST. RANGE'));
 p.key('ArrowRight');p.frame(1600);
 assert.equal(p.document.body.dataset.header,'tunnel')
});

// Exercise the actual Canvas painters. A forecast in the model is insufficient
// if the fault overlay subsequently erases the same pixels.
for(const theme of ['dark','light']){
 test('Quantum HUD | '+theme+' | minor WPN, priority and clock recovery',()=>{
  const p=preview('Quantum');
  p.evaluate(`DisplayTheme.set('${theme}');
   const priorStep=Motion.prototype.step;
   const originalNums=nums;
   nums=(s,...args)=>{if(s==='09:07'&&ctx.globalAlpha>.01)recordTime(s);return originalNums(s,...args)};
   let faultLevel='MINOR_ON';
   Motion.prototype.step=function(m,t){
    if(m){m.context.lamps={wpn:faultLevel};m.nav={system:'NYX',body:'NYX I',site:'LITTLE TRACT',reference:false,minute:547}}
    return priorStep.call(this,m,t)
   }`);
  let ms=0;
  const step=n=>{while(n--){p.frame(ms);ms+=100}};
  step(24);
  assert.ok(p.words.includes('WPN'));
  assert.ok(p.words.includes('EST. RANGE'));
  assert.equal(p.words.filter(x=>x==='Q-FUEL').length,1);
  assert.ok(!p.words.includes('09:07'));
  p.evaluate("faultLevel='MAJOR_ON'");step(7);
  assert.ok(!p.words.includes('EST. RANGE'));
  assert.ok(!p.words.includes('09:07'));
  p.evaluate("faultLevel='OFF'");step(14);
  assert.ok(p.words.includes('09:07'));
  assert.ok(p.words.includes('EST. RANGE'));
  p.evaluate("faultLevel='MINOR_ON'");step(37);
  for(const k of ['WPN','Q-FUEL','EST. BURN','ARRIVAL'])assert.ok(p.words.includes(k),k);
  assert.equal(p.words.filter(x=>x==='Q-FUEL').length,1);
 });
 test('Quantum HUD | '+theme+' | both phase markers and drive transitions',()=>{
  const p=preview('Quantum');
  p.evaluate(`DisplayTheme.set('${theme}')`);
  let ms=0;
  p.frame(ms);
  const advance=n=>{while(n--){p.key('ArrowRight');p.frame(ms+=100)}};
  advance(3);
  assert.ok(p.words.includes('ACCELERATION'));
  advance(6);
  for(const text of ['CRUISE','27.4%','72.6%','EST. BURN','ARRIVAL'])assert.ok(p.words.includes(text),text+' / '+p.words.join('|'));
  advance(4);
  assert.ok(p.words.includes('APPROACHING'));
 });
}
