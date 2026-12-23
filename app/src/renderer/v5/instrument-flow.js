'use strict';
// Pure canvas transitions. Both displays supply the actual source and
// destination geometry. Time belongs to Motion, never to the renderer.
const InstrumentFlow=(()=>{
 function orbit(p,g){
   const k=smo(p,.064,.764);
   return {x:mix(g.x,g.cx,k),y:mix(g.y,g.cy,k)-13*g.k*sin(PI*k),
     r:mix(76*g.k,187*g.zoom,soft(p,.09,.735)),
     a:mix(2.045,PI,soft(p,.047,.652))}
 }
 function launch(h,g,from,to){
   const p=h.p,force=h.old.adaptive.g;
   const show=soft(p,.616,.971),fade=soft(p,.014,.416);
   if(show>0)to();
   else if(fade<1)from();
   // Replace just the 20 graduations and number. The trace, labels and
   // footer are still the actual flight frame during the release.
   if(fade<1)rect(g.x-85*g.k,g.y-88*g.k,177*g.k,146*g.k,BG);
   isolate(fade*(1-show),()=>rect(0,0,g.w,g.h,BG));
   if(show>=1)return;
   const logo=g.logo||[66,60,18];
   isolate(fade*(1-show),()=>Meridian.emblem(ctx,...logo,SIGNAL));
   const {x,y,r,a}=orbit(p,g),k=mix(g.k,g.zoom,soft(p,.08,.66));
   const tip=finite(force)?cl(force/10):0,sweep=soft(p,.05,.766);
   const start=-a-PI/2,power=mix(tip,1,sweep),theta=start+2*a*power;
   const trail=soft(p,.379,.819),shine=sin(PI*p)**2;
   const read=1-soft(p,.164,.505);
   isolate(read,()=>{
     ctx.translate(x,y);ctx.scale(k,k);
     const value=numeric(force,1),sz=min(43,9400/max(1,numw(value,100,9)))+12*soft(p,.09,.37);
     const px=25+6*soft(p,.09,.37),yy=1.5-sz/2;
     const left=-(numw(value,sz,9)+7.5+metricWidth('G',px,-.3,'M',500))/2;
     const w=nums(value,left,yy,sz,INK,'left',10.22,9);
     type('G',left+w+7.5,yy+sz-1,px,METAL,'left',-.3,500,'M')
   });
   isolate(1-show,()=>arc(x,y,r,start,a-PI/2,color(themeColor('#545F64','#8B98A6'),MID,sweep),1.65*k));
   for(let i=0;i<20;i++){
     const f=i/20,b=mix(-a,a,f),major=i%5===0;
     const energy=finite(force)?soft(tip-f,-.016,.026):0;
     const ink=color(major?themeColor('#CED3D2','#353F47'):themeColor('#68747A','#868D95'),SIGNAL,energy);
     const kick=soft(p,.164+.133*f,.752+.132*f);
     const rr=r+k*kick*(9+5*f+(31+31*sin(f*67)**2)*kick**2);
     const len=mix(major?14:9,5+7*major+38*shine,kick);
     const col=color(color(ink,major?INK:themeColor('#9CAAAF','#536170'),kick),SIGNAL,.88*shine*bell(power-f,.064));
     isolate(1-soft(p,.62+.088*f,.83+.14*f),()=>polar(x,y,rr,b,rr+k*len*(2*kick-1),b,col,k*mix(2.26+energy*.94,1.66,kick)))
   }
   for(let i=0;i<3;i++){
     const u=soft(p,.236+.059*i,.85+.056*i),rr=r+u*u*(108+51*i)*k;
     isolate(sin(PI*u)**2*(i?.39:.61),()=>{
       arc(x,y,rr,start,theta,i?METAL:SIGNAL,(i?1.28:1.72)*k);
       for(let j=0;j<8;j++)arc(x,y,rr,j*TAU/8+.1*u,j*TAU/8+.07+.156*u,INK,1.87*k)
     })
   }
   isolate(1-show,()=>{
     arc(x,y,r,mix(start,theta-.022,trail*.909),theta,SIGNAL,(3.23-.44*trail)*k);
     if(finite(force)||sweep>.018){
       const a=finite(force)?1:soft(sweep,.018,.25);
       dot(x+r*cos(theta),y+r*sin(theta),7.13*k*a,BG);
       dot(x+r*cos(theta),y+r*sin(theta),4.96*k*a,color(SIGNAL,INK,trail*.5))
     }
   })
 }
 // Match the four banks of 24 marks in the settled fire-control ring,
 // then map them to the nearest actual bearing without a full revolution.
 function seatMarks(s,p,faces){
   const head=s.v.model.flight.heading??0,snap=round(head/3.75),marks=[];
   const f=smo(p,.06,.878);
   for(let j=0;j<96;j++){
     const q=floor(j/24),i=j%24,a=q*PI/2+((i+.5)/24-.5)*1.422;
     const id=mod(snap+j-12,96),B=bearingStroke(s,id),length=i===11||i===12?24.4:14.81;
     const tint=color(themeColor('#303338','#C1CBD6'),INK,cl((faces?.[FlightDisplay.compassOrder[q]]??0)*.24-i));
     const pair=(r,t)=>mp(711,266,a,r).map((v,k)=>mix(v,B.point(t)[k],f));
     marks[id]=segment(pair(114+length,0),pair(114,1),color(tint,B.tint,f),mix(3.54,B.width,f),mix(1,B.opacity,f))
   }
   return marks
 }
 function seat(h,from,to,g){
   const p=h.p,fade=soft(p,.04,.455),show=soft(p,.48,.948);
   if(show>0)to();else if(fade<1)from();
   isolate(fade*(1-show),()=>rect(0,0,g.w,g.h,BG));
   isolate(soft(p,0,.18)*(1-show),()=>{
     const q=smo(p,.06,.878),k=mix(g.k,g.zoom,q);
     ctx.translate(mix(g.x,g.cx,q),mix(g.y,g.cy,q));ctx.scale(k,k);
     ctx.translate(-mix(711,718,q),-mix(266,270,q));
     for(const mark of seatMarks(h.current,p,h.old.v.model.defense.faces))paintLine(mark)
   })
 }
 function fold(h,t,from,to,g){
   const p=h.p,fold=smo(p,0,.47),rise=smo(p,.205,.702);
   const fade=soft(p,.028,.48),show=soft(p,.505,.915);
   if(show>0)to();
   else if(fade<1){
     // Repaint every pixel, even on a newly allocated or resized canvas.
     // Only the instrument folds. Text, the top bar and footer stay put.
     from();
     const x=g.stacked?0:g.split,y=g.top??91,w=g.w-x,height=(g.bottom??460)-y;
     rect(x,y,w,height,BG);
     ctx.save();ctx.translate(0,g.y);ctx.scale(1,1-.95*fold);ctx.translate(0,-g.y);
     clip(x,y,w,height,from);
     ctx.restore()
   }
   isolate(fade*(1-show),()=>rect(0,0,g.w,g.h,BG));
   isolate(soft(p,.122,.36)*(1-show),()=>{
     const k=mix(g.k,g.zoom,rise);
     ctx.translate(mix(g.x,g.cx,rise),mix(g.y,g.cy,rise));
     ctx.scale(k*(.7+.3*rise),k*(.045+.955*rise));
     ctx.translate(-680,-263);strokeBridge(null,h.current,t,1)
   })
 }
 function paint(h,t,from,to,g){
   const type=h.old.transfer;
   if(quiet||type==='direct')return to();
   if(h.p===0)return from();
   if(type==='blend'){
     to();
     isolate(1-smo(h.p,0,.95),()=>{
       if(g)rect(0,0,g.w,g.h,BG);
       from()
     });
     return
   }
   if(type==='load')return launch(h,g||{x:832,y:351,k:1,cx:480,cy:299,zoom:1,w:W,h:H},from,to);
   const native={x:711,y:266,k:1,zoom:1,w:W,h:H};
   if(h.current.key==='pulse')return fold(h,t,from,to,g||{...native,split:508,cx:680,cy:263});
   seat(h,from,to,g||{...native,cx:718,cy:270})
 }
 return {paint,orbit,seatMarks}
})();
