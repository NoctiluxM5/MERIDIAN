'use strict';
// MERIDIAN 1.5.0 / master outlines in optical units. Render this geometry directly
// at each size. Two open peaks share a baseline and angle at every size.
const Meridian=(()=>{
 const symbol='M-108 63L-28 -63L9 -5M-9 63L71 -63L108 -5';
 const strokeWidth=5.3;
 const glyphs={
   M:[129,'M3 100V3H5L64.5 79L124 3H126V100'],
   E:[88,'M88 3H3V97H88M3 49H79'],
   R:[100,'M3 100V3H61C80 3 93 13 93 30C93 47 80 57 61 57H3M58 57L97 100'],
   I:[6,'M3 0V100'],
   D:[105,'M3 3H48C81 3 102 21 102 50C102 79 81 97 48 97H3Z'],
   A:[116,'M3 100L57 3H59L113 100M37 69H95'],
   N:[108,'M3 100V3H5L103 97H105V0']
 };
 const name='MERIDIAN',spaces=[40,40,34,45,40,30,30,0];
 function letters(extra=0){
   let x=0;
   return Array.from(name,(c,i)=>{
     const [width,d]=glyphs[c],left=x;
     x+=width+spaces[i]+extra;
     return {c,left,width,d}
   })
 }
 const length=(extra=0)=>letters(extra).at(-1).left+108;
 const full=new Path2D(symbol),paths=letters().map(a=>new Path2D(a.d));
 const peak=new Path2D('M-108 63L-28 -63L9 -5');
 function emblem(g,x,y,r,col,open=1,pulse=0,weight=0){
   if(open<=0||r<=0)return;
   g.save();g.translate(x,y);g.scale(r/110,r/110);
   g.strokeStyle=col;g.lineCap='butt';g.lineJoin='miter';g.miterLimit=4;
   g.lineWidth=weight||Math.max(strokeWidth,Math.min(19,229/r));
   if(open>=1&&pulse<.00001){g.stroke(full);g.restore();return}
   for(let i=0;i<2;i++){
     const z=Math.max(0,Math.min(1,(open-.14*i)/.86)),delta=(i?1:-1)*pulse;
     if(!z)continue;
     g.save();g.translate(i*99+delta*12-(1-z)*16,-delta*19+(1-z)*25);
     if(z<1)g.setLineDash([z*219,600]);
     g.stroke(peak);g.restore()
   }
   g.restore()
 }
 function word(g,x,y,h,col,open=1,extra=0){
   if(open<=0)return;
   g.save();g.translate(x,y);g.scale(h/100,h/100);g.translate(-length(extra)/2,-50);
   g.strokeStyle=col;g.lineJoin='miter';g.miterLimit=3;g.lineCap='butt';g.lineWidth=Math.max(6.2,156/h);
   letters(extra).forEach((a,i)=>{
     const delay=Math.abs(3.5-i)*.075,k=Math.max(0,Math.min(1,(open-delay)/.7375)),q=k*k*k*(10+k*(-15+6*k));
     if(q<=0)return;
     g.save();g.translate(a.left,0);
     if(q<1){g.beginPath();g.rect(-6,-6,a.width+12,112);g.clip();g.translate(0,(1-q)*111);g.globalAlpha*=Math.min(1,k*2.3)}
     g.stroke(paths[i]);g.restore()
   });
   g.restore()
 }
 // Join the outer seconds marker to the graduated ring.
 // The path is tangent to the orbit at the head, leaving that tip free to unwind.
 function secondsTrail(g,x,y,a,ink,amount=1){
   g.save();
   g.globalAlpha*=.2*amount;g.strokeStyle=ink;g.lineWidth=1.25;
   g.beginPath();g.arc(x,y,168,0,Math.PI*2);g.stroke();g.restore();
   if(amount<=.001)return;
   const start=.17,off=(a0,r)=>[x+Math.sin(a0)*r,y-Math.cos(a0)*r];
   const p=off(a-start,146),q=off(a,168);
   const grad=g.createLinearGradient(...p,...q);
   grad.addColorStop(0,ink+'00');grad.addColorStop(.52,ink+'A0');grad.addColorStop(1,ink);
   g.save();g.globalAlpha*=amount;g.beginPath();g.moveTo(...p);
   g.bezierCurveTo(...off(a-.098,148),...off(a-.065,168.35),...q);
   g.strokeStyle=grad;g.lineWidth=3.1;g.lineCap='round';g.stroke();g.restore()
 }
 return Object.freeze({emblem,word,symbol,strokeWidth,letters,length,secondsTrail})
})();
