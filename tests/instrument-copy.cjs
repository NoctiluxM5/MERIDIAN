'use strict';
// Exercise what the renderer actually sends to fillText. Only deterministic
// stand-in metrics are needed here; pixel layout is checked in a browser.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const read=file=>fs.readFileSync(path.join(app,'src/renderer',file),'utf8');
const text=[];
function canvas(){
 const stack=[],gradient=()=>({addColorStop(){}});
 const ctx={
  globalAlpha:1,letterSpacing:'0px',font:'500 16px B',
  save(){stack.push({...this})},restore(){Object.assign(this,stack.pop())},
  createLinearGradient:gradient,createRadialGradient:gradient,
  getImageData(x,y,w,h){
   const data=new Uint8ClampedArray(w*h*4);
   data[3]=data[data.length-1]=255;
   return {data}
  },
  measureText(str){
   const size=Number(this.font.match(/([.0-9]+)px/)[1]);
   const width=String(str).length*(size*(this.font.includes('px C,')?.4:.51)+parseFloat(this.letterSpacing));
   return {width,actualBoundingBoxLeft:0,actualBoundingBoxRight:width,
    actualBoundingBoxAscent:.72*size,actualBoundingBoxDescent:.16*size}
  },
  fillText(str){text.push({str,font:this.font,color:this.fillStyle,spacing:this.letterSpacing})}
 };
 for(const name of ['setTransform','clearRect','arc','beginPath','bezierCurveTo','clip','closePath','drawImage','ellipse','fill','fillRect',
  'lineTo','moveTo','quadraticCurveTo','rect','resetTransform','rotate','scale','setLineDash','stroke','transform','translate']){
  ctx[name]=()=>{}
 }
 return {getContext:()=>ctx}
}
const env=vm.createContext({document:{body:{dataset:{mode:'demo'},append(){}},createElement:canvas},window:{},
 Path2D:class{constructor(d){this.d=d}}});
for(const [,file] of read('demo.html').matchAll(/script src="(.*?)"/g)){
 if(file!=='v5/player.js')vm.runInContext(read(file),env,{filename:file})
}
const {Motion,Boarding,FleetData,stage,flightCheck,instrumentCheck,WHITE,BG}=
 vm.runInContext('({Motion,Boarding,FleetData,stage,flightCheck,instrumentCheck,WHITE,BG})',env);
