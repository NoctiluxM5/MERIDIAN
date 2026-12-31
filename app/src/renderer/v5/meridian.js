'use strict';
// MERIDIAN 1.6.2-dev / master outlines in optical units. Render this geometry directly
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
 // Project the moving seconds blade onto the live point. The 96 original
 // graduations keep their own pitch and the transition still owns its endpoint.
 function secondsBlade(x,y,head,wall){
   const [hx,hy]=head,phi=Math.atan2(hx-x,y-hy);
   const length=Math.hypot(hx-x,hy-y),outer=150;
   let a=phi;
   // Find the local slant whose extension reaches the marker, without
   // quantising time to the nearest graduation.
   for(let i=0;i<4;i++){
     const r=156*(.60-.08*Math.sin(a*3-wall*.91));
     const tilt=.44+.12*Math.cos(a*3+wall*.82);
     const b=Math.atan2(r*Math.sin(tilt),outer-r*Math.cos(tilt));
     a=phi-b+Math.asin(outer*Math.sin(b)/Math.max(outer,length))
   }
   const dx=hx-(x+outer*Math.sin(a)),dy=hy-(y-outer*Math.cos(a));
   const len=Math.hypot(dx,dy);
   const u=len?dx/len:Math.sin(phi),v=len?dy/len:-Math.cos(phi);
   const r=156*(.60-.08*Math.sin(a*3-wall*.91));
   const proj=(hx-x)*u+(hy-y)*v;
   const span=proj-Math.sqrt(Math.max(0,proj*proj-length*length+r*r));
   return {a,head,inner:[hx-u*span,hy-v*span]}
 }
 function secondsClearance(phase,blade){
   const angle=phase-blade.a;
   const pitch=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))*96/(Math.PI*2);
   const k=Math.max(0,Math.min(1,(pitch-.13)/.74));
   return k*k*(3-2*k)
 }
 function secondsTrail(g,blade,ink,amount=1){
   if(amount<=.001)return;
   g.save();g.globalAlpha*=amount;g.strokeStyle=ink;g.lineWidth=3.1;g.lineCap='butt';
   g.beginPath();g.moveTo(...blade.inner);g.lineTo(...blade.head);g.stroke();g.restore()
 }

 // Static clock, including the outgoing flight handoff. All 96 strokes
 // and the marker share one snapshot per time and animation phase.
 let prior;
 function clockBlade(time,wall){
   if(prior&&prior.time===time&&prior.wall===wall)return prior.blade;
   const a=time%60*Math.PI/30;
   const blade=secondsBlade(746,268,[746+168*Math.sin(a),268-168*Math.cos(a)],wall);
   prior={time,wall,blade};
   return blade
 }
 return Object.freeze({emblem,word,symbol,strokeWidth,letters,length,clockBlade,secondsBlade,secondsClearance,secondsTrail})
})();
