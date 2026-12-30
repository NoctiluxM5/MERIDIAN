// MERIDIAN preview • SYSTEM R7 • renders in the existing canvas and scheduler.
'use strict';
if(document.title&&!document.getElementById?.('preview'))document.title=document.title.replace(/ (LIVE|DEMO|· Mobile)$/, '')+' · '+(showcase?'DEMO':'LIVE');
const SystemDisplay=((ctx)=>{
const PI=Math.PI,TAU=PI*2,sin=Math.sin,cos=Math.cos,abs=Math.abs,min=Math.min,max=Math.max,pow=Math.pow,floor=Math.floor,round=Math.round,sqrt=Math.sqrt;
const PEARL='#FFE5D8',WHITE='#FFFCF7',finite=Number.isFinite;
let room=0;
let morphGPU=-1,footerOffset=0,portraitLayout=false,dock=null,extraChart=0;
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
// Share the instrument lettering, tabular digit paths and rollers with flight.
// These all paint into the single display context supplied below.

// P2 — display values only. Never feed a filtered number back to the sampler,
// the load director, chip geometry or a graph. Multiple layouts share one clock.
const cadence={
 //                 interval   travel   minimum visible change
 load:             [1.10,     .365,    .70],
 memory:           [1.10,     .350,    0],
 fps:              [ .75,     .285,    2],
 frameTime:        [ .75,     .285,    .15],
 thermal:          [2.20,     .335,    2],
 watts:            [2.20,     .335,    3],
 frequency:        [2.20,     .335,    .04]
};
const readings=new Map();
let readingFrame=-Infinity,readingSource=null,readingDemo=false;
function forgetReadings(){
 readings.clear();readingFrame=-Infinity;readingSource=null;
}
function scheduleReadings(f,reduced){
 const {v}=f,t=f.readAt??f.t;
 if(readingDemo!==!!f.demo||t<readingFrame||t-readingFrame>1.6)forgetReadings();
 const fresh=v!==readingSource;
 readingFrame=t;readingSource=v;readingDemo=!!f.demo;
 // Let the whole-face flip take precedence. Already moving digits ease home
 // during the lead-in, without starting another roll behind its mask.
 const blocked=!reduced&&f.a!==f.b&&f.u<(f.a==='both' ? .70 : .60);
 function take(key,raw,profile,filter=false){
   const x=raw==null||raw==='--'?null:Number(raw);
   if(!finite(x)){readings.delete(key);return}
   let s=readings.get(key);
   const [interval,travel,band]=profile;
   if(!s){
     readings.set(key,{from:x,to:x,at:t,beat:t,travel,p:1,history:[x],bias:0,since:t});
     return
   }
   if(fresh){
     const hist=s.history;
     hist.push(x);if(hist.length>3)hist.shift();
     // Only distinct telemetry samples vote. A single excursion must not
     // roll the display up and immediately back on the next packet.
     let target=x;
     if(filter&&hist.length===3){
       const [a,b,c]=hist;
       target=max(min(a,b),min(max(a,b),c));
     }else if(filter&&hist.length===2)target=hist[0];
     const bias=Math.sign(target-s.to);
     if(bias!==s.bias){s.bias=bias;s.since=t}
     s.target=target
   }
   const next=s.target??s.to,delta=abs(next-s.to);
   const cross=profile===cadence.load&&(
     (next>=policy.high&&s.to<policy.high)||(next<=policy.clear&&s.to>=policy.high)||
     (next>=99.5&&s.to<99.5));
   // Rate-limit noisy channels, but surface sustained pressure promptly.
   // Coalesce incoming values; do not queue a backlog of old transitions.
   const pulse=t-s.beat>=interval-1e-6;
   if(!blocked&&(pulse||cross)&&t-s.at>=travel+.14){
     s.beat=t;
     if(delta>1e-6&&(cross||delta>=band||t-s.since>=2.1)){
       s.from=s.to;s.to=next;s.at=t;s.bias=0
     }
   }
   s.p=reduced?1:cl((t-s.at)/travel);
   if(s.p>=1)s.from=s.to
 }
 take(0,v.loads[0],cadence.load,true);take(1,v.loads[1],cadence.load,true);
 take(2,v.loads[2],cadence.memory);take(4,v.loads[4],cadence.memory);
 // @flight
 take('server',v.server,[.65,.24,.12]);
 const server=readings.get('server');
 if(server&&((server.to<=15)!==(v.server<=15)||v.server>=17&&server.to<17)){
   server.to=server.from=server.target=v.server;server.p=1;server.at=server.beat=t
 }
 // @endflight
 take(3,v.fps,cadence.fps);take('ms',v.ms,cadence.frameTime);take('low',v.low,cadence.fps);
 take('gb',v.gb,cadence.memory);take('vr',v.vr,cadence.memory);take('free',v.free,cadence.memory);
 for(let i=0;i<2;i++){
   take('freq'+i,v.freq[i],cadence.frequency,true);
   take('watts'+i,v.power[i],cadence.watts,true);
   take('temp'+i,v.temp[i],cadence.thermal,true)
 }
}
function faces(key,precision=0){
 const s=readings.get(key);
 if(!s)return {a:'--',b:'--',p:1,dir:1};
 const format=x=>precision===-1?(x>=99.5?'100':x.toFixed(1)):x.toFixed(precision);
 const b=format(s.to),a=s.p===1?b:format(s.from);
 return {a,b,p:a===b?1:s.p,dir:s.to>=s.from?1:-1}
}
// A single masked pitch, even across a large jump. The least significant
// column leads by a few milliseconds. Unchanged columns never lose opacity.
function column(prev,next,p,dir,i,x,y,height,width,paint){
 const u=smo(p,.045*i,.90+.045*i);
 if(prev===next||u===0||u===1){
   const glyph=u===0?prev:next;
   if(glyph)paint(glyph,0);
   return
 }
 const travel=height*1.13*dir;
 clip(x-height*.06,y-height*.036,width+height*.12,height*1.072,()=>{
   if(prev)isolate(1-u*u*u,()=>paint(prev,-u*travel));
   if(next)isolate(1-(1-u)**3,()=>paint(next,(1-u)*travel));
 })
}
// Anchor the unit independently of the roll. A leading digit can enter or
// leave without changing alignment. At 100% the radix closes in place.
function reading(key,x,y,h,align,stroke,gap,precision=0){
 const {a,b,p,dir}=faces(key,precision);
 if(p===1)return nums(b,x,y,h,INK,align,stroke,gap);
 // Left-justified integers keep their columns fixed as a new position opens.
 // The unit clears the incoming column first and follows the outgoing one.
 const resize=align==='left'&&a.length!==b.length&&!precision;
 const z=!resize?smoother(p):a.length<b.length?smo(p,0,.58):smo(p,.42,1);
 const wa=numw(a,h,gap),wb=numw(b,h,gap),width=mix(wa,wb,z);
 const right=x+(align==='right'?0:width);
 const step=(66+gap)*h/100;
 const A=a.replace('.',''),B=b.replace('.',''),n=max(A.length,B.length);
 const fa=a.includes('.')?a.length-a.indexOf('.')-1:0;
 const fb=b.includes('.')?b.length-b.indexOf('.')-1:0;
 const radix=fa||fb,amount=mix(fa?1:0,fb?1:0,z);
 if(resize){
   for(let i=0;i<n;i++){
     const px=x+i*step,edge=i>=min(a.length,b.length);
     const u=!edge?p:a.length<b.length?norm(p,.36,1):norm(p,0,.64);
     column(a[i],b[i],u,dir,edge?0:min(n-i-1,2),px,y,h,step,(k,dy)=>dig(k,px,y+dy,h,INK,stroke))
   }
   return width
 }
 const crop=align==='left'&&A.length!==B.length;
 if(crop){ctx.save();ctx.beginPath();ctx.rect(x-h*.04,y-h*.06,width+h*.08,h*1.12);ctx.clip()}
 let cursor=right;
 for(let i=0;i<n;i++){
   if(i===radix&&radix){
     const extra=(14+gap)*h/100;
     if(amount>.50)isolate(soft(amount,.50,1),()=>dig('.',cursor-extra*(.5+.5*amount),y,h,INK,stroke));
     cursor-=extra*amount
   }
   cursor-=step;
   const px=cursor+gap*h/100;
   column(A.at(-1-i),B.at(-1-i),p,dir,min(i,2),px,y,h,step,
     (k,dy)=>dig(k,px,y+dy,h,INK,stroke))
 }
 if(crop)ctx.restore();
 return width
}
// Small Barlow figures use fixed cells. Units and labels remain on the baseline.
function detail(key,x,y,px,unit,precision=0,prefix=''){
 const {a,b,p,dir}=faces(key,precision);
 const cell=px*.55,h=px*.72;
 ctx.save();
 ctx.font='500 '+px+'px B, "Microsoft YaHei UI", sans-serif';
 ctx.textBaseline='alphabetic';ctx.textAlign='right';ctx.letterSpacing='.1px';ctx.fillStyle=METAL;
 if(unit){ctx.fillText(unit,x,y);x-=ctx.measureText(unit).width+px*.20}
 if(prefix)ctx.fillText(prefix,x-3*cell-10,y);
 ctx.textAlign='center';
 for(let i=0;i<max(a.length,b.length);i++){
   const prev=a.at(-1-i),next=b.at(-1-i),w=(next||prev)==='.'?px*.25:cell;
   x-=w;
   column(prev,next,p,dir,min(i,2),x,y-h,h,w,(k,dy)=>ctx.fillText(k,x+w*.5,y+dy))
 }
 ctx.restore()
}

const dialState={time:0};
const COUNT=96;const mp=(x,y,a,r)=>[x+sin(a)*r,y-cos(a)*r];
;
function segment(a,b,tint,width=2,opacity=1){
 return {point:k=>[mix(a[0],b[0],k),mix(a[1],b[1],k)],tint,width,opacity,n:1}
}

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
   const z=mod(dialState.time,60),phi=z*TAU/60,dist=mod(phi-a,TAU),active=(1-soft(dist,.04,1.2));
   const h=sin(a*3-t*.91),index=expBell(ang(a,phi),.22);
   const radius=149+index*7;
   const b=.44+.12*cos(a*3.0+t*.82);
   const col=color(i%8===0?INK:color(themeColor('#515A5D','#9EA9B3'),METAL,.6+.4*h),SIGNAL,active);
   return segment(mp(746,268,a-b,radius*(.60-.08*h)),mp(746,268,a,radius-(i%8?6:0)),col,i%8?2.5:3.5,Meridian.secondsClearance(a,dialState.blade))
 }

}
const expBell=bell;
function secondsReadout(time,offset=0){
 const sec=mod(time,60),n=floor(sec);
 roll(pad(mod(n-1,60)),pad(n),quiet?1:(sec-n)/.235,746-numw('00',47,10)/2,244.5-offset,47,INK,10.4,10)
}
'use strict';
const S={key:'clock',v:{model:{}},at:0};
const {hypot,exp}=Math;
const harmon=(t,f,ph=0)=>sin(t*f*TAU+ph);
const blend=(a,b,k)=>[mix(a[0],b[0],k),mix(a[1],b[1],k)];
const PT=(x,y)=>[x,y];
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
const roundTime=t=>floor(t+1e-5);
function ramp(u,a=.298,b=.31){
  // Integral of smooth acceleration and deceleration. Velocity never vanishes within the interval.
  const h=q=>q*q*q*(1-q*.5),area=1-.5*(a+b);
  if(u<=0||u>=1)return cl(u);
  if(u<a)return a*h(u/a)/area;
  if(u>1-b)return 1-b*h((1-u)/b)/area;
  return (u-.5*a)/area
}
const BW=1120,BH=630, TX=155,AX=TX+713,AY=260, LEFT=55,RIGHT=1065;
const END=Infinity;
const X=520,Y=194,GW=386,HZ=341,RX=X+GW;
const nameOf=['CPU','GPU','MEMORY','FRAME RATE','VRAM'];
const states={stand:'STANDBY',game:'PERFORMANCE',cpu:'CPU LOAD',gpu:'GPU LOAD',both:'COMBINED LOAD',ram:'MEMORY IN USE'};
const decks={stand:[0,1,2],game:[0,1,2],cpu:[3,1,2],both:[3,4,2],gpu:[3,0,2],ram:[3,0,1]};
const policy=Object.freeze({high:94,clear:85,enter:48,reset:180,hold:180,group:13,minRead:47});
const tipTypes=['cpu','gpu','ram'];
const entrance={cpu:104,gpu:106,both:105,ram:110},departure={cpu:94,gpu:94,both:103,ram:97};
function director(){
 let rows=tipTypes.map(()=>({active:false,over:0,under:0,cue:null})),page="game",ready=0,deadline=0,previous=null,quietUntil=0;
 const eligible=i=>rows[i].cue!=null && rows[i].active;
 function change(key,n){
   let prev=page,span=key==='game'?departure[prev]:entrance[key];
   if(key==='both'&&page==='game')span=144;page=key;ready=n+span;
   deadline=ready+policy.hold;
   if(key==='game')quietUntil=ready+32;
   return {key,frame:n,t:n/60,duration:span/60,until:deadline/60}
 }
 function tick(n,values,show=true){
  rows.forEach((r,i)=>{
   const v=values[i];
   if(!Number.isFinite(v)){r.over=r.under=0;r.cue=null;return}
   if(r.active){
     r.under=v<=policy.clear?r.under+1:0;
     if(r.under===policy.reset){r.active=false;r.over=r.under=0;r.cue=null}
     if(r.cue!==null && v<policy.clear)r.cue=null;
   }else{
     r.over=v>=policy.high?r.over+1:0;
     if(r.over===policy.enter){r.active=true;r.over=0;r.under=0;r.cue=n}
   }
  });
  if(!show){page="game";ready=n;deadline=0;quietUntil=n;rows.forEach(r=>{r.cue=null;r.active=false;r.over=r.under=0});return null}
  if(n<ready)return null;
  if(page!=='game'){
    const other=page==='cpu'?1:page==='gpu'?0:null;
    if(other!=null&&eligible(other)&&values[1-other]>=policy.high&&values[other]>=policy.high){
     rows[other].cue=null;
     return change('both',n);
    }
    if(n>=deadline)return change("game",n);
    return null
  }
  if(n<quietUntil)return null;
  const cpu=eligible(0),gpu=eligible(1);
  if((cpu&&gpu)||((cpu||gpu)&&rows[0].active&&rows[1].active&&values[0]>=94&&values[1]>=94)){
    rows[0].cue=rows[1].cue=null;
    return change('both',n)
  }
  const pick=[0,1,2].filter(eligible).sort((a,b)=>rows[a].cue-rows[b].cue)[0];
  if(pick!=null){
   const near=pick<2&&rows[1-pick].over>=policy.enter-policy.group;
   if(near&&n-rows[pick].cue<policy.group)return null;
   rows[pick].cue=null;return change(tipTypes[pick],n)
  }
  return null
 }
 return {tick,rows,get page(){return page}}
}
function standby(){
 dialState.blade=Meridian.clockBlade(dialState.time,dialState.animationTime);
 for(let i=0;i<COUNT;i++)paintLine(form(S,dialState.animationTime,i));
 secondsReadout(dialState.time);
 Meridian.secondsTrail(ctx,dialState.blade,SIGNAL);
 dot(...dialState.blade.head,7,SIGNAL)
}