function replay(start,feed=instrumentCheck){
 const engine=new Motion();
 let frame=start*20;
 return seconds=>{
  for(;frame<=Math.round(seconds*20);frame++)engine.step(feed(frame),frame*50);
  engine.step(null,seconds*1000);
  const view=engine.sample(seconds*1000);
  text.length=0;
  stage(view,seconds);
  return new Map(text.map(t=>[t.str,t]))
 }
}
test('boarding keeps the same title baseline across the fleet, including tall fins',()=>{
 for(const h of [440,640,1280,2078]){
  for(const style of ['A','02']){
   const layouts=FleetData.ships.map(s=>Boarding.layout(s,style,h));
   assert.equal(new Set(layouts.map(b=>b.baseline)).size,1);
   for(const b of layouts){
    assert.ok(b.size>0&&b.width>0&&b.width<=960);
    assert.ok(b.y+b.heightShip/2<h);
    assert.ok(b.baseline-(b.y-b.heightShip/2)<=b.size*(b.lines.length>1?.235:.33))
   }
  }
 }
});
test('turret entry keeps a smaller white name and hands off to fire control',()=>{
 const frame=replay(33,i=>{
  const m=instrumentCheck(i);
  if(i>=720)m.ship={name:'Constellation Mk IV Andromeda',manufacturer:'RSI'};
  return m
 });
 assert.ok(frame(36.3).has('ON FOOT'));
 const gun=frame(37.9);
 assert.equal(gun.get('GUNNER').color,BG);
 assert.equal(gun.get('TURRET').color,WHITE);
 assert.equal(gun.get('TURRET').font,gun.get('GUNNER').font);
 for(const part of ['Constellation','Mk IV Andromeda']){
  assert.equal(gun.get(part).color,WHITE);
  assert.ok(parseFloat(gun.get(part).font.split(' ')[1])<=60)
 }
 const fire=frame(39.95);
 for(const key of ['FIRE CONTROL','COMBINED','LIGHT AMP'])assert.ok(fire.has(key),key);
 assert.ok(!fire.has('TURRET')&&!fire.has('Constellation'))
});
test('a missile immediately preempts the turret title and it stays dismissed',()=>{
 const frame=replay(33,i=>{
  const m=instrumentCheck(i);
  if(i>=747&&i<794)m.context.lamps.misl='MAJOR_ON';
  return m
 });
 assert.ok(frame(37.3).has('TURRET'));
 const warning=frame(37.95);
 assert.ok(!warning.has('TURRET')&&warning.has('FIRE CONTROL'));
 assert.ok(!frame(40.25).has('TURRET'))
});
test('medical event codes keep their corresponding presentation labels',()=>{
 const frame=replay(46);
 for(const [time,heading] of [[52,'INCAPACITATED'],[54.9,'DECEASED'],[58.4,'REGENERATED']]){
  const words=frame(time);
  assert.ok(words.has(heading),heading);
  assert.ok(!words.has('DOWNED')&&!words.has('Downed'))
 }
});
test('touchdown shares a type style across both lines, only during the contact cue',()=>{
 const frame=replay(49,flightCheck);
 assert.ok(!frame(54).has('COMPLETE'));
 const card=frame(57.15);
 assert.ok(card.has('LANDING')&&card.has('COMPLETE'));
 for(const key of ['font','color','spacing'])assert.equal(card.get('LANDING')[key],card.get('COMPLETE')[key]);
 assert.ok(!frame(58.6).has('COMPLETE'))
});
test('Horizon Light | both compositions reserve a clear band below the final line for every ship',()=>{
 const display=vm.runInContext('DisplayTheme',env);
 try{
  display.set('light');
  for(const h of [360,440,640,880,1280,2078,2400])for(const style of ['A','02']){
   const baseline=new Set();
   for(const ship of FleetData.ships){
    const b=Boarding.layout(ship,style,h);
    baseline.add(b.baseline);
    assert.ok(b.width>0&&b.width<=960);
    const inset=b.lines.at(-1).includes('p')?.12*b.size:0;
    assert.ok(b.y-b.heightShip/2-b.baseline-inset>=23*b.short,ship.model);
    assert.ok(b.y+b.heightShip/2<h);
    const enter={start:0,end:3600,ship,style};
    Boarding.paint(enter,1.8,960,h)
   }
   assert.equal(baseline.size,1)
  }
 }finally{display.set('dark')}
});
test('Horizon Light | Origin a and p bowls span the stem to the opposite edge at the x-height midpoint',()=>{
 const {DisplayTheme,ctx}=vm.runInContext('({DisplayTheme,ctx})',env);
 const stroke=ctx.stroke;
 try{
  DisplayTheme.set('light');
  for(const model of ['125a','315p','325a'])for(const style of ['A','02']){
   const ship=FleetData.ships.find(s=>s.model===model);
   assert.equal(Boarding.layout(ship,style,640).lines[0],model);
   const paths=[];
   ctx.stroke=p=>{if(p?.d)paths.push(p.d)};
   Boarding.paint({start:0,end:4000,ship,style},1.84,960,640);
   const stem=model.endsWith('p')?'M2 29V118':'M64 29V101';
   const suffix=paths.find(d=>d.startsWith(stem));
   assert.ok(suffix,model+' lost the lowercase stem');
   // A single almost-closed arc can shift the bowl by an entire radius.
   const ends=[...suffix.matchAll(/A([\d.]+) ([\d.]+) 0 [01] [01] ([\d.]+) ([\d.]+)/g)];
   assert.deepEqual(ends.map(m=>m.slice(1).map(Number)),[[31,35,64,64],[31,35,2,64]],model)
  }
 }finally{ctx.stroke=stroke;DisplayTheme.set('dark')}
});
test('deep-space graph captions keep a clear row in both themes',()=>{
 const {DisplayTheme,sampleFrame}=vm.runInContext('({DisplayTheme,sampleFrame})',env);
 const line=env.ln;
 try{
  const ticks=[];
  env.ln=(x,y,X,Y,...options)=>{
   if(x===X&&x>=539&&x<=731&&Math.min(y,Y)<=440&&Math.max(y,Y)>=424)ticks.push([x,y,Y]);
   line(x,y,X,Y,...options)
  };
  for(const theme of ['dark','light']){
   DisplayTheme.set(theme);
   const frame=replay(152,sampleFrame);
   for(const t of [159.75,161.25,162.5]){
    const words=frame(t);
    assert.ok(words.has('VELOCITY')&&words.has('10 s')&&words.has('G-FORCE'));
    assert.deepEqual(ticks,[],theme+' graph marks cross the caption row')
   }
  }
 }finally{env.ln=line;DisplayTheme.set('dark')}
});
test('Orison retains drifting petals and Levski has a small, smoothly climbing shuttle',()=>{
 const {DisplayTheme,horizonCheck,ctx}=vm.runInContext('({DisplayTheme,horizonCheck,ctx})',env);
 const {translate,rotate,scale,quadraticCurveTo}=ctx;
 let x,y,angle,shuttle,petals;
 try{
  ctx.translate=(a,b)=>{x=a;y=b;angle=null};
  ctx.rotate=a=>{angle=a};
  ctx.scale=(a,b)=>{
   // The shuttle is translated, banked and uniformly scaled in the right bay.
   if(angle!=null&&a===b&&x>600&&y>80&&y<460)shuttle={x,y,angle,k:a};
   angle=null
  };
  ctx.quadraticCurveTo=(...args)=>petals.push(args);
  for(const theme of ['dark','light']){
   DisplayTheme.set(theme);
   const frame=replay(52,horizonCheck);
   petals=[];
   const orison=frame(63.3);
   assert.ok(orison.has('ORISON')&&orison.has('CRUSADER')&&orison.has('LOCAL TIME'));
   assert.ok(petals.length>=20);
   let last;
   for(let i=0;i<=40;i++){
    shuttle=null;
    const words=frame(92.5+i/20);
    assert.ok(words.has('DELAMAR')&&words.has('WELCOME TO'));
    assert.ok(shuttle&&shuttle.k>0&&shuttle.k<=1);
    if(last){
     assert.ok(shuttle.x>last.x&&shuttle.y<last.y);
     assert.ok(Math.abs(shuttle.angle-last.angle)<Math.PI/180)
    }
    last=shuttle
   }
  }
 }finally{
  Object.assign(ctx,{translate,rotate,scale,quadraticCurveTo});
  DisplayTheme.set('dark')
 }
});
test('600i Executive keeps a clear title while the hull settles in both layouts',()=>{
 const theme=vm.runInContext('DisplayTheme',env);
 const ship=FleetData.ships.find(s=>s.model==='600i Executive-Edition');
 try{
  for(const key of ['dark','light'])for(const style of ['A','02'])for(const h of [360,440,510,640,850,1280,2078,2400]){
   theme.set(key);
   const b=Boarding.layout(ship,style,h);
   assert.equal(b.lines.join(' '),'600i EXECUTIVE-EDITION');
   for(let i=0;i<=100;i++){
    const p=Boarding.flight(1.36+i*.017,b,ship);
    const gap=p.y-p.w*ship.side[2]/ship.side[1]/2-b.baseline;
    assert.ok(gap>18*b.short,'title clearance '+[key,style,h,gap])
   }
  }
 }finally{theme.set('dark')}
});
