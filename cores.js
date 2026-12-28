/*! MERIDIAN 1.6.0 • Apache-2.0 • Copyright 2026 MERIDIAN contributors.
 Original SYSTEM illustration and transition paths (cpuArt / dieFilm, Accelerator, ramFilm)
 https://github.com/NoctiluxM5/MERIDIAN/blob/v1.6.0/app/src/renderer/v5/system-view.js
 Git blob 21fbb0a572be99c1bc50cb36bb0180c785855b2d
 Web adaptation: keep the 96 sample paths, omit the surrounding desktop panels,
 use a common synthetic frame trace and fit the orthographic camera to the page. */
;(() => {
'use strict';
let ctx;
const Meridian=window.MeridianDemo.brand;
const INK='#F5F4EF',METAL='#BAC1C4',SIGNAL='#FF612D',morphGPU=-1;
const CX=853,CY=271,MX=860,MY=258;
const PI=Math.PI,TAU=PI*2,sin=Math.sin,cos=Math.cos,abs=Math.abs,min=Math.min,max=Math.max,pow=Math.pow,floor=Math.floor,round=Math.round,sqrt=Math.sqrt;
const PEARL='#FFE5D8',WHITE='#FFFCF7',finite=Number.isFinite;
const cl=(x,a=0,b=1)=>min(b,max(x,a)), mix=(a,b,p)=>a+(b-a)*p,
  norm=(x,a,b)=>cl((x-a)/(b-a)), ease=t=>t*t*(3-2*t), smoother=t=>t*t*t*(t*(6*t-15)+10),
  soft=(x,a,b)=>ease(norm(x,a,b)),smo=(x,a,b)=>smoother(norm(x,a,b)),out=(x,a,b)=>1-pow(1-norm(x,a,b),4),
  bell=(a,w)=>Math.exp(-a*a/(w*w)),pad=(n,k=2)=>String(n).padStart(k,'0'),mod=(x,n)=>((x%n)+n)%n,frac=x=>mod(x,1),
  deg=a=>a*PI/180, ang=(a,b)=>mod(a-b+PI,TAU)-PI;
function color(a,b,p){p=cl(p);if(p===0)return a;if(p===1)return b;const i=parseInt(a.slice(1),16),j=parseInt(b.slice(1),16);return '#'+[16,8,0].map(n=>round(mix((i>>n)&255,(j>>n)&255,p)).toString(16).padStart(2,'0')).join('')}
function isolate(op,fn){if(op<=.0001)return;ctx.save();ctx.globalAlpha*=cl(op);fn();ctx.restore()}
function dot(x,y,r,col=INK){if(r<=0)return;ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
function ln(x1,y1,x2,y2,col=INK,l=2,cap='butt'){ctx.lineWidth=l;ctx.strokeStyle=col;ctx.lineCap=cap;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
const {hypot,exp}=Math;
const blend=(a,b,k)=>[mix(a[0],b[0],k),mix(a[1],b[1],k)];
function chain(p,clr,w=1,fill=null){
  ctx.save();ctx.beginPath();ctx.moveTo(...p[0]);
  for(let i=1;i<p.length;i++)ctx.lineTo(...p[i]);
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
  if(w){ctx.lineWidth=w;ctx.strokeStyle=clr;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke()}
  ctx.restore()
}
function fade(x,y,X,Y,colors){
 const g=ctx.createLinearGradient(x,y,X,Y);
 for(let [t,col] of colors)g.addColorStop(t,col);
 return g
}
function warp(x,y,scale,f){
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);f();ctx.restore()
}
function ramp(u,a=.298,b=.31){
  // Integral of smooth acceleration and deceleration. Velocity never vanishes within the interval.
  const h=q=>q*q*q*(1-q*.5),area=1-.5*(a+b);
  if(u<=0||u>=1)return cl(u);
  if(u<a)return a*h(u/a)/area;
  if(u>1-b)return 1-b*h((1-u)/b)/area;
  return (u-.5*a)/area
}
const BW=1120,BH=630, TX=155,AX=TX+713,AY=260, LEFT=55,RIGHT=1065;
const X=520,Y=194,GW=386,HZ=341,RX=X+GW;
const gx=u=>TX+X+GW*u;
const lineInk=u=>color('#30373C','#825039',.24+.24*u);
const sat=(x,a,b)=>ramp(norm(x,a,b),.40,.46);
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const scaleP=(p,r)=>[p[0]*r,p[1]*r];
function trail(points,width=2.6,col=SIGNAL,size=5.5,opacity=1){
 if(points.length<=1||opacity<.001)return;
 isolate(opacity,()=>{
   const n=points.length-1;
   for(let j=0;j<8;j++){
    let a=floor(n*j/8),b=floor(n*(j+1)/8);
    if(b>a)isolate((.11+.89*j/7)**1.64,()=>chain(points.slice(a,b+1),col,width*(.55+.45*j/7)))
   }
   dot(...points[n],size,col);if(size>3.6)dot(...points[n],size*.43,PEARL)
 })
}
function plotLayer(head,base,a,fill=.7){
 if(a<=.001)return;
 isolate(a,()=>{
  chain([...head,...base.slice().reverse()],null,0,fade(0,Y,0,HZ,[[0,'#FF612D6B'],[1,'#FF612D05']]));
  chain(head,SIGNAL,2.55);
 })
}

// One unbroken strip before each of the three original routings.
// u runs left to right through the 96 contacts. v runs from the trace down to its foot.
function gy(t,u){
 const q=t-4*(1-u);
 const y=74+16*sin(q*1.97)+14*sin(q*3.64+.54)+6.4*sin(7.2*q-1.5)+3.7*sin(12.6*q)+21*bell(frac(q*.46)-.56,.071);
 return HZ-cl(y,15,136)
}
const GX=TX+X+GW/2,GY=292,STEP=403;
function point(x,y,size,t,u,v=0){
 const P=[x+(gx(u)-GX)*size/STEP, y+(mix(gy(t,u),HZ,v)-GY)*size/STEP];
 P.x=P[0];P.y=P[1];return P
}
const swatch=(a,b,c)=>color(a,b,cl(c));
function poly(pts,fill,line=null,width=1){
 ctx.beginPath();ctx.moveTo(...pts[0]);
 for(let j=1;j<pts.length;j++)ctx.lineTo(...pts[j]);
 ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}
 if(line&&width>0){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke()}
}
const seg=(a,b,clr,w=1.5)=>ln(...a,...b,clr,w);
function camera(angle,slope){
 const c=cos(angle),s=sin(angle);
 let p=(x,y,z=0)=>[c*x-s*y,(s*x+c*y)*slope-z];
 p.plane=(x,y,z,fn)=>{
   ctx.save();ctx.transform(c,s*slope,-s,c*slope,...p(x,y,z));fn();ctx.restore()
 }
 return p
}
function corners(project,x,y,z,r,h=r){
 return [[-r,-h],[r,-h],[r,h],[-r,h]].map(([u,v])=>project(x+u,y+v,z))
}
function slab(proj,x,y,z,r,d,top,lite,dark,border,edge=1.2,h=r){
 let a=corners(proj,x,y,z,r,h),b=corners(proj,x,y,z-d,r,h);
 if(d>0){
  poly([a[3],a[2],b[2],b[3]],lite);
  poly([a[2],a[1],b[1],b[2]],dark);
  if(edge)chain([b[3],b[2],b[1]],color(dark,'#95A8AE',.25),edge*.8)
 }
 poly(a,top,border,edge);return a;
}
function chipCamera(t){return camera(deg(37+4.8*sin((t-7.9)*.60)),.535+.032*cos(.71*(t-8)))}
const coreList=[[-1,-1],[0,-1],[-1,0],[1,-1],[0,0],[-1,1],[1,0],[0,1],[1,1]];
function pins(P,i){
 let j=floor(i/24),s=(i%24-11.5)*10.4;
 const pos=d=>[[s,-d],[d,s],[-s,d],[-d,-s]][j];
 return [P(...pos(129),-27),P(...pos(148),-27)]
}
function cpuArt(f,cx,cy,sc,progress=1,compact=0,drawPins=true,lens=null,layer=null,route=null){
 if(progress<.0001||sc<.01){if(layer)warp(cx,cy,sc,layer);return}
 const t=f.t,P=lens||chipCamera(t),load=f.d.loads[0]/100;
 const spread=smo(progress,0,.63),peel=smo(progress,.27,.97),a=t-23.63333;
 warp(cx,cy,sc,()=>{
  if(drawPins)for(let i=0;i<96;i++){
    const q=pins(P,i);
    seg(q[0],q[1],color('#657176',INK,.29+.26*cos(i*.57+t*1.3)),3.3)
  }
  if(!route)isolate(spread,()=>{
    // Package, gasket and etched substrate, in the same orthographic camera.
    slab(P,0,0,-28,132,7,'#151B1E','#58646B','#30383C','#758387',1.6);
    slab(P,0,0,-24+3*peel,127,4,'#1A2023','#2A363A','#283033','#9BA7AB',1.48);
    slab(P,0,0,-19+10*peel,120,5,'#171B1D','#76371F','#552415',SIGNAL,1.8);
    const z=-14+14*peel;
    slab(P,0,0,z,126,9,'#0F1416','#344044','#1E262B','#BDC8C9',1.86);
    for(let i=0;i<24;i++){
      const q=(i-11.5)*9.2;
      const bl=i%4===0?13:7;
      const clr=i%4===0?'#A4B0B2':'#566266';
      seg(P(q,-122,z),P(q,-122+bl,z),clr,1.36);
      seg(P(122,q,z),P(122-bl,q,z),clr,1.36);
      seg(P(q,122,z),P(q,122-bl,z),clr,1.36);
      seg(P(-122,q,z),P(-122+bl,q,z),clr,1.36)
    }
    poly([P(-122,121,z+1),P(-122,108,z+1),P(-109,121,z+1)],SIGNAL);
    slab(P,0,0,z+3.2,107,3,'#090D10','#3A4143','#22282B','#606C71',1.15);
  });
  if(layer)layer();
  const zj=smo(progress,.086,.645);
  // Eight independently lifted banks, arranged around the central mark.
  for(let k=0;k<coreList.length;k++){
   let [r,s]=coreList[k],x=67*r,y=67*s;
   const delay=(r+s+2)/4,run=smo(progress,.18+.225*delay,.795+.205*delay);
   if(run<.001)continue;
   const w=1.45*t+.97*k,ripple=sin(.716*a*TAU-1.35*r-1.21*s);
   const power=cl(load+.032*cos(w)+.029*ripple-.028*abs(r-s));
   const flash=(.55+.45*sin(.32*TAU*t-1.01*r-.96*s));
   const energy=cl(.3+power*.49+.15*ripple+.065*cos(w));
   const top=5+13.6*sin(PI*run)+run*((k===4?61:15+40.4*power+4.1*ripple+3.0*cos(w)));
   if(k!==4){x+=r*13*sin(PI*run);y+=s*13*sin(PI*run)}
   const lift=top-4,R=30.3;
   const paint=(P,detail=1)=>isolate(zj*cl(run*3.14),()=>{
    // Metal walls with fine horizontal lands
    slab(P,x,y,top-5,R-1,lift,'#12171A','#344147','#20282C','#434F54',.95);
    for(let h=0;h<3;h++){
     let z=mix(3,top-4,(h+1)/4);
     chain([P(x-R+1,y+R-1,z),P(x+R-1,y+R-1,z),P(x+R-1,y-R+1,z)],h===2?'#8D999C':'#525F62',1.03);
    }
    slab(P,x,y,top-3,R-1,4.1,'#6A2E18','#EE5B2A','#943E20',null,0);
    const core=k===4;
    const dark=color('#1D262B','#434E51',flash*.75);
    slab(P,x,y,top,R,4,core?SIGNAL:dark,core?'#DB481B':'#ADB9BC',core?'#AE3515':'#697378',core?'#FF9667':color(METAL,WHITE,.66),1.65+compact*.66);
    isolate(detail,()=>{if(core){
     P.plane(x,y,top+.24,()=>Meridian.emblem(ctx,0,0,21.4,INK,1,0,17.6));
    }else{
     const size=23.5;
     poly(corners(P,x,y,top+.12,size),color('#111518','#1E2426',.26*flash));
     for(let n=0;n<8;n++){
       const bright=cl((power*8-n)*1.53);
       const X=x-19.75+n*5.68;
       const tone=swatch('#833818','#FF6E36',.40*flash+.39*energy+.23*cos(2.1*t-.56*n+k));
       seg(P(X,y-19.8,top+.26),P(X,y+19.8,top+.26),color('#344146',tone,bright),n===0?2.95:3.05);
     }
     const q=(a*.52-delay+.95);
     let phase=frac(q/1.70);
     if(phase<.33){
        const shine=sin(phase/.33*PI)**2;
        const X=x-20+40*phase/.33;
        isolate(.84*shine,()=>seg(P(X,y-20,top+.49),P(X,y+20,top+.49),PEARL,3.2))
     }
    }});
   });
   if(route)route({r,s,x,y,k,top,R,paint});
   else paint(P);
  }
 });
}
// Wide compute package. One scene-space path per frame time sample, locked to the live R6 clock.
const Accelerator=(()=>{
const X0=201,Y0=87;
const N=6, pitch=44.5,cellW=39.3,cellH=137;
const bandX=i=>(2.5-i)*pitch;
const eased=(x,a,b)=>smo(x,a,b);
const pulse=(x,a,b,c,d)=>smo(x,a,b)*(1-smo(x,c,d));
const clampAlpha=a=>max(0,min(1,a));
const lerp3=(a,b,c,t)=>blend(blend(a,b,t),blend(b,c,t),t);
function cubic(a,b,c,d,t){
 const q=1-t,r=3*q*t;
 return [q*q*q*a[0]+r*(q*b[0]+t*c[0])+t*t*t*d[0],q*q*q*a[1]+r*(q*b[1]+t*c[1])+t*t*t*d[1]]
}
function model(f,k,route){
 const split=route==='split',merge=route==='merge',dual=split||merge,exit=f.b==='game';
 const time=f.demo?f.e.t+f.e.duration*f.u:f.t;
 const clock=f.u>=.999999?f.t:time;
 const age=clock-(f.epoch??(dual?1727:416)/60);
 // In the dual view, the wire bundles occupy the vacated die area, then arrive at the right-hand bay.
 const closed=morphGPU>=0?morphGPU:split?smo(k,.20,.638):merge?smo(k,.367,.768):0;
 const depth=split?smo(k,.215,.721):smo(k,.151,.692);
 const awaken=split?smo(k,.14,.699):smo(k,.021,.719);
 const lift=sin(PI*smo(k,split?.267:.236,.868))**2;
 const az=deg(35.5+2.13*sin((age-.77)*1.34)-(split?11:28)*(1-awaken));
 const grade=(.534+.012*sin(1.54*age+.29))*depth;
 const w=mix(mix(.954,.985,awaken),207/451,closed);
 const x=morphGPU>=0?mix(847,961,closed):split?mix(842,961,closed):mix(mix(868,847,awaken),961,closed);
 const y=split?mix(281,224,closed):mix(mix(341,234,smo(k,.124,.637)),224,closed);
 const H=.747*depth*(1+.94*lift);
 const phase=age+.435;
 const period=1.365;
 const wave=frac(phase/period);
 const zRay=-41+65*wave;
 // Independent etched planes let the sheet pass through open space between levels.
 const rose=z=>.5+.5*Math.tanh((z-zRay)*.117);
 const zLevel=z=>z+(rose(z)-.55)*7.4*sin(PI*wave)**2*depth;
 const C=cos(az),S=sin(az);
 const P=(u,v,z=0)=>[x+w*(-C*u+S*v*depth), y+w*((S*u+C*v)*grade-zLevel(z)*H)];
 return {k,f,route,dual,exit,split,merge,closed,depth,lift,awaken,x,y,w,P,H,age,period,phase,wave,zRay,compact:dual||morphGPU>.57};
}
function rim(q,ink,width){
 chain([q[3],q[2],q[1]],ink,width)
}
function metal(P,z,w,h,d,fill,c1,c2,stroke,width){
  return slab(P,0,0,z,w,d,fill,c1,c2,stroke,width,h)
}
function pinsB(m,grow){
 const {P,w,compact}=m;
 const thick=w*(compact?3.61:3.11);
 for(let side of [-1,1]){
  for(let i=0;i<16;i++){
    let v=(i-7.5)*10.125;
    const col=color('#586269','#CAD1D3',.47+.31*cos(i*.584));
    seg(P(X0*side,v,-39),P((X0+9.2*grow)*side,v,-39),col,thick)
  }
  for(let i=0;i<37;i++){
    let u=(i-18)*10.556;
    const col=color('#586267','#CCD4D5',.38+.22*cos(i*.49));
    seg(P(u,Y0*side,-39),P(u,(Y0+9.6*grow)*side,-39),col,thick)
  }
 }
}
function frame(m){
 const {P,w,k,split,depth,lift,zRay,compact}=m;
 const stage=split?smo(k,.232,.604):smo(k,.137,.54);
 if(stage<.0001)return;
 const wireP=split?smo(k,.23,.713):smo(k,.16,.669);
 const aspect=compact?1.4:1;
 const base=(u,v,z=0)=>P(u,v*stage,z);
 const relief=1.4*w*aspect;
 isolate(soft(stage,0,.326),()=>{
   if(stage>.22)isolate(smo(stage,.22,.9),()=>pinsB(m,wireP));
   metal(base,-36,201,87,6.8,'#1D2428','#47525A','#283035','#8D9BA1',relief*.91);
   metal(base,-32,197,83,3.5,'#101617','#303B40','#161B1D','#A4ACAE',relief);
   metal(base,-26,189,75,5.2,'#101416','#3B4648','#171E21','#526468',relief*.86)
 });
 for(let i=0;i<3;i++){
   const z=[-19,-7,6][i];
   const energ=bell((z-2)-zRay,7.75),hover=smo(k,(split?.301:.214)+i*.039,(split?.636:.553)+i*.037);
   if(hover<=0)continue;
   const feel=(x,v,h)=>P(x,v*stage,h-7*(1-hover));
   const face=color('#151C20','#9C3D1B',energ);
   const matte=color('#39464B','#CF5122',energ);
   const lip=color('#89969C',SIGNAL,energ);
   isolate(soft(hover,0,.45),()=>{
    const plate=metal(feel,z,195+energ,82+energ,5.4,face,matte,color('#414C50','#CB511E',energ),lip,w*1.16);
    rim(plate,color('#A1ADB1','#FF9760',energ),w*(compact?2.33:1.66));
   })
 }
 const lid=smo(k,split?.383:.319,split?.678:.655);
 if(lid>0){
    const tilt=cl((1-lid)*.29);
    const Q=(a,b,z=0)=>P(a,b*(1-tilt)*stage,z-(1-lid)*11);
    isolate(soft(lid,0,.421),()=>{
      metal(Q,22,196,83,11.3,'#161E22','#2C373C','#45535B','#CAD1D2',w*(compact?2.34:1.88));
      poly(corners(Q,0,0,22.25,190,78),'#101518','#47545A',w*1.2);
      for(let i=-14;i<=14;i++){
        const u=i*9.18;
        seg(Q(u,82,22.4),Q(u,i%4===0?76:79,22.4),'#99ACB4',1.08*w)
      }
      poly([Q(192,80,22.2),Q(192,68,22.2),Q(180,80,22.2)],SIGNAL)
    })
 }
 lightSheet(m,stage);
 sockets(m);
}
function lightSheet(m,stage){
 const {w,k,P,zRay:z,depth,split,closed,wave}=m;
 const strength=smo(k,split?.341:.263,.59);
 if(strength<.001)return;
 // A travelling incandescent layer with a sharp front, diffuse upper/lower edges and a narrow lip.
 const op=strength*smo(wave,.004,.152)*(1-smo(wave,.882,.998));
 const width=(196.55+.65*sin(PI*wave));
 const span=(83.45+.95*sin(PI*wave))*stage;
 const edge=v=>[P(-width,span,v),P(width,span,v),P(width,-span,v)];
 const front=(za,zb,fill1,fill2)=>{
    const a=edge(za),b=edge(zb);
    poly([a[0],a[1],b[1],b[0]],fill1);
    poly([a[1],a[2],b[2],b[1]],fill2)
 };
 const solid=(v,thick,tone)=>chain(edge(v),tone,thick*w*(1+.12*closed));
 isolate(op,()=>{
   for(let j=4;j>0;j--){
     const r=3+j*2;
     isolate(.111,()=>front(z+r,z-r,'#FC5520','#EE531E'))
   }
   front(z+3.9,z-3.9,'#FF6024','#E64A12');
   solid(z-3.7,1.68,'#AB390F');
   solid(z+3.8,1.74,'#FF995C');
   solid(z+1.1,1.35,'#FF792D');
   const e=edge(z+2.6);
   const p=sat(wave,.12,.878);
   // Sweep across the two exposed faces, clockwise.
   const path=q=>q<.698?blend(e[0],e[1],q/.698):blend(e[1],e[2],(q-.698)/.302);
   const points=Array.from({length:25},(_,i)=>path(cl(p-(1-i/24)*.228)));
   trail(points,2.7*w,'#FFCA90',2.32*w,sin(p*PI)**.4)
 })
}
function sockets(m){
 const {k,split,P,w,compact}=m;
 for(let side of [-1,1])for(let j=-1;j<=1;j++){
    const delay=.056*(j+1)+(1-side)*.014;
    const t=smo(k,(split?.416:.383)+delay,(split?.741:.713)+delay);
    if(t<.0001)continue;
    const x=side*(164+20*(1-t)),y=j*49.6,z=30.2+8.2*sin(PI*t);
    const r=21.6*(.3+.7*t);
    isolate(soft(t,0,.48),()=>{
      slab(P,x,y,z,r,6.8,'#323E42','#2F383D','#748083','#C2CACC',w*(compact?2.33:1.82),22.25);
      const top=corners(P,x,y,z+.27,r*.91,20.31);
      const lit=fade(...top[0],...top[2],[[0,'#3A474C'],[.55,'#283135'],[1,'#22272A']]);
      poly(top,lit,'#0E1316',1.35*w);
      if(!compact)for(let i=0;i<3;i++){
         const a=y-10+4.21*i;
         seg(P(x-r*.42,a,z+.6),P(x+r*.42,a,z+.6),'#52616A',1.2*w)
      }
      if(t<.99)isolate(sin(t*PI),()=>seg(top[3],top[2],SIGNAL,2.65*w))
    })
 }
}
// Each group is made from sixteen lines. Preserve the distinction between the
// six launch strobes even in the compact view (96 visible tiles there).
function bankPos(m,i){
 const {k,split,merge,exit,dual,w,P,age}=m;
 const j=i/5;
 const dist=abs(i-2.5)/2.5;
 const lag=split?.072*(1-j):exit?.071*j:.077*(1-j);
 const ramp=smo(k,(split?.448:.458)+lag*.73,(split?.704:.704)+lag*.72);
 const seat=smo(k,(split?.493:.411)+lag,(split?.881:.836)+lag);
 const active=smo(k,(split?.614:.57)+lag*.39,(split?.809:.78)+lag*.39);
 const hot=sin(PI*smo(k,.267,.833))**2;
 const height=30.7+hot*(10+5*dist)+4.8*(1-seat);
 const center=bandX(i)*(1+hot*.178);
 const shift=(j-.5)*hot*17;
 const G=(u,v,z=0)=>P(center+u,v+shift,height+z);
 return {i,ramp,seat,active,hot,height,center,lag,G};
}
function charge(m,i,u,v){
 const {age,period,k,exit}=m;
 const mirror=(i%2===0)?v:1-v;
 const travel=.74*mirror+.055*abs(i-2.5)+.065*u;
 const phase=mod(age+.477-travel+period/2,period)-period/2;
 const head=bell(phase,.133);
 const tail=bell(phase-.182,.227);
 const leading=bell(phase+.214,.172);
 const initial=smo(age+.498-(travel-.056)*.81,-.11,.082);
 const bank=.5+.5*cos(1.9*age-.23*v+1.04*i+.19*u);
 const field=.5+.5*cos(-.64*i+4.05*v-.76*u+3.7*age);
 const noise=sin(19*v+4*u+5.2*i+age*1.9);
 const warmth=cl((.327+.063*bank+.11*field+.028*noise+.235*tail-.116*leading)*initial);
 let ink=(warmth>.464 ? color('#F5501E','#FF7934',(warmth-.464)/.321) : color('#57200F','#F5501E',warmth/.464));
 const high=color(ink,'#FF9F4B',head);
 const lit=color(high,'#FFE7B3',head**3.2*.77);
 let ignite=initial;
 if(exit)ignite*=smo(k-.16*(1-mirror)-.043*abs(2.5-i),.493,.779);
 return {tint:color('#303B3F',lit,ignite),head:head*ignite,ignite}
}
function tiles(m) {
 const {P,w,k,compact,split,age}=m;
 const nx=compact?2:4,ny=compact?8:12;
 const dx=cellW/nx,dy=cellH/ny;
 const base=smo(k,split?.375:.358,.713);
 if(base>0)isolate(soft(base,0,.667),()=>{
    slab(P,0,0,26.4,136,4.1,'#101619','#44555C','#8D9BA0','#959E9C',1.67*w,74.8)
 });
 // Draw the far bank first for stable occlusion while the banks are airborne.
 for(let i=N-1;i>=0;i--){
    const {G,ramp:r,seat,active}=bankPos(m,i);
    if(r<.0001)continue;
    const m1=smo(r,.034,.967);
    isolate(soft(r,.091,.949),()=>{
      const lid=color('#1C2427','#361607',active);
      const edge=color('#93A4A9','#DE5D28',active);
      slab(G,0,0,0,20.5,4.1,lid,'#72270F','#994319',edge,1.28*w,69.8);
      for(let b=0;b<ny;b++){
        const v=(b+.5-ny*.5)*dy;
        for(let a=0;a<nx;a++){
          const u=(a+.5-nx*.5)*dx;
          const q=charge(m,i,(a+.5)/nx,(b+.5)/ny);
          const high=q.head;
          const z=.15+high*1.25;
          const rect=corners(G,u,v,z,dx*(.424+.014*high),dy*(.424+.014*high));
          poly(rect,q.tint);
          if(!compact&&high>.09)seg(rect[0],rect[1],color(q.tint,'#FFF2C5',high),.89*w)
        }
      }
    })
 }
}
function film(f,k,route){
 const m=model(f,k,route);
 frame(m);
 tiles(m);
 if(k<.889)pathways(m);
}
// A material coordinate runs from the old plot's upper lip towards its time axis.
// All ninety-six segments retain their index as the six ribbons hinge into the die.
function strip(m,bank,wire,q){
 const {f,k,exit,merge}=m;
 const j=bank.i,h=wire/15,u=(16*j+wire)/95;
 const order=exit?u:1-u;
 const realX=gx(u),realY=gy(f.t,u);
 const toFan=sat(k,.008+.089*order,.357+.085*order);
 const toFace=sat(k,.281+bank.lag+.026*q,.66+bank.lag+.041*q);
 const space=sin(PI*smo(k,.106,.696));
 const v=q-.5;
 const landing=bank.G((.5-h)*cellW,v*cellH,.65);
 const gap=space*7.23*(j-2.5);
 // Arch first, then turn about the long axis. Releasing from the other edge
 // gives the return journey a different silhouette without discontinuity.
 const rhythm=exit?-1:1;
 const c=(u-.5)*TAU;
 const amplitude=exit?33:46;
 const s1=sin(c*.837+rhythm*.64-3.35*k*rhythm);
 const fanX=845+313*(u-.5)+gap+v*(62-21*cos(c+1.15))+13*(1-4*v*v)*sin(c+.59);
 const fanY=211-(u-.5)*57+amplitude*s1+v*(83+18*cos(c-1))+9.5*sin(c+.43*PI*q)*sin(q*PI);
 const top=[realX,mix(realY,HZ,q)];
 const bow=blend(top,[fanX,fanY],toFan);
 const track=blend(bow,landing,toFace);
 const spring=sin(PI*toFace);
 track[1]-=(13.5+6*cos(1.1*j))*spring;
 track[0]+=spring*8*sin(q*PI);
 return track
}
// The original pump-out geometry belongs to the CPU. Only the 48 outward-facing
// contacts are visible; a pair of light strands emerges from each one.
function bus(m,bank,n,q){
 const {f,age,k}=m;
 const h=n/15,j=bank.i,u=(16*j+n)/95;
 const from=smo(k,.044,.674);
 const sc=mix(1,.50,from);
 const die=chipCamera(f.t);
 const start0=u<=.5?die(148,mix(121,-121,u*2),-27):die(mix(121,-121,2*u-1),-148,-27);
 const start=plus([mix(CX,438,from),mix(CY,232,from)],scaleP(start0,sc));
 const release=sat(k,.065+.068*(1-u),.334+.043*(1-u));
 const ribbon=bank.G((.5-h)*cellW,(q-.5)*cellH,.65);
 const nudge=sat(k,.298+bank.lag*.42+q*.058,.595+bank.lag*.55+.035*q);
 const endpoint=[904+139*u+20*sin(PI*u),309-173*u-7.4*(j-2.5)+2.5*sin(u*TAU)];
 const target=blend(start,endpoint,release);
 const swing=sin(PI*smo(k,.06,.66));
 const dx=target[0]-start[0];
 const a=[start[0]+.288*dx,start[1]+swing*23*cos(u*3.3+.085)];
 const b=[target[0]-.35*dx,target[1]-swing*(19+6*sin(j*.42))];
 const pt=cubic(start,a,b,target,q);
 const result=blend(pt,ribbon,nudge);
 result[1]-=sin(PI*nudge)*(22+29*(1-q));
 return result
}
function pathways(m){
 const {k,split,exit,merge,compact,w,f}=m,guide=split?bus:strip;
 const fader=split?smo(k,.073,.248):1;
 const steel=split?smo(k,.011,.138):smo(k,.026,.315);
 const fill=split?0:1-smo(k,.092,.308);
 const shatter=smo(k,.113,.358);
 const sign=exit?-1:1;
 const jCurve=m.split?14:m.k<.065?1:8;
 if(fill>.001){
   let upper=[],bottom=[];
   for(let j=0;j<6;j++){
     const bank=bankPos(m,j);
     for(let n=0;n<=45;n++){
       upper.push(guide(m,bank,n/3,0));
       if(n%3===0)bottom.push(guide(m,bank,n/3,1))
     }
   }
   isolate(fill,()=>{
      chain([...upper,...bottom.slice().reverse()],null,0,fade(0,Y,0,HZ,[[0,'#FF612D6B'],[1,'#FF612D05']]));
   })
 }
 const atEdge=split?smo(k,.178,.442):smo(k,.135,.399);
 // Expand each current path along the bank; its six leading edges land on
 // the six contacts. Tile shading replaces the stroke fill from inside out.
 let head=null;
 for(let j=0;j<6;j++){
   const bank=bankPos(m,j);
   const h=bank.lag;
   const compactScale=mix(1,w,smo(k,.32,.635));
   const shrink=smo(k,(split?.453:.481)+h*.76,(split?.655:.67)+h*.68);
   const grid=1-smo(k,(split?.422:.443)+h*.65,(split?.691:.691)+h*.68);
   const amount=fader*grid;
   if(amount<.00001)continue;
   let eye=[],back=[],last=null;
   const coords=(n,q)=>guide(m,bank,n,q);
   const endpoint=split?1:0;
   const edgeCount=split?16:46;
   for(let n=0;n<edgeCount;n++){
     eye.push(coords(n*15/(edgeCount-1),endpoint));
     back.push(coords(n*15/(edgeCount-1),1-endpoint));
   }
   if(!split&&j<5)eye.push(blend(coords(15,0),guide(m,bankPos(m,j+1),0,0),1-shatter));
   const focus=split?sat(k,.176,.593):sat(k,.14,.581);
   const op=amount*steel*(split?.136:.22);
   if(op>.001){
    isolate(op,()=>chain([...eye,...back.slice().reverse()],null,0,fade(...eye[0],...back[0],[[0,'#DDE4DD'],[.42,'#6D7B80'],[.8,'#334046'],[1,'#919DA3']])));
   }
   for(let n=0;n<16;n++){
     const u=(j*16+n)/95,across=n/15;
     let line=[];
     const offset=split?0:(1-steel)*cl(3/max(3,HZ-gy(f.t,u)));
     for(let i=0;i<=jCurve;i++)line.push(coords(n,mix(offset,1,i/jCurve)));
     const marker=split?focus:exit?1-focus:focus;
     const beam=bell(u-marker,.154)*sin(PI*focus)**.73;
     const sliver=(n===0||n===15)?INK:color('#596B74','#D3DDDB',.56+.32*cos(.4*n+j*1.74+1.55*k));
     let tone=color(lineInk(u),split?color(sliver,'#223138',n%2?.50:.083):sliver,steel);
     const hot=color(tone,SIGNAL,beam*.94);
     const L=mix(1.75,(n===0||n===15)?2.34:(split?n%2?.70:1.315:1.31),steel)*compactScale;
     isolate(amount*(split&&n%2===1?.32:1),()=>chain(line,hot,L));
     if(split&&(n===2||n===6||n===10||n===14)&&k>.143&&k<.646){
       const a=cl((k-.15-.061*(1-u))/.385);
       const points=Array.from({length:16},(_,i)=>coords(n,cl(1.16*a-.235*(1-i/15))));
       trail(points,2.46,SIGNAL,1.88,(.14+.815*sin(a*PI))*amount);
     }
   }
   const fire=smo(k,.235+h,.637+h);
   const alt=j%2===0;
   const tip=split?(alt?1-fire:1):alt?0:fire;
   const hi=split?1-smo(k,.292,.553):1-smo(k,.274,.479);
   isolate(amount*(split?.36:1),()=>chain(eye,color('#C7D4D5',SIGNAL,hi),mix(2.58,1.4,steel)*compactScale));
   isolate(steel*amount*.81,()=>chain(back,'#8D9A9F',1.3*compactScale));
   if(fire>.001){
     const contact=Array.from({length:16},(_,n)=>coords(n,tip));
     isolate(fire*amount,()=>chain(contact,SIGNAL,3.2*compactScale));
   }
   if(j===5){
      head=coords(15,tip);
      const r=(split?4.4:7)*(1-shrink);
      if(r>0)isolate(fader,()=>dot(...head,r,SIGNAL))
   }
 }
}

Object.assign(film,{model,frame,tiles,lightSheet,sockets,pinsB,bankPos,charge});
return film
})();
function arrayFilm(f,k,route){Accelerator(f,k,route)}

// The sixteen sections of the trace are hinged sheets. Local x goes down
// the old graph, local -y goes along it. Unfolding preserves that orientation.
function ramFilm(f,k,radial=null){
 const {t}=f,load=16*f.d.loads[2]/100,tx=TX+X+GW/2;
 const pan=sat(k,.095,.629);
 const L=119,B=95;
 let poses=[],crest=[],last=[];
 const thetaEnd=36+3.6*sin((t-25)*.6);
 const lights=smo(k,.44,.82);
 for(let i=0;i<16;i++){
   const v=i/15,z=2*v-1;
   const lag=.082*(1-v);
   const a=smo(k,.032+lag*.7,.536+lag);
   const curl=a*PI/2;
   const spring=sin(PI*smo(k,.113+lag,.95+lag*.64))**1.75;
   const cap=smo(k,.307+lag,.86+.115*v);
   const d=smo(k,.493+.115*v,.902+.098*v);
   const twist=sin(3.5*z+1.2-6*pan);
   const ghost=1-smo(k,.052+lag,.34+lag);
   const cx=mix(tx,MX,pan)+cos(curl)*z*GW*(15/32)+spring*(29*twist-8*z);
   const cy=mix(HZ,MY,smo(k,.09,.418))-sin(curl)*z*mix(116,81,d)-spring*8*cos(z*3.15+1.04)-spring*3;
   const theta=deg(thetaEnd+28*spring*sin(2.71*z-3.58*pan+.19));
   const slope=(.434+.014*sin(t*.65))*(1-.62*spring);
   const Y=camera(theta,slope);
   const span=mix(12.0625,6,smo(k,.083+lag,.394+lag));
   const stretch=mix(56,94,smo(k,.085+lag,.45+lag));
   const flat=smo(k,.02+lag,.306+lag);
   // The fan turns as a bank of thin ribbons. Perspective then exposes each plate's face.
   const project=(x,y,h=0)=>{
     const px=x/L,py=-y/B;
     const sample=(i+(py+1)/2)/16;
     const detail=(1-px)/2*(HZ-gy(t,sample));
     const offset=cos(curl)*span*py+sin(curl)*px*stretch;
     const dy=-sin(curl)*span*py+cos(curl)*px*stretch;
     const q=Y(x,y,h);
     return [cx+mix(offset,q[0],cap),
             cy+mix(dy-h,q[1],cap)-ghost*detail-56*(1-flat)*px]
   };
   const P=radial?radial[i].P:project;
   const ul=P(-L,B),ur=P(-L,-B),ll=P(L,B),lr=P(L,-B);
   const alpha=smo(k,.078+lag,.305+lag)*(radial?radial[i].skin:1);
   const filled=cl(load-i),delta=cl(1-abs(load-i-1)/2.35);
   const energy=cl(delta*delta+.12*bell(i-7-7*sin(t*1.24),3.1));
   const edge=cl(.51+.48*cos(z*3.8-t*2.7));
   const tint=color('#404C51','#879599',.37+.5*edge);
   const lid=color('#171C20','#415158',filled*(.35+.46*spring*edge));
   const upper=[];
   for(let j=0;j<=18;j++)upper.push(P(-L,B-2*B*j/18));
   const outline=[...upper,lr,ll];
   const thickness=6.45*smo(k,.308+lag,.70+lag);
   if(i===0&&k>.417){
     isolate(smo(k,.418,.796)*(radial?1-smo(radial[i].phase,0,.223):1),()=>slab(P,0,0,-7,L+7,6,'#171D20','#394144','#232C31','#8A9699',1.46,B+7))
   }
   if(alpha>.0001){
    isolate(alpha,()=>{
      const body=slab(P,0,0,0,L,thickness,lid,color('#252D31',tint,filled),color('#151B1F','#546168',filled),color('#596872','#B3C0C1',filled*.81),1.36,B);
      const p=body[3],q=body[2],s=body[1];
      const metal=color('#E4E8E2',SIGNAL,energy);
      if(filled>0){
        const fill=filled*2;
        seg(p,blend(p,q,min(1,fill)),metal,1.5+.65*energy);
        if(fill>=1)seg(q,blend(q,s,fill-1),color('#9DA8AC',SIGNAL,energy),1.42+.47*energy)
      }
      if(i%4===3)seg(P(-L,B,-1),P(-L+16,B,-1),SIGNAL,3.24);
      if(cap>.04)for(let j=0;j<9;j++){
        const x=-L+19+j*4;
        seg(P(x,B,-1.2),P(x,B,-thickness*.796),i%4===3?'#F6B48F':'#889496',1.04)
      }
      if(i===15){
        const ink=smo(k,.577,.952);
        isolate(ink,()=>{
         poly(corners(P,0,0,.3,L-6,B-6),'#151C1E','#798488',1.45);
         for(let j=0;j<16;j++){
           const sig=cl(filled*16-j),x=-L+19+j*13.37;
           for(let n=0;n<6;n++){
             const y=-B+26+n*27.65;
             const tone=color('#353F43','#627074',.37+.20*cos(t*1.9-n*.62-j*.34));
             const lit=color('#9D3B1D','#FF753F',.62+.34*cos(j*.53+t));
             poly(corners(P,x,y,.8,5.20,11.9),color(tone,lit,cl((sig*6-n)*1.8)));
           }
         }
         poly(corners(P,0,0,1,L,B),null,'#DFE5E3',1.84)
        })
      }
    });
   }
   if(ghost>.001)isolate(ghost,()=>chain(outline,null,0,fade(0,Y0(),0,HZ,[[0,'#FF612D6B'],[1,'#FF612D05']])));
   function Y0(){return 194}
   const reflected=smo(k,.073+lag,.400+lag);
   if(cap<.9999){
     for(let j=0;j<6;j++){
       const p=(i*6+j)/95;
       const y=B-2*B*(p*16-i);
       const contact=P(-L,y),base=P(L,y);
       const lum=color(j===0?WHITE:'#5C696F',INK,.35+.28*cos(5*v+2.3*j));
       const sheen=bell(v-.1-(k-.216)*2.48,.124)*.94;
       isolate((1-smo(cap,.08,.69))*(1-.57*smo(k,.267+lag,.459+lag)),()=>seg(blend(contact,base,cl(3*ghost/max(3,hypot(...sub(base,contact))))),base,color(color(lineInk(p),lum,reflected),SIGNAL,sheen),mix(1.75,1.35,reflected)))
     }
   }
   const edgeHeat=bell((v-(k-.326)*2.69),.184);
   if(cap<.999)isolate(1-cap,()=>chain(upper,SIGNAL,2.6));
   if(edgeHeat>.01)isolate(edgeHeat,()=>{
     seg(ul,ll,SIGNAL,3.4);seg(ll,lr,SIGNAL,2.1)
   });
   if(radial)radial[i].send();
   poses.push({ul,ur,ll,lr,P});
 }
 const top=poses[15];
 const edgeK=smo(k,.609,.924);
 const move=cl(load-1,0,15),lo=floor(move),hi=min(15,lo+1);
 const pick=orig=>blend(poses[lo][orig],poses[hi][orig],move-lo);
 const s=pick('ul'),center=pick('ll'),e=pick('lr');
 if(radial){
   const intensity=1-smo(max(radial[lo].phase,radial[hi].phase),0,.235);
   isolate(intensity,()=>{
     chain([s,center,e],'#9B381C',6);chain([s,center,e],SIGNAL,3.6);dot(...center,4.45,PEARL)
   });
   return
 }
 if(edgeK>.0001)isolate(edgeK,()=>{
   chain([s,center,e],'#9B381C',6);chain([s,center,e],SIGNAL,3.6);
   dot(...center,4.45,PEARL)
 });
 const progress=sat(k,.342,.841);
 if(progress<1){
  const ride=u=>u<.54?blend(top.ur,top.ul,u/.54):blend(top.ul,top.ll,(u-.54)/.46);
  const point=u=>blend(ride(u),center,smo(u,.739,1));
  const points=Array.from({length:49},(_,i)=>point(cl(progress-(1-i/48)*.216)));
  if(progress>.001)trail(points,3.01,SIGNAL,0,sin(PI*progress)**.52);
  dot(...point(progress),mix(7,4.45,progress),color(SIGNAL,PEARL,progress**3))
 }
}


// The same sixteen physical plates end as sixteen sectors of six strokes.
// In the neutral camera +X runs along the plate and +Y across its contacts.
// On the left the two axes turn together, so the transform never mirrors.
function disperse(c,state,x,y,size,t,level,k,optics){
 const {w,h,lens}=state, {heading,ticks}=optics;
 const prev=ctx;ctx=c;c.save();
 try{
   const drift=smo(k,.012,.796),sc=size/326,R=lens.radius/sc,unit=R/159;
   c.translate(mix(x,w*.5,drift),mix(y,h*.5,drift));
   c.scale(sc,sc);
   const f={t,epoch:-1.96,a:'ram',b:'flight',u:1,d:{loads:[0,0,level*100]}};
   const yaw=deg(36+3.6*sin((t-25)*.6)),slope=.434+.014*sin(t*.65);
   const u0=cos(yaw),v0=sin(yaw)*slope,len=hypot(u0,v0);
   const roll=Math.atan2(v0,u0),skew=(-sin(yaw)*u0+cos(yaw)*slope*v0)/len;
   const frames=[];
   for(let i=0;i<16;i++){
     // Peel from top to bottom, alternating across the two halves. The
     // heading changes in real time but the same contact always owns its tick.
     const n=15-i,g=n>>1,side=n%2?1:-1,sector=side>0?g:15-g;
     const offset=77+6*sector;
     const angle=deg((offset+2.5)*3.75-heading)-(side<0?TAU:0);
     const phase=cl((k-.306*n/15)/.693);
     const open=smo(phase,.016,.532),release=smo(phase,.045,.436);
     const fan=smo(phase,.101,.618),spin=smo(phase,.119,.61);
     const bank=sin(PI*fan);
     const dir=mix(roll,angle-side*PI*.5,spin);
     const ca=cos(dir),sa=sin(dir),pitch=mix(119*len,R*.338,release);
     const shear=skew*95*(1-release),across=mix(95*slope/len,R*.138,release);
     const height=(74-10.8*i);
     const tx=mix(side*R*(1.03+.038*bank),R*sin(angle),fan);
     const ty=mix(R*(g-3.5)*.35,-R*cos(angle),fan);
     const cx=tx*open,cy=mix(height,ty,open)-sin(PI*open)*7.5;
     const point=(u,v,z=0)=>{
       const a=u*pitch+v*shear,b=v*across;
       return [cx+ca*a-sa*b,cy+sa*a+ca*b-z*(1-.76*release)]
     };
     const P=(x,y,z=0)=>point(x/119,y/95,z);
     const split=smo(phase,.209,.432);
     const skin=1-smo(phase,.274,.432);
     function send(){
       if(phase<=.148)return;
       const etch=smo(phase,.148,.293);
       const sweep=smo(phase,.258,.583);
       for(let j=0;j<6;j++){
         const col=side>0?j:5-j,index=(offset+col)%96;
         const tick=ticks[index];
         const across=(j-2.5)/3,spacing=mix(.163,.028,split);
         const close=smo(k,.633+.0074*n+.002*col,.896+.0059*n+.002*col);
         const amber=sin(PI*soft(phase,.227+.012*col,.848+.012*col))**2;
         // A common tilt gradually gives way to six separate radial rays.
         const spread=smo(phase,.232,.612),angleStep=(col-2.5)*PI/48;
         const tilt=dir+angleStep;
         const ray=d=>blend(point(side*d,across),
           [cx+side*(cos(tilt)*(R+pitch*d)-ca*R),
            cy+side*(sin(tilt)*(R+pitch*d)-sa*R)],spread);
         const A=ray(1),B=ray(-1);
         // As the rails spread, pass directly through their own radial ray.
         // Resolve the last positions from the live instrument, including its
         // long cardinal ticks, minor ticks, exposure, and fractional bearing.
         const from=scaleP(sub(tick.point(0),[718,270]),unit);
         const to=scaleP(sub(tick.point(1),[718,270]),unit);
         const radial=scaleP(from,1/R);
         const at=(start,end,edge)=>{
            const bend=sin(PI*close)*R*(.081+.016*(col-2.5));
            return plus(blend(start,end,close),scaleP(radial,bend*edge))
         };
         const a=at(A,from,1),b=at(B,to,.28);
         if(split<1){
           const p=point(side,across-spacing),q=point(side,across+spacing);
           const s=point(-side,across+spacing),r=point(-side,across-spacing);
           const shade=color('#263237','#525F65',.36+.21*cos(i+t+j*.87));
           isolate(etch*(1-split*.84),()=>poly([p,q,s,r],shade,'#8D9DA1',.63));
         }
         const width=mix(1.3+1.12*split,tick.width*unit,close);
         const base=color('#A2B0B4','#F3F2EE',.51+.46*cos(n*.67-j*.83));
         const tone=color(color(base,SIGNAL,amber*(j===0||j===5?.98:.21)),tick.tint,close);
         isolate(etch,()=>{
           seg(a,b,tone,width);
           if(amber>.002){
             const head=cl((sweep-.038*j)*1.25);
             const lead=blend(b,a,head);
             isolate(amber,()=>{
               seg(blend(b,a,max(0,head-.27)),lead,j%3===0?SIGNAL:'#FFAC76',width*1.07);
               dot(...lead,1.84*amber,PEARL)
             })
           }
         })
       }
     }
     frames.push({P,skin,phase,send})
   }
   ramFilm(f,1,frames)
 }finally{c.restore();ctx=prev}
}

const steelPin=(t,i)=>color('#657176',INK,.29+.26*cos(i*.57+t*1.3));
function dieCamera(t,k){
 const yaw=37+4.8*sin((t-7.9)*.60),slope=.535+.032*cos(.71*(t-8));
 const phase=smo(k,.178,.749);
 return camera(deg(yaw-21*(1-phase)),slope-.205*(1-phase))
}
function dieFilm(f,k){
 const t=f.t,P=dieCamera(t,k),mid=[CX,CY],gap=smo(k,.016,.269);
 const run=smo(k,.001,.363);
 const shape=sat(k,.156,.643);
 const trace=(u,part,corner=0)=>{
    const lower=corner===1,xx=gx(u),off=sin(u*TAU-1.75)*14;
    let yy=gy(t,u),base=mix(yy+part*3,HZ,cl(part));
    let plate=[xx-11*gap,270+off+42*(u-.5)+mix(-25,25,part)];
    return blend([xx,base],plate,gap)
 };
 const pinId=(half,j)=>half?71-j:mod(72+j,96);
 const line=(j,half,p)=>{
   const i=2*j+half,u=i/95;
   const tip=p===0,sub=half===1?1-p:p;
   const q=sat(k,.127+.085*(1-u),.561+.105*(1-u));
   const S=trace(u,sub);
   const spot=pinId(half,j);
   const pin=pins(P,spot)[1-p];
   const V=plus(mid,pin),kick=sin(q*PI)*sin(q*PI);
   const relief=(half?1:-1)*(43-23*p)*kick;
   const X=blend(S,V,q);
   return [X[0]+kick*(4*sin(PI*u)+17*(sub-.5)),X[1]+relief]
 };
 if(k<.299){
    const edge=Array.from({length:286},(_,j)=>trace(j/285,0));
    const floor1=Array.from({length:96},(_,j)=>trace(j/95,1));
    plotLayer(edge,floor1,1-smo(k,.094,.265))
 }
 for(let half=0;half<2;half++){
    const hull=[],inside=[];
    const hue=sin(PI*smo(k,.073,.745));
    for(let j=0;j<48;j++){
      const u=(2*j+half)/95;
      const A=line(j,half,0),B=line(j,half,1);hull.push(A);inside.push(B);
      const steel=steelPin(t,pinId(half,j));
      const advance=bell(u-1.04+sat(k,.139,.53)*1.12,.182);
      const color1=color(mixClr(u),steel,run);
      const tint=color(color1,SIGNAL,advance*hue);
      seg(blend(A,B,half?0:cl(3*(1-gap)/max(hypot(...sub(B,A)),4))),blend(B,A,!half?0:cl(3*(1-gap)/max(hypot(...sub(B,A)),4))),tint,mix(1.75,3.3,run));
    }
    function mixClr(u){return lineInk(u)}
    const flash=smo(k,.045,.221)*(1-smo(k,.44,.734));
    isolate(flash,()=>{
     const tone=half?'#596366':'#B0BAB9';
     chain([...hull,...inside.slice().reverse()],null,0,tone+'21');
     chain(hull,color(tone,INK,.28),1.35);chain(inside,tone,1.26);
     const pos=sat(k,.141,.605);
     const trailHead=Array.from({length:51},(_,i)=>{
       const u=47*(1-cl(pos-(1-i/50)*.41)),a=floor(u);
       return blend(hull[a],hull[min(a+1,47)],u-a)
     });
     trail(trailHead,3.65,SIGNAL,4.35,hue)
    })
 }
 // The plotted sample hits the tip of the die before the etched traces run inward.
 if(k<.648){
    const a=trace(1,0),b=line(47,0,0),C=P(0,0,4);
    const tip=blend(a,b,smo(k,.115,.302));
    const head=blend(tip,plus(mid,C),smo(k,.438,.651));
    dot(...head,7*(1-smo(k,.488,.648)),SIGNAL);
 }
 const growth=smo(k,.386,.978);
 const charged=smo(k,.371,.707);
 const layer=()=>{
    if(k<=.254||k>=.854)return;
    const ix=smo(k,.254,.496)*(1-smo(k,.53,.797));
    const z=-18+32*charged;
    const Q=(x,y)=>P(x,y,z);
    isolate(ix,()=>{
     const boundary=corners(P,0,0,z,126);
     poly(boundary,'#1B2529BD','#BDCACD',1.82);
     const m=smo(k,.302,.74);
     for(let w=0;w<4;w++){
       for(let i=0;i<12;i++){
         const g=(i-5.5),a=g*18,off=g*9.2,b=g*2;
         const rot=(x,y)=>[Q(x,y),Q(-y,x),Q(-x,-y),Q(y,-x)][w];
         const path=[rot(a,-125),rot(a,-91+abs(g)*2),rot(off,-91+abs(g)*2+abs(a-off)),rot(off,-39),rot(b,-27)];
         const amount=smo(m,.093*abs(g),.856+.023*abs(g));
         const strip=path.slice(0,1+floor(amount*4));
         if(strip.length<5)strip.push(blend(path[strip.length-1],path[strip.length],frac(amount*4)));
         chain(path,'#5A6B72',1.14);chain(strip,i%3?'#CCD6D7':SIGNAL,2.02);
         dot(...strip.at(-1),i%3?1.89:3.15,i%3?INK:SIGNAL)
       }
     }
     const plate=corners(P,0,0,z+1,28);
     poly(plate,color('#26333A',SIGNAL,m),INK,1.91);
     P.plane(0,0,z+1.2,()=>Meridian.emblem(ctx,0,0,21.4,INK,1,0,17.6))
    });
 };
 cpuArt(f,CX,CY,1,growth,0,false,P,layer);
}

const fit={cpu:[CX,CY,384],gpu:[847,239,430],ram:[MX,MY+7,326]};
// Conservative layout extents include travel of the outside contacts as the chart folds.
function bounds(mode,x,y,size){
 const hw=size*(mode==='gpu'?.585:.545),hh=size*(mode==='ram'?.54:mode==='gpu'?.405:.39);
 return {cx:x,cy:y,x:x-hw,y:y-hh,left:x-hw,right:x+hw,top:y-hh,bottom:y+hh,
         w:hw*2,h:hh*2,width:hw*2,height:hh*2}
}
function draw(c,mode,x,y,size,t,level=.76,progress=1){
 if(!(size>0)||!fit[mode])return;
 const k=cl(progress),z=smo(k,.083,.86),[ax,ay,span]=fit[mode];
 const L=cl(level)*100, f={t,epoch:-1.96,a:'game',b:mode,u:k,d:{loads:[L,L,L]}};
 const prev=ctx;ctx=c;c.save();
 try{
  c.translate(x,y);const sc=size/mix(STEP,span,z);c.scale(sc,sc);
  c.translate(-mix(GX,ax,z),-mix(GY,ay,z));
  if(k<.001||mode==='cpu')dieFilm(f,k);
  else if(mode==='gpu')arrayFilm(f,k,'solo');
  else ramFilm(f,k);
 }finally{c.restore();ctx=prev}
 return bounds(mode,x,y,size)
}
// The CPU and GPU have opposite parameter order on the same physical plane.
// Interpolate the two basis vectors, not two raster pictures. Positive U
// follows the CPU's Y axis, V its X axis. The die never turns edge-on.
function dieShift(f,q){
 const A=Accelerator,m=A.model(f,1,'solo'),w=m.w,t=f.t;
 if(q===0){warp(0,0,400/384,()=>{ctx.translate(-CX,-CY);dieFilm(f,1)});return}
 if(q===1){warp(0,0,400/430,()=>{ctx.translate(-847,-239);arrayFilm(f,1,'solo')});return}
 const pan=smo(q,.035,.934),face=smo(q,.112,.746);
 const p0=chipCamera(t),P=(u,v,z=0)=>blend(p0(v,u,z),sub(m.P(u,v,z),[847,239]),pan);
 const scale=400/mix(384,430,pan);
 ctx.save();ctx.scale(scale,scale);
 const Z=mix(0,22,face);
 const met=(a,b)=>color(a,b,face),length=(a,b)=>mix(a,b,face);
 // Slide the contacts into the expanding four rails. Incoming pins break
 // through the same bevel from inside, following the travelling light.
 const rails=smo(q,.085,.531),out=smo(q,.335,.772);
 if(rails<1)for(let i=0;i<96;i++){
    const side=floor(i/24),k=(i%24-11.5)/11.5;
    const v=k*length(119.6,76),u=k*length(119.6,190);
    const pair=d=>[[-length(d,d+69),v],[u,length(d,d-45)],[length(d,d+69),-v],[-u,-length(d,d-45)]][side];
    const project=d=>P(...pair(d),length(-27,-39));
    seg(project(129),project(129+19*(1-rails)),steelPin(t,i),3.3);
 }
 if(out>0){
    const B=(u,v,z)=>P(u*length(132/201,1),v*length(132/87,1),length(-27,z));
    A.pinsB({...m,P:B},out);
 }
 // Three independently translating interposers emerge from the copper gasket.
 const plate=(a,b)=>{
   const [z,r,h,d,top,lite,dark,edge,weight]=a.map((v,i)=>typeof v==='string'?met(v,b[i]):length(v,b[i]));
   return slab(P,0,0,z,r,d,top,lite,dark,edge,weight,h)
 };
 plate([-28,132,132,7,'#151B1E','#30383C','#58646B','#758387',1.6],[-36,201,87,6.8,'#1D2428','#47525A','#283035','#8D9BA1',1.274*w]);
 plate([-21,127,127,4,'#1A2023','#283033','#2A363A','#9BA7AB',1.48],[-32,197,83,3.5,'#101617','#303B40','#161B1D','#A4ACAE',1.4*w]);
 if(face>0)plate([-20,124,124,1,'#1A2023','#283033','#2A363A','#9BA7AB',.2],[-26,189,75,5.2,'#101416','#3B4648','#171E21','#526468',1.204*w]);
 for(const z of [-19,-7,6]){
    if(!face&&z!==6)continue;
    const e=bell(z-2-m.zRay,7.75);
    const pane=plate([-9,120,120,5,'#171B1D','#552415','#76371F',SIGNAL,1.8],
      [z,195+e,82+e,5.4,color('#151C20','#9C3D1B',e),color('#39464B','#CF5122',e),color('#414C50','#CB511E',e),color('#89969C',SIGNAL,e),1.16*w]);
    if(face)chain([pane[3],pane[2],pane[1]],met(SIGNAL,color('#A1ADB1','#FF9760',e)),face*1.66*w);
 }
 plate([0,126,126,9,'#0F1416','#1E262B','#344044','#BDC8C9',1.86],[22,196,83,11.3,'#161E22','#2C373C','#45535B','#CAD1D2',1.88*w]);
 const W=length(126,196),H=length(126,83);
 if(face>0)poly(corners(P,0,0,Z+.25,W-6,H-5),met('#0F1416','#101518'),'#47545A',face*1.2*w);
 isolate(1-face,()=>{
   const map=(x,y,z)=>P(y*W/126,x*H/126,Z+z);
   for(let i=0;i<24;i++){
     const a=(i-11.5)*9.2,b=i%4?7:13,c=i%4?'#566266':'#A4B0B2';
     for(let sign of [-1,1]){
        seg(map(a,122*sign,0),map(a,(122-b)*sign,0),c,1.36);
        seg(map(122*sign,a,0),map((122-b)*sign,a,0),c,1.36);
     }
   }
   poly([map(-122,121,1),map(-122,108,1),map(-109,121,1)],SIGNAL)
 });
 isolate(face,()=>{
   for(let i=-14;i<=14;i++)seg(P(i*9.18*W/196,H-1,Z+.4),P(i*9.18*W/196,H-(i%4?4:7),Z+.4),'#99ACB4',1.08*w);
   poly([P(W-4,H-3,Z+.2),P(W-4,H-15,Z+.2),P(W-16,H-3,Z+.2)],SIGNAL)
 });
 plate([3.2,107,107,3,'#090D10','#22282B','#3A4143','#606C71',1.15],[26.4,136,74.8,4.1,'#101619','#44555C','#8D9BA0','#959E9C',1.67*w]);
 if(face>0)isolate(face,()=>A.lightSheet({...m,P:(u,v,z)=>P(u*W/196,v*H/83,length(-13,z))},1));
 // Contacts emerging from underneath the moving CPU banks show where
 // each pair will land. Their ends follow the width of the substrate.
 const connection=smo(q,.157,.434)*(1-smo(q,.661,.856));
 if(connection>0)isolate(connection,()=>{
   for(let n=0;n<6;n++){
     const u=(n-2.5)*length(33,44.5),v=length(94,67),z=length(3.2,26.4)+.12;
     const hw=length(14.6,19.2);
     poly(corners(P,u,0,z,hw,v),'#12191C','#435157',.85);
     for(let j=0;j<4;j++){
       const x=u+(j-1.5)*hw*.49;
       const seed=(n*4+j)/23,fire=cl((q-.245-seed*.134)/.38);
       seg(P(x,-v+3,z),P(x,v-3,z),'#263136',1.22);
       const tip=v*1.90*(fire-.5);
       const pulse=sin(fire*PI)**2;
       isolate(pulse,()=>{
         seg(P(x,max(-v+3,tip-12),z),P(x,tip,z),SIGNAL,1.37);
         dot(...P(x,tip,z),1.18,PEARL)
       })
     }
   }
 });
 // Lift the middle row. Six outer tiles become the side contacts. The three
 // remaining carriers hinge together and each opens into two compute banks.
 const chips=[];
 cpuArt(f,0,0,1,1,0,false,p0,null,c=>chips.push(c));
 const turn=smo(q,.237,.681),a=PI*.5*turn,cs=cos(a),sn=sin(a);
 const dock=smo(q,.537,.934),orientation=smo(q,.23,.44);
 function projectPlane(F){
   F.plane=(x,y,z,fn)=>{
     const p=F(x,y,z),a=sub(F(x+1,y,z),p),b=sub(F(x,y+1,z),p);
     ctx.save();ctx.transform(...a,...b,...p);fn();ctx.restore()
   };return F
 }
 const dispatch=[];
 for(const {r,s,x,y,k,top,R,paint} of chips){
   if(s){
     const lag=.033*(r+1),move=smo(q,.046+lag,.614+lag);
     const u=s*mix(67,164,move),v=r*mix(67,49.6,move);
     const land=smo(q,.038+lag,.658+lag),z=mix(top,30.2,land)+7*sin(land*PI);
     const skin=smo(q,.19+lag,.49+lag);
     const ru=mix(R,21.6,move),rv=mix(R,22.25,move);
     const F=(X,Y,L)=>P(u+(Y-y)*ru/R,v+(X-x)*rv/R,z+(L-top)*mix(1,6.8/(top+1),land));
     dispatch.push([mix(k,4+(s*164+r*49.6)/58,orientation),()=>{
       if(skin<1)paint(F,1-skin);
       isolate(skin,()=>{
         slab(P,u,v,z,ru,mix(11,6.8,land),'#323E42','#2F383D','#748083','#C2CACC',w*1.82,rv);
         const plate=corners(P,u,v,z+.27,ru*.91,rv*20.31/22.25);
         poly(plate,fade(...plate[0],...plate[2],[[0,'#3A474C'],[.55,'#283135'],[1,'#22272A']]),'#0E1316',1.35*w);
         for(let j=0;j<3;j++){
           const b=v-10+4.21*j;
           seg(P(u-ru*.42,b,z+.6),P(u+ru*.42,b,z+.6),'#52616A',1.2*w);
         }
       })
     }]);
     continue
   }
   const rise=smo(q,.009,.309);
   const size=mix(30.3,27,rise),pitch=mix(67,61,rise),floor=mix(-1,56,rise);
   const h=mix(top,66,rise)+11*sin(PI*turn);
   const span=mix(pitch,89,smo(q,.47,.757)),width=mix(size,42.75,smo(q,.465,.757));
   const reach=mix(size,69.8,smo(q,.589,.903));
   // Local X moves from the CPU's column axis to the accelerator's row axis.
   const faceAt=(X,Y,z)=>P(-sn*X+cs*Y,cs*X+sn*Y,z);
   const lift=mix(h,30.7,dock);
   const F=projectPlane((X,Y,z)=>faceAt(r*span+(X-x)*width/R,Y*reach/R,lift+(z-top)*(h-floor)/(top+1)));
   const cover=smo(q,.206,.329),phase=smo(q,.475+.036*(r+1),.771+.036*(r+1));
   dispatch.push([mix(k,10-r,orientation),()=>{
     if(cover<1)paint(F,1-smo(q,k===4?.232:.154,k===4?.324:.312));
     if(cover<=0)return;
     const body=r===0?SIGNAL:'#364145';
     const gap=phase*1.75;
     const rad=(width-gap)/2;
     for(let pair=0;pair<2;pair++){
       const offset=r*span+(pair-.5)*(width+gap);
       const i=(r+1)*2+pair;
       const seat=smo(q,.574+.019*i,.831+.019*i);
       const z=lift+7.5*sin(PI*seat);
       const G=(u,v,d=0)=>faceAt(offset-u,v,z+d);
       const height=mix(9.8,4.1,seat);
       const a=corners(G,0,0,0,rad,reach),b=corners(G,0,0,-height,rad,reach);
       const shade=color('#526169','#72270F',seat),shadow=color('#333C41','#994319',seat);
       const edge=color(r===0?'#FF9667':'#DBDED9','#DE5D28',seat);
       isolate(cover,()=>{
         // The visible edge changes side as the carriers pivot past the eye.
         const wall=(j,k,col)=>poly([a[j],a[k],b[k],b[j]],col);
         wall(2,3,shade);
         if(a[1][1]>a[0][1])wall(1,2,shadow);else wall(3,0,shadow);
         poly(a,color(body,'#361607',phase),edge,mix(1.54,1.28*w,phase));
         const fire=smo(q,.319+i*.025,.737+i*.025);
         // Etch the dark die before the orange computation front arrives.
         const grid=smo(q,.265,.47)*(1-smo(q,.58,.876));
         if(grid>0&&r!==0)isolate(grid*.75,()=>{
           for(let a=0;a<4;a++){
             const u=(a-1.5)*rad*.47;
             seg(G(u,-reach*.86),G(u,reach*.86),'#11181A',rad*.28);
             seg(G(u,-reach*.85),G(u,-reach*.26),'#BA562D',rad*.24);
           }
         });
         for(let j=0;j<12;j++){
           const v=(j+.5)/12;
           const on=soft(fire,v*.64,v*.64+.36);
           if(on<.001)continue;
           for(let l=0;l<4;l++){
             const u=(l+.5)/4,pix=A.charge(m,i,u,v);
             const dx=rad*39.3/(20.5*4),dy=reach*137/(69.8*12);
             const beam=.424+.014*pix.head;
             const rect=corners(G,(l-1.5)*dx,(j-5.5)*dy,.15+pix.head*1.25,beam*dx*on,beam*dy*on);
             poly(rect,color('#FFD9AA',pix.tint,on));
             if(pix.head>.09)seg(rect[0],rect[1],color(pix.tint,'#FFF2C5',pix.head),.89*w*on);
           }
         }
       })
     }
     if(!r){
       // Keep the native emblem on the carrier until its central seam parts.
       const lock=cover*(1-smo(q,.374,.528));
       if(lock>0)isolate(lock,()=>{
         const half=(width-gap)*.5;
         const C=projectPlane((x,y,z)=>faceAt(x,y,lift+z));
         poly(corners(C,0,0,.09,half*1.80,reach*.925),SIGNAL);
         C.plane(0,0,.29,()=>Meridian.emblem(ctx,0,0,19.5,INK,1,0,17.6))
       })
     }
   }]);
 }
 dispatch.sort((a,b)=>a[0]-b[0]).forEach(item=>item[1]());
 ctx.restore()
}

// Match the accelerator's long axis to the memory stack's depth axis.  Six
// original strata contain 16 leaves. They stay nested until their turn to lift.
function stackShift(f,q){
 const A=Accelerator,m=A.model(f,1,'solo'),t=f.t,w=m.w;
 if(q<=0){warp(0,0,400/430,()=>{ctx.translate(-847,-239);arrayFilm(f,1,'solo')});return}
 if(q>=1){warp(0,0,400/326,()=>{ctx.translate(-MX,-MY-7);ramFilm(f,1)});return}
 const widen=smo(q,.016,.82),orbit=smo(q,.02,.94),stretch=smo(q,.04,.98);
 const origin=m.P(0,0),right=m.P(0,1);
 const initialYaw=Math.acos(cl((right[0]-origin[0])/w,-1,1));
 const yaw=mix(initialYaw,deg(36+3.6*sin((t-25)*.6)),orbit);
 const slope=mix((right[1]-origin[1])/(w*sin(initialYaw)),.434+.014*sin(t*.65),orbit)-.082*sin(orbit*PI);
 const view=camera(yaw,slope),L=119,B=95;
 const yAt=z=>m.P(0,0,z)[1]-239,foot=yAt(-36),floorY=mix(foot,81,smo(q,.046,.901));
 const load=cl(f.d.loads[2]/100)*16;
 const strata=[-32,-26,-19,-7,6,22],last=[2,4,7,10,13,15];
 const dims=[[83,197,3.5],[75,189,5.2],[82,195,5.4],[82,195,5.4],[82,195,5.4],[83,196,11.3]];
 const layers=[];
 function surface(z,i,xr,yr,h){
   const v=i/15,lag=.18*(1-v);
   const lift=i<0?stretch:smo(q,.07+lag,.79+lag);
   const bend=sin(PI*lift),expand=i<0?widen:smo(q,.015+.09*(1-v),.736+.08*(1-v));
   const off=mix(yAt(z)-foot,i<0?0:-7-i*10.8,lift);
   const cy=floorY+off-bend*(i<0?0:6*v);
   const U=mix(xr*w,i<0?126:L,expand),V=mix(yr*w,i<0?102:B,expand);
   const P=(x,y,d=0)=>{
      const rise=d?mix(yAt(z+d)-yAt(z),-d,lift):0;
      const p=view(x,y);return [p[0],cy+p[1]+rise]
   };
   return {U,V,P,lift,expand,thick:mix(h,6.45,lift)}
 }
 // The source camera has a mirrored winding. Preserve its underside
 // highlight until the long edge becomes the front of the memory package.
 function laminate(P,x,y,z,r,d,top,lite,dark,border,edge,h){
    if(orbit===1)return slab(P,x,y,z,r,d,top,lite,dark,border,edge,h);
    const a=corners(P,x,y,z,r,h),b=corners(P,x,y,z-d,r,h);
    if(d>0){
      poly([a[1],a[2],b[2],b[1]],dark);
      poly([a[2],a[3],b[3],b[2]],lite);
      if(edge)chain([b[3],b[2],b[1]],color(color(lite,dark,orbit),'#95A8AE',.25),edge*.8)
    }
    poly(a,top,border,edge);return a
 }
 const base=surface(-36,-1,87,201,6.8);
 const fx=smo(q,.046,.55),seam=smo(q,.18,.78);
 const heat=z=>bell((z-2)-m.zRay,7.75);
 ctx.save();
 const zoom=mix(400/430,400/326,stretch);
 ctx.scale(zoom,zoom);
 const retract=1-smo(q,.005,.338);
 if(retract>0)A.pinsB({...m,P:(u,v,z)=>base.P(v*base.U/87,u*base.V/201,z+36)},retract);
 laminate(base.P,0,0,0,base.U,mix(6.8,6,stretch),color('#1D2428','#171D20',stretch),color('#283035','#394144',stretch),color('#47525A','#232C31',stretch),color('#8D9BA1','#8A9699',stretch),mix(1.274*w,1.46,stretch),base.V);
 for(let i=0;i<16;i++){
    const g=last.findIndex(n=>n>=i),z=strata[g],primary=i===last[g];
    const [xr,yr,h]=dims[g],fluid=g>=2&&g<5,hot=fluid?heat(z):0;
    const r=surface(z,i,xr+hot,yr+hot,h),{P,U,V,lift,expand,thick}=r;
    layers.push(r);
    // Hidden leaves separate from the underside of each existing plate.
    const shown=primary?1:soft(lift,0,.09);
    if(shown<.0001)continue;
    const filled=cl(load-i),delta=cl(1-abs(load-i-1)/2.35);
    const energy=cl(delta*delta+.12*bell(i-7-7*sin(t*1.24),3.1));
    const edge=cl(.51+.48*cos((2*i/15-1)*3.8-t*2.7));
    const tint=color('#404C51','#879599',.37+.5*edge);
    const original=g===0?['#101617','#161B1D','#303B40','#A4ACAE',1.4]:
      g===1?['#101416','#171E21','#3B4648','#526468',1.204]:
      g===5?['#161E22','#45535B','#2C373C','#CAD1D2',1.88]:
      [color('#151C20','#9C3D1B',hot),color('#414C50','#CB511E',hot),color('#39464B','#CF5122',hot),color('#89969C',SIGNAL,hot),1.16];
    const sheen=primary?fx:1;
    isolate(shown,()=>{
      const body=laminate(P,0,0,0,U,thick,
        color(original[0],color('#171C20','#415158',filled*.35),sheen),
        color(original[1],color('#252D31',tint,filled),sheen),
        color(original[2],color('#151B1F','#546168',filled),sheen),
        color(original[3],color('#596872','#B3C0C1',filled*.81),sheen),mix(original[4]*w,1.36,sheen),V);
      const [a,b,c,d]=body,lum=color('#E4E8E2',SIGNAL,energy);
      if(fluid&&primary&&sheen<1)isolate(1-sheen,()=>chain([b,c,d],color('#A1ADB1','#FF9760',hot),w*1.66));
      if(filled>0&&sheen>0){
        const fill=filled*2*sheen;
        seg(d,blend(d,c,min(1,fill)),lum,1.5+.65*energy);
        if(fill>=1)seg(c,blend(c,b,fill-1),color('#9DA8AC',SIGNAL,energy),1.42+.47*energy)
      }
      const pins=soft(lift,.014,.54);
      if(i%4===3&&pins>0)seg(P(-U,V,-1),P(-U+16*pins,V,-1),SIGNAL,3.24);
      if(pins>0)for(let j=0;j<9;j++){
        const x=-U+19+j*4;
        seg(P(x,V,-1.2),P(x,V,-1.2-(thick*.796-1.2)*pins),i%4===3?'#F6B48F':'#889496',1.04)
      }
    })
 }
 const top=layers[15],{P,U,V}=top;
 const G=(u,v,z=22)=>P(v*U/83,u*V/196,z-22);
 const rim=smo(q,.18,.64);
 poly(corners(P,0,0,mix(.25,.3,rim),U-mix(5*U/83,6,rim),V-mix(6*V/196,6,rim)),color('#101518','#151C1E',rim),color('#47545A','#798488',rim),mix(1.2*w,1.45,rim));
 if(rim<1) {
   for(let i=-14;i<=14;i++)seg(G(i*9.18,82,22.4),G(i*9.18,mix(i%4===0?76:79,82,rim),22.4),'#99ACB4',1.08*w);
   poly([G(192,80,22.2),G(192,68+12*rim,22.2),G(180+12*rim,80,22.2)],SIGNAL)
 }
 // The scanner follows the edges up from the original accelerator package.
 if(fx<1)isolate(1-fx,()=>{
    const depth=[-36,...strata],surfaces=[base,...last.map(i=>layers[i])];
    A.lightSheet({...m,P:(u,v,z)=>{
      const n=cl(depth.filter(h=>h<z).length-1,0,5);
      const a=surfaces[n],b=surfaces[n+1],p=(z-depth[n])/(depth[n+1]-depth[n]);
      const point=r=>r.P(v*r.U/83.45,u*r.V/196.55);
      const src=m.P(u,v,z);return blend([src[0]-847,src[1]-239],blend(point(a),point(b),p),soft(q,0,.15))
    }},1)
 });
 // Retract cache sockets into the lid; each bank expands from 12 to 16
 // contacts and its four glowing sub-cells join into a single memory tile.
 const release=smo(q,.014,.39),open=smo(q,.09,.67);
 if(release<1){
   const Q=(u,v,z)=>G(Math.sign(u)*(164+(abs(u)-164)*(1-release)),v*(1-release),mix(z,22.36,release));
   A.sockets({...m,w:w*(1-release),P:Q})
 }
 if(open<1)laminate(P,0,0,mix(4.4,.36,open),74.8*U/83,mix(4.1,0,open),color('#101619','#151C1E',open),'#8D9BA0','#44555C',color('#959E9C','#151C1E',open),1.67*w*(1-open),136*V/196);
 const filled=cl(load-15);
 for(let n=0;n<6;n++){
   const i=5-n,bank=A.bankPos(m,i),lag=.018*n;
   const k=smo(q,.073+lag,.63+lag),fuse=smo(q,.295+lag,.66+lag);
   const x0=0,y0=mix(bank.center*V/196,-69+n*27.65,k);
   const z=mix(bank.height-22,.8,k);
   if(k<1){
     const reach=mix(69.8*U/83,U-9,k),tile=mix(20.5*V/196,11.9,k);
     laminate(P,x0,y0,z,reach,4.1*(1-k),color('#361607','#151C1E',k),'#994319','#72270F',color('#DE5D28','#151C1E',k),w*1.28*(1-k),tile)
   }
   for(let j=0;j<16;j++){
     const sig=cl(filled*16-j);
     const tone=color('#353F43','#627074',.37+.20*cos(t*1.9-n*.62-j*.34));
     const lit=color('#9D3B1D','#FF753F',.62+.34*cos(j*.53+t));
     const final=color(tone,lit,cl((sig*6-n)*1.8));
     const born=j%4===2,b=j-floor((j+1)/4)-(born?.5:0);
     const birth=born?soft(k,.06,.82):1;
     if(!birth)continue;
     const x=mix((b-5.5)*137/12*U/83,-100+j*13.37,k);
     if(fuse>=1){poly(corners(P,x,y0,.8,5.2,11.9),final);continue}
     const dx=39.3/4*V/196,dy=137/12*U/83;
     if(fuse>.38)isolate(soft(fuse,.38,.98),()=>poly(corners(P,x,y0,z,5.2,11.9),final));
     for(let a=0;a<4;a++){
       const c=A.charge(m,i,(a+.5)/4,(b+.5)/12);
       const y=y0+(a-1.5)*mix(dx,5.95,k),rise=(.15+c.head*1.25)*(1-k);
       const width=mix(dy*(.424+.014*c.head),5.2,k)*birth;
       const height=mix(dx*(.424+.014*c.head),2.98,k);
       const rect=corners(P,x,y,z+rise,width,height);
       poly(rect,color(c.tint,final,max(fuse,k*.85)));
       if(c.head>.09&&k<1)seg(rect[0],rect[3],color(c.tint,'#FFF2C5',c.head),.89*w*(1-k))
     }
   }
 }
 const seal=smo(q,.38,.745);
 if(seal>0)poly(corners(P,0,0,1,U,V),null,'#DFE5E3',1.84*seal);
 const move=cl(load-1,0,15),lo=floor(move),hi=min(15,lo+1);
 const pick=(x,y)=>{const p=r=>r.P(x*r.U,y*r.V);return blend(p(layers[lo]),p(layers[hi]),move-lo)};
 if(seam>0){
   const start=pick(-1,1),center=pick(1,1),end=pick(1,-1);
   const path=[start,blend(start,center,cl(seam*1.8))];
   if(seam>1/1.8)path.push(blend(center,end,(seam*1.8-1)/.8));
   chain(path,'#9B381C',6*seam);chain(path,SIGNAL,3.6*seam);
   dot(...(seam<1/1.8?path[1]:center),4.45*seam,PEARL)
 }
 ctx.restore();
}

function between(c,stage,x,y,size,t,levels,q){
 if(!(size>0))return;
 const prev=ctx;ctx=c;c.save();
 try{
   c.translate(x,y);c.scale(size/400,size/400);
   const f={t,epoch:-1.96,a:stage?'gpu':'cpu',b:stage?'ram':'gpu',u:1,d:{loads:levels.map(v=>100*v)}};
   if(!stage)dieShift(f,cl(q));else stackShift(f,cl(q))
 }finally{c.restore();ctx=prev}
}
window.Cores=Object.freeze({draw,point,bounds,between,disperse})
})();