// R7 live transport. Sample time is the receiving display's monotonic clock.
// Keep a bounded history and expire all sensor fields after a source stall.
const liveDemo=window.meridianSystemReel?.({director,cl,mix,smo,bell,ramp,norm,mod,round,floor,min,max,abs,sin,TAU});
const rows=[];
let rateRevision,validRateSince=-Infinity;
let board='auto',pin=false,active=null,structure=[],current=null,planning=null,latestAt=-1e5,
    lastTick=0,awakeUntil=-1,busySince=null,sourceSeen=-1e5,desiredAt=0,sceneOrigin=0,
    fpsSeen=-1e5,chartType=0,useGraph=false,epoch=0,locked=false,fromAt=0;
const fixed=(n,k=1)=>finite(n)?n.toFixed(k):'--';
const integer=x=>finite(x)?round(x):'--';
const read=(x,limit=1e6)=>finite(x)&&x>=0&&x<=limit?x:null;
function present(s,time){
 const mem=read(s.mem,1),gUse=read(s.gpuMemoryUsedMB),gMax=read(s.gpuMemoryTotalMB);
 const a=[read(s.cpuLoadPct,100),read(s.gpuLoadPct,100),mem==null?null:100*mem,
          read(s.gameFps,9999),gMax&&gUse!==null?min(100,100*gUse/gMax):null];
 const cap=read(s.memTotalGB),used=read(s.memUsedGB);
 const freq=[read(s.cpuMHz,20000),read(s.gpuMHz,20000)].map(x=>x?fixed(x/1000,2):'--');
 const server=read(s.serverFps,9999); // @flight-only
 const v={
 server:server>0?server:null,serverLow:s.serverLow===true, // @flight-only
 u:a.map(integer),loads:a,gb:fixed(used),ramCap:String(integer(cap)),free:fixed(cap&&used!=null?max(0,cap-used):null),
 vr:fixed(gUse!=null?gUse/1024:null),vrCap:String(integer(gMax?gMax/1024:null)),fps:integer(a[3]),
 low:integer(read(s.lowFps,9999)),ms:fixed((s.frameMs>0?read(s.frameMs,2000):null)),freq,
 sensor:['waiting','restarting','timeout','busy','pending','retry1','retry2','stale','failed','missing','denied','ready','shared'].includes(s.sensorState)?s.sensorState:'',
 direct:s.directSensors===true,
 power:[s.cpuPowerW,s.gpuPowerW].map(x=>integer(read(x,5000))),
 temp:[s.cpuTempC,s.gpuTempC].map(x=>integer(read(x,200)))};
 return {time,v,ms:(s.frameMs>0?read(s.frameMs,2000):null),a}
}
const blank=present({},-1000);
function sample(s){
 if(!s)return;
 const time=performance.now()/1000,row=present(s,time);
 if(time-latestAt>3.5)rows.length=0;
 if(rateRevision!==s.rateRevision){
   rateRevision=s.rateRevision;fpsSeen=-1e5;validRateSince=time;
   for(const key of [3,'ms','low','server'])readings.delete(key);
   for(const prior of rows){prior.a[3]=null;prior.ms=null}
 }
 latestAt=time;
 if(row.a[3]>0)fpsSeen=time;
 if(rows.length&&time-rows.at(-1).time<.03)rows.pop();
 rows.push(row);
 while(rows.length>640||rows[0].time<time-27)rows.shift();
}
function series(t,i){
 if(current?.demo)return liveDemo.series(t,i);
 if(!rows.length||t<rows[0].time||t-latestAt>3.5)return 0;
 let m=0,n=rows.length-1;
 while(m<n){const j=(m+n+1)>>1;if(rows[j].time<=t)m=j;else n=j-1}
 const a=rows[m],b=rows[m+1]||a;
 const value=x=>i===5?x.ms:x.a[i];
 const av=value(a),bv=value(b);
 if(av==null&&bv==null)return 0;
 return mix(av??bv,bv??av,cl((t-a.time)/max(.001,b.time-a.time)))
}
function gy(t,u){
 const time=t-4*(1-u);
 if(current?.demo)return cl(HZ-22-(series(time,5)-6.6)*31.65,199,HZ-10);
 if(current?.fallback)return HZ-10-126*cl(series(time,current.chart)/100);
 const ms=series(time,5);
 return HZ-10-125*cl(ms/(ms+11.5));
}
function config(e={}){
 if(['auto','sc','system'].includes(e.suite)&&e.suite!==board){
   board=e.suite; if(board==='sc')active=null
 }
 if(typeof e.pin==='boolean')pin=e.pin;
 if(e.visible===false){handover=null;hiddenClock=null;previousKind='';forgetReadings();active=null;rows.length=0;latestAt=fpsSeen=-1e5}
}
function start(t){
 if(!sharedClock)forgetReadings();
 active={key:'stand',from:'stand',duration:0,t};
 structure=[active];planning=director();lastTick=floor(t*60);awakeUntil=-1;busySince=null;sceneOrigin=t;locked=false;
}
function enter(e,t){
 const from=active.key;
 if(e.key==='both'&&from==='game'){
    e.duration=2.4;
    // The source plot folds into a CPU first, then the die fans out to both bays.
 }
 e.from=from;e.t=t;
 if(e.until)e.until=t+e.duration+3;
 if(e.key==='gpu'||e.key==='both'&&from!=='gpu')epoch=t+e.duration;
 if(e.key==='stand'){planning=director();locked=false}
 if(e.key==='game'&&from==='stand')desiredAt=t;
 active=e;
 if(structure.length>=5)structure.shift();
 structure.push(e)
}
function frame(t){
 if(!active||t-lastTick/60>4||t<lastTick/60-.1)start(t);
 const row=t-latestAt<3.5?(rows.at(-1)||blank):blank;
 const v=row.v,loads=row.a;
 const pressure=loads.some((x,i)=>i<3&&x>=policy.high);
 const recentFPS=t-fpsSeen<2.1;
 const loadOnly=loads[1]>=55||pressure;
 if(loadOnly){busySince??=t}else busySince=null;
 const need=pin||recentFPS||(busySince!==null&&t-busySince>=(pressure?.18:1.35));
 if(need)awakeUntil=t+6;
 const n=floor(t*60);
 for(let j=lastTick+1;j<=n;j++){
    const at=j/60,ready=at>=active.t+active.duration;
    const key=active.key;
    if(key==='stand'){
      if(ready&&need&&t-sceneOrigin>.22)enter({key:'game',duration:1.92},at);
      continue
    }
    if(key==='game'&&ready&&at>awakeUntil&&!need){enter({key:'stand',duration:1.75},at);continue}
    if(key==='game'&&active.from==='stand'&&!ready)continue;
    
    
    const e=planning.tick(j,loads,true);
    if(e){
       if(e.key==='both'&&key==='game')e.duration=2.4;
       enter(e,at)
    }
 }
 lastTick=n;
 const e=active,a=e.from,b=e.key,u=e.duration?cl((t-e.t)/e.duration):1;
 const back=b==='stand'&&a==='game',sleep=a==='stand'||b==='stand';
 const p=sleep?(back?1-u:(a===b?0:u)):1;
 const now=new Date(),world=now.getHours()*3600+now.getMinutes()*60+now.getSeconds()+now.getMilliseconds()/1000;
 const sec=mod(world,60),day='SUN MON TUE WED THU FRI SAT'.split(' ')[now.getDay()];
 const mon='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[now.getMonth()];
 const stamp=day+'   /   '+pad(now.getDate())+' '+mon;
 // Unwrap the dial time across a minute boundary, including for a reverse transition.
 const edge=back?e.t+e.duration:e.t;
 const dialSec=mod(sec-(t-edge),60)-60+(t-edge);
 const fallback=!(loads[3]>0);
 if(t-latestAt>.86){v.server=null;v.serverLow=false} // @flight-only
 const chart=loads[1]!=null&&loads[1]>=(loads[0]??0)?1:loads[0]!=null?0:2;
 if(!fallback||current?.demo||current?.fallback!==fallback||chartType===undefined||loads[chartType]==null||b==='stand'||loads[chart]>loads[chartType]+20)chartType=chart;
 return {a,b,u,mode:u>=1?b:a,t,sec,world,stamp,wall:t,back,sleep,p,v,d:{loads:loads.map(n=>n??0)},e,epoch,
      fallback,chart:chartType,dialSec}
}
let origin=null,passAt=-1,previousKind='',handover=null;
DisplayTheme.watch(()=>{handover=null;previousKind=''})
function select(ms,scene,showcase,study,age,urgent=false){
 const t=ms/1000;
 if(showcase&&study&&liveDemo&&age>=0){
   structure=liveDemo.events;
   current=liveDemo.pose(age,'a');
   return current
 }
 if(showcase||board==='sc'||(!pin&&board!=='system'&&scene!=='clock')){
   active=null;current=null;return null
 }
 current=frame(t);return current
}
function nameOfPose(f){return f.b==='stand'?'clock':f.b==='game'?'performance':f.b==='both'?'combined':f.b}
function animate(f){
 if(!f)return false;
 if(f.u<1||f.b!=='stand')return true;
 // Spend extra frames only while a load drum is actually moving.
 for(let i=0;i<3;i++)if(readings.get(i)?.p<1)return true;
 return false
}
function preview(override){
 if(!window.meridianSystemReel)return '';
 return ['full','system'].includes(override)?override:''
}
function timeline(ms,base,kind){
 if(!kind)return {study:false,age:0,base};
 const time=max(0,(ms-base)/1000);
 let span=41;
 if(kind!=='system')span+=DURATION; // @flight-only
 const elapsed=time%span;
 return {age:elapsed,study:elapsed<41,base:ms-max(0,elapsed-41)*1000}
}

