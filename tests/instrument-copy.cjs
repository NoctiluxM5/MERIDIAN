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
const env=vm.createContext({document:{body:{dataset:{mode:'demo'},append(){}},createElement:canvas},window:{},Path2D:class{}});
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
