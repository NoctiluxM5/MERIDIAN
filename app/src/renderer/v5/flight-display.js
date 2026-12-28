'use strict';
// Draw on the single native canvas. State is updated only by FlightSignals.
// The animation clock is seconds. Input edges are stamped in milliseconds.
const FlightDisplay=(()=>{
const readPct=n=>!finite(n)?'--':n<=0?0:cl(round(n),1,n<99.5?99:100);
function page(s,t,key='flight'){
 const w={...s,key};w.l=content(w,t);return w
}
let CHALK,ASHES,HOT,RED,COP,BASE,DUSK;
DisplayTheme.watch(()=>{
 CHALK=themeColor('#D9DFDF','#313B47');
 ASHES=themeColor('#758087','#6C7B8A');
 HOT=themeColor('#FF602B','#E84F19');
 RED=themeColor('#FF5136','#C73224');
 COP=themeColor('#723017','#F8C2AB');
 BASE=themeColor('#394147','#C1C9D0');
 DUSK=themeColor('#1D2327','#DAE1E9');
});
const onoff=(t,a,b,c,d)=>smo(t,a,b)*(1-smo(t,c,d));
const axis=(x,y,angle,v)=>[x+v*sin(angle),y-v*cos(angle)];
const band=(x,y,r,a,b,paint,w)=>arc(x,y,r,a-PI*.5,b-PI*.5,paint,w);
function wordAt(str,x,y,size,ink=INK,align='left',track=0,width=470,weight=600){type(str,x,y,size,ink,align,track,weight,'B',width)}
function vel(s,t){primary(s,s.l,t,0)}
function speedOnly(s,t){clip(24,110,512,221,()=>primary(s,s.l,t,0))}
function compass(s){
 for(let i=0;i<96;i++)paintLine(bearingStroke(s,i));compassFace(s)
}
function shift(a,dx,dy,cb){
 if(a>0)isolate(a,()=>{ctx.translate(dx,dy);cb()})
}
function flyHdr(s,left,right,u,ink=SIGNAL,pulse=0){
 Meridian.emblem(ctx,66,60,18,SIGNAL,1,max(pulse,sin(PI*u)**2*.85));
 swapText(s.l.page,left,u,101,69,27,3.3,INK,INK,'left',328,true);
 swapText(s.l.status,right,u,910,69,25,2.5,INK,ink,'right',459)
}
function sweep(x1,x2,y,k,wide=83){
 if(k<=0||k>=1)return;
 const x=mix(x1,x2,ease(k));
 const a=gradient(x-wide,y,x+wide,y,[0,HOT+'00'],[.42,HOT],[.50,WHITE],[.58,HOT],[1,HOT+'00']);
 isolate(min(1,6*k,6*(1-k)),()=>clip(min(x1,x2),y-3,abs(x2-x1),6,()=>rect(x-wide,y-1.2,wide*2,2.6,a)))
}
function bottom(s,t,rule=true){
 if(rule)rect(50,465,860,1.6,HAIR);
 for(let i=0;i<4;i++)footSlot(s.l,i,t,0)
}
function changeFoot(oldList,newList,u,t){
 rect(50,465,860,1.6,HAIR);
 for(let i=0;i<4;i++){
  const orig={base:oldList},next={base:newList};
  if(oldList[i][0]===newList[i][0]){footSlot(next,i,t,0);continue}
  let q=smo(u,.045*i,.858+.045*i),x=[36,270,494,708][i];
  if(!q||q===1){footSlot(q===1?next:orig,i,t,0);continue}
  const limit=600-114*q;
  clip(x,483,233,limit-483,()=>shift(1-soft(q,.05,.74),0,-106*q,()=>footSlot(orig,i,t,0)));
  clip(x,limit,233,607-limit,()=>shift(soft(q,.24,.94),0,106*(1-q),()=>footSlot(next,i,t,0)))
 }
 sweep(50,910,465.7,u);
}
function slotStrike(labelText,amount,x,y,unit='%',color=INK,align='left',h=46){
 label(labelText,x,y,DIM,align,23,2.4);
 const s=String(amount),sep=unit?10:0;
 const uw=unit?metricWidth(unit,31,-.3,'M',500):0;
 const xx=align==='left'?x:x-numw(s,h,9)-sep-uw;
 const w=nums(s,xx,y+66-h,h,color,'left',11,9);
 if(unit)type(unit,xx+w+sep,y+65,31,METAL,'left',-.3,500,'M')
}
function cruise(t,s,fn){
 flyHdr(s,'FLIGHT','',0);vel(s,t);compass(s);bottom(s,t);if(fn)fn()
}
function motionTick(s,j,a,rad,height,col,width,t,x=718,y=270,opacity=1,aligned=false,source=null){
 const head=s.v.model.flight.heading??0,snap=round(head/3.75);
 const i=mod(j+snap,96),A=source?.[i]||bearingStroke(s,i);
 if(t<.0001){paintLine(A);return}
 const off=deg(snap*3.75-head),aa=j*TAU/96+off;
 const z=sin(t*PI)**2;
 const theta=aa+ang(a,aa)*t+.052*z;
 const ra=mix(159,rad,t)+4*z;
 const h=mix(i%8===0?26:i%4===0?16:8,height,t);
 const C=color(color(A.tint,col,t),SIGNAL,z*(i%4===0?.47:.05));
 if(source){
   const point=(v,r)=>{
     const b=mp(x,y,a,r),old=A.point(v);
     return [mix(old[0],b[0],t),mix(old[1],b[1],t)-10*z]
   };
   isolate(mix(A.opacity,opacity,t),()=>ln(...point(0,rad),...point(1,rad-height),C,mix(A.width,width,t)));
   return
 }
 const X=aligned?x:mix(718,x,t),Y=aligned?y:mix(270,y,t);
 isolate(mix(1,opacity,t),()=>polar(X,Y,ra,theta,ra-h,theta,C,mix(A.width,width,t)))
}
function arrowShip(x,y,sz=1,paint=INK){
 shape('M0 -45 L34 36 L0 18 L-34 36 Z',x,y,sz,paint);
 for(let side of [-1,1])ln(x+side*46*sz,y+17*sz,x+side*64*sz,y+22*sz,MID,2.5*sz)
}
function swapText(prev,next,k,x,y,size,track,a=INK,b=INK,align='left',width=484,heading=false){
 const scale=(str,c,progress)=>{
  const t=abs(progress);
  if(t>.99999)return;
  isolate(1-soft(t,.04,.70),()=>{
    const shift=size*1.12*progress;
    if(heading)pageTitle(str,x,y+shift,c,width);
    else type(str,x,y+shift,size,c,align,track,600,'B',width)
  })
 };
 const x0=x-(align==='left'?0:align==='center'?width/2:width);
 clip(x0-5,y-size*1.04,width+10,size*1.31,()=>{scale(prev,a,-k);scale(next,b,1-k)})
}
let TONE;
DisplayTheme.watch(()=>{
 TONE=SIGNAL;
});
function blink(age,period=.79,low=.68){
 if(noFlash||quiet||age<=0)return 1;
 const q=frac(age/period);
 return 1-(1-low)*onoff(q,.235,.449,.735,.985)
}
function bandPaint(age,period,minLevel){
 return color(BG,TONE,blink(age,period,minLevel))
}
function inkPaths(points,paint,w,roundEnds=false){
 ctx.save();ctx.lineCap=roundEnds?'round':'butt';ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(...points[0]);
 for(const p of points.slice(1))ctx.lineTo(...p);
 ctx.lineWidth=w;ctx.strokeStyle=paint;ctx.stroke();ctx.restore()
}
// The warning symbol is assembled from three identical folded strokes.
// It has no orientation derived from world space or the ship bearing.
function threePieces(x,y,scale,entry,age,salvo){
 const hit=bell(salvo.elapsed-.096,.122);
 const settle=soft(entry,.145,.974);
 const wave=1-blink(age-.23,.82,.65);
 isolate(soft(entry,.074,.76),()=>{
  ctx.translate(x,y);ctx.scale(scale,scale);
  const r=84+13*(1-settle)+4.6*hit-3.75*wave;
  const side=r*sqrt(3);
  const run=side*.454*settle;
  const start=run*.5,down=run*sqrt(3)*.5;
  const tx=scale<.7?8.4:6.35;
  ctx.save();ctx.translate(0,7);
  for(let j=0;j<3;j++){
    ctx.save();ctx.rotate(TAU*j/3);
    if(run>.01){
     const edge=sin(PI*settle)**2;
     inkPaths([[-start,-r+down],[0,-r],[start,-r+down]],color(INK,TONE,.88*edge),tx);
    }
    ctx.restore()
  }
  ctx.restore();
  const icon=soft(entry,.36,.922);
  shift(icon,0,9*(1-icon),()=>{
    const h=46+hit*3;
    ln(0,12-h,0,12,INK,scale<.7?11.4:9.45);
    dot(0,31,scale<.7?8.2:6.62,color(TONE,WHITE,hit))
  })
 })
}
// Four symmetric volleys leave the icon with a short trail. They never
// encode a bearing. A new salvo can begin before the previous trail dies.
function breakLock(x,y,r,events,mini){
 if(quiet)return;
 for(const pulse of events.history){
  const age=pulse.age,k=mini?.61:1;
  const count=min(4,pulse.delta);
  for(let j=0;j<count;j++){
   const f=norm(age,.047*j,.59+.051*j);
   if(f<=0||f>=1)continue;

   const opacity=soft(f,0,.108)*(1-soft(f,.43,.972));
   const front=out(f,0,1);
   const radius=mix(.591*r,.997*r,front);
   const tone=color(INK,TONE,soft(f,.435,.97));
   isolate(opacity,()=>{
    for(let side=0;side<4;side++){
     const angle=PI*(side*.5+.25);
     const a=angle+(j-(count-1)/2)*(.046+.197*ease(f));
     const len=k*(22*sin(PI*f)**.68+4);
     const from=radius-len;
     polar(x,y,from,a,radius,a,tone,(4.7-.52*j)*k);
    }
   })
  }
  for(let j=0;j<2;j++){
   const q=norm(age,.078+j*.119,.695+.137*j);
   isolate(sin(PI*q)**1.19*.77,()=>{
     for(let d=0;d<4;d++){
       const rad=r*(.63+.342*soft(q,0,.94)),arcSize=.70*(1-q)**.65;
       const a=PI/2*d+PI*.25;
       band(x,y,rad,a-arcSize,a+arcSize,color(WHITE,TONE,q*q),k*(2.85-j*.62))
     }
   })
  }
 }
}
function inbound(x,y,r,age,events,mini){
 const fade=1-.86*onoff(events.elapsed,.016,.113,.49,.79);
 for(let j=0;j<2;j++){
  const f=quiet?.35+.4*j:frac((age-.18)/1.46+j*.5);
  const rad=mix(.98*r,.668*r,f);
  const op=sin(PI*f)**1.34*fade;
  isolate(op,()=>arc(x,y,rad,0,TAU,TONE,(mini?1.85:2.43)*(1-f*.42)))
 }
}
function alertCore(x,y,k,age,events){
 const v=soft(k,.21,.976);
 isolate(v,()=>{
   inbound(x,y,75,age,events,true);
   breakLock(x,y,81,events,true)
 });
 threePieces(x,y,.491,k,age,events)
}
function field(x,y,h,x1,p,paint,draw){
 if(p<=.0001)return;
 const slash=h*.273;
 const w=x1-x;
 const travel=(w+slash+4)*(1-p);
 isolate(soft(p,0,.29),()=>{
   clip(x-slash-4,y-1,w+slash+6,h+2,()=>{
    ctx.translate(travel,0);
    patch([[x,y],[x1+1,y],[x1+1,y+h],[x-slash,y+h]],paint);
    draw();
   })
 })
}
function upperRight(t,m,q,salvo){
 const dt=t-q.incoming,stop=q.clear-q.incoming;
 const pos=quiet?1:onoff(t,q.incoming,q.incoming+.263,q.clear,q.clear+.262);
 const face=bandPaint(min(dt,stop)-.269,.813,.664);
 field(648,FlightAlertText.compact.top,FlightAlertText.compact.height,document.body.dataset.device==='mobile'?1008:960,pos,face,()=>{
   FlightAlertText.write('MISSILE',913,'right')
 });
 const op=quiet?1:onoff(t,q.incoming+.104,q.incoming+.397,q.clear,q.clear+.197);
 shift(op,0,-17*(1-op),()=>{
   const {n,from,elapsed}=salvo;
   const hit=bell(elapsed-.148,.153);
   const val=String(n),prev=String(from);
   const numeral=min(34,8100/numw(val,100,8.9));
   const c=color(INK,TONE,hit*.64);
   if(prev.length===val.length){
     roll(prev,val,norm(elapsed,.014,.239),911-numw(val,numeral,8.9),151-numeral,numeral,c,10,8.9,null,true)
   }else nums(val,911,151-numeral,numeral,c,'right',10,8.9);
   label('DECOY',824,149,color(METAL,INK,hit),'right',24,2.5);
   // Break three slashes out of the inventory towards the open side of
   // the header. The rest of the annunciator remains anchored.
   for(let j=0;j<3;j++){
     const x=707-13*j;
     const visible=1-onoff(elapsed,.008,.084,.259+.046*j,.509+.054*j);
     shift(visible,8*(1-visible),0,()=>ln(x,148,x+6.7,127,color(MID,TONE,hit),4.46))
   }
   for(const event of salvo.history){
    const age=event.age;
    for(let j=0;j<min(4,event.delta);j++){
     const r=norm(age,.012*j,.615+.01*j);
     if(r<=0||r>=1)continue;
     const u=1-(1-r)**2.7;
     const sy=j-1;const route=sy===0?120:105;
     const start=685+13*j;
     const reach=x=>[start-route*x,137+(x**1.61)*24*sy];
     const p0=reach(u),p1=reach(max(0,u-.37*sin(PI*r)**.81));
     const col=color(WHITE,TONE,.72*soft(r,.31,.84));
     const mag=1-soft(r,0,.226);
     isolate((1-soft(r,.41,.972))*soft(r,0,.051),()=>{
       const bend=max(0,u-.184*sin(PI*r)**.81);
       ctx.beginPath();ctx.moveTo(p0[0]-mag*2,p0[1]+mag*9);
       ctx.quadraticCurveTo(...reach(bend),p1[0]+mag*2,p1[1]-mag*9);
       ctx.lineWidth=4.55-2.56*r;ctx.strokeStyle=col;ctx.stroke();
     })
    }
   }
 })
}
function lowerRight(s,alpha,fc,t){
 const z=fc.boost;
 const held=!!z?.held,start=(z?.start??-1e8)*.001,release=(z?.release??-1e8)*.001;
 const fullAt=(z?.full??-1e8)*.001,emptyAge=z&&z.empty>=0?t-z.empty*.001:-100,lowAge=z&&z.low>=0?t-z.low*.001:-100;
 const ready=onoff(t,fullAt,fullAt+.246,fullAt+1.203,fullAt+1.523);
 const open=z?fc.height(z,t*1000):0,pos=max(open,ready);
 const onCharge=z&&z.regen>=0&&z.regen>=z.release&&!held;
 const regen=onCharge?soft(t-z.regen*.001,0,.226)*(fullAt>release?1-soft(t-fullAt,0,.166):1):0;
 const interrupted=held&&z.resumed&&t-start<.22;
 const lifted=interrupted?1:max(pos,regen);
 const n=readPct(z?.value),amount=z?.value??0;
 const spent=z&&z.value===0&&z.empty>=z.start&&z.empty>=0?soft(emptyAge,0,.264)*(held?1:1-soft(t-release,.172,.56)):0;
 const bg=held&&n===0?bandPaint(emptyAge,.383,.644):held&&finite(z.value)&&z.low>=z.start&&amount<=21?
   bandPaint(lowAge,.758,.665):ready?bandPaint(t-fullAt-.214,.482,.691):TONE;

 const mark=String(n);
 const px=mark.length===3?48:54,top=523-px*.5;
 const labelX=656;
 const heldAge=t-start;
 const lowToEmpty=soft(emptyAge,0,.103),activeToLow=soft(lowAge,0,.133);

 isolate(alpha,()=>{
  ctx.translate(0,22*(1-alpha));
  slotStrike('HULL',s.l.base[2][1],49,516);
  function data(contrast){
    const ink=contrast?ON_SIGNAL:INK;
    const sub=contrast?ON_SIGNAL:METAL;
    const text=contrast?ON_SIGNAL:INK;
    wordAt('BOOST',labelX,531-20*lifted,25,sub,'left',2.28,100);
    shift(lifted,0,10*(1-lifted),()=>{
      const label=(a,b,u)=>swapText(a,b,u,labelX,550,29,.82,text,text,'left',105);
      if(interrupted)label('REGEN','ACTIVE',soft(t,start,start+.188));
      else if(ready>.02&&t>=fullAt)label('REGEN','READY',soft(t,fullAt,fullAt+.196));
      else if(regen>.01)label(emptyAge>=0?'EMPTY':'ACTIVE','REGEN',regen);
      else if(emptyAge>=0)label('LOW','EMPTY',lowToEmpty);
      else if(lowAge>=0)label('ACTIVE','LOW',activeToLow);
      else wordAt('ACTIVE',labelX,550,29,text,'left',.82,105)
    });
    nums(mark,873,top,px,ink,'right',9.65,7.86);
    type('%',911,top+px-1,32,ink,'right',-.3,400,'M');
  }
  // Text is fixed on the instrument. The panel passes underneath only
  // on entry and exit. Once in place, only its luminance changes.
  data(false);
  const edge=648+346*(1-pos);
  if(pos>.0001){
    ctx.save();ctx.beginPath();
    ctx.moveTo(edge,478);ctx.lineTo(961,478);ctx.lineTo(961,567);ctx.lineTo(edge-24,567);ctx.closePath();
    ctx.fillStyle=bg;ctx.fill();ctx.clip();data(true);ctx.restore()
  }
  const fraction=amount/100;
  const glow=norm(t,fullAt+.096,fullAt+1.13);
  const ignite=norm(heldAge,0,.61);
  const kick=onoff(heldAge,.0,.138,.442,.699);
  for(let j=0;j<23;j++){
   const u=j/22,x=646+258*u;
   const openWave=bell(u-mix(-.16,1.24,ignite),.161)*kick;
   const readyWave=bell(u-mix(-.22,1.22,ease(glow)),.154)*ready;
   const fill=cl(amount*.23-j);
   const wake=bell(u-fraction+.011,.072)*fill;
   const h=9.4+6.33*pos+3.76*openWave+4*readyWave+3*wake-11.7*spent;
   const r=cl(h,3.3,19.8),slant=.329*r,half=3.54;
   const bare=color(HAIR,themeColor('#79301C','#E4BBAE'),spent);
   const lit=color(themeColor('#C3CBCC','#424F59'),TONE,open);
   let col=color(bare,lit,fill);
   col=color(col,WHITE,max(wake*.76,openWave,readyWave));
   col=color(col,TONE,readyWave*ready);
   patch([[x-slant-half,601+r],[x+slant-half,601-r],[x+slant+half,601-r],[x-slant+half,601+r]],col)
  }
 })
}
function inventory(m,fc,t){
 const n=amountOf(m,'DECOY'),last=fc.chaff,elapsed=last&&n===last.after?t-last.at*.001:99;
 return {n:n??'--',from:elapsed<1?last.before:n??'--',elapsed,
   history:fc.volleys.map(o=>({prior:o.before,amount:o.after,age:t-o.at*.001,delta:o.before-o.after})).filter(z=>z.age<1.04)}
}
function decoyInventory(salvo){
 const n=salvo.n,age=salvo.elapsed,lit=bell(age-.106,.139);
 const to=String(n),from=String(salvo.from),h=min(100,16500/numw(to,100,9.6));
 if(to.length===from.length)roll(from,to,norm(age,.019,.286),46,341-h/2,h,color(INK,TONE,lit*.65),8.51,9.6,null,true);
 else nums(to,46,341-h/2,h,INK,'left',8.51,9.6);
 ln(227,290,227,392,HAIR,1.95);
 label('DECOY',262,329,INK,'left',32,3.75);
 // 24 slashes show up to 24 individual rounds, never an assumed tank capacity.
 const litCount=min(24,finite(n)?n:0);
 for(let i=0;i<24;i++){
   const x=262+10*i;
   const shimmer=bell(age-.113-(litCount-i-1)*.018,.054)*.77;
   ln(x,386,x+7,365,i<litCount?color(METAL,WHITE,shimmer):HAIR,5.65)
 }
 for(const event of salvo.history){
   const {age,prior}=event,delta=min(4,event.delta);
   for(let j=0;j<delta;j++){
    const u=norm(age,.031*j,.59+.054*j),p=soft(u,.008,.914);
    const x=262+10*(min(24,prior)-1-j);
    const dx=p*(43-10*j),dy=p*(35+8*(delta-1-j));
    const strength=sin(PI*u)**.65;
    isolate(1-soft(u,.32,.90),()=>{
     ln(x+dx,386-dy,x+7+dx+14*strength,365-dy-8*strength,color(TONE,WHITE,.88*strength),5.65-2*p)
    })
   }
 }
}
function missileOnly(s,t,fc){
 const begin=fc.threat.start*.001,finish=(fc.threat.clear??1e13)*.001;
 const f=quiet?1:onoff(t,begin,begin+.58,finish,finish+.585);
 const shots=inventory(s.v.model,fc,t);
 const age=t-begin,since=shots.elapsed;
 if(!f)return cruise(t,s);

 const flash=bell(since-.089,.103),beat=blink(age-.64,.82,0);
 const x=718,y=270;
 flyHdr(s,'COMBAT',s.v.model.flight.masterMode||'',f,INK,flash);
 const off=1-soft(f,.021,.511),entry=soft(f,.32,.916);
 shift(off,-60*(1-off),0,()=>vel(s,t));
 shift(entry,-42*(1-entry),0,()=>{
   eventTitle('MISSILE',43,192,116,TONE,'left',.4,600,'B',461);
   eventTitle('INBOUND',48,245+16*(1-entry),47,INK,'left',6.4,600,'B',455);
   decoyInventory(shots)
 });
 for(let i=0;i<96;i++){
  const z=sin(i*PI*2/3)**2;
  const angle=i*TAU/96;
  const align=bell(mod(angle,PI/2)-PI*.25,.267);
  const hit=bell(since-.367,.132)*align;
  const radius=152-5*beat+9*hit;
  const tone=color(color('#B7421D',TONE,.34+.5*beat+.16*z),WHITE,hit);
  motionTick(s,i,angle,radius,10+6*beat+4*z+hit*6,tone,4.7,f)
 }
 isolate(1-soft(f,0,.41),()=>compassFace(s));
 isolate(entry,()=>{
   arc(x,y,161+2*flash,0,TAU,color(COP,TONE,.40+.6*beat),2.1);
   inbound(x,y,135,age,shots,false);
   breakLock(x,y,150,shots,false);
 });
 threePieces(x,y,.924,soft(f,.294,1),age,shots);
 const b=s.l.base;
 changeFoot(b,[meter('VELOCITY',numeric(s.v.model.flight.speedMps),'m/s'),meter('NOISE',amountOf(s.v.model,'NOISE')),b[1],b[2]],f,t)
}
const sides=['FRONT','RIGHT','REAR','LEFT'];
function ringEvent(s,ev,px,wide,warn,t,m0,shots,source=null){
 const x=718-238*wide,y=270+50*wide,r=147-11*wide;
 if(px<=0&&!source){compass(s);return}
 for(let q=0;q<4;q++){
   const power=ev.value[q],age=ev.age[q],angle=q*PI/2;
   const down=power===0,hot=down?1:1-soft(age,.69,1.69),delta=bell(age-.13,.104);
   const base=down?RED:HOT;
   for(let j=0;j<24;j++){
     const k=j-11.5,theta=angle+k*(PI/2-.115)/24;
     const outward=bell(age-.093-.026*abs(k),.102);
     const rest=cl(power*.24-j);
     const oldPart=cl(ev.was[q]*.24-j);
     const charge=mix(oldPart,rest,out(age,.018+abs(k)*.011,.33+abs(k)*.009));
     const warm=down?color(themeColor('#57271E','#EBC2B6'),RED,delta*.55+.13+.13*(noFlash||quiet?0:cos(t*7.1))):color(HAIR,themeColor('#522419','#EFC9B7'),hot);
     const active=color(CHALK,base,hot);
     const paint=color(color(warm,active,charge),WHITE,outward*(.38+.62*charge));
     const h=16+hot*6+outward*6+down*3;
     const z=smo(px,.044*abs(k)/12,.938+.057*abs(k)/12);
     const slide=1.96*sin(5.8*t+.52*q)*warn;
     const R=r-12*outward+5*delta+slide;
     motionTick(s,24*q+j-12,theta,R,h,paint,5.1+hot*.91,z,x,y,1,true,source)
   }
 }
 if(!source)isolate(1-soft(px,.022,.375),()=>compassFace(s));
 isolate(soft(px,.305,.93),()=>{
  for(let q=0;q<4;q++){
    const power=ev.value[q],age=ev.age[q],angle=q*PI/2;
    const down=power===0,hot=down?1:1-soft(age,.69,1.69),delta=bell(age-.13,.104);
    const paint=down?RED:HOT,semi=PI*.25-.054;
    const w=semi*(.18+.82*soft(px,.27,.90));
    band(x,y,r+9,angle-w,angle+w,color(themeColor('#52595D','#A0A7AF'),paint,hot),2.15+hot*1.9+delta*1.5);
    for(let j=0;j<2;j++){
     const a=norm(age,.016+.103*j,.78+.18*j),rr=r+10+(q%2?43:13)*out(a,0,1);
     const half=.081+.65*soft(a,0,.63);
     isolate((1-a)**1.74,()=>band(x,y,rr,angle-half,angle+half,paint,3.2-j*.74))
    }
    if(hot>.002)for(let j=0;j<(down?2:1);j++){
      const rr=r-48-13*j-9*delta;
      const point=axis(x,y,angle,rr);
      isolate(hot,()=>shape('M-14 6.5 L0 -4.5 L14 6.5',...point,.95,color(paint,WHITE,.42*delta),3.85,angle+PI))
    }
  }
 });
 const strike=(i)=>bell(ev.age[i]-.123,.102);
 const dx=4*(strike(3)-strike(1)),dy=4*(strike(0)-strike(2));
 isolate(soft(px,.32,.96)*(1-soft(warn,0,.44)),()=>{
   const scale=(.76+.24*px)*(1-.38*warn);
   if(!Fleet.center(s.v.model.ship,x+dx,y+dy,65*scale,INK))arrowShip(x+dx,y+dy,(1.25-.12*wide)*scale,INK)
 });
 if(warn>0)alertCore(x,y,warn,t-m0,shots)
}
// Identical-phase circular strokes have no privileged direction.
function chargeNumber(x,y,z,h,age,ink){
 const pct=String(round(z)),unit=36,span=numw(pct,h,8.3)+unit*.88+8;
 const amount=1+.026*bell(age-.135,.15);
 ctx.save();ctx.translate(x,y+h*.5);ctx.scale(amount,amount);
 const left=-span*.5;
 const w=nums(pct,left,-h*.5,h,ink,'left',9.4,8.3);
 type('%',left+w+8,h*.5-.6,unit,z?METAL:RED,'left',-.3,500,'M');ctx.restore()
}
function loadout(t,ev,i,q){
 const age=ev.age[i],amt=ev.value[i],down=amt===0;
 const flash=bell(age-.113,.117),heat=down?1:1-soft(age,.78,1.68);
 const x=[480,801,480,159][i],y=[51,290,515,290][i],angle=i*PI/2;
 const across=i%2;
 const ink=down?RED:color(METAL,HOT,heat);
 const lead=1-q,offset=(across?47:36)*lead;
 const h=(across?88:77)-max(0,String(amt).length-2)*5;
 const headY=y+(across?31:21);
 const slide=i===0?-45:i===2?25:0;
 isolate(q,()=>{
   ctx.translate(sin(angle)*offset,slide*lead);
   const tx=42,span=metricWidth(sides[i],tx,1.2,'B',600);
   const show=color(ink,PEARL,.37*flash);
   wordAt(sides[i],x,y,tx,show,'center',1.2);
   // Orange twin strokes contract towards the hit label. They stay outside its text.
   if(heat>.002)for(let sign of [-1,1]){
     const edge=x+sign*(span*.5+12+4*flash);
     isolate(heat,()=>ln(edge,y-14,edge+sign*(13+13*flash),y-14,ink,3.65))
   }
   chargeNumber(x,headY,amt,h,age,down?RED:INK);
   if(across){
    const n=cl(amt/100),Y=442,w=146;
    ln(x-w*.5,Y,x+w*.5,Y,BASE,2.8);
    if(amt>0){
     const d=mix(cl(ev.was[i]/100),n,out(age,.07,.59));
     ln(x-w*.5,Y,x-w*.5+w*d,Y,color(ASHES,HOT,heat),3.1)
    }else{
     for(let j=0;j<16;j++){let a=x-w*.5+j*w/16;ln(a,Y+3,a+3,Y-3,RED,2.7)}
    }
   }
 })
}
function wingTitle(t,ev,s,p,wide,warn,q,shots){
 const changing=sin(PI*wide)**2;
 const down=ev.value.includes(0);
 const status=down?'SHIELD DOWN':wide>.001?'MULTI HIT':'SHIELD HIT';
 const tag=ev.value[0]===0?'FRONT':ev.value[1]===0?'RIGHT':ev.value[2]===0?'REAR':'LEFT';
 const before=down?tag+' SHIELD DOWN':s.l.status;
 Meridian.emblem(ctx,66,60,18,SIGNAL,1,sin(PI*p)**2+.58*changing);
 swapText('FLIGHT','DEFENSE',p,101,69,27,3.3,INK,INK,'left',261,true);
 if(warn<=0){
  if(!down&&p>.9999&&q.from)swapText('SHIELD HIT','MULTI HIT',wide,910,69,25,2.5,HOT,HOT,'right',312);
  else swapText(before,status,p,910,69,25,2.5,down?RED:INK,down?RED:HOT,'right',455)
 }else{
  shift(1-soft(warn,.02,.4),0,-16*warn,()=>wordAt(status,910,69,25,HOT,'right',2.5));
  upperRight(t,warn,q,shots);
 }
}
// Channel order on the wire is F, A, L, R. Around the dial it is F, R, A, L.
const compassOrder=[0,3,1,2];
function battle(s,t,fc,e,drawHit){
 const ship=s.v.model,shots=inventory(ship,fc,t);
 const ev={value:compassOrder.map(i=>readPct(ship.defense.faces[i])),
   age:compassOrder.map(i=>t-fc.faces[i].time*.001),
   was:compassOrder.map(i=>fc.faces[i].was)};
 const grow=e.start*.001,finish=e.end*.001,leave=finish-.683;
 const q={from:e.from,incoming:(fc.threat?.start??1e13)*.001,clear:(fc.threat?.clear??1e13)*.001};
 const w=quiet?1:onoff(t,grow,grow+.642,leave,finish);
 const start=q.from?q.from.start*.001:grow;
 const p=quiet?1:onoff(t,start,start+(q.from?.321:.642),leave,finish);
 const m=!fc.threat?0:quiet?1:onoff(t,q.incoming,q.incoming+.427,q.clear,q.clear+.391);
 if(e.fromMissile&&fc.threat&&t<grow+.48&&!quiet){
   const a=smo(t-grow,0,.436);
   isolate(1-a,()=>missileOnly(s,t,fc));
   isolate(a,()=>paint(true));return
 }
 if(q.from&&t<grow+.46&&!quiet){
   const a=soft(w,.008,.51);
   // Keep the original instrument on the first frame, including a partially expanded boost rail.
   isolate(1-a,()=>drawHit(q.from));
   isolate(a,()=>paint(true));return
 }
 paint(false);
 function paint(handoff){
   const seat=e.seatPhase!=null&&!quiet&&!handoff&&t<grow+.642;
   const f=!handoff&&!seat&&p<1&&s.adaptive?FlightUI.frame(s,t):null;
   const z=f&&FlightUI.pilotState(f,t);
   // Both ends of the event use the live instrument, even if the altitude
   // tape starts to open while the four-face view is still on screen.
   const source=seat?InstrumentFlow.seatMarks(s,e.seatPhase,fc.faces.map(face=>face.was)):
     z?.q?FlightUI.tickSource(f,z,1-soft(p,.022,.375)):null;
   const swap=soft(p,0,.9);
   if(source&&!seat&&!m&&!z.alert.u){
     isolate(1-soft(p,0,.34),()=>{StudioParts.titleBar(f);FlightUI.flightLabel(f,z)});
     isolate(soft(p,.24,.69),()=>wingTitle(t,ev,s,1,w,m,q,shots))
   }else wingTitle(t,ev,s,seat?1:swap,w,m,q,shots);
   if(!handoff&&!seat){
    const rest=1-soft(p,.036,.485);
    shift(rest,-62*(1-rest),0,()=>source?FlightUI.normalSpeed(f,z):vel(s,t));
    shift(1-soft(w,0,.42),0,47*w,()=>source?FlightUI.deck(f,z):bottom(s,t))
   }
   ringEvent(s,ev,p,w,m,t,q.incoming,shots,source);
   const pos=ev.value.indexOf(0);
   if(pos>=0)isolate(1-soft(p,0,.247),()=>band(718,270,166,pos*PI/2-.34,pos*PI/2+.34,RED,4));
   if(w>0){
    for(let i=0;i<4;i++){
      const active=ev.age[i]<.68;
      const op=soft(w,i===1?.697:active?.34:.41,i===1?.984:active?.86:.927);
      loadout(t,ev,i,op)
    }
    lowerRight(s,smo(w,.427,1),fc,t)
   }
 }
}
function boostLane(s,t,e,bang){
 const side=e.face,dir=sides.indexOf(side);
 const val=readPct(s.v.model.defense.faces[e.index]),age=t-e.tick*.001;
 const flare=quiet?0:bell(age-.125,.093);
 const X=702,Y=259,ink=val===0?RED:HOT;
 Meridian.emblem(ctx,66,60,18,SIGNAL,1,.8*sin(PI*bang)**2);
 pageTitle('FLIGHT',101,69);
 swapText(s.l.status,val===0?'SHIELD DOWN':'SHIELD HIT',bang,910,69,25,2.5,INK,ink,'right',477);
 vel(s,t);
 for(let j=0;j<96;j++)paintLine(bearingStroke(s,j));
 clip(490,80,465,110,()=>compassFace(s));
 clip(490,190,465,260,()=>shift(1-soft(bang,0,.44),0,-29*bang,()=>compassFace(s)));
 const h=soft(bang,.18,.946);
 shift(h,18*(1-h),0,()=>{
   wordAt(dir===-1?'SHIELD':side,X,239,58,color(ink,WHITE,flare*.23),'center',.46,210);
   chargeNumber(X,259,val,56,age,val?INK:RED)
 });
 for(let sign of [-1,1]){
   const theta=sign*PI/2,k=soft(bang,.04,.84);
   const lit=dir===-1||dir%2===0||sign===(dir===1?1:-1);
   const hue=lit?color(ink,WHITE,flare*.23):HAIR;
   isolate(k,()=>{
    const width=.444*k;
    band(X,Y,155,theta-width,theta+width,hue,lit?3.44:1.68);
    for(let j=0;j<17;j++){
     const a=theta+(j/16-.5)*.827*k,delta=bell(age-.091-.024*abs(j-8),.094)*lit;
     const r=147-10*delta;
     const fill=cl((lit?mix(e.prev,val,out(age,0,.418)):0)*.17-(sign===1?16-j:j));
     const c=lit?color(color(themeColor('#49251C','#E8CFC3'),hue,fill),INK,delta*.95):themeColor('#444A4E','#AFB6BE');
     polar(X,Y,r,a,r-(lit?16:7)-4*delta,a,c,lit?5.41:3.51)
    }
    if(lit){
      const u=norm(age,.03,.614);
      isolate((1-u)**1.36,()=>band(X,Y,158+34*out(u,0,1),theta-.5*soft(u,0,.73),theta+.5*soft(u,0,.73),ink,2.2));
      if(dir>=0)shape('M-11 6 L0 -1 L11 6',X+sign*(117-6*flare),Y,1,color(ink,INK,flare*.39),3.9,dir*PI*.5+PI)
    }
   })
 }
 const meta=s.l.base.slice();
 meta[3]=meter('HEADING',headingText(s.v.model.flight.heading));
 changeFoot(s.l.base,meta,bang,t)
}

function rim(s,t){
 const fc=s.extra.flight;
 if(!fc||s.v.dial!=='compass'||s.boost?.fan>.04)return false;
 const states=fc.faces.map((z,i)=>({z,i})).filter(({z})=>z.broken||z.regen!=null)
   .sort((a,b)=>+b.z.broken-+a.z.broken||(b.z.regen??b.z.time)-(a.z.regen??a.z.time));
 if(!states.length)return false;
 const n=fc.faces.length;
 for(const {z,i} of states){
   const tip=(n===4?compassOrder.indexOf(i)*PI/2:i*TAU/n);
   const name=(n===1?'':['FRONT','REAR','LEFT','RIGHT'][i]+' ')+'SHIELD';
   const fraction=s.v.model.defense.faces[i]/100,charge=readPct(fraction*100);
   const elapsed=z.regen==null?-1:t-z.regen*.001,done=z.full==null?-1:t-z.full*.001;
   const show=quiet?1:1-smo(done,.85,1.46);
   const start=soft(elapsed,0,.48),end=soft(done,0,.491),beam=norm(done,0,.81);
   recoveryArc(t,tip,fraction,start,end,beam,show,PI/n-(n>1?.056:0));
   if(i!==states[0].i||s.extra.ann||s.v.alarms.length)continue;
   // Shield status takes over both header fields, including the mode separator.
   rect(221,22,714,62,BG);

 const color1=color(color(RED,HOT,start),INK,end);
 const gain=soft(start,0,.94)*(1-soft(end,.18,.93));
 const spacing=mix(779,652,gain);
 const raise=1-show;
 shift(1-soft(raise,.08,.74),0,-24*raise,()=>{
  label(name,spacing,69,color1,'right',25,2.7);
  ln(spacing+27,48,spacing+20,72,HAIR,2.88);
  if(start<1)swapText('DOWN','',start,911,69,25,2.41,RED,HOT,'right',209);
  if(end>0)swapText('','FULL',end,911,69,25,2.42,INK,INK,'right',209);
  const p=soft(start,.54,.993)*(1-soft(end,.04,.59));
  shift(p,0,16*(1-p),()=>{
   label('REGEN',691,69,METAL,'left',21,2.05);
   nums(String(charge),875,42,30,INK,'right',10.71,8.6);
   type('%',909,71,25,INK,'right',0,400,'M')
  })
 });
 shift(soft(raise,.286,.94),0,22*show,()=>label(s.l.status,910,69,INK,'right',25,2.5));
 }
 return true
}
function recoveryArc(t,tip,fraction,start,end,beam,show,half){
 isolate(show,()=>{
  const x=718,y=270,blink=(quiet||noFlash)?.6:.5+.5*cos(t*5.7);
  const length=.373+.627*start;
  const stroke=color(color(themeColor('#803023','#EBAD91'),HAIR,start),METAL,end);
  band(x,y,166.7,tip-half*length,tip+half*length,stroke,2.23);
  for(let j=0;j<24;j++){
    const pos=(j+.5)/24,a=tip+half*(1-2*pos)*length;
    const head=bell(fraction-pos,.048)*start*(1-end),wave=bell(beam*1.64-.32-pos,.156);
    const active=cl(24*fraction-j);
    const empty=color(color(themeColor('#8C3322','#EAA587'),RED,.25+blink*.48),HAIR,start);
    const paint=color(color(empty,color(HOT,METAL,end),active),WHITE,max(.91*wave,head*.86));
    const disappear=smo(1-show,.28*pos,.68+.32*pos);
    const base=171-12*disappear,len=(6.4+6.4*start+5.6*head+5.24*wave)*(1-disappear);
    polar(x,y,base,a,base+len,a,paint,5.14*(1-.52*disappear))
  }
 })
}
const hullNodes=[...contoursShip[0].matchAll(/[ML](-?[0-9]+) (-?[0-9]+)/g)].map(m=>[+m[1],+m[2]]);
const stow=[[0,-6],[1.6,-6],[3.5,-6],[4.1,-6],[6,-6],[7.4,-6],[8.2,-6],[10,-6],[8.1,-3.34],[7,-1.8],[6, -.4],[5,1],[3.6,2.96],[2.5,4.5],[1.2,6.32],[0,8]];
if(hullNodes.length!==stow.length)throw Error('Check control mesh');
function dialFromDeck(u,m,x,g){
 if(u<=2.265)return;
 const k=norm(u,2.265,3.88),finish=smo(u,3.59,3.96);
 const extent=PI*(.45*ease(k)+.55*smoother(k)),half=min(extent,PI*.5);
 const span=mix(207,158,soft(half,0,PI/2)),rOuter=span/max(.000001,sin(half));
 const base=mix(g,428,smo(u,2.255,3.37)),cy=base-rOuter;
 const north=floor(m.heading/3.75),shift=finish*deg(m.heading-(north+.5)*3.75);
 const tickxy=(ang,d)=>[x+sin(ang)*(rOuter+d),base-(2*sin(ang/2)**2*rOuter)+cos(ang)*d];
 if(k<1&&extent<.001){ln(x-span,base,x+span,base,SIGNAL,3.6);return}
 const gray=themeColor('#34393F','#B9C1CC'),z=soft(k,.018,.58);
 const rim=color(SIGNAL,gray,z),th=mix(3.6,1.26,z);
 function rimPart(a,b,c,w){
   if(b-a<.000002)return;
   const n=Math.ceil((b-a)*56)+8;
   ctx.beginPath();ctx.moveTo(...tickxy(a,0));
   for(let j=1;j<=n;j++)ctx.lineTo(...tickxy(mix(a,b,j/n),0));
   ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='butt';ctx.stroke()
 }
 const flareAmt=soft(k,0,.28)*(1-soft(k,.78,1));
 for(let side of [-1,1]){
  for(let j=0;j<48;j++){
   const f=(j+.5)/48,ang=extent*f*side+shift;
   const mark=bearingStroke(m.s,mod(north+(side>0?48-j:49+j),96));
   const delay=.057+f*.46;
   const p=smo(k,delay,delay+.336)*(m.valid?1:1-finish);
   if(p<.00003)continue;
   const amp=bell(k-delay-.206,.083);
   const len=(mark.n===1?Math.hypot(mark.point(1)[0]-mark.point(0)[0],mark.point(1)[1]-mark.point(0)[1]):8);
   const col=color(mark.tint,SIGNAL,amp*.86);
   const a=tickxy(ang,p+amp*3.15),b=tickxy(ang,p*(1-len-amp*6.1));
   isolate(p,()=>ln(...a,...b,col,mark.width*(.65+.35*p)))
  }
 }
 rimPart(-extent,extent,rim,th);
 for(let side of [-1,1]){
  isolate(flareAmt,()=>{
   let b=extent*side;
   for(let n=0;n<19;n++){
    const lag=min(extent,.38)/19;
    const a=b-lag*side;
    rimPart(min(a,b),max(a,b),color(SIGNAL,rim,(n/19)**.8),3.1-n*.073);
    b=a
   }
  })
 }
 if(m.valid&&k>=.44)for(let i=0;i<4;i++){
   const z=mod(90*i-m.heading+180,360)-180,face=soft(k,.48+.254*(1-abs(z)/180),.695+.254*(1-abs(z)/180));
   if(face>0){
     const [dx,dy]=mp(718,270,deg(z),110-15*(1-face));
     isolate(face,()=>label('NESW'[i],dx,dy+8,INK,'center',24,.3))
   }
 }
 const reveal=smo(u,3.018,3.823);
 if(reveal>0){
  clip(604,224,228,110,()=>isolate(reveal,()=>nums(headingText(m.s.v.model.flight.heading),722,244+24*(1-reveal),52,INK,'center',10,8.1)))
 }
}
// The two halves of the production silhouette share a nose along the midline.
// The roof of the cockpit maps onto the orange compass index without a second icon.
function liner(x,y,r,fold,open,sag=0,heat=0,lamps=0,plate=0){
 const body=color(color(INK,SIGNAL,heat),WHITE,plate);
 const path=hullNodes.map(([a,b],i)=>[mix(r*a,stow[i][0],fold),mix(r*b,stow[i][1],fold)]);
 const leg=1-open;
 for(const sign of [1,-1]){
  ctx.save();ctx.translate(x,y);ctx.scale(sign,1);
  ctx.save();ctx.scale(r,r);
  if(open>.0001&&fold<.99){
   const length=Math.hypot(35,55-sag),a=mix(Math.atan2(55-sag,35),-.016,leg);
   const ax=42+length*cos(a),ay=10+length*sin(a);
   const upper=soft(leg,.56,.991),act=soft(leg,0,.26);
   const lamp=color(color(INK,SIGNAL,act),WHITE,plate);
   isolate((1-smo(leg,.84,1))*(1-soft(fold,0,.28)),()=>{
    ln(42,10,ax,ay,lamp,5.2);
    ln(70,10,ax,ay-8+6.8*upper,color(lamp,METAL,act*.19),3.4);
    ln(ax-11,ay,ax+17,ay,lamp,6.6-2.2*upper)
   })
  }
  ctx.restore();
  ctx.fillStyle=body;ctx.beginPath();ctx.moveTo(...path[0]);
  for(let j=1;j<path.length;j++)ctx.lineTo(...path[j]);
  ctx.closePath();ctx.fill();
  isolate((1-soft(fold,0,.236))*(1-soft(heat,.21,.931)),()=>{
    const glass=color(BG,SIGNAL,plate);
    shape(contoursShip[1],0,0,r,glass);shape(contoursShip[2],0,0,r,glass);
    const dl=19*sin(open*PI)**2;
    ln((98-dl*.45)*r,11*r,(120+dl*.19)*r,11*r,color(color(METAL,SIGNAL,lamps),WHITE,plate),4.2*r)
  });
  ctx.restore()
 }
}
function lattice(x,g,h,k){
 isolate(k,()=>{
  const slide=frac(h*.052);
  for(let i=0;i<16;i++){
   const v=(i+slide)/16,dy=pow(v,1.55)*(442-g);
   const c=color(themeColor('#636B6F','#8F969E'),BG,.32+.68*v);
   isolate(soft(v,0,.0625),()=>ln(x-207,g+dy,x+207,g+dy,c,1.35))
  }
  for(let j=-8;j<=8;j+=2){
   const offset=207*j/16;
   ln(x+offset,g,x+offset*(1+.72*cl((442-g)/141)),442,color(GHOST,HAIR,.44),1.35)
  }
 })
}
function taxiStripe(x,g,ink,dt){
 ln(x-207,g,x+207,g,ink,3.6);
 if(dt<0||dt>.76)return;
 for(const sign of [-1,1]){
  for(const dir of [-1,1]){
   const u=norm(dt,0,.61);
   const middle=77+dir*out(u,0,1)*(dir>0?130:77);
   let w=24*sin(PI*u)**.74;
   isolate(1-soft(dt,.234,.6),()=>ln(x+sign*max(0,middle-w),g,x+sign*min(207,middle+w),g,WHITE,4.4))
  }
 }
}
function radarHeight(alt,vs,t,flip=0,contact=0,hover=false){
 const str=finite(alt)?alt.toFixed(1):'--';
 const h=min(123,35900/numw(str,100,9.5));
 label('RADAR ALTITUDE',50,156,METAL,'left',26,2.45);
 const retreat=alt<9.95?soft(alt,8.14,9.92)*.755*h:0;
 const w=retreat+nums(str,44+retreat,321-h,h,INK,'left',8.65,9.5);
 type('m',44+w+22,320,47,METAL,'left',-.7,400,'M');
 const v=!finite(vs)?'--':Math.abs(vs)<.05?'0.0':(vs>0?'+':'')+vs.toFixed(1);
 // The live VSI can cross zero on every sample in a hover. Ease the
 // arrows into one neutral mark instead of flashing their direction.
 const motion=hover&&finite(vs)?soft(abs(vs),.9,1.8):1;
 if(hover&&finite(vs)&&vs<0)flip=0;
 if(motion<1)isolate(1-motion,()=>ln(51,385,73,385,METAL,3.2));
 for(let i=0;i<3;i++){
   let phase=frac(t*.945)*4;
   const lit=(1-contact)*(1-abs(sin(PI*flip)))*bell(phase-1-mix(i,2-i,flip),.78);
   isolate(finite(vs)?motion*(1-contact):0,()=>shape('M-11 -4 L0 3 L11 -4',62,361+i*14,1,color(themeColor('#4C3732','#D5CDC7'),SIGNAL,.14+.86*lit),3.4,PI*flip))
 }
 type(v+' m/s',95-47*soft(contact,.53,1),399,40,INK,'left',0,400,'M')
}
function touchdownPlate(k,t,d){
 // Travel from the contact line to full bleed. The gear's projected soles
 // always coincide with the surviving white line.
 const m=smo(k,0,.89),p=smo(k,.085,.86);
 const x=mix(701,480,m),y=mix(235,160,m),line=y+61;
 const a=soft(k,0,.413),b=smo(k,.044,.875);
 const left=mix(494,-1,a),right=mix(908,961,a);
 const top=mix(294,-2,b),floor=mix(298,642,b);
 rect(left,top,right-left,floor-top,themeColor(SIGNAL,BG));
 clip(left,top,right-left,floor-top,()=>{
  const shade=soft(k,.06,.45);
  isolate(shade,()=>ln(x-207,line,x+207,line,themeColor(WHITE,SIGNAL),3.15));
  // Both lines share a face, size and tracking throughout the reveal.
  const title=(text,y,stage,rise)=>shift(stage,0,rise*(1-stage),()=>{
    if(DisplayTheme.light)return HorizonFace(text,480,y,93,803,INK,'center',19,7.5);
    type(text,480,y,166,WHITE,'center',-1.8+3*(1-k),500,'B',888)
  });
  title('LANDING',407,soft(k,.36,.94),56);
  title('COMPLETE',548,soft(k,.51,1),35);
  const light=bell(d-1.02,.32)*soft(k,.51,1);
  if(light>.02)isolate(soft(light,.02,.45),()=>{for(const sign of [-1,1]){
   const x0=480+sign*421;
   ln(x0,490,x0+sign*32*light,490,themeColor(WHITE,SIGNAL),2.38)
  }});
 });
 liner(x,y,1,0,1,4,0,0,soft(k,.07,.42))
}
// The deck starts and finishes at the same pivot points as the parked ship.
function deckRail(s,pos=1){
  const pct=s.v.model.resources?.boost,p=finite(pct)?cl(pct/100):0,z=s.boost;
  const heat=cl(z?.on||0),y=mix(390,437,pos);
  const ink=color(METAL,SIGNAL,heat);
  label('BOOST',50,y+8,ink,'left',21,2.15);
  const n=36;
  for(let i=0;i<n;i++){
    const x=149+i*6.65,amt=cl(p*n-i),edge=bell(i/n-p+.024,.06);
    const half=7+3*heat+2*edge;
    const fill=color(color(METAL,SIGNAL,heat),INK,edge*.68);
    ln(x-1.8,y+half,x+1.8,y-half,color(HAIR,fill,amt),4.1)
  }
  type(finite(pct)?readPct(pct)+'%':'--',466,y+10,31,color(INK,SIGNAL,heat),'right',.4,500,'B',74)
}
function arrival(s,t,fc,e){
 const dt=e.hold&&quiet?2.265:min(e.hold?2.265:Infinity,max(0,t-e.start*.001-(e.carry?.32:0))),active=e.id==='land',lift=e.id==='lift',go=e.id==='go',leaving=go||e.id==='depart';
 const f=s.v.model.flight,heading=f.heading??0,vs=f.vsi,alt=active?0:finite(f.radarAltitude)?max(0,f.radarAltitude):null;
 const l=page(s,t,'landing'),park=page(s,t,'park'),deploy=fc.gearAt(t*1000)??0;
 if(FlightUI.adaptiveDeck(s,t))s.l.base=FlightUI.adjustedBase(s,FlightUI.pilotState(s,t));
 const open=leaving?norm(dt,go?1.085:0,go?2.816:1.68):lift?norm(dt,2.265,3.96):active?0:1-norm(dt,0,1.651);
 const u=2.265+1.695*open;
 const a=leaving?1-smo(dt,go?1.28:.335,go?2.362:1.39):lift?1-smo(dt,2.787,3.46):active?1:smo(dt,.02,1.025);
 const ag=go?smo(dt,0,.545):lift?1:0;
 const switchToPark=active&&dt>=1.31;
 const impact=active?4*smo(dt,0,.115)+7.35*bell(dt-.135,.078)*soft(dt,0,.049)-1.96*bell(dt-.315,.091)+.666*bell(dt-.477,.073):
    lift?4*(1-smo(dt,0,.248)):0;
 const ko=active?onoff(dt,.544,1.321,1.997,2.73):0;
 const mount=lift?smo(dt,.035,.626):1;
 if(switchToPark){flyHdr(park,'','',0);vel(park,t);bottom(park,t)}
 else{
   const mode=l.l.status;
   if(lift){
     const b=soft(dt,2.94,3.63),d=soft(dt,3.11,3.92);
     Meridian.emblem(ctx,66,60,18,SIGNAL,1,.88*(sin(PI*mount)**2+sin(PI*b)**2));
     swapText(b>0?'LAUNCH':'FLIGHT',b>0?'FLIGHT':'LAUNCH',b>0?b:mount,101,69,27,3.3,INK,INK,'left',327,true);
     if(d>0)swapText('TAKE-OFF',s.l.status,d,910,69,25,2.5,SIGNAL,INK,'right',453);
     else swapText(park.l.status,'TAKE-OFF',soft(dt,.098,.77),910,69,25,2.5,INK,SIGNAL,'right',453);
   }else{
     Meridian.emblem(ctx,66,60,18,SIGNAL,1,.82*(sin(PI*a)**2+sin(PI*ag)**2));
     swapText('FLIGHT','LANDING',a,101,69,27,3.3,INK,INK,'left',327,true);
     if(go&&a===1)swapText(mode,'GO AROUND',ag,910,69,25,2.5,INK,HOT,'right',424);
     else if(active)swapText(mode,'TOUCHDOWN',soft(dt,0,.28),910,69,25,2.5,INK,HOT,'right',462);
     else swapText(s.l.status,go?'GO AROUND':mode,a,910,69,25,2.5,INK,go?HOT:INK,'right',462)
   }
   const split=mix(102,343,a),rise=soft(mount,.11,.91);
   if(mount<1)clip(25,99,508,353,()=>shift(1-soft(mount,0,.68),0,-85*mount,()=>vel(park,t)));
   clip(25,100,509,split-100,()=>shift(rise*soft(a,.12,.81),0,-222*(1-a)+68*(1-rise),()=>radarHeight(alt,vs,t,ag,active?soft(dt,0,.27):0)));
   clip(25,split,509,max(0,342-split),()=>shift(1-soft(a,.17,.86),0,231*a,()=>speedOnly(s,t)));
   const fade=soft(a,.13,.52);
   const approach=e.id==='approach';
   // One lane moves below the vertical rate before it rolls in.
   // Keep it there until the rate has cleared on departure.
   const pos=soft(a,.04,.47);
   const lane=approach||leaving||lift;
   if(lane)deckRail(s,pos);
   else if(active&&dt<.35)isolate(1-soft(dt,0,.35),()=>deckRail(s));
   if(!lane&&fade<1)clip(33,350,502*(1-fade),82,()=>shift(1-fade,0,17*fade,()=>reserve(t,s)));
   const shown=soft(a,.49,.883)*rise;
   if(shown>0)clip(22,343,502,95,()=>shift(shown,0,22*(1-shown),()=>radarHeight(alt,vs,t,ag,active?soft(dt,0,.27):0,e.hold)));
   if(lift){
    const mid=[l.l.base[0],s.l.base[1],s.l.base[2],park.l.base[0]];
    if(dt<2.84)changeFoot(park.l.base,mid,soft(dt,.118,.889),t);
    else changeFoot(mid,s.l.base,soft(dt,2.84,3.77),t)
   }else changeFoot(s.l.base,l.l.base,a,t)
 }
 const floorAlpha=active?1:quiet?Number(alt!==null):fc.surfaceAt(t*1000);
 const x=701+17*smo(u,2.04,3.18),hgt=(alt??fc.poseAGL??0)*mount;
 const clearance=1-Math.exp(-hgt*.139);
 const g=296+113*clearance;

 const y=231-33*clearance-98*smo(u,2.36,3.78)+impact;
 const scale=1-.086*clearance-.846*smo(u,2.365,3.742);
 const fold=smo(u,3.17,3.79);
 const lights=mount*(1-soft(u,2.68,3.22))*(active?1-soft(dt,0,.32):1);
 lattice(x,g,hgt,floorAlpha*(1-smo(u,2.21,2.869)));
 if(u<=2.26501)isolate(floorAlpha,()=>taxiStripe(x,g,color(SIGNAL,INK,active?soft(dt,0,.27):0),active||lift?dt:-1));
 else if(FlightUI.adaptiveDeck(s,t))FlightUI.deckSplit(u,s,x,g,t);
 else dialFromDeck(u,{s,heading,valid:finite(f.heading)},x,g);
 const low=y+scale*65,op=floorAlpha*(1-soft(u,2.19,2.71))*soft(g-low,18,69);
 if(op>.001){
   for(let i=0;i<3;i++){
    const wave=frac((t)*.89+i/3),v=mix(wave,1-wave,ag);
    const yy=mix(low+6,g-4,v),w=12+18*v;
    isolate(op*sin(wave*PI)**1.16*(1-sin(PI*ag)),()=>ln(x-w,yy,x+w,yy,HOT,2.73-v*.76))
   }
 }
 const memo=(1-smo(u,2.27,2.79))*(active?1-smo(dt,0,.339):lift?mount:smo(dt,.69,1.59));
 const names={DEPLOYING:'DEPLOYING',DEPLOYED:'GEAR DEPLOYED',RETRACTING:'RETRACTING',RETRACTED:'GEAR RETRACTED'};
 if(fc.gear&&names[s.v.model.context.gear]){
  const z=fc.gear,k=soft(t-z.at*.001,0,.24);
  shift(memo,0,14*(1-memo),()=>swapText(names[z.prev]||names[z.state],names[z.state],names[z.prev]?k:1,x,144,24,2.35,HOT,z.state.endsWith('ING')?HOT:METAL,'center',290))
 }
 if(ko<=0)isolate(1-soft(u,3.05,3.69),()=>liner(x,y,scale,fold,deploy,impact,smo(u,3.06,3.65),lights));
 else touchdownPlate(ko,t,dt)
}
function gearCycle(flight,t,fc,e,weight=1){
 const start=e.start*.001,end=e.end*.001,before=e.out;
 const k=quiet?1:weight*onoff(t,start,start+.642,end-.656,end);
 const open=fc.gearAt(t*1000)??0,state=before?open:1-open;
 const settled=fc.gear?.state===(before?'DEPLOYED':'RETRACTED');

 if(!k){cruise(t,flight);return}
 Meridian.emblem(ctx,66,60,18,SIGNAL,1,sin(PI*k)**2*.82);
 pageTitle('FLIGHT',101,69);
 swapText(flight.l.status,'LANDING GEAR',k,910,69,25,2.5,INK,INK,'right',452);
 vel(flight,t);
 const f=flight.v.model.flight;
 const big=soft(k,.29,.95),op=1-soft(k,.02,.45);
 const x=718,y=270;
 // Upper ticks keep heading. Lower ticks swing into twin travel gauges.
 isolate(finite(f.heading)?op:0,()=>{
  arc(x,y,158,0,PI,themeColor('#34393F','#B9C1CC'),1.26);
  for(let n=0;n<4;n++){
   const pos=deg(90*n-(f.heading??0));
   const [X,Y]=axis(x,y,pos,110);
   label('NESW'[n],X,Y+8,INK,'center',24,.3)
  }
 });
 band(x,y,158,-PI/2+.32*k,PI/2-.32*k,themeColor('#34393F','#B9C1CC'),1.26);
 for(let j=0;j<96;j++){
  const orig=bearingStroke(flight,j);
  const theta=deg(mod(j*3.75-(f.heading??0)+180,360)-180),angle=abs(theta);
  const side=theta<0?-1:1;
  if(angle<PI/2){
    isolate(1-k*soft(angle,1.006,1.56),()=>paintLine(orig));
  }else{
   const u=(angle-PI*.5)/(PI*.5),n=1-u;
   const progress=smo(k,.097*n,.878+.11*n);
   const bar=(a,h)=>[mix(x+sin(theta)*(159-a),x+side*(32+n*142),progress),mix(y-cos(theta)*(159-a),366-h,progress)];
   const ht=j%8===0?26:j%4===0?16:8;
   const amt=cl((open-n)*24+.5);
   const wave=bell(n-state,.084)*sin(PI*state)**.5;
   const tint=color(orig.tint,color(color(HAIR,color(themeColor('#CDD5D5','#282F37'),HOT,.38+.62*sin(PI*state)),amt),WHITE,wave),progress);
   ln(...bar(0,0),...bar(ht,8+amt*4+wave*11),tint,mix(orig.width,3.46,progress))
  }
 }
 shape('M -10 0 L 10 0 L 0 14 Z',x,94,1,SIGNAL);
 nums(headingText(f.heading),722,244-88*k,52-13*k,INK,'center',10,8.1);
 // Lift the model out of the compass midline. No deck grid in cruise.
 const reveal=smo(k,.245,.991);
 isolate(reveal,()=>{
   const center=263+17*reveal;
   clip(x-206*reveal,228,412*reveal,119,()=>{
     liner(x,center,.62+.28*reveal,0,open,0,0,.19+.81*sin(state*PI))
   });
   const latch=bell(state-.971,.081);
   for(let sign of [-1,1]){
    let xx=x+sign*(32+142*open);
    ln(xx,368,xx,345-9*sin(state*PI),color(SIGNAL,INK,latch),3.7)
   }
 });
 const tag=before?'DEPLOYED':'RETRACTED',move=before?'DEPLOYING':'RETRACTING';
 shift(big,0,18*(1-big),()=>swapText(move,tag,settled?soft(state,.785,1):0,718,427,37,2.35,HOT,INK,'center',340));
 bottom(flight,t)
}
function render(s,t,e,damage){
 if(!e||!['quad','missile','hit','lift','land','go','depart','approach','gear'].includes(e.id))return false;
 if(['hull','health','ended','planet'].includes(s.key))return false;
 const fc=s.extra.flight;
 if(quiet&&!e.hold&&['lift','go','depart','approach','land'].includes(e.id))return false;
 const flight=s.key==='flight'?s:page(s,t);
 rect(0,0,W,H,BG);
 const hit=event=>{
   const level=quiet?1:min(smo(t-event.start*.001,0,.32),smo(event.end*.001-t,0,.36));
   const z=s.boost;
   const b=event.compact!=null?soft(t-event.compact*.001,0,.21):soft(max(z.fan,z.lock,z.on),.03,.9);
   if(b<1)isolate(1-b,()=>damage(flight,t,event,level));
   if(b>0)isolate(b,()=>boostLane(flight,t,event,level))
 };
 if(e.id==='hit')hit(e);
 else if(e.id==='quad')battle(flight,t,fc,e,hit);
 else if(e.id==='missile'){
  const dt=t-e.start*.001;
  if(!quiet&&e.from&&fc.faces.length&&dt<.44&&e.from.index<fc.faces.length){
    const a=soft(dt,.02,.413);
    isolate(1-a,()=>hit(e.from));
    isolate(a,()=>missileOnly(flight,t,fc))
  }else missileOnly(flight,t,fc)
 }else if(e.id==='gear')gearCycle(flight,t,fc,e);
 else if(e.id==='approach'&&e.carry&&t-e.start*.001<.32){
   gearCycle(flight,t,fc,e.carry,1-smo(t-e.start*.001,0,.32))
 }else arrival(flight,t,fc,e);
 return true
}
return {deckRail,render,rim,upperRight,lowerRight,inventory,ringEvent,compassOrder,alertCore,arrowShip,bandPaint,readPct}
})();
