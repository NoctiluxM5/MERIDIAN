// Each major graphic is built from the same set of 96 parametric strokes.
// Link a pair of analytic curves directly so transitions remain geometric at every scale.
const COUNT=96;
let WHITE,PEARL;
DisplayTheme.watch(()=>{
 WHITE=themeColor('#FFFCF7','#181F26');
 PEARL=themeColor('#FFE5D8','#4B322D');
});
const mp=(x,y,a,r)=>[x+sin(a)*r,y-cos(a)*r];
const rotPt=(x,y,dx,dy,a)=>[x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a)];
function segment(a,b,tint,width=2,opacity=1){
 return {point:k=>[mix(a[0],b[0],k),mix(a[1],b[1],k)],tint,width,opacity,n:1}
}
function stroke(point,tint,width=2,opacity=1,n=72){return {point,tint,width,opacity,n}}
function hoop(x,y,rx,ry,phi,col,width,opacity=1,start=0,end=TAU){
 const c1=cos(phi),s1=sin(phi);
 return stroke(u=>{const a=mix(start,end,u),h=rx*cos(a),v=ry*sin(a);return [x+c1*h-s1*v,y+s1*h+c1*v]},col,width,opacity,112)
}
function polygon(pts,tint,width,opacity=1){
 const n=pts.length-1;
 return stroke(u=>{const a=Math.min(n-1,floor(u*n));return[mix(pts[a][0],pts[a+1][0],u*n-a),mix(pts[a][1],pts[a+1][1],u*n-a)]},tint,width,opacity,n*6)
}
const lineCircle=(x,y,a,r0,r1,col,width=2,opacity=1)=>segment(mp(x,y,a,r0),mp(x,y,a,r1),col,width,opacity);
function paintLine(L){
 if(L.opacity<.001)return;
 const al=ctx.globalAlpha;
 ctx.globalAlpha*=cl(L.opacity);ctx.strokeStyle=L.tint;ctx.lineWidth=max(.035,L.width);
 ctx.lineJoin='round';ctx.lineCap='butt';ctx.beginPath();
 for(let j=0;j<=L.n;j++){const pt=L.point(j/L.n);ctx.lineTo(pt[0],pt[1])}
 ctx.stroke();ctx.globalAlpha=al
}
function form(state,t,i){
 const {key,v,at}=state,d=max(0,t-at*.001),m=v.model,f=m?.flight,flight=m?.resources,q=m?.quantum;
 const u=i/(COUNT-1),a=i*TAU/COUNT,odd=i%2,k=floor(i/2),w=k/47;
 const x=718,y=267,sub=i%4===0;
 if(key==='clock'){
   t=signals.clockWall??t;
   const z=mod(signals.time,60),phi=z*TAU/60,dist=mod(phi-a,TAU),active=(1-soft(dist,.04,1.2));
   const h=sin(a*3-t*.91),index=expBell(ang(a,phi),.22);
   const radius=149+index*7;
   const b=.44+.12*cos(a*3.0+t*.82);
   const col=color(i%8===0?INK:color(themeColor('#515A5D','#9EA9B3'),METAL,.6+.4*h),SIGNAL,active);
   const blade=Meridian.clockBlade(signals.time,t);
   return segment(mp(746,268,a-b,radius*(.60-.08*h)),mp(746,268,a,radius-(i%8?6:0)),col,i%8?2.5:3.5,Meridian.secondsClearance(a,blade))
 }
 if(key==='pulse'){
   if(!finite(m.vitals.heartRate)||m.vitals.heartRate<=0){
    const y0=267+8*(w-.5);return segment([463,y0],[900,y0],MID,1,i===48?1:0)
   }
   const z=w-.5,b=state.beats;
   const pulse=bell(ang(TAU*(b-.48*(1-w)),.45),.95)+.54*bell(ang(TAU*(b-.48*(1-w)),2.2),.81);
   const col=color(color(themeColor('#4C525A','#BBC4CE'),INK,soft(w,0,.85)),SIGNAL,soft(w,.65,.99));
   return stroke(j=>{
     const r=j-.48-.176*z-.045*sin(t*1.62+w*3.5),a=pow(max(0,sin(PI*j)),1.45);
     const freq=sin((r+.04)*12.3-2.1*z+t*.63)*Math.exp(-pow(r*3.13,2));
     const h=194*Math.tanh((129*z+(117+98*pulse)*freq*a+cos(r*10+z*6.6+t*1.4)*29*a)/193);
     return [458+444*j+23*z,263+h]
   },col,k>43?2.55:1.62,odd?0:1,108)
 }
 if(key==='health'){
   const j=floor(i/8),v=j/11,beat=bell(d-.12-.14*v,.13)+.57*bell(d-.62-.1*v,.16);
   const r=64+91*v+10*beat,b=21+84*v+6*beat;
   const pts=[[-b,-r],[b,-r],[b,-b],[r,-b],[r,b],[b,b],[b,r],[-b,r],[-b,b],[-r,b],[-r,-b],[-b,-b],[-b,-r]];
   return polygon(pts.map(([X,Y])=>[x+X,y+Y]),WHITE,j===0?4.3:2.1,i%8?0:.99-.87*v)
 }
 if(key==='eva'){
   const s=2*w-1,r=sqrt(max(0,1-s*s)),amp=bell(ang(TAU*(state.beats-.25*w),.72),1);
   const phase=-.36+.14*sin(t*1.26);
   const lift=(w-.5)*284;
   const p=rotPt(x,y,0,lift,phase),r0=137*r*(.94+.09*amp);
   const hue=odd?HAIR:color(color(themeColor('#585F62','#9AA1A9'),INK,.64+.31*sin(6*w+t*1.1)),SIGNAL,soft(w,.61,.97)+amp*.68);
   return hoop(p[0],p[1],r0,r0*(.23+.18*sin(t*1.6)),phase,hue,odd?1.15:1.98,.97,odd?PI:0,odd?TAU:PI)
 }
 if(key==='flight')return bearingStroke(state,i);
 if(key==='hit'||key==='weapons'||key==='missile'||key==='ended'){
   const face=floor(i/24),jj=i%24;
   const dir=[0,3,1,2][face];
   const A=face*PI/2-PI/4+.075+jj/23*(PI/2-.15),h=face===1;
   const hit=key==='hit',missile=key==='missile';
   const faces=m.defense.faces,items=key==='weapons'?activeBank(m.weapons):m.weapons.list;
   const strength=faces.length===1?faces[0]:faces.length===2?faces[face===0?0:face===2?1:(face===1?+(jj>=12):+(jj<12))]:faces[dir];
   const n=hit?cl((strength??0)/100):0;
   const side=['FRONT','RIGHT','REAR','LEFT'].indexOf(v.notice?.face);
   const target=side<0||face===side;
   const kick=hit?26*bell(d-.30,.14)*(side<0?.56:bell(ang(A,side*PI/2),.50)):0;
   const flick=missile?sin(d*TAU*1.47):0;
   const r=143+4*missile+flick*7-kick;
   const delta=missile?.21*sin(min(1,d/.81)*PI):hit?0:.033*sin(2*t);
   let col=jj/23>n||n===0?HAIR:target&&hit?SIGNAL:INK;
   if(key==='weapons'){
     const ix=min(items.length-1,floor(u*items.length)),gun=items[ix];
     col=gun?.ready&&gun.powered!==false?INK:gun?.powered?MID:HAIR;
     if(items.length>1&&i>0&&ix!==floor((i-1)/95*items.length))col=BG
   }
   if(missile)col=SIGNAL;
   if(key==='ended')col=face%2?DIM:SIGNAL;
   return lineCircle(x,y,A+delta,r-16-jj*.25,r,col,hit||missile?5.2:4.1)
 }
 if(key==='align'){
   // One live contour per three compass marks. At READY only the seven
   // launchRings radii remain, in the very same order as ignition.
   const j=floor(i/3),u=j/31,sp=cl(q.spool||0),cal=cl(q.calibration||0);
   const lock=soft(min(cal,sp),.915,.995),spin=quiet?0:d*.47+.27*sin(d*1.6);
   const tilt=mix((u-.5)*PI*(1.22-.7*cal)+spin,PI*1.5,lock),r=150-2.12*j;
   const rx=mix(152-30*sin(PI*u),r,lock),ry=mix(32+53*sin(PI*u)+25*sp+17*cal,r,lock);
   const tint=j<5?SIGNAL:color(themeColor('#414649','#B2B9C1'),INK,.59+.41*cos(TAU*u+1.65*spin));
   const keep=j%6===0||j===1;
   return hoop(x,y,rx,ry,tilt,color(tint,j===1?SIGNAL:INK,lock),j===0?2.9:mix(j===31?2.9:1.68,1.55,lock),i%3===0?(keep?1:1-lock):0)
 }
 if(key==='tunnel'){
   const theta=TAU*i/COUNT,pt=smo(d,0,.74);
   const cx=mix(x,480,pt),cy=mix(y,299,pt);
   return lineCircle(cx,cy,theta,187.5,187+(i%8?6:13),i%8?MID:INK,i%8?1.7:2.6,0)
 }
 if(key==='planet'){
   const radius=123,angle=-.43;
   const f=(i/95)*2-1,dy=radius*f,dx=sqrt(max(0,radius*radius-dy*dy));
   const warm=1-soft(f,-.45,.93);
   const col=color(themeColor('#742D14','#E6B498'),SIGNAL,warm*.82+.18);
   return segment(rotPt(x,y,-dx,dy,angle),rotPt(x,y,dx,dy,angle),col,mix(1.05,2.63,warm),1)
 }
 if(key==='park'||key==='landing'||key==='contact'){
   const dec=key==='landing',g=deckY(state,d),p=key==='contact'?1:0;
   const cx=p?480:701,spread=p?395:207;
   const v0=cl((442-g)/141);
   if(i<64){
     const k=floor(i/4),u=k/16,dy=pow(u,1.55)*(442-g);
     const col=k===0?dec?SIGNAL:INK:color(themeColor('#636B6F','#8F969E'),BG,.32+.68*u);
     return segment([cx-spread,g+dy],[cx+spread,g+dy],col,k===0?3.6:1.35,i%4?0:1)
   }
   const h=i-80,offset=spread*h/16;
   return segment([cx+offset,g],[cx+offset*(1+.72*v0),442],color(GHOST,HAIR,.44),1.3,abs(h)>9||i%2?0:.9)
 }
 if(key==='road'){
   const sw=.12+.22*sin(t*1.63);
   const q=roadPos(t);
   const h=frac(i/96-q),s=.92*h*h+.08*h,Y=160+265*s,dx=150*s+14;
   const cx=695+55*signals.turn*(1-s);
   const color0=i%8===0?SIGNAL:color(themeColor('#3F474B','#B1B8C0'),METAL,s);
   return segment([cx-dx,Y],[cx+dx,Y],color0,i%8===0?2.5:1.7,soft(h,0,.42)*(1-soft(h,.88,1))*(i%3===0?1:.14))
 }
 if(key==='hull'){
   const j=floor(i/6),r=1.06-j*.033,sign=odd?1:-1;
   const delta=(10+j*.8)*(.7+.38*sin(d*6.3));
   return stroke(u=>{
     let X,Y;
     if(u<.22){X=105*u/.22;Y=-144+46*u/.22}
     else if(u<.5){X=105;Y=-98+92*(u-.22)/.28}
     else{const a=2*u-1;X=105*(1-a*a);Y=-6+144*a}
     return [x+sign*(X*r+delta),y+Y*r]
   },color(SIGNAL,themeColor('#492113','#F6D4C0'),j/17),j===0?4:1.7,i%6<2?1:0)
 }
 if(key==='systems'){
   const group=floor(i/12),off=m.systems[3]?.online===false;
   const A=a+(off?0:t*.58),curve=.57+.21*sin(t*.8);
   return stroke(l=>{const r=53+101*l+.54*(i%12)*sin(l*PI);return mp(x,y,A+curve*(l*l-1)+.15*(i%12)/12,r)},
    color(i%12===0?INK:color(themeColor('#272D31','#CBD2DA'),INK,1-(i%12)/12),SIGNAL,off||v.alarms.includes('COOL')?(1-(i%12)/12):0),i%12===0?3.75:1.9,1,36)
 }
 if(key==='mission'){
   const j=floor(i/4),r=145-j*4.5;
   return hoop(x,y,r,r*.62,-.53, j<3?SIGNAL:color(MID,GHOST,j/22),j===0?3:1.6,i%4===0?1:0)
 }
 if(key==='diagnostics'){
   const val=historyBar(t,u);
   return segment([480+423*u,395],[480+423*u,395-190*val],val>16.667/21.11111?SIGNAL:color(MID,INK,u),3)
 }
 return segment([x,y],[x+1,y],HAIR,1,0)
}
function expBell(x,w){return Math.exp(-x*x/(w*w))}
function deckY(state,d){
 return state.key==='landing'?296+116*pow(cl((state.v.model.flight.radarAltitude??64)/64),.5):state.key==='contact'?343:296
}
