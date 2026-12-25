'use strict';
// Exercise the local modules in isolated JS worlds, including a slow first connection.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(process.env.MERIDIAN_TEST_APP||path.resolve(__dirname,'../app'),'src/renderer');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
function view(device,initialTheme,storageValue,storageBlocked=false){
 const style={dataset:{}},color={},options=['dark','light'].map(v=>({dataset:{themeChoice:v},setAttribute(k,b){this[k]=b}}));
 let disk=storageValue,writes=0,closes=0;
 const mobile=device==='mobile';
 const env=vm.createContext({document:{documentElement:style,body:{dataset:{device},append(){}},
  querySelector:()=>color,getElementById:id=>id==='preview'?null:({querySelectorAll:()=>options}),createElement:()=>({getContext:()=>({})})},
  window:{monitor:{initialTheme}},Path2D:class{},
  localStorage:{getItem(k){
   if(storageBlocked)throw Error('no storage');
   assert.equal(k,'meridian.display.theme');return disk
  },setItem(k,v){
   if(storageBlocked)throw Error('no storage');
   assert.equal(k,'meridian.display.theme');writes++;disk=v
  }},closePanel:()=>closes++});
 const run=script=>vm.runInContext(script,env);
 if(mobile){
   const source=read('mobile.js');
   run(source.slice(source.indexOf(' const $='),source.indexOf(' let key=')))
 }
 for(const [,file] of read('index.html').matchAll(/script src="(.*?)"/g)){
   if(!file.endsWith('/player.js'))run(read(file))
 }
 return {run,options,color,style,get writes(){return writes},get closes(){return closes},get disk(){return disk}}
}
test('Theme | paired mobile and desktop remember opposite choices without cross-talk',()=>{
 const pc=view('desktop','light'),phone=view('mobile','light','invalid');
 assert.equal(pc.run('BG'),'#EFF1F5');assert.equal(phone.run('BG'),'#090B0D');
 assert.equal(phone.writes,0);assert.equal(phone.options[0]['aria-pressed'],'true');
 phone.options[1].onclick();assert.equal(phone.disk,'light');assert.equal(phone.closes,1);
 assert.equal(phone.options[1]['aria-pressed'],'true');assert.equal(phone.color.content,'#EFF1F5');
 pc.run("DisplayTheme.set('dark')");
 assert.equal(phone.run('BG'),'#EFF1F5');assert.equal(pc.run('BG'),'#090B0D');
 assert.equal(view('mobile','dark',phone.disk).run('DisplayTheme.light'),true);
 phone.options[0].onclick();assert.equal(phone.disk,'dark');assert.equal(phone.run('BG'),'#090B0D');
 const blocked=view('mobile',null,null,true);
 assert.equal(blocked.run('DisplayTheme.light'),false);blocked.options[1].onclick();
 assert.equal(blocked.run('DisplayTheme.light'),true);assert.equal(blocked.writes,0)
});
test('Theme | painting roles update synchronously without touching an active event or duplicating listeners',()=>{
 const v=view('desktop');
 v.run("let signalsSeen=0;DisplayTheme.watch(()=>signalsSeen++);const motionSample=new Motion();const keep=motionSample.router");
 const colors='[BG,INK,METAL,DIM,MID,HAIR,GHOST,SIGNAL,WARN,WHITE,PEARL,ORANGE_FIELD,ENAMEL].join()';
 const base=v.run(colors);
 v.run("DisplayTheme.set('light');DisplayTheme.set('light')");
 assert.equal(v.run('signalsSeen'),2);
 assert.equal(v.run('BG!==INK&&BG!==HAIR&&ORANGE_FIELD!==ENAMEL&&WHITE!==BG&&ON_SIGNAL!==SIGNAL'),true);
 assert.notEqual(v.run(colors),base);
 v.run("DisplayTheme.set('bogus')");
 assert.equal(v.run(colors),base);assert.equal(v.run('signalsSeen'),3);
 assert.equal(v.run("motionSample.router===keep"),true)
});