// Progress is distance along the route of the seconds marker.
// At the apex the clock circle meets a cubic with matching tangent and curvature.
function geometry(f){
 const {t,p,sec,wall}=f;
 const k=ramp(p,.27,.304);
 const d=mix(168*TAU*(f.dialSec??(sec-60))/60,300,k);
 const q=norm(d,-29,29),z=(d>29?d:58*q*q*q*(1-.5*q))/300;
 const h=ease(z);
 const cx=mix(746,713,h), B=mix(417,HZ,h);
 const px=u=>746+300*(1-u)**2*u+160*ease(u);
 const py=u=>100+267.858*(1-u)*u*u+186*u*u*u;
 const h0=cl(d/300);
 const w=px(z)-cx-19*sin(1.79*z)*(1-h);
 const lift=smo(z,.52,.964);
 const sag=max(0,B-py(z)-mix(19,HZ-286,lift));
 const beta=2*Math.atan2(sag,w);
 const phi=d<0?d/168:PI-beta;
 const r=(w*w+sag*sag)/max(2*sag,1e-7);
 const curve=(u)=>{
  const a=beta*(2*u-1);
  if(sag<.000001)return [cx+w*(2*u-1),B];
  return [cx+sin(a)*r,B-r*2*sin(.5*a)**2]
 };
 // Ease graph sampling into live playback without introducing a temporal jump.
 const sample=(u)=>gy(t,u);
 const signal=u=>smo(z,.729+(1-u)*.05,.975+(1-u)*.025);
 const line=(u)=>mix(286,sample(u),signal(u));
 const head=d<0?mp(746,268,d/168,168):[px(h0),py(h0)+line(1)-286];
 const damp=smo(z,.012,.578),into=smo(z,.43,.861);
 const end=curve(1), endDepth=HZ-line(1);
 const off=[head[0]-end[0]+sin(beta)*endDepth,head[1]-end[1]+cos(beta)*endDepth];
 const follow=u=>{
   const v=cl((1-u)/.414);
   return (1-v)**2.35
 };
 // A shared contour binds the graduations to the trace as the mouth of the dial opens.
 const contour=(u,eps=0)=>{
   const a=curve(u),theta=(2*u-1)*beta;
   const d=HZ-line(u)-eps;
   const wf=follow(u);
   return [a[0]-sin(theta)*d+off[0]*wf,a[1]-cos(theta)*d+off[1]*wf]
 };
 const guide=smo(z,.32,.598);
 const blade=i=>{
  const u=1-i/95;
  const at=mix(1-i/96,u,smo(z,0,.41));
  const theta=beta*(2*at-1);
  const a=PI-theta;
  const [x,y]=curve(at);
  const wiggle=sin(a*3-wall*.91);
  const hi=bell(ang(a,phi),.22);
  const radius=149+7*hi*(1-damp);
  const tilt=(.44+.12*cos(a*3+wall*.82))*(1-damp);
  const long=i%8===0;
  const trim=(long?0:6)*(1-damp);
  const r0=radius-149-trim;
  const innerR=radius*(.60-.08*wiggle);
  const depth=mix(149-innerR,HZ-line(u)-3,into);
  const A=[x+r0*sin(theta),y+r0*cos(theta)];
  const I0=[x-depth*sin(theta)+innerR*(sin(theta+tilt)-sin(theta)),y-depth*cos(theta)+innerR*(cos(theta+tilt)-cos(theta))];
  const trail=(1-smo(z,.58,.85))*(1-soft(1-u,0,.32));
  const I=guide<=0?I0:blend(I0,contour(u-.052*trail,3.12),guide*(1-smo(1-u,.25,.59)));
  const delta=ang(phi,a);
  const active=mix(1-soft(mod(phi-a,TAU),.04,1.2),
      soft(delta,-.09,.018)*(1-soft(delta,.04,1.2)),smo(p,0,.163));
  const hot=1-soft(abs(ang(a,phi)),.06,1.1);
  const white=long?INK:color(themeColor('#515A5D','#9EA9B3'),METAL,.6+.4*wiggle);
  let tint=color(white,SIGNAL,mix(active,hot,smo(p,.16,.357)));
  tint=color(tint,color('#30373C','#825039',.24+.24*u),smo(z,.501,.961));
  return {A,I,color:tint,w:mix(long?3.5:2.5,1.75,smo(z,.16,.863))}
 };
 return {p,z,k,phi,beta,head,blade,line,sample,curve,contour};
}
function unwind(f){
 const {t,p}=f;
 const g=geometry(f);
 const {head,z,blade}=g;
 const fill=smo(z,.823,1);
 const show=smo(z,.481,.709);
 const path=[];
 const trail=smo(p,.044,.254)*(1-smo(z,0,.215));
 if(trail>.0001){
   const a=Math.atan2(head[0]-746,268-head[1]);
   const span=.61*trail;
   const e=mp(746,268,a-span,168);
   const ink=fade(...e,...head,[[0,SIGNAL+'00'],[.48,SIGNAL+'57'],[1,SIGNAL+'EA']]);
   isolate(trail,()=>arc(746,268,168,a-span-PI/2,a-PI/2,ink,1.91,'round'));
 }
 if(show>.00001){
   const span=ramp(norm(z,.47,.96),.23,.29);
   const n=Math.ceil(380*span);
   const len=max(n,1);
   for(let j=len;j>=0;j--)path.push(g.contour(1-span*j/len))
 }
 if(fill>0&&path.length){
    isolate(fill,()=>chain([...path,[RX,HZ],[X,HZ]],null,0,fade(0,Y,0,HZ,[[0,'#FF612D6B'],[1,'#FF612D05']])));
 }
 const strength=1-smo(p,.01,.16);
 const needle=strength>.001?Meridian.secondsBlade(746,268,head,f.wall):null;
 for(let i=95;i>=0;i--){
   const l=blade(i);
   const alpha=needle?mix(1,Meridian.secondsClearance(i*TAU/96,needle),strength):1;
   if(alpha===1)ln(...l.I,...l.A,l.color,l.w);
   else isolate(alpha,()=>ln(...l.I,...l.A,l.color,l.w));
 }
 if(path.length>1)isolate(show,()=>chain(path,SIGNAL,2.5));
 if(needle)Meridian.secondsTrail(ctx,needle,SIGNAL,strength);
 dot(...head,7,SIGNAL);
}

