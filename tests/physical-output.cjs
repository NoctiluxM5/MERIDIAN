'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),vm=require('node:vm'),fs=require('node:fs');
const root=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'),'src');
const {nativeModes,physical,pick,layout}=require(path.join(root,'displays.cjs'));
const main={id:1},aux={id:2,bounds:{x:-1553,y:0,width:1553,height:970},scaleFactor:1.65};
test('negative-origin Win32 output, unambiguous selection and DIP placement',()=>{
 const row={x:-2560,y:0,width:2560,height:1600};
 const screen={getAllDisplays:()=>[aux],dipToScreenPoint:()=>({x:-1281,y:801})};
 const mode=nativeModes(screen,[row]).get(2);
 assert.deepEqual(mode,[2560,1600]);assert.equal(nativeModes(screen,[row,row]).size,0);
 const d={...aux,outputPixels:mode};assert.deepEqual(physical(d),[2560,1600]);
 assert.deepEqual(physical(aux),[2562,1601]);assert.deepEqual(layout(d,main),aux.bounds);
 assert.equal(pick([main,d],main),d);assert.equal(pick([main,d],main,'window'),null);
 const other={...aux,id:3};assert.equal(pick([main,d,other],main),null);
 assert.equal(pick([main,d,other],main,'3'),other);
 const small={id:4,bounds:{width:960,height:640}};
 assert.equal(pick([main,d,small],main),small)
});
test('native physical mode overrides rounded viewport and clears on window switch',()=>{
 const ctx={window:{innerWidth:1554,innerHeight:971,devicePixelRatio:1.65},c:{}};
 const {viewport,q}=vm.runInNewContext(fs.readFileSync(path.join(root,'renderer/v5/desktop-stage.js'),'utf8')+';({viewport,q:DesktopQuality})',ctx);
 for(const [quality,size] of [['native',[2560,1600]],['balanced',[2024,1265]],['high',[2560,1600]],['eco',[1821,1138]]]){
  q.configure(quality,[2560,1600]);viewport();assert.deepEqual([ctx.c.width,ctx.c.height],size)
 }
 q.configure('native');viewport();assert.deepEqual([ctx.c.width,ctx.c.height],[2564,1602])
});
