'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {EventEmitter}=require('node:events');
const src=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'),'src');
const read=f=>fs.readFileSync(path.join(src,f),'utf8');
const main=read('main.cjs'),noop=()=>{};
// Execute the real placement, IPC, preload and floating bar against a
// fake desktop. Model native takeover by stopping DOM events after mouseleave.
function desktop(full=false,platform=process.platform){
 const bounds={x:-1300,y:120,width:1000,height:500},cursor={x:-1200,y:132};
 const handlers=new Map(),timers=new Map(),calls=[],window=new EventTarget();
 class BrowserWindow extends EventEmitter{
  constructor(options){
   super();this.options=options;
   this.webContents=Object.assign(new EventEmitter(),{mainFrame:{},setWindowOpenHandler:noop,getZoomFactor:()=>1,send:noop});
  }
  setMenu(){} isVisible(){return true} isMinimized(){return false} getContentBounds(){return bounds}
  loadFile(){return {then:cb=>{cb();return {catch:noop}}}}
  setBounds(){calls.push('bounds')} setFullScreen(v){calls.push(['full',v])}
  setAlwaysOnTop(v){calls.push(['top',v])} setIgnoreMouseEvents(v){calls.push(['ignore',v])}
  showInactive(){calls.push('show')}
 }
 const env={BrowserWindow,ipcMain:{handle:(k,f)=>handlers.set(k,f)},closing:false,desktop:true,
  screen:{getPrimaryDisplay:()=>({id:1}),getCursorScreenPoint:()=>cursor},
  pick:()=>full?{id:2}:null,outputs:{all:noop},layout:()=>bounds,windowOnly:!full,preferred:'auto',layoutSig:'',
  steady:false,demo:false,study:'',fleet:false,highlights:false,horizon:false,tour:false,review:null,win:null,panel:null,
  windowPaper:noop,path,root:path.dirname(src),process:{platform},ui:src,name:'Test',webPreferences:noop,desktopTheme:noop,trayLanguage:noop,
  monitorHardware:noop,hidden:false,alive:Boolean,send:noop,sendPlayback:noop,statusFor:noop,localRoute:noop,
  lastSample:null,latest:null,localVisible:noop,sync:noop,log:noop,updateTray:noop,physical:()=>[1920,462]};
 vm.runInNewContext(main.match(/^const linux=.*\bwindowIcon=.*;$/m)[0]+'\n'+
  main.slice(main.indexOf('const movingTitles='),main.indexOf('function webPreferences('))+
  main.slice(main.indexOf('function place('),main.indexOf('// The portable entry point'))+
  main.match(/ipcMain\.handle\('meridian-title-hover'.*?;/)[0]+'place()',env);
 const win=env.win,event={sender:win.webContents,senderFrame:win.webContents.mainFrame};
 assert.equal(win.options.icon,path.join(env.root,'assets',platform==='linux'?'icon.png':'icon.ico'));
 const ipcRenderer={on:noop,send:noop,invoke:async k=>handlers.get(k)(event)};
 vm.runInNewContext(read('preload.cjs'),{process:{argv:win.options.webPreferences.additionalArguments},
  require:()=>({ipcRenderer,contextBridge:{exposeInMainWorld:(k,v)=>window[k]=v}})});
 class Element extends EventTarget{
  dataset={};classList=Object.assign(new Set(),{contains:Set.prototype.has,remove:Set.prototype.delete});
  append(el){this.lastChild=el} querySelector(){return this} setAttribute(){} blur(){}
 }
 const document=Object.assign(new Element(),{querySelector:()=>null,createElement:()=>new Element(),
  body:new Element(),activeElement:new Element(),documentElement:new Element()});
 vm.runInNewContext(read('renderer/window-frame.js'),{document,window,clearTimeout:t=>timers.delete(t),
  setTimeout:(cb,ms)=>{assert.equal(ms,200);timers.set(cb,ms);return cb}});
 const bar=document.body.lastChild;
 return {bar,win,window,cursor,handlers,timers,calls,ipcRenderer,shown:()=>bar.classList.has('shown'),
  move:y=>document.dispatchEvent(Object.assign(new Event('pointermove'),{clientY:y})),
  leave:()=>document.documentElement.dispatchEvent(new Event('mouseleave')),
  tick(){assert.equal(timers.size,1);const [fn]=timers.keys();timers.delete(fn);return fn()}}
}
test('Frame | native takeover and a drag across screens keep the title visible until the cursor leaves',async()=>{
 const d=desktop();
 d.move(22);assert.ok(!d.shown());d.move(21);d.move(43);assert.ok(d.shown());
 for(let i=0;i<10;i++){d.leave();d.leave();await d.tick();assert.ok(d.shown())}
 d.win.emit('will-move');d.cursor.x=100;await d.tick();assert.ok(d.shown());
 d.win.emit('moved');await d.tick();assert.ok(!d.shown());assert.equal(d.timers.size,0);
 d.cursor.x=-1200;d.move(5);d.move(44);d.cursor.y=164;await d.tick();assert.ok(!d.shown());
 d.cursor.y=119;d.move(3);d.leave();await d.tick();assert.ok(!d.shown());
 d.win.webContents.getZoomFactor=()=>1.25;
 d.cursor.y=174;d.move(5);d.leave();await d.tick();assert.ok(d.shown());
 d.cursor.y=175;await d.tick();assert.ok(!d.shown());
 d.cursor.y=132;d.move(7);d.leave();d.win.emit('will-move');d.win.emit('blur');
 d.cursor.x=-1301;await d.tick();assert.ok(!d.shown());
 assert.equal([...d.handlers.values()][0]({sender:d.win.webContents,senderFrame:{}}),false)
});
test('Frame | a stale reply, re-entry, blur and Escape cannot restart a pending check',async()=>{
 const d=desktop();d.move(10);d.leave();
 let resolve;d.ipcRenderer.invoke=()=>new Promise(r=>resolve=r);
 const checking=d.tick();d.move(12);resolve(false);await checking;assert.ok(d.shown());
 assert.equal(d.timers.size,0);d.leave();d.window.dispatchEvent(new Event('blur'));
 assert.ok(!d.shown());assert.equal(d.timers.size,0);
 d.move(4);d.leave();d.bar.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
 assert.ok(!d.shown());assert.equal(d.timers.size,0)
});
test('Frame | physical display stays fullscreen and click-through without a bar, IPC access or timers',async()=>{
 const calls={win32:['bounds',['full',true],['top',true],['ignore',true],'show'],
  // X11 focuses a window that is already fullscreen when it is first shown.
  linux:['bounds','show',['full',true],['top',true],['ignore',true]]};
 for(const platform of Object.keys(calls)){
  const d=desktop(true,platform);d.move(4);d.leave();
  assert.deepEqual(d.calls,calls[platform]);
  assert.equal(d.bar,undefined);assert.equal(d.window.meridianFrame,undefined);
  assert.equal(await d.ipcRenderer.invoke('meridian-title-hover'),false);
  assert.equal(d.win.listenerCount('will-move'),0);assert.equal(d.timers.size,0)
 }
});
