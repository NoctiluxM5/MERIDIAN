/*! MERIDIAN flight display v1.6.0 • Apache-2.0 • Copyright 2026 MERIDIAN contributors.
Browser exhibit adapted from the official renderer for MERIDIAN. Modified for
passive synthetic playback, layers, compositing and a relocated 10s velocity graph.
https://github.com/NoctiluxM5/MERIDIAN/tree/v1.6.0/app/src/renderer/v5 */
(()=>{
'use strict';
let ctx;
const finite=Number.isFinite;

;
'use strict';
// MERIDIAN 1.6.0 / master outlines in optical units. Render this geometry directly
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

;
'use strict';
// Shared paint roles. A change updates the palette on the current frame loop.
// Geometry, motion history, transport state and event timers stay intact.
let BG,INK,METAL,DIM,MID,HAIR,GHOST,SIGNAL,WARN,ON_SIGNAL;
const DisplayTheme=(()=>{
 const palettes={
  dark:{BG:'#090B0D',INK:'#F5F4EF',METAL:'#BAC1C4',DIM:'#A0A8AE',MID:'#6C767C',
        HAIR:'#34393D',GHOST:'#202529',SIGNAL:'#FF612D',WARN:'#FF533B',ON_SIGNAL:'#090B0D'},
  light:{BG:'#EFF1F5',INK:'#161C23',METAL:'#485460',DIM:'#56616D',MID:'#737F8D',
         HAIR:'#BCC5CD',GHOST:'#DADFE5',SIGNAL:'#E95420',WARN:'#C5281E',ON_SIGNAL:'#10151B'}
 };
 let active;
 const listeners=[];
 const root=null;
 function set(value){
  const name=value==='light'?'light':'dark';
  if(name===active)return;
  active=name;
  ({BG,INK,METAL,DIM,MID,HAIR,GHOST,SIGNAL,WARN,ON_SIGNAL}=palettes[name]);
  if(root?.dataset)root.dataset.theme=name;
  for(const update of listeners)update()
 }
 set('dark');
 return Object.freeze({get light(){return active==='light'},set,watch(update){listeners.push(update);update()}})
})();
// Local illustration swatches have distinct day and night art direction.
function themeColor(dark,light){return DisplayTheme.light?light:dark}

;
'use strict';
// Artboard is the monitor's actual pixel grid.
const W=960,H=640, PI=Math.PI,TAU=PI*2, sin=Math.sin,cos=Math.cos,abs=Math.abs,min=Math.min,max=Math.max,pow=Math.pow,floor=Math.floor, round=Math.round,sqrt=Math.sqrt;
const cl=(x,a=0,b=1)=>min(b,max(x,a)), mix=(a,b,p)=>a+(b-a)*p,
  norm=(x,a,b)=>cl((x-a)/(b-a)), ease=t=>t*t*(3-2*t), smoother=t=>t*t*t*(t*(6*t-15)+10),
  soft=(x,a,b)=>ease(norm(x,a,b)),smo=(x,a,b)=>smoother(norm(x,a,b)),out=(x,a,b)=>1-pow(1-norm(x,a,b),4),
  bell=(a,w)=>Math.exp(-a*a/(w*w)),pad=(n,k=2)=>String(n).padStart(k,'0'),mod=(x,n)=>((x%n)+n)%n,frac=x=>mod(x,1),
  deg=a=>a*PI/180, ang=(a,b)=>mod(a-b+PI,TAU)-PI;
function color(a,b,p){p=cl(p);if(p===0)return a;if(p===1)return b;const i=parseInt(a.slice(1),16),j=parseInt(b.slice(1),16);return '#'+[16,8,0].map(n=>round(mix((i>>n)&255,(j>>n)&255,p)).toString(16).padStart(2,'0')).join('')}
function isolate(op,fn){if(op<=.0001)return;ctx.save();ctx.globalAlpha*=cl(op);fn();ctx.restore()}
function clip(x,y,w,h,fn){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();fn();ctx.restore()}
function rect(x,y,w,h,col=INK){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
function dot(x,y,r,col=INK){if(r<=0)return;ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
function ln(x1,y1,x2,y2,col=INK,l=2,cap='butt'){ctx.lineWidth=l;ctx.strokeStyle=col;ctx.lineCap=cap;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function arc(x,y,r,a=0,b=TAU,col=INK,l=2,cap='butt'){if(r<=0||b<=a)return;ctx.lineWidth=l;ctx.strokeStyle=col;ctx.lineCap=cap;ctx.beginPath();ctx.arc(x,y,r,a,b);ctx.stroke()}
function polar(x,y,r,a,rr,b,col,l=2,cap='butt'){if(capture&&capture.length<144){const x1=x+r*sin(a),y1=y-r*cos(a),x2=x+rr*sin(b),y2=y-rr*cos(b);capture.push({point:u=>[mix(x1,x2,u),mix(y1,y2,u)],col,width:l})}ln(x+r*sin(a),y-r*cos(a),x+rr*sin(b),y-rr*cos(b),col,l,cap)}
function shape(commands,x,y,scale,col,w=0,rot=0){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.rotate(rot);let path=new Path2D(commands);if(w){ctx.lineWidth=w;ctx.strokeStyle=col;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(path)}else{ctx.fillStyle=col;ctx.fill(path)}ctx.restore()}
// Resolve both measurement and paint through the same weight, including during
// motion. A changing size or baseline must never switch the typeface.
function instrumentStyle(font,weight){
  if(font==='M'||font==='I')return {font:'B',weight:500};
  if(DisplayTheme.light&&font==='B'&&weight===600)weight=500;
  return {font,weight}
}
function type(t,x,y,px=24,col=INK,align='left',track=0,weight=500,font='B',width=1500){
  if(DisplayTheme.light&&px<=29&&col===SIGNAL)col='#C94010';
  ({font,weight}=instrumentStyle(font,weight));
  ctx.save();ctx.font=weight+' '+px+'px '+font+', "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';ctx.letterSpacing=track+'px';ctx.textBaseline='alphabetic';ctx.textAlign=align;ctx.fillStyle=col;
  const fit=min(1,width/max(ctx.measureText(t).width,1));
  ctx.translate(x,y);if(fit<1)ctx.scale(fit,fit);
  ctx.fillText(t,align==='right'?track:align==='center'?track/2:0,0);ctx.restore()
}
function label(t,x,y,col=DIM,align='left',px=24,track=2.6){type(t,x,y,px,col,align,track,600)}

// Called explicitly by both title rollers and static views. Keep the slash and
// subtitle clear in flight, and reserve the same space on either side of a cut.
function pageTitle(text,x,y,ink=INK,limit=304,mobile=false){
  if(!text)return;
  const span=min(limit,mobile?265:text==='FLIGHT'?111:text==='QUANTUM'?165:340);
  if(DisplayTheme.light){
    const cap=mobile?19:17.8;
    const gap=cl(26+(span-4-HorizonFace.width(text,cap,26))*100/(cap*max(1,text.length-1)),12,26);
    if(HorizonFace(text,x+1,y,cap,span-4,ink===SIGNAL?'#C94010':ink,'left',gap,mobile?10:10.3))return
  }
  type(text,x,y,mobile?29:27,ink,'left',mobile?3.55:3.3,600,'B',span)
}

// Large event copy shares the Horizon outline; preserve the original type and
// baseline for the dark scene and for text outside the supplied alphabet.
function eventTitle(text,x,y,px,ink,align,track,weight,font,width,cap=px*.64){
  if(DisplayTheme.light&&HorizonFace(text,x,y,cap,width-8,ink,align,16,8.5))return;
  type(text,x,y,px,ink,align,track,weight,font,width)
}

// Drawn, tabular, monoline figures. 66 by 100, square ends and continuous corners.
const figurePaths=[
'M33 4 C14 4 5.2 16.2 5.2 36.6 L5.2 63.4 C5.2 83.8 14 96 33 96 C52 96 60.8 83.8 60.8 63.4 L60.8 36.6 C60.8 16.2 52 4 33 4 Z',
'M10 22 L37 5.6 L39.6 5.6 L39.6 99',
'M5.8 29.8 C6.9 13.7 18 4 34 4 C50.8 4 60 13.7 60 27 C60 38.1 54.6 45.5 42.2 56.4 L6.6 90 L6.6 94.8 L63 94.8',
'M6 5 L57.5 5 L57.5 8.3 L29 42 L29 43.9 L34.9 43.9 C52.4 43.9 61.2 53.2 61.2 69.3 C61.2 85.5 50.5 96 32.5 96 C15.4 96 5.8 87.3 4 72.2',
'M48 99 L48 5 L42.5 5 L3.9 65.6 L3.9 70.5 L66 70.5',
'M59 5.2 L11.7 5.2 L8.7 51.8 L10.6 51.8 C15.8 44.8 23.2 40.1 34.8 40.1 C51.9 40.1 61.4 51.1 61.4 67.1 C61.4 85 50.3 96 32.4 96 C16.9 96 6.4 87.9 4.7 73.6',
'M58.4 25.5 C56.1 11.2 47.9 4 33.7 4 C14.3 4 5.1 17.6 5.1 44.6 L5.1 61.6 C5.1 84.4 15.3 96 33.1 96 C50.8 96 61.2 84.2 61.2 66.6 C61.2 50.2 51.1 39.1 34.4 39.1 C17.2 39.1 5.6 51.1 5.6 66.6',
'M3 5.3 L60 5.3 L60 9 L18 99',
'M33 47.1 C17 47.1 8.4 38.9 8.4 25.8 C8.4 12.8 17.7 4 33 4 C48.3 4 57.6 12.8 57.6 25.8 C57.6 38.9 49 47.1 33 47.1 C15.2 47.1 4.9 56.7 4.9 71.4 C4.9 86 15.7 96 33 96 C50.3 96 61.1 86 61.1 71.4 C61.1 56.7 50.8 47.1 33 47.1 Z',
'M7.6 74.5 C9.9 88.8 18.1 96 32.3 96 C51.7 96 60.9 82.4 60.9 55.4 L60.9 38.4 C60.9 15.6 50.7 4 32.9 4 C15.2 4 4.8 15.8 4.8 33.4 C4.8 49.8 14.9 60.9 31.6 60.9 C48.8 60.9 60.4 48.9 60.4 33.4'
]
const digits=figurePaths.map(d=>new Path2D(d))
const adv=k=>k===':'?15:k==='.'?14:k==='°'?29:k==='-'?44:66;
function dig(k,x,y,h,col=INK,w=8.8){
  ctx.save();ctx.translate(x,y);ctx.scale(h/100,h/100);ctx.lineCap='butt';ctx.lineJoin='round';ctx.lineWidth=DisplayTheme.light?w*(.83-.04*soft(h,54,61)-.09*soft(h,94,105)):w;ctx.strokeStyle=col;
  if(k===':'){const r=themeColor(6.7,5.35);dot(7.5,29,r,col);dot(7.5,76,r,col)}
  else if(k==='.')dot(7,92,6.6,col);
  else if(k==='°')arc(14.5,14.5,11.2,0,TAU,col,6.4);
  else if(k==='-')ln(0,50,44,50,col,w);
  else if(digits[+k])ctx.stroke(digits[+k]);ctx.restore()
}
function numw(s,h,gap=10){return ([...s].reduce((a,b)=>a+adv(b)+gap,0)-gap)*h/100}
function nums(s,x,y,h,col=INK,align='left',w=8.8,gap=10,colon=null){
  const width=numw(s,h,gap);x-=align==='center'?width/2:align==='right'?width:0;
  for(let k of s){dig(k,x,y,h,k===':'&&colon?colon:col,w);x+=(adv(k)+gap)*h/100}return width
}
function roll(last,next,p,x,y,h,col=INK,w=8.8,gap=10,colon=null,reverse=false) {
  const sign=reverse?-1:1,n=next.length;
  for(let i=0;i<n;i++){
    let k=next[i],prev=last[i],a=smo(p,(n-1-i)*.045,.84+(n-1-i)*.04);
    if(k===prev||a==1||a==0)dig(a==0?prev:k,x,y,h,k===':'&&colon?colon:col,w)
    else clip(x-4,y-h*.035,(adv(k)+gap*.75)*h/100+5,h*1.07,()=>{
      isolate(1-a**2,()=>dig(prev,x,y-sign*h*1.13*a,h,col,w))
      isolate(1-(1-a)**2,()=>dig(k,x,y+sign*h*1.13*(1-a),h,col,w))
    });
    x+=(adv(k)+gap)*h/100
  }
}
function metric(x,y,l,v,u,opt={}){
  const h=opt.h||46,w=opt.w||11,gap=opt.gap||10;
  label(l,x,y,opt.label||DIM,'left',opt.px||24,2.4);
  const mw=numw(v,h,gap), yy=y+(opt.dy||20);
  nums(v,x,yy,h,opt.col||INK,'left',w,gap);
  if(u)type(u,x+mw+(opt.sep||10),yy+h-1,opt.unitPx||31,opt.unitCol||METAL,'left',-.3,500,'M');
}
let quiet=false;
function sample(seed){return frac(sin(seed*74.4317+119.09)*71317.3711)}
function bottomRule(){rect(50,465,860,1.5,HAIR)}
function progressLine(x,y,w,amount,accent){
 rect(x,y,w,4,HAIR);rect(x,y,cl(amount)*w,4,accent);
}

;
'use strict';
// Outlined display lettering for Horizon Light. Units and telemetry stay tabular.
// Coordinates refer to the centre lines of a 100 unit cap.
const HorizonFace=(()=>{
// Both lowercase bowls touch their stem at y=64. Two half-ellipses
// fix the centre at (33,64) without an ambiguous near-closed arc.
const bowl='M2 64A31 35 0 0 1 64 64A31 35 0 0 1 2 64Z';
const alpha={
A:[106,'M0 102L52 1H54L106 102M19 67H87'],
B:[86,'M2 98V2H53Q80 2 80 25Q80 49 53 49H2M53 49C73 49 86 58 86 73Q86 98 55 98H2'],
C:[92,'M92 18A51 51 0 1 0 92 82'],
D:[95,'M2 98V2H42C74 2 95 21 95 50S74 98 42 98Z'],
E:[82,'M82 2H2V98H82M2 48H72'],
F:[81,'M2 102V2H81M2 48H73'],
G:[99,'M92 18A51 51 0 1 0 99 69V51H55'],
H:[84,'M2 -1V101M82 -1V101M2 50H82'],
I:[4,'M2 -1V101'],
J:[71,'M69 -1V66C69 90 55 101 34 101Q10 101 0 81'],
K:[88,'M2 -1V101M3 68L84 -1M37 39L89 101'],
L:[78,'M2 -1V98H78'],
M:[109,'M2 102V1H4L54.5 67L105 1H107V102'],
N:[89,'M2 102V1H3L86 99H87V-2'],
O:[100,'M50 0A50 50 0 1 1 49.99 0Z'],
P:[85,'M2 102V2H52C72 2 85 12 85 30S72 58 52 58H2'],
Q:[102,'M50 0A50 50 0 1 1 49.99 0ZM66 71L101 103'],
R:[87,'M2 102V2H52C72 2 85 12 85 30S72 58 52 58H2M48 58L88 101'],
S:[85,'M80 15C73 6 59 0 41 0C20 0 5 10 5 25C5 41 20 46 43 49C69 52 83 59 83 75C83 90 68 100 44 100C25 100 10 93 0 81'],
T:[92,'M0 2H92M46 2V102'],
U:[91,'M2 -1V58C2 85 18 100 45.5 100S89 85 89 58V-1'],
V:[105,'M0 -1L52 100H53L105 -1'],
W:[143,'M0 -1L35 100H36L71 0H72L107 100H108L143 -1'],
X:[96,'M0 -1L96 101M96 -1L0 101'],
Y:[99,'M0 -1L49.5 56L99 -1M49.5 56V102'],
Z:[82,'M1 2H80V3L2 97V98H82'],
'0':[78,'M39 0C15 0 1 21 1 50S15 100 39 100S77 79 77 50S63 0 39 0Z'],
'4':[79,'M61 101V0H59L0 70V72H79'],
'1':[34,'M0 18L31 1H32V101'],
'2':[77,'M1 27C4 8 20 0 39 0C61 0 75 11 75 28C75 42 65 51 47 63L1 96V98H78'],
'3':[78,'M1 2H71V4L38 44H47C64 44 77 54 77 71C77 90 61 100 38 100C17 100 4 92 0 77'],
'5':[76,'M74 2H8L4 48C11 44 21 40 37 40C61 40 75 51 75 70C75 89 60 100 38 100C19 100 5 92 1 78'],
'6':[75,'M71 19C65 6 54 0 39 0C14 0 0 20 1 58C2 88 16 100 39 100C61 100 75 87 75 68C75 49 60 38 39 38C20 38 7 47 2 63'],
'7':[74,'M0 2H74V4L20 101'],
'9':[75,'M4 81C10 94 21 100 36 100C61 100 75 80 74 42C73 12 59 0 36 0C14 0 0 13 0 32C0 51 15 62 36 62C55 62 68 53 73 37'],
'.':[8,'M4 91V101'],
'/':[56,'M0 107L56 -7'],
"'":[10,'M6 -2L1 22'],
'8':[78,'M39 46C18 46 6 37 6 23C6 9 20 0 39 0S72 9 72 23C72 37 60 46 39 46C16 46 1 56 1 72C1 89 17 100 39 100S77 89 77 72C77 56 62 46 39 46Z'],
'Ā':[106,'M0 102L52 1H54L106 102M19 67H87M31 -14H75'],
'a':[66,'M64 29V101'+bowl],
'c':[62,'M60 40C43 18 1 29 1 64C1 99 43 113 61 88'],
'p':[66,'M2 29V118'+bowl],
'r':[44,'M2 29V101M2 57Q10 27 44 30'],
'i':[5,'M2 29V101'],
'-':[47,'M0 56H47'],
' ':[28,''],
'_':[71,'M0 104H71'],
'…':[69,'M4 91V101M34 91V101M64 91V101'],
'+':[74,'M0 52H74M37 15V89'],
'(':[32,'M31 -6Q-21 49 31 107'],
')':[32,'M1 -6Q53 49 1 107'],
':':[9,'M4 32V42M4 91V101'],
',':[14,'M10 91L2 113'],
'&':[90,'M86 101L20 39Q-2 10 29 1C58 -5 68 28 45 41L15 58C-15 77 9 114 48 97Q71 86 83 49']
}
for(const [ch,alias] of Object.entries({'’':"'",'–':'-','−':'-','‑':'-',' ':' '}))alpha[ch]=alpha[alias]
for(const a of new Set(Object.values(alpha))){
 a.push(a[1]);a[1]=new Path2D(a[1])
}
function text(s,x,y,cap,maxw,ink,align='left',gap=23,thick=8,progress=1){
 if(!s||typeof s!=='string')return false
 const glyphs=[...s].map(ch=>alpha[ch]);if(glyphs.some(b=>!b))return false
 let tot=glyphs.reduce((a,b)=>a+b[0]+gap,0)-gap
 let h=min(cap,maxw*100/tot),scale=h*.01,at=0
 // An overlong single line can use the caller's native fallback.
 if(h<min(cap*.47,31))return false
 ctx.save();ctx.translate(x-(align==='center'?.5:align==='right'?1:0)*tot*scale,y-h)
 ctx.scale(scale,scale);ctx.strokeStyle=ink;ctx.lineJoin='miter';ctx.lineCap='butt';ctx.lineWidth=thick
 glyphs.forEach(([adv,p],i)=>{
   let u=progress===1?1:soft(progress,.14*i/glyphs.length,.82+.18*i/glyphs.length)
   ctx.save();ctx.translate(at,98*(1-u));ctx.globalAlpha*=u;ctx.stroke(p)
   if(s[i]==='i')dot(2,2,thick*.84,ink)
   ctx.restore();at+=adv+gap
 })
 ctx.restore();return true
}
// Measure with the advances used by the paths. Keep width queries independent
// of the current transform and of a particular frame in a reveal.
text.width=(s,cap=100,gap=19)=>{
 let n=0
 for(const c of s){
   if(!alpha[c])return Infinity
   n+=alpha[c][0]+gap
 }
 return Math.max(0,n-gap)*cap*.01
}
text.fit=(s,cap,w,gap=19)=>min(cap,w*100/max(1,text.width(s,100,gap)))
// Origin model suffixes are case-sensitive (400i, 315p, 125a, 350r).
text.model=s=>s.replace(/^(\d{2,3}[acipr])(?= |$)|.+/g,(part,suffix)=>suffix||part.toUpperCase())
// A spelling can change before the renderer loads. Use the same paths in DOM
// headings while retaining the accessible text and the native-script fallback.
text.decorate=node=>{
 const s=node.textContent.toUpperCase(),gap=20;
 const w=text.width(s,100,gap);
 node.classList.remove('hasHorizonTitle');
 node.querySelector('.horizonHeading')?.remove();
 if(!s||!Number.isFinite(w))return;
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.classList.add('horizonHeading');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('viewBox','-7 -9 '+(w+14)+' 118');
 svg.setAttribute('preserveAspectRatio',node.id==='hint'?'xMidYMid meet':'xMinYMid meet');
 svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','9.7');
 let x=0;
 for(const ch of s){
   const [advance,,d]=alpha[ch];
   if(d){
     const path=document.createElementNS(ns,'path');
     path.setAttribute('transform','translate('+x+' 0)');path.setAttribute('d',d);
     svg.append(path)
   }
   x+=advance+gap
 }
 node.append(svg);node.classList.add('hasHorizonTitle')
}
return text
})();

;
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

;
'use strict';
function span(t,a,b,c,d){return smo(t,a,b)*(1-smo(t,c,d))}
function gradient(x,y,u,v,...stops){
 let g=ctx.createLinearGradient(x,y,u,v);
 for(const [k,c] of stops)g.addColorStop(cl(k),c);
 return g
}
function metricWidth(s,size,track=0,font='I',weight=400){
 ({font,weight}=instrumentStyle(font,weight));
 ctx.save();ctx.letterSpacing=track+'px';ctx.font=weight+' '+size+'px '+font+', "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
 let w=ctx.measureText(s).width;ctx.restore();return w
}
function bearingStroke(s,i){
 const f=s.v.model.flight, a=s.boost||{}, k=a.fan||0, heat=a.on||0;
 if(!finite(f.heading))return segment([718,267],[718,267],MID,1,0);
 const r=159+90*k**3,top=111,cy=top+r,lim=180-135*k;
 const z=mod(i*(360/COUNT)-f.heading+180,360)-180,off=abs(z);
 const density=soft(k,.52,.99);
 const fade=1-soft(off,lim-mix(19,6,k),lim)*soft(k,0,.19);
 const main=i%8===0,sub=i%4===0;
 const h=(main?26:sub?16:8)+heat*5*bell(z,36)+density*(main?3:1);
 const tint=color(main?INK:sub?METAL:themeColor('#77828A','#7E8996'),SIGNAL,cl(.93*heat*bell(z,50)+.93*bell(z,5.7)));
 return lineCircle(718,cy,deg(z),r,r-h,tint,main?3.65:sub?2.6:1.75,fade)
}
function compassFace(s){
 const f=s.v.model.flight, a=s.boost||{},k=a.fan||0,heat=a.on||0;
 const cx=718,r=159+90*k**3,top=111,cy=top+r,lim=180-135*k;
 const density=soft(k,.52,.99);
 if(finite(f.heading)){
   arc(cx,cy,r-1,deg(-90-lim),deg(-90+lim),color(themeColor('#34393F','#B9C1CC'),themeColor('#626B72','#8F969E'),density),1.26);
   for(let b=0;b<360;b+=30){
     let z=mod(b-f.heading+180,360)-180,card=b%90===0;
     if(abs(z)>lim||(!card&&density<.001))continue;
     const [X,Y]=mp(cx,cy,deg(z),r-49);
     const op=(card?1:density)*(1-soft(abs(z),lim-19,lim)*soft(k,0,.25))*mix(1,1-soft(abs(z),28,39),density);
     isolate(op,()=>label(card?'NESW'[b/90]:String(b),X,Y+(card?8:7),card?INK:METAL,'center',card?24:20,.3))
   }
   shape('M -10 0 L 10 0 L 0 14 Z',cx,top-17,1,SIGNAL);
   const glint=heat*.72+(a.full||0)*.28,angle=deg(glint*51);
   isolate(glint,()=>arc(cx,cy,r+3,-PI/2-angle,-PI/2+angle,SIGNAL,2.7))
 }
 nums(headingText(f.heading),cx+4,top+133-28*k,52+8*k,INK,'center',10,8.1)
}
let noFlash=false;
function patch(pts,col){
 ctx.beginPath();for(const p of pts)ctx.lineTo(...p);ctx.closePath();ctx.fillStyle=col;ctx.fill()
}
function endLight(eta){
 if(noFlash||quiet||eta<=0||eta>1.05)return 0;
 const u=mod(1.05-eta,.35);
 return smo(u,.006,.056)*(1-smo(u,.165,.287))
}
function lengthFor(eta){
 let v=norm(4.5-eta,0,3.15);
 return (.75*v+.25*ease(v))*(.36+.64*soft(v,0,.07))
}
function arrivalText(x,y,eta,q){
 const arrive=quiet?1:smo(4.5-eta,0,.46);
 clip(x-180,y-25,360,32,()=>{
   isolate(1-arrive,()=>label('APPROACHING',x,y-32*arrive,SIGNAL,'center',26,2.8));
   isolate(arrive,()=>label('ARRIVAL',x,y+32*(1-arrive),color(SIGNAL,WHITE,q),'center',26,2.8))
 });
 const rim=soft(2.0-eta,0,.72);
 if(rim>.01)arc(x,y-105,187,0,TAU,color(MID,color(SIGNAL,WHITE,q),rim),1.65+rim*(1.4+3*q))
}
// Render both sides from the same snapped device-space interval.
function lampBand(top,height){
 const m=ctx.getTransform?.(),k=m&&(Math.abs(m.b)>Math.abs(m.d)?m.b:m.d),o=m&&(Math.abs(m.b)>Math.abs(m.d)?m.e:m.f);
 if(!finite(k)||!k||!finite(o))return [top,height];
 return [(round(top*k+o)-o)/k,round(height*Math.abs(k))/Math.abs(k)]
}
function etaCaption(s,t,x,y){
 const at=s.v.transit?.approach,active=at!=null&&finite(s.v.model.quantum.etaSeconds)&&!s.v.arrivalBlocked;
 const a=active?(quiet?1:smo(t*1000-at,150,650)):0;
 clip(x-180,y-25,360,32,()=>{
  isolate(1-a,()=>label('ETA',x,y-32*a,SIGNAL,'center',27,3.1));
  isolate(a,()=>label('APPROACHING',x,y+32*(1-a),SIGNAL,'center',26,2.8))
 })
}
function arrivalBar(eta,hot){
 let p=lengthFor(eta);
 if(p<.0002)return;
 let join;
 let level=soft(2.9-eta,0,1.58),locked=soft(1.67-eta,0,.32);
 const [y0,h]=lampBand(8-5*level,14+11*level),shift=5+5*level;
 for(const direction of [1,-1]){
    ctx.save();ctx.translate(480,0);ctx.scale(direction,1);
    const maxlen=433,lead=maxlen*p,n=14,step=maxlen/n;
    clip(0,0,455,35,()=>{
     for(let i=0;i<n;i++){
       const a=i*step;
       let q=cl((lead-a)/step),thick=step-3.7;
       if(q<=0)continue;
       let x=maxlen-a,w=q*thick;
       const tip=bell((x-(maxlen-lead))-.52*step,29)*(1-locked);
       const warmth=.66+.34*level;
       let col=color(color(themeColor('#883118','#E5A185'),'#FF5921',warmth),themeColor('#FFE7BC','#BF5021'),tip*.91);
       if(locked>.001&&!noFlash&&!quiet)col=color(col,'#A4320B',.36*locked*(1-hot));
       col=color(col,themeColor('#FFFCF2','#1E2936'),hot);
       if(i===n-1&&locked>=.999){
         join=col;
         patch([[x+shift*.5,y0],[x-shift*.5,y0+h],[0,y0+h],[0,y0]],col);continue
       }
       if(i===n-1)w+=locked*(shift+4.3);
       patch([[x+shift*.5,y0],[x-shift*.5,y0+h],[x-shift*.5-w,y0+h],[x+shift*.5-w,y0]],col)
     }
    });
    ctx.restore()
 }
 // One continuous centre strip avoids opposing half-pixel clip edges.
 if(join)rect(477,y0,6,h,join)
}
function wings(eta,q){
 let age=2.13-eta;
 if(age<=0||eta<=0)return;
 // Three chiseled blades on each side. Their light and geometry respond to one finite cue.
 for(let dir of [1,-1]){
   ctx.save();ctx.translate(dir===1?0:960,299);ctx.scale(dir,1);
   for(let j=0;j<3;j++){
     const v=smo(age,.104*(2-j),.49+.104*(2-j));
     let x=45+52*j-(1-v)*123+6*q;
     let h=56+j*8,wh=3+j*1.65,d=53;
     let shade=color(color(themeColor('#672B1B','#EBC0AD'),themeColor('#FF6029','#E94F1B'),.28+.34*j),themeColor('#FFEED7','#8D421B'),q);
     const poly=[[x,-h],[x+wh,-h],[x+wh+d,0],[x+wh,h],[x,h],[x+d,0]];
     isolate(v*(.49+.205*j),()=>{
       patch(poly,shade)
     })
   }
   ctx.restore()
 }
}

function ignitionLights(s,t){
 const r=s.v.transit,eta=s.v.model.quantum.etaSeconds;
 if(!r||s.v.cue==null||!finite(eta)||s.v.stale||s.v.arrivalBlocked||r.silenced)return null;
 const u=max(0,min(eta,r.minETA??eta)-cl(t-r.etaAt/1000,0,.085));
 // Single timed burst per trip. Repeated/quantised ETA packets cannot restart the pulses.
 const hot=r.fireAt!=null&&eta>0?endLight(1.05-(t-r.fireAt/1000)):0;
 return {eta:u,hot}
}
function qtTrack(s,t,p,left,right,y,baseline,percentY,scale=1){
 const r=s.v.transit,f=s.v.estimate;
 const split=f?.edge??r?.profileEdge;
 if(!r||!split||r.phase==null||s.v.stale||s.v.arrivalBlocked)return false;
 const w=right-left;
 type((min(99.9,floor(1000*p)/10)).toFixed(1)+'%',right,percentY,39*scale,INK,'right',0,600,'B',151*scale);
 progressLine(left,y-2,w,p,SIGNAL);
 // Very short legs have a single apex, no synthetic cruise.
 const edge=!quiet&&f?.adjust?.edge?mix(f.adjust.edge,split,soft(t*1000-f.adjust.at,0,500)):split;
 const markers=edge>=.5?[.5]:[edge,1-edge];
 for(const u of markers){
  const x=left+u*w;rect(x-4,y-10,8,20,BG);rect(x-1.5,y-10,3,20,p>=u?SIGNAL:METAL);
  if(Math.abs(u-.5)*w>146*scale)
   type((u*100).toFixed(1)+'%',cl(x,left+36*scale,right-36*scale),baseline,22*scale,p>=u?INK:METAL,'center',0,600,'B',77*scale)
 }
 dot(left+p*w,y,10,BG);dot(left+p*w,y,7,SIGNAL);
 const phase=quiet?1:soft(t*1000-r.phaseAt,0,460);
 const stamp=r.approach??r.pulses;
 const exit=stamp==null?0:quiet||stamp===r.at?1:soft(t*1000-stamp,0,460);
 const name=['ACCELERATION','CRUISE','APPROACHING'];
 const line=(id,a,offset)=>{
  if(id==null)return;
  isolate(a*(1-exit),()=>label(name[id],(left+right)/2,baseline+offset*scale,INK,'center',23*scale,2*scale))
 };
 clip((left+right)/2-170*scale,baseline-22*scale,340*scale,29*scale,()=>{
  line(r.lastPhase,1-phase,-29*phase);
  line(r.phase,phase,29*(1-phase)-29*exit)
 });
 return true
}

;
// A fixed set of particles is projected along the forward axis. The length of
// each trail is the difference between its projected positions over an exposure.
const flightStars=Array.from({length:400},(_,i)=>{
  const a=(i+sample(51+i)*.85)*TAU/400;
  return {u:cos(a),v:sin(a),z:sample(201+i*3.1),f:sample(i+1414),rho:55+77*sample(i+4.3),amber:i%7===0}
})
const capture=null;
function qProgress(d){return cl(.58*norm(d,0,8)+.42*soft(d,0,8))}
function fly(t,x,y,d,eta,fade,exposureScale=1,scrollFlight=false) {
  const up=soft(d,.04,.7), brake=soft(eta,-.02,.75), pace=up*brake;
  const tunnelMotion=quiet?.26:1;
  const brakeTime=scrollFlight?0:cl(.86-eta,0,1);
  const distance=(d-.25*(1-Math.exp(-d*4))-.5*brakeTime**2-max(0,-eta-.14))*tunnelMotion*.64;
  const emerge=out(d,0,.52);
  const from=150*emerge+1;
  const exposure=(.015+.127*pace+.042*bell(d-.7,.35))*tunnelMotion*exposureScale;
  isolate(fade,()=>{
    // The focal point remains fixed during the cruise. Three bands move in depth.
    for(let j=0;j<4;j++){
      const z=1-frac(distance*.68+j/4);
      const r=110/(z+.075);
      const alpha=soft(r,132,218)*(1-soft(r,460,665))*soft(d,.24,.92);
      if(alpha<=.001)continue;
      isolate(alpha,()=>{
        let k=cl((r-155)/380),tint=j%3===0?SIGNAL:METAL;
        isolate(.25+.25*k,()=>arc(x,y,r,0,TAU,tint,1.1+1.65*k));
        for(let l=0;l<12;l++){
          const a=l*TAU/12;
          isolate(.73,()=>arc(x,y,r,a-.12,a+.12,tint,1.2+k*2));
          polar(x,y,r+2,a,r+7+9*k,a,tint,1.6+k)
        }
      })
    }
    for(let i=0;i<flightStars.length;i++){
      const star=flightStars[i];
      const z=1-frac(star.z+distance*(.8+.25*star.f));
      const r=star.rho/(z+.004);
      if(r<from||r>1800)continue;
      let inner=max(from,star.rho/(z+.004+exposure*(.28+.88*star.f)));
      const head=cl((r-from)/270);
      const hot=star.amber?SIGNAL:INK;
      const amp=(.22+.76*star.f)*soft(r,from,from+90)*(1-soft(inner,480,820));
      const width=.7+2.26*star.f*head;
      const xy=(radius)=>[x+star.u*radius,y+star.v*radius];
      if(r-inner<3){isolate(amp,()=>dot(...xy(r),width*.8,hot));continue}
      const m=inner*.44+r*.56;
      isolate(amp*.44,()=>ln(...xy(inner),...xy(m),hot,width*.7));
      isolate(amp,()=>ln(...xy(m),...xy(r),hot,width));
    }
  });
}
function launchRings(x,y,d){
  for(let i=0;i<7;i++){
    const index=[0,1,6,12,18,24,30][i],r0=150-2.12*index;
    const p=norm(d,i*.046,.72+i*.046);
    const r=r0/(1-p*.91);
    const tint=i===1?SIGNAL:INK;
    isolate((1-soft(r,370,680))*(1-soft(d,.76,1.02)),()=>{
        arc(x,y,r,0,TAU,tint,(index===0?2.9:1.55)*min(2.6,r/r0))
    })
  }
  isolate(1-soft(d,0,.21),()=>{
    for(let k=0;k<4;k++)polar(x,y,164,k*PI/2,144,k*PI/2,SIGNAL,3);
    ln(x-26,y,x+26,y,INK,2.8);ln(x,y-26,x,y+26,INK,2.8);dot(x,y,10,BG);dot(x,y,6,SIGNAL)
  })
}
function zoneShade(y,h,invert=false){
 const g=ctx.createLinearGradient(0,y,0,y+h);
 g.addColorStop(invert?1:0,BG);g.addColorStop(invert?.45:.6,BG);g.addColorStop(invert?0:1,BG+'00');
 rect(0,y,W,h,g);
}
function qtEtaPhase(r,ms){
 return quiet||r?.etaRollAt==null?1:cl((ms-r.etaRollAt)/185)
}
function dialFace(s,t,entry=1,exit=0){
 const m=s.v.model,r=s.v.transit,q=m.quantum,d=t-s.at/1000;
 const p=smo(d,0,.76),x=mix(718,480,p),y=mix(267,299,p);
 const prog=r?.first>0&&finite(q.remainingM)?cl(1-q.remainingM/r.first):null;
 const eta=s.key==='closing'?0:q.etaSeconds;
 const cue=ignitionLights(s,t);
 const inside=finite(eta)&&eta<1.35?soft(d,.015,.19):soft(d,.32,.73);
 isolate(inside,()=>{
   dot(x,y,186,BG);
   arc(x,y,187,0,TAU,MID,1.65);
   type(shorten(r?.dest||'IN TRANSIT',22).toUpperCase(),x,y-81,24,METAL,'center',2.5,600,'B',284);
   const clock=n=>pad(floor(n/60))+':'+pad(n%60);
   const n=Math.ceil(eta||0),slide=s.key==='closing'?1:qtEtaPhase(r,t*1000);
   // During the scroll-driven launch the bearing and ETA share a single
   // vertical roll. The native timer takes over at the same baseline.
   if(exit>0){
     const angle=exit*PI/2,h=84*cos(angle);
     if(h>.01)nums(clock(n),x,y-.5*h-54*sin(angle),h,INK,'center',9.8,9.5,SIGNAL)
   }else if(entry<1){
     const phase=entry*PI/2,k=sin(phase);
     isolate(k,()=>nums(clock(n),x,y-43*k+56*cos(phase),84*k,INK,'center',9.8,9.5,SIGNAL))
   }else if(finite(eta)&&n>=5999){
     const str=clock(n),h=min(76,29600/numw(str,100,9.5));nums(str,x,y-h*.5,h,INK,'center',9.8,9.5,SIGNAL)
   }else if(finite(eta))roll(clock(r.rollFrom??n+1),clock(n),slide,x-numw('00:00',84,9.5)/2,y-43,84,INK,9.8,9.5,SIGNAL,(r.rollFrom??n+1)>n);
   else nums('--:--',x,y-43,84,MID,'center');
   if(cue)arrivalText(x,y+105,cue.eta,cue.hot);
   else etaCaption(s,t,x,y+105);
 });
 if(cue&&s.key!=='closing'){
   const a=cue.eta;
   isolate(1-smo(.115-a,0,.145),()=>wings(max(a,.00001),cue.hot));
   arrivalBar(a,cue.hot)
 }
}

;
function curveTrace(p0,p1,src,weight,clr){
 ctx.beginPath();ctx.strokeStyle=clr;ctx.lineWidth=weight;ctx.lineJoin='round';ctx.lineCap='round';
 let count=90;
 for(let i=0;i<=count;i++)ctx.lineTo(...src(mix(p0,p1,i/count)));
 ctx.stroke();
}

;
function specialFooter(s,l,t){
 if(l.prep){
   return
 }else if(l.tunnel||l.complete){
   const r=s.v.transit,q=s.v.model.quantum;
   const p=l.complete?1:r?.first>0&&finite(q.remainingM)?cl(1-q.remainingM/r.first):null;
   if(l.complete)label('ROUTE COMPLETE',50,523,INK,'left',25,2.3);
   else{
    label('REMAINING',50,522,DIM,'left',25,2.35);
    const value=!finite(q.remainingM)?'--':q.remainingM<1000?round(q.remainingM)+' m':round(q.remainingM/1000).toLocaleString('en-US')+' km';
    type(value,248,525,37,INK,'left',-.45,500,'B',485);
   }
   if(p!==null){
    if(!l.complete&&qtTrack(s,t,p,50,910,562,608,525))return;
    type((l.complete?100:min(99,floor(p*100)))+'%',910,525,43,INK,'right',.3,500);
    progressLine(50,575,860,p,SIGNAL);dot(50,577,6,SIGNAL);dot(910,577,6,l.complete?SIGNAL:MID);
    dot(50+p*860,577,12,BG);dot(50+p*860,577,8,SIGNAL)
   }
 }
}

;
function shorten(s,n){const a=[...String(s||'').trim().replace(/\s+/g,' ')];return a.length>n?a.slice(0,n-1).join('')+'…':a.join('')}
function headingText(n){return finite(n)?pad(mod(round(n),360),3)+'°':'--'}

;
// Exhibition data only. No connection to the game or its telemetry bridge.
const bearing=t=>287+9*sin(.285*t)+3.4*sin(.66*t);
const velocity=t=>842+4.6*sin(t*.84)+2.2*sin(t*1.98)+1.15*sin(t*3.62);
function flight(t,o){
 const L=o.layer,at=i=>L==null||L===i,alt=o.altitude??(1843+round(13*sin(.38*t)));
 const heading=o.heading??bearing(t),build=o.build??1;
 const s={v:{model:{flight:{heading}}},boost:{}};
 if(at(0)&&!o.parts)rect(0,0,W,H,o.surface??BG);
 if(o.parts){
   // Expose the live project primitives, including their original origin, colour,
   // length and line weight. No bitmap readback or separate static HUD copy.
   o.parts({heading,velocity,dig,label,nums,type,shape,signal:SIGNAL,ink:INK,
     headingText,numw,adv,color,strokeAt:i=>bearingStroke(s,i)})
   return
 }
 if(at(1)&&!o.external){
  for(let i=0;i<96;i++)paintLine(bearingStroke(s,i));
  const trace=soft(build,.08,.85);
  isolate(trace,()=>{
    ctx.translate(0,(1-trace)*28);
    bottomRule();
    // The deep-space graph is moved below speed for a simultaneous view of the compass.
    const x0=50,x1=495,curve=u=>[mix(x0,x1,u),378-(velocity(t+10*(u-1))-842)*4.35];
    const mid=themeColor('#3D474D','#AFBAC4'),light=themeColor('#67767A','#848B93');
    for(let j=0;j<51;j++){
     const u=j/51,[x,y]=curve(u);
     ln(x,y+8,x,423,color(mid,light,smo(u,.12,1)),1.76);
    }
    const hue=gradient(x0,0,x1,0,[0,HAIR],[.38,METAL],[.69,INK],[.955,SIGNAL],[1,SIGNAL]);
    curveTrace(0,1,curve,3.33,hue);
    dot(...curve(1),6.3,SIGNAL);
  });
 }
 if(at(2)){
  const u=o.peel||0;
  isolate(1-smo(u,.03,.85),()=>{
   Meridian.emblem(ctx,66,60-34*u,18,SIGNAL,1-u*.87);
   pageTitle('FLIGHT',101+u*38,69-34*u,INK,111,!!o.compact);
   ln(238+54*u,71-34*u,248+54*u,49-34*u,MID,2.22);
   label('PLANETARY',277+72*u,69-34*u,SIGNAL,'left',o.compact?28:23.3,2.34+u*5);
  });
  isolate(1-smo(u,.0,.14),()=>type('NAV   /   COUPLED',910+u*43,69-40*u,o.compact?29:25,INK,'right',2.4+4*u,600,'B',382));
  const info=[['RADAR ALT',String(round(alt)),'m'],['Q-FUEL','88','%'],['HULL','100','%'],['G-FORCE',(1.24+.3*sin(.82*t)).toFixed(1),'G']];
  info.forEach(([key,val,unit],i)=>{
   const x=[50,284,503,718][i],h=min(46,16400/numw(val,100,9));
   const l=smo(u,(3-i)*.103,.56+(3-i)*.103),n=smo(u,.14+(3-i)*.095,.715+(3-i)*.095);
   isolate(1-l,()=>label(key,x-l*22,520-(o.build==null?94:24)*l,DIM,'left',o.compact?29:23,(o.compact?1.5:2.4)+5*l));
   isolate(1-n,()=>{
     const xx=x+n*(i-1.5)*53,y=586-h+n*44;
     const v=nums(val,xx,y,h,INK,'left',11-9*n,9+12*n);
     type(unit,xx+v+9+n*22,y+h-1,31,METAL,'left',-.3,500,'M');
   })
  })
 }
 if(at(3)&&!o.external){
  const speedIn=soft(build,.02,.69);
  isolate(speedIn,()=>{
    ctx.translate((1-speedIn)*26,0);
    const v=String(round(o.speed??velocity(t))),h=min(155,37300/max(1,numw(v,100,9.5)));
    const w=nums(v,44,154,h,INK,'left',8.65,9.5);
    type('m/s',44+w+22,154+h-1,49,METAL,'left',-.7,400,'M');
  });
  compassFace(s);
 }
}
function quantum(t,o){
 const eta=cl(o.eta??(24-mod(t,24)),0,24),f=1-eta/24,ms=t*1000;
 const r={dest:o.dest||'CRUSADER',first:3600000,etaAt:ms,phaseAt:-10000,profileEdge:.18,phase:f<.18?0:f<.82?1:2,
          rollFrom:o.rollFrom,etaRollAt:o.rollAt!=null?o.rollAt:eta>23.99||eta===0?null:ms-(Math.ceil(eta)-eta)*1000,
          approach:eta<=10?(o.approachAt??ms-(10-eta)*1000):null,fireAt:eta<=1.05?ms-(1.05-eta)*1000:null};
 const s={key:'tunnel',at:ms-2000,v:{model:{quantum:{etaSeconds:eta,remainingM:r.first*(1-f)}},cue:eta<=4.5?{}:null,transit:r}};
 dialFace(s,t,o.entry,o.exit);
 if(o.footer)specialFooter(s,{tunnel:true},t)
}
function draw(g,o={}){
 ctx=g;ctx.save();
 try{
  DisplayTheme.set(o.light?'light':'dark');
  quiet=!!o.quiet;
  const t=o.time||0;
  if(o.scene==='quantum')quantum(t,o);
  else if(o.scene==='fly'){
   const d=o.age??t,x=o.x??480,y=o.y??299;
   if(d<1)launchRings(x,y,d);
   fly(t,x,y,d,o.eta??15,o.alpha??soft(d,0,.54),o.exposure??1,o.scrollFlight);
  }else if(o.scene==='lights')arrivalBar(o.eta??1,endLight(o.eta??1));
  else flight(t,o);
 }finally{ctx.restore();ctx=null}
}
// Reuse the flight computer's monoline digits for the chapter indices.
function indexFigures(node){
  const value=node.textContent.trim(),ns='http://www.w3.org/2000/svg',gap=9.5;
  if(!/^\d+$/.test(value))return;
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','-3 -4 '+(numw(value,100,gap)+6)+' 108');
  svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','10');
  svg.setAttribute('fill','none');svg.setAttribute('stroke-linejoin','round');
  svg.setAttribute('aria-hidden','true');
  let x=0;
  for(const ch of value){
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d',figurePaths[Number(ch)]);path.setAttribute('transform','translate('+x+' 0)');
    svg.append(path);x+=adv(ch)+gap;
  }
  node.append(svg);node.classList.add('hasFigures')
}
window.MeridianDemo=Object.freeze({display(g,...args){ctx=g;try{return HorizonFace(...args)}finally{ctx=null}},measure:HorizonFace.width,draw,velocity,brand:Meridian,decorate:HorizonFace.decorate,indexFigures});
})();