function chartScale(f,factor=1){
 const {p}=f;
 const u=smo(p,.687,.912);
 isolate(u,()=>{
  const x2=X+GW;
  for(let i=0;i<=4;i++){
   const y=Y+(HZ-Y)*i/4;
   ctx.setLineDash(i%4?[3,7]:[]);ln(X,y,x2,y,HAIR,1.25);ctx.setLineDash([]);
   ln(X-1,y,X+5,y,MID,1.45);ln(x2-4,y,x2+1,y,MID,1.45)
  }
  for(let i=0;i<=40;i++){
   const x=X+i*GW/40;
   ln(x,HZ+1,x,HZ+1+u*(i%10===0?10:i%5===0?6:3),i%10===0?METAL:MID,1.23)
  }
 });
 const z=smo(p,.709,.891);
 isolate(z,()=>{
   const delta=10*(1-z);
   ctx.save();ctx.translate(X,0);ctx.scale(1/factor,1);ctx.translate(-X,0);
   type(f.fallback?nameOf[f.chart]+' LOAD':'GAME FRAME',X,160-delta,22,METAL,'left',2.2,600,'B',190);
   type('−4 s',X,384+delta,21,DIM,'left',.7);ctx.restore();
   if(!f.fallback){
     ctx.save();ctx.translate(X+GW/2,0);ctx.scale(1/factor,1);
     type('60 FPS REF   /   16.7 ms',0,384+delta,17,DIM,'center',.55,500,'B',174);
     ctx.restore()
   }
   ctx.save();ctx.translate(RX,0);ctx.scale(1/factor,1);ctx.translate(-RX,0);
   reading(f.fallback?f.chart:'ms',RX-46,126-delta,34,'right',10.6,9.5,f.fallback?0:1);
   type(f.fallback?'%':'ms',RX,160-delta,24,METAL,'right',.5);
   label('NOW',RX,384+delta,DIM,'right',20,1.4);ctx.restore()
 })
}
function standbyGraphic(f){
 shift(TX,0,()=>{
   const factor=1+extraChart*1.5/GW;
   ctx.save();ctx.translate(X,0);ctx.scale(factor,1);ctx.translate(-X,0);
   chartScale(f,factor);
   if(f.p===0)standby();
   else{
    const a=smo(f.p,.213,.402);
    isolate(1-a,()=>secondsReadout(f.sec,8*a));
    if(!f.demo&&f.p>=1&&!f.fallback){
      if(f.v.ms!=='--'&&rows.length){
        // Do not fill the left side of a 4 s trace with the previous source.
        let i=rows.length-1;
        while(i>0&&rows[i-1].ms>0&&rows[i-1].time>=validRateSince&&f.t-rows[i].time<=4)i--;
        const start=cl(1-(f.t-rows[i].time)/4);
        clip(X+GW*start-7,170,GW*(1-start)+14,190,()=>unwind(f))
      }
    }else unwind(f)
   }
   ctx.restore()
 })
}
// One strip, sampled at the same 96 positions for the chart and both rotating assemblies.
const gx=u=>TX+X+GW*u;
const lineInk=u=>color('#30373C','#825039',.24+.24*u);
const sat=(x,a,b)=>ramp(norm(x,a,b),.40,.46);
const fadeUp=(f,x)=>{const v=1-smo(x,.01,f.a==="both"?.121:.285);if(v>.001)isolate(v,()=>shift(TX,0,()=>chartScale({...f,p:1})))};
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const scaleP=(p,r)=>[p[0]*r,p[1]*r];
const forward=(p,q,n)=>[p[0]+(q[0]-p[0])*n,p[1]+(q[1]-p[1])*n];
const rad=(pt,a,l)=>[pt[0]+sin(a)*l,pt[1]-cos(a)*l];
function turnVec(p,a){const x=cos(a),y=sin(a);return [p[0]*x-p[1]*y,p[1]*x+p[0]*y]}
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
// Bend the full contour without shrinking its projections through a point.
// The orange leading edge migrates from the last frame sample to the gauge marker.
function bendChart(f,h,cpu=false){
 const u=sat(h,.012,.545);
 const b=max(.000001,PI*u),tilt=(cpu?-1:1)*PI/2*smo(h,.206,.566);
 const sigma=sin(PI*u);
 const extent=mix(GW*.5,cpu?167:162,u)-sigma*19;
 const R=extent/max(.0000001,sin(min(PI*.5,b)));
 const g=mix(1,cpu?.58:1,smo(h,.112,.54));
 const C=[mix(TX+X+GW/2,cpu?CX:FX,u),mix(HZ,cpu?CY+27:FY,smo(h,.017,.34))-15.5*sin(PI*smo(h,.15,.52))+g*R*.5*(1+cos(b))];
 const down=mix(1,0,smo(h,.02,.32));
 const path=(j,part=0,edge=false)=>{
   const m=j/95,q=m*(1-u/96),a=(2*q-1)*b,at=tilt;
   const D=HZ-gy(f.t,m);
   const long=(round(j)%8===0);
   const depth=mix(D,54+12*cos(q*TAU*3-.56*f.t),smo(h,0,.36));
   const d=(edge?0:3)*down+part*(depth-3*down);
   const twist=(.34+.16*sin(q*TAU*3+f.t))*min(1,165/R)*(cpu?-1:1)*part*sin(PI*smo(h,.001,.94));
   const wave=8.4*sin(q*TAU*2.0-6*u)*sin(u*PI);
   const pr=R+wave-d+D*down;
   const e=plus(C,[sin(a+twist)*pr,-cos(a+twist)*pr*g]);
   const pivot=[C[0],mix(HZ,cpu?CY+27:FY,smo(h,.017,.34))-15.5*sin(PI*smo(h,.15,.52))];
   const shifted=plus(pivot,turnVec(sub(e,pivot),at*(1-(cpu?.66:0)*u)));
   return shifted
 };
 return path
}
function chartWrap(f,h,path,metal,light){
 if(h<.34){
  fadeUp(f,h);
  const head=Array.from({length:286},(_,i)=>path(i/3,0,true));
  const base=Array.from({length:96},(_,i)=>path(i,1));
  plotLayer(head,base,1-smo(h,.108,.333));
 }
 if(h<.545){
  const a=smo(h,.106,.317)*(1-smo(h,.36,.545));
  if(a>0)isolate(a,()=>{
   const rim=Array.from({length:96},(_,i)=>path(i,0,true));
   chain(rim,'#C3CBCD',1.4);
   let n=abs(1-smo(h,.159,.52));
   if(n>.012)chain(rim.slice(95-floor(94*n)),SIGNAL,2.6);
  })
 }
}
function keepGraph(f){standbyGraphic({...f,p:1})}
function rightInstrument(f){
 const {a,b,u}=f;
 if(f.sleep){
   if(!dock){standbyGraphic(f);return}
   const g=smo(f.p,.045,.82),k=mix(dock.scale,1,g);
   // Transform the complete dial, including its moving orange endpoint.
   warp(mix(dock.cx,901,g)-901*k,mix(dock.cy,268,g)-268*k,k,()=>standbyGraphic(f));
   return
 }
 const key=b==='game'?a:b,k=b==='game'?1-u:u;
 if(k<=0){keepGraph(f);return}
 if(key==='gpu')arrayFilm(f,k,'solo');
 else if(key==='cpu')dieFilm(f,k);
 else if(key==='ram')ramFilm(f,k);
 else keepGraph(f)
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
function cpuArt(f,cx,cy,sc,progress=1,compact=0,drawPins=true,lens=null,layer=null){
 if(progress<.0001||sc<.01){if(layer)warp(cx,cy,sc,layer);return}
 const t=f.t,P=lens||chipCamera(t),load=f.d.loads[0]/100;
 const spread=smo(progress,0,.63),peel=smo(progress,.27,.97),a=t-23.63333;
 warp(cx,cy,sc,()=>{
  if(drawPins)for(let i=0;i<96;i++){
    const q=pins(P,i);
    seg(q[0],q[1],color('#657176',INK,.29+.26*cos(i*.57+t*1.3)),3.3)
  }
  isolate(spread,()=>{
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
   isolate(zj*cl(run*3.14),()=>{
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
    if(core){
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
    }
   });
  }
 });
}
function ramCamera(t){return camera(deg(36+3.6*sin((t-25)*.6)),.434+.014*sin(t*.65))}
function memoryArt(f,cx,cy,sc,progress=1){
 if(progress<=.0001)return;
 const {t}=f,P=ramCamera(t);
 const total=16,covered=total*f.d.loads[2]/100;
 const rise=smo(progress,.04,.97),step=mix(1.6,10.8,rise);
 warp(cx,cy,sc,()=>{
  const px=119,py=95;
  const base=-(total-1)*step/2;
  // An edge-lit 64 GB stack. Each physical plane spans 4 GB.
  isolate(smo(progress,.02,.36),()=>{
    slab(P,0,0,base-5,px+7,6,'#171D20','#394144','#232C31','#8A9699',1.46,py+7);
  })
  for(let i=0;i<total;i++){
   const k=cl(covered-i),z=base+i*step;
   const arrive=smo(progress,.04+i*.021,.56+i*.026);
   if(arrive<=0)continue;
   const scan=bell(i-(6.25+7*sin(.47*(t-25))),3);
   const L=color('#455359','#88979A',.57*scan);
   const R=color('#313C40','#657278',.65*scan);
   const distance=cl(1-abs(covered-i-1)/2.45);
   const m=cl(distance*distance+.14*scan);
   const off=(1-arrive)*9*(i-7.5);
   const X=off,Y=-off*.36;
   const Z=z-13*(1-arrive);
   isolate(soft(arrive,0,.57),()=>{
    const body=slab(P,X,Y,Z,px,min(6.45,.70*step),'#101518',color('#252D31',L,k),color('#131A1E',R,k),color('#394347','#B3C0C1',k*.81),1.16,py);
    let a=body[3],b=body[2],e=body[1];
    const runColor=color('#C6D1CF',SIGNAL,m);
    if(k>0){
      let u=k*2;
      seg(a,blend(a,b,min(1,u)),runColor,1.32+.68*m);
      if(u>=1)seg(b,blend(b,e,u-1),color('#738085',SIGNAL,m),1.34+.5*m);
    }
    if(i%4===3){
      seg(P(X-px,Y+py,Z-2),P(X-px+16,Y+py,Z-2),SIGNAL,3.4)
    }
    for(let j=0;j<9;j++){
       const x=X-px+19+j*4;
       seg(P(x,Y+py,Z-1.2),P(x,Y+py,Z-min(5,step*.64)),i%4===3?'#EBAA84':'#798589',1)
    }
    if(i===15){
      const lev=k;
      poly(corners(P,X,Y,Z+.3,px-6,py-6),'#151C1E','#798488',1.45);
      for(let j=0;j<16;j++){
       const sig=cl(lev*16-j);
       let x=X-px+19+j*13.37;
       for(let u=0;u<6;u++){
         const y=Y-py+26+u*27.65;
         const b=cl((sig*6-u)*1.8);
         const tone=color('#353F43','#627074',.37+.20*cos(t*1.9-u*.62-j*.34));
         const lit=color('#9D3B1D','#FF753F',.62+.34*cos(j*.53+t));
         poly(corners(P,x,y,Z+.8,5.20,11.9),color(tone,lit,b));
       }
      }
      poly(corners(P,X,Y,Z+1,px,py),null,'#DFE5E3',1.84);
    }
   });
  }
  // The illuminated edge is always tied to the measured fill level.
  const k=smo(progress,.692,.963);
  isolate(k,()=>{
    const z=base+(covered-1)*step;
    const p=corners(P,0,0,z,px+1,py+1);
    chain([p[3],p[2],p[1]],'#9B381C',6);
    chain([p[3],p[2],p[1]],SIGNAL,3.6);
    dot(...p[2],4.6,PEARL)
  });
 })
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
function readout(m){
 if(m.dual)return;
 const {k,w,P,f}=m;
 const vs=smo(k,.615,.966)*(morphGPU<0?1:1-smo(morphGPU,0,.24));if(vs<=.0001)return;
 const a=P(-101,87,-47);
 const y=330;
 const ds=filletRoute([a,[a[0],y-17],[a[0]+17,y],[1064,y]],7);
 const strip=Array.from({length:50},(_,i)=>ds.point(i/49*vs));
 isolate(smo(vs,.016,.51),()=>{
    chain(strip,'#67757B',1.62);dot(...strip.at(-1),2.9,SIGNAL)
 });
 isolate(smo(vs,.221,.97),()=>shift(0,11*(1-vs),()=>{
    label('VRAM',894,380,METAL,'left',20.8,1.65);
    reading('vr',1030,353,27,'right',10.45,8.66,1);
    type('GB',1066,380,19.7,METAL,'right',0.2)
 }))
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
 if(!m.split&&k<=.0001){keepGraph(f);return}
 if(!m.split&&k<.32)fadeUp(f,k);
 frame(m);
 tiles(m);
 if(k<.889)pathways(m);
 readout(m)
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

return film
})();
function arrayFilm(f,k,route){Accelerator(f,k,route)}

// The sixteen sections of the trace are hinged sheets. Local x goes down
// the old graph, local -y goes along it. Unfolding preserves that orientation.
function ramFilm(f,k){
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
   const P=project;
   const ul=P(-L,B),ur=P(-L,-B),ll=P(L,B),lr=P(L,-B);
   const alpha=smo(k,.078+lag,.305+lag);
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
     isolate(smo(k,.418,.796),()=>slab(P,0,0,-7,L+7,6,'#171D20','#394144','#232C31','#8A9699',1.46,B+7))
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
   poses.push({ul,ur,ll,lr,P});
 }
 const top=poses[15];
 const edgeK=smo(k,.609,.924);
 const move=cl(load-1,0,15),lo=floor(move),hi=min(15,lo+1);
 const pick=orig=>blend(poses[lo][orig],poses[hi][orig],move-lo);
 const s=pick('ul'),center=pick('ll'),e=pick('lr');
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
 fadeUp(f,k)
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
    fadeUp(f,k);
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
// Hold the larger die's contact positions while the package travels to the left.
// The outer wires are allowed to keep travelling; they become the new rotor.
function chipOutline(f,k){
 const guide=chipCamera(f.t),mid=[CX,CY];
 const kick=smo(k,.017,.425),pull=sin(PI*smo(k,.018,.596));
 const pos=(i,p)=>{
   const q=pins(guide,mod(72+i,96));
   let pt=blend(q[1],q[0],p);
   pt[1]-=27;
   const n=rad([0,0],-PI/2+i*TAU/96-.48*kick*p,158-86*p);
   let z=blend(pt,n,kick);
   z=turnVec(z,-.43*pull*(.45+p));
   return plus([CX+21*kick,CY+27-30*kick],z)
 };
 return pos
}

const CX=853,CY=271,FX=874,FY=268,MX=860,MY=258;
function paired(f,amount,idx,x){
 const title=idx===0?'CPU':'GPU';
 isolate(smo(amount,.31,.89),()=>label(title,x,152+11*(1-amount),METAL,'left',25,2.8));
 bigLoad(f,idx,x-4,mix(142,183,amount),mix(165,89.5,amount),amount);
 stats(f,idx,x,mix(382,370,amount),mix(1,.89,amount))
}
function splitRail(x,h,energy){
 if(h<.001)return;
 const center=254,half=h*137;
 isolate(h,()=>{
    ln(x,center-half,x,center+half,HAIR,1.56);
    if(energy>0){
      const y=center-half;
      isolate(energy,()=>{ln(x,y,x,y+half*.47,fade(x,y,x,y+half*.47,[[0,SIGNAL],[1,SIGNAL+'00']]),2.0);dot(x,y,3.45,SIGNAL)})
    }
 })
}
function dualView(f){
 const {u,a,b}=f;
 if(b==='both'){
   const shiftCpu=smo(u,.044,.674),fold=smo(u,.011,.535);
   if(u>0)arrayFilm(f,u,'split');
   paired(f,fold,0,55);
   const pos=[mix(CX,438,shiftCpu),mix(CY,232,shiftCpu),mix(1,.50,shiftCpu)];
   cpuArt(f,...pos,1,shiftCpu);
   const g=smo(u,.531,.883);
   splitRail(560,smo(u,.297,.713),sin(PI*smo(u,.321,.788))**2);
   if(g>0)isolate(g,()=>clip(583,113,280,292,()=>shift(0,39*(1-g),()=>paired(f,1,1,592))));
   return
 }
 if(u>=1){keepGraph(f);gameLarge(f);gameSub(f);return}
 // The same central divider receives the processor contacts and bends into
 // the x axis of the plot. The two parts have independent return trajectories.
 if(u<.973)returnContacts(f);
 const lift=1-smo(u,.006,.312);
 if(lift>.0001)cpuArt(f,438+37*(1-lift),232,.50-.119*(1-lift),lift,1,false);
 arrayFilm(f,1-u,'merge');
 const left=1-soft(u,.245,.658);
 isolate(1-smo(u,.048,.234),()=>shift(0,11*smo(u,.068,.234),()=>label('CPU',55,152,METAL,'left',25,2.8)));
 flipFace(f,'game','mini',left);
 capChange(1-soft(u,.294,.676),()=>gameSub(f),()=>stats(f,0,55,370,.89),24);
 const side=1-smo(u,.045,.318);
 if(side>.0001)isolate(side,()=>clip(583,113,280,292,()=>shift(0,-37*(1-side),()=>paired(f,1,1,592))));
}
function returnContacts(f){
 const u=f.u;
 const guide=chipCamera(f.t);
 const route=filletRoute([[560,117],[560,414],[1061,414]],58);
 const bend=sat(u,.396,.929);
 const seat=smo(u,.697,.938);
 const along=(v,d)=>{
   const frac=mix(274*v,route.sum-386*(1-v),bend)/route.sum;
   const loc=route.point(frac),vec=sub(route.point(frac+.001),route.point(frac-.001));
   const l=hypot(...vec);
   return [loc[0]+vec[1]*d/l,loc[1]-vec[0]*d/l-73*seat]
 };
 const pts=Array.from({length:97},(_,j)=>along(j/96,0));
 const vanish=1-smo(u,.792,.963),surge=sin(PI*smo(u,.031,.936));
 isolate(vanish,()=>{
   chain(pts,color(HAIR,'#A5B4B8',surge),1.58);
   for(let j=0;j<96;j++){
     const v=floor(j/2)/47,right=j%2,i=right?floor(j/2):95-floor(j/2);
     const pulse=smo(u,.015+.070*(1-v),.338+.103*(1-v));
     const [a,b]=pins(guide,i).map(p=>plus([438,232],scaleP(p,.50)));
     const sign=right?1:-1;
     const start=along(v,0),end=along(v,sign*(i%6===0?13.4:7.1));
     const p=sin(PI*pulse),offset=sign*18*p;
     const extend=plus(blend(a,start,pulse),[offset,-9*p]);
     const tip=plus(blend(b,end,pulse),[-12*p,9*p]);
     const light=bell(v-(1-sat(u,.212,.60)),.226)*surge;
     const tone=color(color(steelPin(f.t,i),i%6===0?INK:'#69767A',pulse),SIGNAL,light);
     seg(extend,tip,tone,mix(1.65,1.49,pulse));
   }
   const z=smo(u,.042,.332);
   isolate(z,()=>trail(pts.slice(54),2.85,SIGNAL,5.1,.99))
 })
}

'use strict';
const shift=(x,y,fn)=>{ctx.save();ctx.translate(x,y);fn();ctx.restore()};
function capChange(k,oldFace,newFace,dy=13){
 if(k<=0){oldFace();return}
 if(k>=1){newFace();return}
 isolate(1-soft(k,.006,.524),()=>shift(0,-dy*soft(k,0,.525),oldFace));
 isolate(soft(k,.45,.962),()=>shift(0,dy*(1-soft(k,.468,1)),newFace))
}
function localTime(f){
 label('LOCAL',RIGHT-110,69,METAL,'right',22,2.1);
 const minute=floor(f.world/60),t=v=>pad(mod(floor(v/60),24))+':'+pad(mod(v,60));
 let text=t(minute);
 roll(t(minute-1),text,mod(f.world,60)/.55,RIGHT-numw(text,27.5,9.7),43.25,27.5,INK,10.2,9.7,SIGNAL)
}
function heading(f,landing){
 const {a,b,p,u,sleep}=f;
 const z=sleep?soft(p,.24,.446):soft(f.titleU??u,.081,.398);
 const mx=71,my=60;
 if(landing){
   const m=ctx.getTransform();
   landing.x=m.e+mx*m.a;landing.y=m.f+my*m.d;landing.scale=m.a
 }
 Meridian.emblem(ctx,mx,my,18,SIGNAL,1,.75*sin(z*PI)**2);
 const title=key=>{
   const text=key==='stand'&&f.clockName?f.clockName:states[key];
   const warn=/PASS|ERROR|FAILED|BRIDGE/.test(text);
   pageTitle(text,106,69,warn?SIGNAL:INK,346)
 };
 clip(97,32,995,54,()=>{
  if(sleep)capChange(z,()=>title('stand'),()=>title('game'));
  else capChange(z,()=>title(a),()=>title(b));
  capChange(soft(p,.089,.337),()=>label(f.stamp,RIGHT,69,INK,'right',25,2.5),()=>localTime(f))
 })
}
const footerW=295,footerGap=(1010-footerW)/2;
function footerInk(f,channel){
 if(channel>2)return DIM;
 const s=readings.get(channel);
 const charge=s?cl((mix(s.from,s.to,smoother(s.p))-86)/8):0;
 return color(DIM,SIGNAL,charge)
}
// Linux has no sensor helper to wait for, so a CPU field without a reading is left out.
const absent=(v,key,i)=>i===0&&v?.direct===true&&v[key][0]==='--';
function sensorBadge(v,x,y){
   if(!v?.sensor)return;
   const issue={waiting:'STARTING',restarting:'RESTARTING',timeout:'NO RESPONSE',busy:'IN USE',pending:'CONNECTING',retry1:'RETRY  01',retry2:'RETRY  02',denied:'PERMISSION',stale:'NO SIGNAL',
     missing:'HELPER MISSING',failed:'UNAVAILABLE'}[v.sensor];
   // Both readings already communicate a healthy connection. Keep errors
   // visible even while a previous power or temperature sample is retained.
   if(!issue&&v.power[0]!=='--'&&v.temp[0]!=='--')return;
   type(issue||'PARTIAL',x,y,17,SIGNAL,'right',1.6,600,'B',191)
}
function footerText(f,index,channel){
 if(f.nativeShelf&&channel===index)return warp(0,-f.nativeShelf,1120/960,()=>clockSlot(index,f.v.ramCap,false,f.v));
 const {v}=f,x=LEFT+index*footerGap;
 let size=channel===3?43:46+room*7.5;
 const y=526-room*18;
 label(nameOf[channel],x,460-room*30,footerInk(f,channel),'left',23+room*3,2.3);
 if(channel===0)sensorBadge(v,x+footerW,460-room*30);
 if(channel===3){
   const w=reading(channel,x,y-size,size,'left',10.7,9);
   type('FPS',x+w+9,y-1,23,SIGNAL)
 }else percentage(channel,x,y-size,size,31+room*4);
 const r=x+footerW;
 if(channel<2){
   if(!absent(v,'power',channel))detail('watts'+channel,r,486-room*25,24+room*4,'W');
   if(!absent(v,'temp',channel))detail('temp'+channel,r,523-room*18,26+room*4,'°C')
 }else if(channel===3){
   detail('ms',r,486-room*25,24+room*4,'ms',1);detail('low',r,523-room*18,22+room*3,'',0,'1% LOW')
 }else {
   detail(channel===2?'gb':'vr',r,486-room*25,24+room*4,'GB',1);
   type('/ '+(channel===2?v.ramCap:v.vrCap)+' GB',r,523-room*18,24+room*4,METAL,'right',.1,500,'B',153)
 }
}
function shortCurve(f,slot,oldKey,newKey,k){
 const x=LEFT+slot*footerGap,y=591,w=footerW;
 const key=oldKey===newKey||k<=0?oldKey:k>=1?newKey:null;
 if(f.shared&&key!=null&&key<3){
   if(f.nativeShelf&&key===slot)return warp(0,-f.nativeShelf,1120/960,()=>history32(key,50+slot*302,600,251,51));
   return history32(key,x,y,w,48,1.1)
 }
 const {t}=f;
 const value=(time,key)=>{
   if(f.shared&&key<3)return hardwareField(key,f.readAt-.45-(t-time)*32/23);
   let v=series(time,key);if(!f.demo&&key===3)return cl(v/180)*100;return key===3?cl((v-52)/99)*100*smo(time,1.62,1.96):v};
 const amount=time=>{
   if(key!=null)return value(time,key);
   const a=value(time,oldKey),b=value(time,newKey);
   return a==null||b==null?null:mix(a,b,k)
 };
 const line=[],N=144;
 ln(x,y,x+w,y,HAIR,1.2);if(!f.demo&&f.v.loads[k<.5?oldKey:newKey]===null)return;
 const heat=ch=>ch<3?smo(f.d.loads[ch],88,95):0;
 const highlight=mix(heat(oldKey),heat(newKey),k);
 for(let j=0;j<=N;j++){
   const u=j/N,when=t-23*(1-u);
   if(!f.demo&&(!rows.length||when<rows[0].time))continue;
   if(!f.demo&&(oldKey===3||newKey===3)&&when<validRateSince)continue;
   const input=amount(when);
   if(input==null)continue;
   const v=cl(input/100);
   const yy=y-48*v,xx=x+w*u;
   if(j%2===0){
     const fill=color(themeColor('#252B2F','#E3E8EE'),themeColor('#707A7E','#9CA6AF'),.25*u+.46*v);
     ln(xx,y,xx,yy,color(fill,SIGNAL,highlight*.37*soft(u,.83,.998)),2.62)
   }
   line.push([xx,yy])
 }
 if(!line.length)return;chain(line,METAL,2.26);
 if(highlight>.01)isolate(highlight,()=>chain(line.slice(-9),SIGNAL,2.4));
 dot(...line.at(-1),4.9+.78*highlight,SIGNAL)
}
function footer(f){
 const {a,b,u}=f;
 for(let j=0;j<3;j++){
    const A=decks[a][j],B=decks[b][j];
    const start=(a==='cpu'&&b==='both')?.39:.318;
    const g=soft(u,start+.028*j,start+.36+.028*j);
    if(A===B)footerText(f,j,A);
    else {
      clip(LEFT+j*footerGap-9,422-30*room,footerW+18,120+30*room,()=>capChange(g,()=>footerText(f,j,A),()=>footerText(f,j,B),27))
    }
    shortCurve(f,j,A,B,g)
 }
}
const largeType={mini:[183,89.5],stand:[185,165],game:[148,156],cpu:[142,165],gpu:[142,165],ram:[142,165]};
function clockLarge(f){
 const base=floor(f.world/60),hm=n=>pad(mod(floor(n/60),24))+':'+pad(mod(n,60));
 const k=dock?.scale||1;
 roll(hm(base-1),hm(base),quiet?1:mod(f.world,60)/.49,dock?.x??50,dock?.y??185,165*k,INK,8.6,9.7,SIGNAL)
}
function gameLarge(f){
 if(!portraitLayout)serverRate(f,false); // @flight-only
 if(f.fallback){bigLoad(f,f.chart,51,140,(f.v.server&&!portraitLayout)?151:165);return}
 const {a,b,p}=faces(3),size=mix(a.length>3?130:156,b.length>3?130:156,smoother(p));
 const w=reading(3,42,304-size,size,'left',8.88,10);
 label('FPS',42+w+22,303,SIGNAL,'left',38,2.2)
}
// @flight
function serverRate(f,compact){
 if(f.previewServer!=null&&f.previewServer<1){
  isolate(f.previewServer,()=>shift(0,9*(1-f.previewServer),()=>paintServer(f,compact)));
 }else paintServer(f,compact)
}
function paintServer(f,compact){
 const val=f.v.server;
 if(!finite(val)||val<=0)return;
 const color=f.v.serverLow?SIGNAL:METAL;
 if(compact){
  type('SERVER FPS',55,420,19,color,'left',1.35,600,'B',132);
  nums(fixed(val),203,398,23,color,'left',10,9);
  if(f.v.serverLow)ln(40,402,40,420,SIGNAL,3.1);
  return
 }
 const x=645,px=val>=1000?28:val>=100?34:40;
 type('SERVER FPS',x,204,19,color,'right',1.4,600,'B',121);
 const amount=faces('server',1);
 const h=min(px,11900/max(1,numw(amount.a,100,9),numw(amount.b,100,9)));
 if(f.v.serverLow){nums(fixed(val),x,268-h,h,SIGNAL,'right',10,9);ln(x-24,286,x,286,SIGNAL,3)}
 else reading('server',x,268-h,h,'right',10,9,1)
}
// @endflight
function gameSub(f){
 if(portraitLayout)serverRate(f,true); // @flight-only
 if(f.fallback){
    label(nameOf[f.chart]+' LOAD',55,384,METAL,'left',23,1.6);
    label('FPS   —',337,384,DIM,'left',22,1.6);return
 }
 label('1% LOW',55,384,METAL,'left',22,1.6);
 const low=faces('low');
 const lowH=max(low.a.length,low.b.length)>3?24:31;
 reading('low',163,384-lowH,lowH,'left',10.8,9.5);
 ln(246,360,246,384,HAIR,1.5);label('VRAM',276,384,METAL,'left',22,1.6);
 const w=reading('vr',366,354,31,'left',10.8,9,1);
 type('GB',366+w+9,384,22,METAL)
}
function bigLoad(f,idx,x=LEFT-4,y=142,h=165,small=0){
 // All load readings share a fixed percent anchor, including 99 ↔ 100.
 // Sampling, thresholds, and GHz/GB precision remain independent of this face.
 const w=numw('000',h,9.75);
 reading(idx,x+w,y,h,'right',8.72,9.75,0);
 type('%',x+w+h*.112,y+h-.01*h,h*.472,SIGNAL,'left',-1,500);
}
function stats(f,idx,x=LEFT,y=382,scale=1){
 const {v}=f;
 warp(x,y,scale,()=>{
   const val=(key,off,unit,h=34,precision=0)=>{
     const w=key==='cap'?nums(v.ramCap,off,-h,h,INK,'left',10,8.75):
       reading(key,off,-h,h,'left',10,8.75,precision);
     type(unit,off+w+8,-1,23,METAL)
   };
   const pipe=x=>ln(x,-28,x,-1,HAIR,1.55);
   if(idx!==2){
     // Close the gap when a field is left out. A complete row keeps its positions.
     let off=0,end=0;
     for(const [field,key,unit,width,precision] of [['freq','freq','GHz',202,2],['temp','temp','°C',153,0],['power','watts','W',0,0]]){
       if(absent(v,field,idx))continue;
       if(off)pipe(end);
       val(key+idx,off,unit,34,precision);end=off+width-32;off+=width
     }
   }else{
     val('gb',0,'GB',v.gb.length>5?26:32,1);type('/',148,-1,27,MID); val('cap',181,'GB',v.ramCap.length>3?24:31);
     pipe(301);label('FREE',334,-1,METAL,'left',21,1.5);
     val('free',412,'GB',31,1)
   }
 })
}
const id=key=>({cpu:0,gpu:1,ram:2})[key];
function mainNumber(f,key){
 if(key==='mini')bigLoad(f,0,51,183,89.5,1);
 else if(key==='stand')clockLarge(f);
 else if(key==='game')gameLarge(f);
 else bigLoad(f,id(key))
}
function mainSub(f,key){
 if(key==='game')gameSub(f);
 else if(key!=='stand')stats(f,id(key))
}
// One masked vertical flip for the entire reading, in the same direction and on the same beat as STANDBY.
function flipFace(f,oldKey,newKey,k){
 if(k<=0){mainNumber(f,oldKey);return}
 if(k>=1){mainNumber(f,newKey);return}
 const [y1,h1]=oldKey==='stand'&&dock?[dock.y,165*dock.scale]:largeType[oldKey],[y2,h2]=largeType[newKey];
 let top=mix(y1,y2,k),height=mix(h1,h2,k);
 let margin=13,slot=height+2*margin;
 clip(30,top-margin,655,slot,()=>{
   isolate(1-soft(k,.28,1)*.88,()=>shift(0,top-y1-(h1+2*margin)*k,()=>mainNumber(f,oldKey)));
   isolate(.12+.88*soft(k,0,.72),()=>shift(0,top-y2+(height+2*margin)*(1-k),()=>mainNumber(f,newKey)));
   let feather=24*sin(k*PI)**.83;
   if(feather>.01){
     let t=top-margin,b=t+slot;
     rect(30,t,655,feather,fade(0,t,0,t+feather,[[0,BG],[1,BG+'00']]));
     rect(30,b-feather,655,feather,fade(0,b-feather,0,b,[[0,BG+'00'],[1,BG]]))
   }
 })
}
function leftReading(f){
 if(f.sleep){
   const {p}=f;
   flipFace(f,'stand','game',soft(p,.24,.446));
   const g=smo(p,.465,.69);
   isolate(g,()=>shift(0,18*(1-g),()=>gameSub(f)))
 }else{
   let a=f.a,b=f.b;
   if(b==='game'){
     flipFace(f,b,a,1-soft(f.u,.132,.528));
     capChange(1-soft(f.u,.25,.637),()=>mainSub(f,b),()=>mainSub(f,a),24);
   }else{
     flipFace(f,a,b,soft(f.u,.132,.528));
     capChange(soft(f.u,.25,.637),()=>mainSub(f,a),()=>mainSub(f,b),24)
   }
 }
}
function middle(f){
 if(f.a==='both'||f.b==='both')dualView(f);
 else {rightInstrument(f);leftReading(f)}
}
function filletRoute(p,radius=16){
 let pts=[p[0]],lens=[0],sum=0;
 function append(v){
   const s=pts.at(-1);
   const len=hypot(s[0]-v[0],s[1]-v[1]);
   if(len<.001)return;pts.push(v);sum+=len;lens.push(sum)
 }
 for(let i=1;i<p.length-1;i++){
    const A=p[i-1],B=p[i],C=p[i+1];
    const len1=hypot(...sub(A,B)),len2=hypot(...sub(C,B));
    const R=min(len1*.49,len2*.49,radius);
    const P=blend(B,A,R/len1),Q=blend(B,C,R/len2);
    append(P);
    for(let j=1;j<=12;j++){
      const a=j/12;append(blend(blend(P,B,a),blend(B,Q,a),a))
    }
 }
 append(p.at(-1));
 return {sum,point:x=>{
   const goal=cl(x)*sum;let lo=1,hi=pts.length-1;
   while(lo<hi){let mid=(lo+hi)>>1;if(lens[mid]<goal)lo=mid+1;else hi=mid}
   return blend(pts[lo-1],pts[lo],norm(goal,lens[lo-1],lens[lo]))
 }}
}
function contact(f,channel,x,phase,reverse,toJoint=false){
 if(phase<=0||phase>=1)return;
 const y=591+footerOffset-48*cl(f.d.loads[channel]/100);
 const edge=[x,y];
 const ledge=(toJoint?409:(channel===0?419:412))+footerOffset*.5;
 const end=toJoint?[560,386]:[TX+RX,gy(f.t,1)];
 const ex=toJoint?560:1084,  sx=x+min(20,(ex-x)*.45>0?(ex-x)*.45:16);
 const guide=(channel===2)?[edge,[1085,y],[1085,end[1]],end]:[edge,[sx,y],[sx,ledge],[ex,ledge],[ex,end[1]],end];
 const route=filletRoute(toJoint?guide.slice(0,-1):guide,22);
 const a=ramp(phase,.28,.27),head=reverse?1-a:a;
 let reach=cl(.27+18/route.sum,.235,.5)*sin(phase*PI)**.65;
 const P=Array.from({length:73},(_,j)=>route.point(head+(reverse?1:-1)*reach*(1-j/72)));
 trail(P,2.72,SIGNAL,4.97,soft(phase,0,.092)*(1-soft(phase,.938,1)));
 const tap=bell(phase-(reverse?.915:.1),.103);
 isolate(tap*.94,()=>{
   const r=norm(reverse?1-phase:phase,0,.254);
   arc(...edge,7+10*r,0,TAU,SIGNAL,2.5-1.8*r)
 })
}
function connectors(f){
 for(const e of structure){
   if(!e.until)continue;
   const back=e.key==='game',key=back?e.from:e.key;
   if(back&&key==='stand')continue;
   let zero=back?e.t+e.duration-.087:e.t-(f.demo?.54:.03);
   let u=norm(f.t,zero,zero+.627);
   if(key==='both'&&back){
     contact(f,0,LEFT+footerW,u,true);
     contact(f,1,LEFT+footerGap+footerW,norm(f.t,zero+.098,zero+.63),true)
   }else if(key==='both'){
     contact(f,1,LEFT+footerGap+footerW,norm(f.t,e.t+.095,e.t+.759),false,true)
   }else{
     const i=id(key);contact(f,i,LEFT+footerGap*i+footerW,u,back)
   }
 }
}
// The tiny rule is a three-second dial laid flat. It only exists while a page is on loan.
function dwell(f){
 for(let i=1;i<structure.length;i++){
    const e=structure[i];if(e.key==='game'||!e.until)continue;
    const start=e.t+e.duration,finish=min(structure[i+1]?.t??END,e.until);
    if(f.t<start-.52||f.t>finish+.18)continue;
    const width=({gpu:145,cpu:146,ram:242,both:259})[e.key];
    const show=smo(f.t,start-.52,start),remain=cl((e.until-f.t)/3);
    const cut=1-smo(f.t,finish,finish+.18);
    const lit=show*remain*cut;
    isolate(show*cut,()=>{
     ln(107,82,107+width,82,'#3C4144',1.55);
     if(lit>0)ln(107,82,107+width*lit,82,SIGNAL,2.16);
     dot(107+width*lit,82,2.82*cut,SIGNAL)
    })
 }
}


// Same physical die when the GPU is the first processor to cross its threshold.
function reversePair(f){
 const k=f.u,slide=smo(k,.06,.69);
 const offset=smo(k,.095,.602);
 morphGPU=slide;
 try{arrayFilm(f,1,'solo')}finally{morphGPU=-1}
 const a=smo(k,.18,.82);
 isolate(1-smo(k,.12,.51),()=>shift(-28*offset,0,()=>{bigLoad(f,1);stats(f,1)}));
 splitRail(560,smo(k,.31,.747),sin(PI*offset)**2);
 if(a>0){
  isolate(a,()=>shift(0,23*(1-a),()=>paired(f,1,0,55)));
  isolate(a,()=>cpuArt(f,mix(560,438,a),232,.5*(.53+.47*a),a,a));
 }
 isolate(smo(k,.59,.913),()=>shift(0,21*(1-slide),()=>paired(f,1,1,592)))
}
function parts(f){
 if(f.b==='both'&&f.a==='game'){
   if(f.u<.494)return {...f,b:'cpu',u:f.u/.494};
   return {...f,a:'cpu',u:(f.u-.494)/.506}
 }
 return f
}
function body(f){
 if(f.b==='both'&&f.a==='gpu'&&f.u<1)return reversePair(f);
 middle(f)
}
function pack(f,w,h,landing){
 const portrait=w/h<1.07;
 portraitLayout=portrait;room=portrait?0:cl((h/w*1120-630)/116.6666667);dock=null;extraChart=0;
 const ref=portrait?700:1120;
 const scale=min(w/ref,h/(portrait?1140:630));
 const height=h/scale,space=height-(portrait?1140:630);
 const extra=min(portrait?1580:218,max(0,space));
 ctx.save();
 try{
 ctx.translate((w-scale*ref)/2,scale*(space-extra)/2);ctx.scale(scale,scale);
 if(!portrait){
   const effective=630+extra;
   const side=cl((w/scale-ref)/2,0,190);
   // The clock and its ring share the 1.5 artboard, even on an ultrawide.
   const home=min(1120/960,effective/640),origin=(1120-960*home)/2;
   const contentY=.422*extra;
   const offset=(effective-home*640)/2-contentY;
   dock={scale:home,x:origin+45*home,y:offset+185*home,cx:origin+746*home,cy:offset+268*home};
   
   footerOffset=.54*extra;
   const headerScale=1+min(.16666667,extra/700);
   warp(55-50*headerScale-3*room,(60+.0857*extra)-60*headerScale,headerScale,()=>{
     clip(20,10,600,98,()=>{heading(f,landing);if(!quiet)dwell(f)})
   });
   warp(1065*(1-headerScale)-3.33333*room,(60+.0857*extra)-60*headerScale,headerScale,()=>{
     clip(662,10,445,98,()=>heading(f))
   });
   f.nativeShelf=(f.shared&&abs(w/h-1.5)<.001) ? .962*extra : 0;
   shift(0,.962*extra,()=>footer(f));
   // Open extra space only for the time axis. Its 4 s sampling window is constant.
   const steadyGraph=f.sleep?smo(f.p,.55,1):f.b==='game'?smo(f.u,.72,1):
       f.a==='game'?1-smo(f.u,0,.245):0;
   extraChart=side*steadyGraph;
   shift(-extraChart*.66,contentY,()=>{body(parts(f));if(!quiet)connectors(f)});
   if(f.demo)label('DEMO',560,617+extra,SIGNAL,'center',14,2.6)
 }else{
   // In portrait the same live canvas is composed into two rows. The plots
   // and figures remain vector paths at native device resolution.
   warp(8,7,.715,()=>{
     clip(20,0,543,110,()=>{heading(f);if(!quiet)dwell(f)});
     clip(547,0,414,100,()=>shift(-174,0,()=>heading(f)))
   });
   const v=parts(f);
   const dual=(v.a==='both'&&v.u<1||v.b==='both');
   const pair=dual?(v.b==='both'?smo(v.u,.025,.55):1-smo(v.u,.31,.77)):0;
   const top=237+.152*extra,lower=580+.515*extra;
   const tall=smo(extra,180,1250);
   const P=1.096+.058*tall;
   if(dual&&pair>0){
     // A stable combined pose reads naturally as two complete stacked instruments.
     warp(350-P*276,top-P*254,P,()=>clip(0,98,551,316,()=>body(v)));
     warp(350-P*826,lower-P*254,P,()=>clip(572,98,548,316,()=>body(v)))
   }else {
     // Lay out the two elements separately. Clipping two copies of the
     // landscape body would split wide clock digits across the lanes.
     const parked=v.sleep?1-smo(v.p,.18,.76):0;
     const q=1.012+.385*tall;
     warp(350-P*(301+10*parked),top-P*251,P,()=>leftReading(v));
     warp(350-q*(858+43*parked),lower-q*260,q,()=>rightInstrument(v))
   }
   const bottom=766+extra-34*tall;
   for(let j=0;j<3;j++){
    const a=decks[f.a][j],b=decks[f.b][j];
    const k=soft(f.u,.31+.028*j,.69+.028*j);
    const x=LEFT+footerGap*j;
    const y=bottom+j*119-(2-j)*extra*.126;
    const rr=1+.085*tall;
    warp(40-rr*x,y-rr*439,rr,()=>{if(a===b)footerText(f,j,a);else capChange(k,()=>footerText(f,j,a),()=>footerText(f,j,b),12)});
    shift(368-x,y-514,()=>shortCurve(f,j,a,b,k))
   }
   if(f.demo)label('DEMO',350,1122+extra,SIGNAL,'center',14,2.6)
 }
 }finally{ctx.restore()}
}
// Deterministic local playback. Only the preview advances unpainted samples.
function prepareFrame(f){
 scheduleReadings(f,quiet||typeof noFlash!=='undefined'&&noFlash);
}
function draw(f,w,h,landing){
 const reduced=quiet||typeof noFlash!=='undefined'&&noFlash;
 if(reduced&&!f.demo){
  f={...f,u:1,p:f.b==='stand'?0:1,sleep:f.b==='stand',a:f.b==='both'?'cpu':f.b==='stand'?'stand':f.b==='game'?'game':'game'};
 }
 scheduleReadings(f,reduced);
 dialState.time=f.world;dialState.animationTime=f.wall;
 rect(0,0,w,h,BG);
 pack(f,w,h,landing);
}
// Every player owns one display clock. Flight and performance standby use
// the same pose, timebase, running reading scheduler and chart history.
let sharedClock=false,linkedFooter=false;
function resolve(ms,system,clock,full,scene,h,urgent){
 let relay=null;
 if(full)relay=bridgeDemoStandby(clock,ms); // @flight-only
 signals.clockWall=relay?.wall;
 const live=!showcase,now=ms/1000;
 linkedFooter=live||full;
 if(!linkedFooter)return system;
 // Do not take over flight overlays, the in/out animation of a crew page,
 // or a clock shown under an urgent warning.
 if(!system&&(scene!=='clock'||urgent||!h||h.current.key!=='clock'||
    (!live&&!relay)))return null;
 let f=system;
 if(!f){
  const v=relay?.v??(now-latestAt<3.5?rows.at(-1)?.v:null)??blank.v;
  f={a:'stand',b:'stand',mode:'stand',u:1,p:0,sleep:true,back:false,
     t:now,wall:relay?.wall??now,world:signals.time,stamp:signals.date,
     sec:mod(signals.time,60),v,d:{loads:v.loads.map(n=>n??0)},demo:full}
 }
 const idle=f.b==='stand'&&f.p===0;
 if(idle&&live){
  f.world=signals.time;f.stamp=signals.date;f.sec=mod(f.world,60)
 }
 // Animation timestamps must not jump back when the full showcase wraps.
 f.readAt=now;f.shared=true;f.idle=idle;
 if(live&&f.sleep)f.clockName=standbyName(now);
 if(!system&&h.old&&h.p<1&&h.old.key!=='clock'){
   // Flight's 3:2 roller draws its own incoming body. Feed it the same
   // already running lower row before the last tick of that motion.
   if(typeof MobileView==='undefined'){prepareFrame(f);return null}
   f.entry=h.p
 }
 return f
}
// Keep the shaded bars on an even x grid; move the sampled curve past
// them with a single 32 second time axis. Gaps never turn into zero loads.
function history32(i,x,base,w,h,pen=1){
 const samples=signals.hardware;
 const right=performance.now()/1000-.45,left=right-32,dx=w/32;
 const X=sec=>x+dx*(sec-left),Y=value=>base-cl(value/100)*h;
 ln(x,base,x+w,base,HAIR,1.15*pen);
 if(!samples.length||right-samples.at(-1).sec>3.05)return;
 const edge=hardwareField(i,right);
 const weak=themeColor('#252B2F','#E3E8EE'),strong=themeColor('#707A7E','#9CA6AF');
 for(let k=0;k<69;k++){
  const u=k/68,v=hardwareField(i,left+32*u);
  if(!finite(v))continue;
  ln(x+w*u,base,x+w*u,Y(v),color(weak,strong,.25*u+.46*v/100),2.22*pen)
 }
 clip(x-pen,base-h-2*pen,w+2*pen,h+4*pen,()=>{
  ctx.beginPath();
  let previous=null;
  for(const d of samples){
   const v=d.values[i];
   if(!finite(v)){previous=null;continue}
   if(previous&&d.sec>left-.2&&previous.sec<right+.2&&d.sec-previous.sec<=2.5){
    const x0=X(previous.sec),x1=X(d.sec),y0=Y(previous.values[i]),y1=Y(v),a=(x1-x0)/3;
    ctx.moveTo(x0,y0);ctx.bezierCurveTo(x0+a,y0,x1-a,y1,x1,y1)
   }
   previous=d
  }
  ctx.lineWidth=2.27*pen;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=METAL;ctx.stroke()
 });
 if(finite(edge)){
  const tail=samples.at(-1);
  if(tail.sec<right&&finite(tail.values[i]))ln(max(x,X(tail.sec)),Y(edge),x+w,Y(edge),METAL,2.27*pen);
  dot(x+w,Y(edge),4.55*pen,SIGNAL)
 }
}
// A left-aligned percentage is one run of cells, including the unit.
// 9 % _ -> 1 0 %. Reversing a width change runs the same masks backwards.
function percentage(key,x,y,h,unitSize,native=false){
 const {a,b,p}=faces(key);
 const stroke=native?10.8:10.7;
 const unit=(at,dy)=>type('%',at,y+h-1+dy,unitSize,METAL,'left',native?-.3:0);
 if(a.length===b.length){
   // Stable width: keep the unit and all matching digits perfectly still.
   const width=reading(key,x,y,h,'left',stroke,9);
   unit(x+width+9,0);
   return
 }
 const grow=a.length<b.length;
 const left=(grow?a:b)+'%',right=(grow?b:a)+'%';
 const pitch=.75*h,first=left.length-1;
 for(let i=0;i<right.length;i++){
   const px=x+pitch*i;
   // The outgoing unit leads. The last cell follows by about 30 ms.
   const delay=i>first?2:min(2,first-i);
   column(left[i],right[i],grow?p:1-p,1,delay,px,y,h,pitch,(glyph,dy)=>{
     if(glyph==='%')isolate(1-smo(abs(dy)/h,.57,.835),()=>unit(px+9-.09*h,dy));
     else dig(glyph,px,y+dy,h,INK,stroke)
   })
 }
}

// Native 960 × 640 shelf. Also used by the flight animator when a clock
// turns into a character page so that the last live readings move with it.
function clockSlot(i,capacity,curve=true,values=readingSource){
 if(!linkedFooter||i>2)return false;
 const x=50+302*i;
 label(nameOf[i],x,464,footerInk(null,i),'left',23,2.4);
 if(i===0)sensorBadge(values,x+253,464);
 percentage(i,x,484,46,31,true);
 if(i<2){
   if(!absent(values,'power',i))detail('watts'+i,x+253,490,24,'W');
   if(!absent(values,'temp',i))detail('temp'+i,x+253,527,26,'°C')
 }else{
   detail('gb',x+253,490,24,'GB',1);
   const total=capacity??integer(hardwareValue('memTotal',signals.demoLocal));
   type('/ '+total+' GB',x+253,527,24,METAL,'right',.1,500,'B',114)
 }
 if(curve)history32(i,x,600,251,51);
 return true
}

let joinDuration=330,prevWidth=0,prevHeight=0,previousFace='';
let previousLight,hiddenClock=null;
const monitor=['performance','combined','cpu','gpu','ram','systemPanel'];
function before(canvas,ms,on,urgent,standby=false,history,face){
 const themeChanged=previousLight!==DisplayTheme.light;previousLight=DisplayTheme.light;
 const s=history?.current,v=s?.v,b=s?.brief;
 const kind=face?nameOfPose(face):s?.overlay?.kind||b?.life?.phase||b?.gun&&'gun'||b?.contract&&'mission'||
    s?.extra?.layer?.id||s?.horizon?.kind||s?.key||(on?'systemPanel':'instrument');
 const prior=previousKind;
 // Motion may still be leaving its standby clock while a performance page
 // owns the screen. Reveal the live instrument directly under the wipe.
 // Each sample is a fresh wrapper. Only this transition reuses the old pose.
 if(!face&&s&&s.key!=='clock'&&history.old?.key==='clock'){
   if(monitor.includes(prior))hiddenClock=history.old;
   if(hiddenClock===history.old){history.old=null;history.p=1}
   else hiddenClock=null
 }else hiddenClock=null;
 const resized=prevWidth!==canvas.width||prevHeight!==canvas.height;
 const recovery=kind==='RESPAWN'&&!v?.proxBand&&!v?.alarms?.length&&!b?.risk&&!b?.fc?.threat&&!s?.overlay;
 const priority=urgent&&!recovery||v?.stale||s?.extra?.ann?.major||b?.fc?.hit?.end>ms||
    ['pressure','thermal','oxygen','missile','health','hull','quad','DOWNED','DEAD'].includes(kind);
 const continuous=standby&&sharedClock||on&&face?.a===previousFace&&face.u<1;
 sharedClock=standby;previousFace=face?.b||'';previousKind=kind;prevWidth=canvas.width;prevHeight=canvas.height;
 if(priority||quiet||resized||themeChanged||ms<passAt||['arrival','exit','interrupt','system'].includes(kind)){
    handover=null;return
 }
 if(!prior||prior===kind)return;
 const crew=['gun','mission','DOWNED','DEAD','RESPAWN'];
 const special=crew.includes(prior)||crew.includes(kind)||monitor.includes(prior)||on||
   kind==='land'||prior==='interrupt'||kind==='align'&&prior!=='tunnel'||kind==='tunnel'&&prior!=='align'||prior==='tunnel'||
   prior==='clock'&&kind!=='pulse'||kind==='clock'&&prior!=='pulse';
 if(continuous||prior==='align'&&kind==='tunnel'||prior==='pulse'&&kind==='gun'||
    !special&&(!handover||ms-passAt>=joinDuration)){handover=null;return}
 // The source is the last composited frame, including an interrupted sweep.
 // Never keep a chain of snapshots or pause the incoming instrument.
 const snapshot=document.createElement('canvas');
 snapshot.width=canvas.width;snapshot.height=canvas.height;
 snapshot.getContext('2d').drawImage(canvas,0,0);
 handover=snapshot;passAt=ms;joinDuration=kind==='tunnel'||kind==='land'||kind==='align'?235:crew.includes(prior)?350:310
}
function after(canvas,ms){
 if(!handover)return;
 const t=cl((ms-passAt)/joinDuration),w=canvas.width,h=canvas.height;
 if(t>=1||handover.width!==w||handover.height!==h){handover=null;return}
 if(typeof fitOriginal==='function'&&w*H!==h*W){ctx.restore();ctx.save()}
 ctx.save();
 try{
  ctx.resetTransform();
  // Stagger the three instrument rows. Feather only the moving boundary,
  // leaving text on either side at normal contrast.
  const cuts=[0,Math.round(h*.16),Math.round(h*.73),h];
  for(let i=0;i<3;i++){
    const y=cuts[i],height=cuts[i+1]-y;
    const u=smo(t,i*.055,.89+i*.055),span=Math.max(5,Math.round(w*.068));
    const x=Math.round((w+span)*u)-span;
    let left=Math.max(0,x);
    for(let j=1;j<=8&&left<w;j++){
      const end=cl(Math.round(x+span*j/8),0,w);
      if(end>left){ctx.globalAlpha=(j-.5)/8;ctx.drawImage(handover,left,y,end-left,height,left,y,end-left,height)}
      left=end
    }
    ctx.globalAlpha=1;
    if(left<w)ctx.drawImage(handover,left,y,w-left,height,left,y,w-left,height)
  }
 }finally{ctx.restore()}
}
// Offline rehearsal uses exactly the same pose and numeral state as this renderer.
let lastReel=-1,lastPreset='';
function rehearsal(event,frame,preset,w,h){
 if(!liveDemo||!showcase)return;
 const cue=liveDemo.events.find(x=>x.from+'-'+x.key===event);
 if(!cue)return;
 const signature=event+JSON.stringify(preset);
 const start=round(cue.t*60),span=round(cue.duration*60);
 if(signature!==lastPreset||frame<=lastReel){
  forgetReadings();lastReel=-1;lastPreset=signature
 }
 const duration=max(1,span+preset.duration),at=start+frame;
 for(let n=lastReel+1;n<=at;n++){
   const raw=(n-start)/duration;
   const u=cl(raw),warped=mix(u,smoother(u),preset.ease/100);
   const stamp=n<start?n:n>start+duration?start+span+n-start-duration:start+span*warped;
   const time=stamp/60;
   const f=select(time*1000,'clock',true,true,time);
   if(n>=start&&n<=start+duration&&cue.from!=='stand'&&cue.key!=='stand'&&preset.offset)
       f.titleU=cl((n-start-preset.offset)/max(1,duration-preset.offset));
   if(n===at)draw(f,w,h);else scheduleReadings(f,false)
 }
 lastReel=at
}
return {get joining(){return !!handover},sample,config,select,draw,before,after,preview,timeline,animate,nameOfPose,resolve,clockSlot,
 rehearsal,prepareFrame,resetPreview:forgetReadings,
 demoAt:t=>liveDemo?.pose(t,'a'),
 get cues(){return liveDemo?.events.map(e=>({name:e.from+'-'+e.key,frames:round((e.duration||0)*60)}))||[]}, 
 get systemOnly(){return board==='system'},get suite(){return board}}


})(ctx);
