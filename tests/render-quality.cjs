'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const source=fs.readFileSync(path.join(app,'src/renderer/v5/desktop-stage.js'),'utf8');
const stage=(innerWidth,innerHeight,devicePixelRatio)=>vm.runInNewContext(source+';({DesktopQuality,c,viewport})',{window:{innerWidth,innerHeight,devicePixelRatio},c:{style:{}}});
test('desktop render settings validate and migrate',()=>{
 const {accepted}=require(path.join(app,'src/launch-settings.cjs'));
 const opts={language:'en',theme:'dark',mode:'system',target:'auto',desktop:true,mobile:false,steady:false};
 for(const renderQuality of [undefined,'eco','balanced','high','native'])assert.equal(accepted({...opts,renderQuality}).renderQuality,renderQuality||'balanced');
 assert.equal(accepted({...opts,renderQuality:'invalid'}),null)
});
test('physical dimensions and legacy balanced defaults',()=>{
 for(const [w,h,r] of [[960,640,1],[800,480,1],[1554,971,1.65],[1280,800,2],[1920,1080,2]]){
  const {DesktopQuality:q,c,viewport}=stage(w,h,r);
  for(const [key,limit] of [[undefined,2560000],['eco',2073600],['high',4096000],['native',Infinity],['balanced',2560000]]){
   q.configure(key);viewport();
   const k=Math.min(r,Math.sqrt(limit/(w*h)));
   assert.deepEqual([c.width,c.height],[Math.round(w*k),Math.round(h*k)])
  }
 }
});
for(const hz of [60,64,120,144,165,240])test('frame pacing at '+hz+' Hz',()=>{
 for(const key of ['eco','balanced','high','native'])for(const idle of [true,false]){
  const {DesktopQuality:q}=stage(960,640,1);q.configure(key);
  let count=0;
  for(let i=0;i<hz*10;i++)if(q.due(i*1000/hz,idle))count++;
  assert.equal(count,idle||key==='eco'?300:600);
  assert.ok(q.due(60000,idle));assert.ok(!q.due(60001,idle))
 }
});
