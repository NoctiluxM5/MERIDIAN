'use strict';
// Four neighbouring quadrants of the flight scale supply each closed contour.
// All geometry is expressed in native monitor coordinates. No additional frame loop.
const FuelContours=(()=>{
 const quarter=PI/2,lobe=[
   [0,-160,23,-104,118,-31,118,38],
   [118,38,118,105,68,157,0,157],
   [0,157,-63,157,-118,108,-118,38],
   [-118,38,-118,-27,-22,-111,0,-160]
 ];
 function section(q,k,age,w,extra,zoom){
   const u=1-k,theta=extra+(q?-.118+u*.83+.103*sin(age*2.41-u*3.97):.165+u*.49+.117*cos(age*2.28-u*3.2));
   const turn=theta+(q?w*quarter:0),a=cos(turn)*zoom*(.262+.738*k),b=sin(turn)*zoom*(.262+.738*k);
   const x=q?0:18*u*sin(.3+age*1.33),y=q?0:21*u;
   const m=38+5*sin(5*k+age*1.9);
   const v=q?[0,-163,15,-108,m,-m,108,-15,139,-5,163,0]:lobe[w];
   const r=[];
   for(let n=0;n<v.length;n+=2)r.push(x+v[n]*a-v[n+1]*b,y+v[n]*b+v[n+1]*a);
   return r
 }
 // Extend the radial mark along a circular tangent, then bend it to the fuel silhouette.
 function arcFromTick(b,w,k,z,turn){
   const [x,y]=b?b.point(0):[718,111],[ex,ey]=b?b.point(1):[718,111];
   const th=w*quarter,angle=Math.atan2(x-718,270-y);
   const a=th+ang(angle,th)*(1-z)+turn,d=z*quarter,tail=a+d;
   const r=43+116*k+sin(PI*z)*(7+13*k);
   const A=mix(Math.hypot(x-718,y-270),r,z),B=mix(Math.hypot(ex-718,ey-270),r,z);
   const bend=4/3*Math.tan(d/4)*r,X=A*sin(a),Y=-A*cos(a),L=B*sin(tail),M=-B*cos(tail);
   return [X,Y,X+bend*cos(a),Y+bend*sin(a),L-bend*cos(tail),M-bend*sin(tail),L,M]
 }
 function pen(k,age,line,shine,f){
   const ink=c=>color(themeColor('#D5DCDD','#35404B'),c,f);
   const g=ctx.createLinearGradient(0,line-2.7,0,line+2.7);
   g.addColorStop(0,ink(color(themeColor('#A5AFB3','#74818A'),WHITE,.52*k+.38*shine+.10*bell(age-.83,.22))));
   g.addColorStop(.42,ink(WHITE));g.addColorStop(.56,ink(themeColor('#FF9864','#D04A12')));
   g.addColorStop(1,ink(color('#ee4e18','#ff804b',.72*shine+.22*k)));
   return g
 }
 function threads(s,q,amount,age,p,small=false){
   const phase=quiet?1.54:age;
   const line=(.5-amount*smo(phase,.14,.90))*(q?320:312);
   const n=small?3:24,heading=s.v.model.flight.heading;
   const key=round((heading||0)/3.75);
   const alpha=ctx.globalAlpha;
   ctx.lineJoin='round';ctx.lineCap='butt';
   for(let j=0;j<n;j++){
     const k=j/(n-1),u=1-k;
     const stretch=smo(p,.116*u,.525+.116*u),bend=smo(p,.43+.105*u,.892+.105*u);
     const twist=(q?-1:1)*(1.37+1.21*u)*sin(PI*smo(p,.083*u,.93+.069*u));
     const swell=1+.091*bell(p-.683,.105)*(1-bend);
     const shine=bell(k-.71+.26*sin(phase*1.68),.221);
     const width=small?19:1.72+.55*shine+.68*(j===n-1);
     const power=small?1:.59+.31*k+.10*shine;
     const ink=pen(k,phase,line,shine,smo(p,.525+.116*u,.740+.116*u));
     const closed=stretch===1;
     if(closed)ctx.beginPath();
     for(let w=0;w<4;w++){
       const b=closed?null:bearingStroke(s,mod(w*24+j+key,96));
       const tick=closed?null:arcFromTick(b,w,k,stretch,twist);
       let v=section(q,k,phase,w,twist,swell);
       if(bend<1){
         const c=tick||arcFromTick(null,w,k,1,twist);
         for(let i=0;i<8;i++)v[i]=mix(c[i],v[i],bend);
         if(q)for(let i=8;i<12;i++)v[i]=mix(c[6+i%2],v[i],bend)
       }
       if(!closed)ctx.beginPath();
       if(!closed||w===0)ctx.moveTo(v[0],v[1]);
       ctx.bezierCurveTo(v[2],v[3],v[4],v[5],v[6],v[7]);
       if(q&&bend>0)ctx.quadraticCurveTo(v[8],v[9],v[10],v[11]);
       if(!closed){
         const hot=bell(p-.267-.12*u,.087);
         ctx.strokeStyle=color(color(b.tint,SIGNAL,hot*.93),themeColor('#D5DCDD','#35404B'),stretch**4);
         ctx.globalAlpha=alpha*mix(b.opacity,power,stretch);
         ctx.lineWidth=mix(b.width,width,stretch)+.78*hot;
         ctx.stroke()
       }
     }
     if(closed){
       ctx.closePath();ctx.strokeStyle=ink;ctx.globalAlpha=alpha*power;ctx.lineWidth=width;ctx.stroke()
     }
   }
   ctx.globalAlpha=alpha;
   if(small||p<.34)return;
   const d=q?160:156;
   for(const sign of [-1,1]){
     for(let i=0;i<5;i++){
       const k=smo(p,.41+.065*i,.734+.065*i),y=d*(i/2-1),x=sign*(178+18*(1-k));
       if(abs(line-y)>5)ln(x,y,x-sign*(i%2?7:13)*k,y,i===2?METAL:themeColor('#606A72','#90979F'),i===2?2.4:1.95)
     }
     isolate(soft(p,.37,.62),()=>{
       const k=soft(p,.35,.88);
       shape('M-7 -5.5 L6 0 L-7 5.5 Z',sign*(173+18*(1-k)),line,.56+.44*k,'#FF753A',0,sign===1?PI:0)
     })
   }
 }
 function face(s,q,value,t,p){
   isolate(1-soft(p,.044,.342),()=>{
     ctx.translate(718,270);ctx.rotate((q?-1:1)*soft(p,.02,.40)*.53);
     const z=1-.43*soft(p,.018,.4);ctx.scale(z,z);ctx.translate(-718,-270);compassFace(s)
   });
   ctx.save();ctx.translate(718,270);threads(s,q,value,t,p);ctx.restore()
 }
 function companion(s,q,other,t,p){
   const u=smo(p,.44,.93),ready=finite(other);
   isolate(u,()=>{
     ctx.translate(0,27*(1-u));
     isolate(1,()=>{
       ctx.translate(65,396);ctx.scale(.103,.103);
       if(ready)threads(s,!q,cl(other/100),t,1,true);
       else ln(-115,0,115,0,DIM,19)
     });
     label(q?'HYDROGEN':'Q-FUEL',93,405,METAL,'left',23,1.95);
     const a=q?247:207,b=404,fill=ready?cl(other/100)*smo(p,.53,.986):0;
     ln(a,396,b,396,HAIR,4);
     if(ready){ln(a,396,mix(a,b,fill),396,INK,4);dot(mix(a,b,fill),396,4.5,SIGNAL)}
     type(ready?numeric(other)+'%':'--',425,406,30,INK,'left',0,500,'M',93)
   })
 }
 function valueRoll(q,value,p,hot){
   const h=161,word=q?'QUANTUM':'HYDROGEN',str=numeric(value);
   const k=smo(p,.137,.564);
   clip(37,112,469,55,()=>label(word,50,155-47*(1-k),hot,'left',26,3.3));
   clip(34,166,480,191,()=>{
     let x=44;
     for(let i=0;i<str.length;i++){
       const z=smo(p,.175+.064*i,.677+.069*i);
       isolate(soft(z,0,.46),()=>{
         ctx.translate(x,184-195*(1-z));
         ctx.scale(1,1+.09*sin(PI*z));dig(str[i],0,0,h,INK,8.65)
       });
       x+=(adv(str[i])+8.6)*h/100
     }
     const v=smo(p,.339,.793);
     isolate(v,()=>type('%',65+numw(str,h,8.6)+43*(1-v),343,64,hot,'left',-.7,400,'M'))
   })
 }
 function dock(s,t,p,ft,ops){
   const k=smo(p,.006,.605),rail=soft(p,.006,.249);
   const speed=ft[0][1],h0=min(155,37300/max(1,numw(speed,100,9.5)));
   // Longer speeds tuck in early to clear the neighbouring shield figure.
   const shrink=speed.length>3?smo(p,.006,.49):k;
   const h1=min(46,13900/numw(speed,100,9)),x=mix(44,50,k),y=mix(154,586-h1,k),h=mix(h0,h1,shrink);
   bottomRule();
   isolate(1-rail,()=>{ctx.translate(-105*rail,0);reserve(t,s)});
   isolate(1-soft(p,0,.34),()=>{ctx.translate(0,35*soft(p,0,.35));footSlot(s.l,0,t,0)});
   for(let i=1;i<=2;i++)footSlot(s.l,i,t,0);
   ops.cutover(smo(p,.10,.81),()=>footSlot(s.l,3,t,0),()=>footSlot({base:ft},3,t,0),0,60,[702,483,228,119]);
   if(y+h>465&&y<467)rect(45,463,numw(speed,h,9)+125,5,BG);
   const width=nums(speed,x,y,h,INK,'left',mix(8.65,11,shrink),mix(9.5,9,shrink));
   if(ft[0][2])type(ft[0][2],x+width+mix(22,9,shrink),y+h-1,mix(49,26,shrink),METAL,'left',mix(-.7,-.3,shrink),shrink>.5?500:400,'M');
   isolate(soft(p,.495,.764),()=>label('SPEED',50,520,DIM,'left',23,2.4))
 }
 function draw(s,t,e,ops){
   const a=t-e.start/1000,left=e.end/1000-t;
   const p=quiet?1:cl(min(a/.76,left/.57));
   const m=s.v.model.resources,q=e.tank==='qf',level=m[e.tank];
   const hot=e.band===25?SIGNAL:INK;
   ops.titleBar(s,smo(p,.011,.781),'FUEL',(e.band===25?'LOW RESERVE':'MILESTONE')+'   /   '+e.band+'%',hot);
   dock(s,t,p,ops.absoluteFooter(s),ops);
   if(!quiet){ops.waveRule(a,0,.69,-1);ops.waveRule(left,0,.55,-1)}
   valueRoll(q,level,p,SIGNAL);
   companion(s,q,m[q?'h2':'qf'],a,p);
   face(s,q,finite(level)?cl(level/100):0,a,p)
 }
 return Object.freeze({draw})
})();
