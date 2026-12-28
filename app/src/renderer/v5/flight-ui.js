'use strict';
// One type scale for all same-priority flight and defense alerts, in native canvas units.
const FlightAlertText = (()=>{
 const compact=Object.freeze({size:60,track:1.54,top:26,height:75,baseline:84.5,weight:600,face:'B'});
 const hero=Object.freeze({size:77,track:1.54*77/60,top:0,height:202,baseline:127.95,weight:600,face:'B'});
 function write(str,x,align='left',offsetY=0,style=compact){
   const {size,track,baseline,weight,face}=style;
   type(str,x,baseline+offsetY,size,ON_SIGNAL,align,track,weight,face);
 }
 return Object.freeze({compact,hero,write})
})();
function warningField(x,y,w,h,P,age,mini=false){
 if(P<.00001)return;
 const tone=FlightAlertText,style=mini?tone.compact:tone.hero;
 const height=style.height,slant=mini?height*.273:28,top=mini?style.top:0;
 const width=mini?312+slant:w;
 const a=mini?0:height*(1-P),on=soft(P,.13,.96);

 ctx.save();ctx.translate(x-(mini?(width+4)*(1-P):0),mini?0:y);
 const z=top+a;
 ctx.beginPath();ctx.moveTo(0,z);ctx.lineTo(width-slant*a/height,z);ctx.lineTo(width-slant,top+height);ctx.lineTo(0,top+height);ctx.closePath();ctx.clip();
 rect(0,z,width+1,height+1-a,SIGNAL);
 if(!mini&&P<.996)rect(0,z,width+1,(1-P)*5,WHITE);
 // No scale transform or maxWidth fitting is applied to the letters.
 tone.write('PULL UP',mini?14:16,'left',mini?0:height*.4*(1-on),style);
 const pos=mini?283:372,wing=mini?22:40;
 for(let j=0;j<2;j++){
    // Keep the two chevrons staggered on one continuous clock.
    const phase=mod(age-.348-j*.131+.366,.732)-.366;
    const wave=quiet||noFlash?0:bell(phase,.169);
    const r=soft(P,.14+j*.152,.82+j*.16);
    const alt=top+height/2+(mini?1:1.5)-(mini?19:37)*j-(mini?4:8.5)*wave+(1-r)*(mini?20:46);
    const col=color(j?ON_SIGNAL:'#AC3812',j?WHITE:ON_SIGNAL,wave);
    const d=(mini?5.7:9)+(mini?.8:1.2)*wave,b=mini?13:25;
    patch([[pos-wing,alt+b],[pos,alt],[pos+wing,alt+b],[pos+wing,alt+b+d],[pos,alt+d],[pos-wing,alt+b+d]],col)
 }
 ctx.restore()
}

// Native artboard. All animation inputs derive from the current instrument frame.
const FlightUI=(()=>{
const {titleBar,dial,word,connection,fault}=StudioParts;
let collectMarks=null;
// The stock production dial and each derivative instrument share all 96 bearings.
const CX=718,CY=270;
let EC;
DisplayTheme.watch(()=>{
 EC=SIGNAL;
});
const coords=(z,rad,cx=CX,cy=CY)=>[cx+rad*sin(z),cy-rad*cos(z)];
const mixPt=(A,B,k)=>[mix(A[0],B[0],k),mix(A[1],B[1],k)];
function swapDeck(a,b,index,k,t){
 const x=[35,272,486,703][index],w=[224,211,209,234][index];
 const old=[],now=[];old[index]=a;now[index]=b;
 if(k<=0){footSlot({base:old},index,t,0);return}
 if(k>=1){footSlot({base:now},index,t,0);return}
 clip(x,483,w,119,()=>{
    isolate(1-soft(k,.25,.92),()=>{ctx.translate(0,-121*k);footSlot({base:old},index,t,0)});
    isolate(soft(k,.12,.77),()=>{ctx.translate(0,121*(1-k));footSlot({base:now},index,t,0)});
 });
}
// Draw the same glyph outlines at every station on the short path between the dial and the footer.
function bearingFigures(s,z){
 if(z.anchored)return;const {q,dock,reading,low}=z;
 const text=headingText(reading);
 if(low){
    const h=mix(52,46,dock)-4.8*sin(PI*dock)**2;
    const gap=mix(8.1,9,dock);
    const w=numw(text,h,gap);
    const x=mix(722,718+w/2,smo(dock,.52,1))+4*sin(PI*dock)**2;
    const y=mix(244,540,dock);
    const warm=.93*sin(PI*dock)**2;
    nums(text,x,y,h,color(INK,EC,warm),'center',10+dock,gap);
 }else{
   const r=smo(q,.112,.494);
   clip(595,205,247,111,()=>isolate(1-soft(r,.06,.918),()=>{
     nums(text,722,244-67*r,52-5*r,INK,'center',10,8.1);
   }));
 }
}
function cardinals(s,z){
 const r=smo(z.q,.006,.312);
 if(r>=1||!finite(z.reading))return;
 const f=s.v.model.flight;
 for(let j=0;j<4;j++){
   const az=deg(j*90-f.heading);
   const [x,y]=mp(718,270,az,110+25*r);
   isolate(1-r,()=>label('NESW'[j],x,y+8,INK,'center',24,.3))
 }
}
function curveTrace(p0,p1,src,weight,clr){
 ctx.beginPath();ctx.strokeStyle=clr;ctx.lineWidth=weight;ctx.lineJoin='round';ctx.lineCap='round';
 let count=90;
 for(let i=0;i<=count;i++)ctx.lineTo(...src(mix(p0,p1,i/count)));
 ctx.stroke();
}

// A single instrument owns the right half. The same marks supply every hand-off.

function pilotState(s,t){
 const a=s.adaptive,b=s.brief,stage=a.mode;
 const dt=t-b.modeAt/1000,enter=stage!=='PLANET';
 const mode=enter?stage:b.prior;
 const low=mode==='LOW',deep=mode==='DEEP',backup=mode==='ALT';
 const k=b.modeAt/1000,reading=a.bearing;
 const anchor=round((b.anchor??reading??0)/3.75);
 const gap=ang(deg(anchor*3.75),deg(reading??0));
 let q=!low&&!deep&&!backup?0:quiet?+enter:enter?norm(dt,0,1.34):1-norm(dt,0,1.42);
 const time=!b.risk?-10:t-b.entry/1000,left=b.clear===-Infinity?-10:t-b.clear/1000;
 const u=!b.risk?0:quiet?+a.risk:smo(time,.001,.426)*(1-smo(left,.023,.683));
 const press=soft(time,0,.193)*(1-soft(left,.17,.61));
 const pulse=quiet||noFlash?0:bell(mod(time-.064,.732)-.366,.154);
 const restore=quiet||b.releaseAt==null?0:1-smo(t-b.releaseAt*.001,0,.34);
 const alert={u,press,pulse,time,left,restore,mode:quiet?u:soft(time,0,.215)*(1-soft(left,.24,.575))};
 if(b.risk)q=1;
 const p=smo(q,0,1),dock=low?smo(q,.097,.839):0;
 const settle=quiet?0:bell(dt-1.33,.146);
 const calm=quiet?+b.calm:b.calm?smo(t-b.calmAt/1000,0,.805):1-smo(t-b.calmAt/1000,0,.39);
 return {t,stage,q,p,k,enter,low,deep,backup,reading,anchor,gap,dock,settle,calm,alert,scale:56,
  agl:a.agl,msl:a.altitudeMSL,vs:a.vertical,trace:b.trace||[],rate:a.acceleration,g:a.g}
}
function heightMeter(tag,h){
 return meter(tag,numeric(abs(h)>9999?h/1000:h,abs(h)>9999?1:0),finite(h)?abs(h)>9999?'km':'m':'')
}
// Animate only the link in the existing header. Never draw a second
// dial, speed, footer or a second flight scene for a coupling change.
function coupling(s,z){
 const e=s.extra.clutch;
 if(!e||s.brief?.risk||s.horizon||s.extra.ann||s.v.alarms.length||s.v.proxBand||
    s.boost?.held||s.extra.rim||s.v.stale||s.overlay)return;
 const dt=z.t-e.start*.001;
 const k=quiet?1:smo(dt,.02,.44),open=e.to?1-k:k;
 const p=quiet?1:min(smo(dt,0,.14),1-smo(dt,1.24,1.55));
 const caption=e.to?'COUPLED':'DECOUPLED';
 const mode=s.v.model.flight.masterMode||'';
 const status=(mode?mode+'   /   ':'')+caption;
 const x=910-min(275,metricWidth(status,25,2.5,'B',600))-44;
 isolate(p,()=>{
   rect(536,36,393,47,BG);
   rollStatus(s,z.t,status,910,69,275,e.to?INK:SIGNAL);
   ctx.translate(x,60);ctx.scale(.66,.66);
   for(const j of [-1,1]){
     ctx.save();ctx.translate(j*(11+12*open),0);ctx.rotate((j>0?PI:0)-.60*open);
     shape('M13 -14 H-3 A14 14 0 0 0 -3 14 H13',0,0,.95,color(INK,SIGNAL,open),3.8);
     ctx.restore()
   }
   ln(-12+10*open,0,12-10*open,0,color(INK,BG,open),4)
 })
}
function flightLabel(s,z,opacity=1){
 const {q,low,deep,backup,t,calm,alert}=z;
 if(opacity<=0)return;
 const labelText=(name,other,k)=>{
   if(name===other)label(name,277,69,EC,'left',23.3,2.34);
   else word(name,other,277,69,k,'left',EC,EC,23.3,2.34,277,33);
 };
 isolate(opacity,()=>{
    ln(238,71,248,49,MID,2.22);
    coupling(s,z);
    if(low)labelText('PLANETARY','LOW ALTITUDE',soft(q,.19,.74));
    else if(deep)labelText('PLANETARY','DEEP SPACE',soft(q,.19,.74));
    else if(backup)labelText('PLANETARY','ALTITUDE',soft(q,.21,.72));
    else labelText('PLANETARY','PLANETARY',0);
    if(deep&&calm>0){
       rect(264,36,286,45,BG);labelText('DEEP SPACE','CRUISE',calm)
    }
    if(alert.mode>0){
       rect(264,36,286,45,BG);labelText('LOW ALTITUDE','TERRAIN',alert.mode);
    }
 })
}
function adjustedBase(s,z){
 const m=s.v.model,b=s.l.base.slice();
 if(z.deep){
   b[0]=meter('Q-FUEL',numeric(m.resources.qf),'%');b[3]=meter('H-FUEL',numeric(m.resources.h2),'%')
 }else if(z.low||z.backup){
    b[0]=!finite(z.agl)?heightMeter('RADAR ALT',null):heightMeter('ALT MSL',z.msl);
    if(z.low)b[3]=meter('HEADING',headingText(z.reading));
 }
 return b
}
function calmFuel(t,x,tag,level,k,start){
 const h=46+12*k;
 const wordY=520-11*k;
 label(tag,x,wordY,DIM,'left',23,2.4);
 const w=nums(numeric(level),x,586-h,h,INK,'left',11-1*k,9);
 type('%',x+w+9,585,31+3.75*k,METAL,'left',-.3,400,'M');
 if(k>.002&&finite(level)){
    const y=607,ww=186,light=norm(t,start+.75,start+2.41);
    const edge=x+ww*cl(level/100)*k;
    ln(x,y,x+ww*k,y,HAIR,2);
    ln(x,y,edge,y,METAL,2.22);
    dot(edge,y,3.84*k,EC);
    if(light>0&&light<1){
       const xp=mix(x,edge,light);
       isolate(sin(PI*light)**1.32,()=>ln(xp-15,y,xp+14,y,WHITE,3.37))
    }
 }
}
function deck(s,z){
 const {q,low,deep,dock,t,alert,calm}=z;
 const b=s.l.base;const free=low?smo(q,.334,.474)*(1-smo(q,.567,.754)):deep?smo(q,.29,.451)*(1-smo(q,.605,.748)):0;
 const x=deep?805:775,sep=free*(deep?96:105);
 if(free>.0001){
    ln(50,465.72,x-sep,465.72,HAIR,1.52);
    ln(x+sep,465.72,910,465.72,HAIR,1.52);
    for(const side of [-1,1]){const xx=x+side*sep;let k=sin(PI*free);isolate(k,()=>ln(xx,465.72,xx+side*30*k,465.72,EC,2))}
 }else bottomRule();
 let a=adjustedBase(s,z);
 const fps=s.brief?.fps;
 ctx.save();
 if(fps&&!quiet)ctx.translate(0,9*smo(t-fps.born*.001,0,.435)*(fps.active?1:1-smo(t-fps.exit*.001,0,.36)));
 if(deep&&calm>0)calmFuel(t,50,'Q-FUEL',s.v.model.resources.qf,calm,s.brief.calmAt/1000);
 else if(alert.u>0||alert.restore>0){
   swapDeck(a[0],meter('VELOCITY',numeric(s.v.model.flight.speedMps),'m/s'),0,max(alert.u,alert.restore),t)
 }else if(deep)swapDeck(b[0],a[0],0,smo(q,.125,.733),t);
 else swapDeck(b[0],a[0],0,smo(q,.367,.87),t);
 footSlot(s.l,1,t,0);
 ctx.restore();ctx.save();ctx.translate(0,12*coolAmount(t,s.extra?.cooldown));
 footSlot(s.l,2,t,0);
 if(deep){
   const available=smo(q,.559,.956);
   if(calm>0)calmFuel(t,718,'H-FUEL',s.v.model.resources.h2,calm,s.brief.calmAt/1000);
   else clip(699,480,231,122,()=>isolate(available,()=>{
     ctx.translate(0,82*(1-available));
     footSlot({base:a},3,t,0)
   }));
 }else if(low){
   const gt=1-smo(q,.096,.403),ht=smo(q,.704,.968);
   clip(696,482,245,124,()=>isolate(gt,()=>{ctx.translate((1-gt)*55,0);footSlot(s.l,3,t,0)}));
   isolate(ht,()=>label('HEADING',718+(1-ht)*24,520,DIM,'left',23,2.4))
 }else footSlot(s.l,3,t,0);ctx.restore()
}
// A polar split keeps every tick in its own angular sector. Cardinal letters retract;
// the two halves of the heading index follow the opening towards the rate needles.
function verticalStudy(s,z){
 const {q,p,t,low,anchor,gap,scale}=z;
 const axial=z.vs??0,altitude=z.agl??z.msl;
 const flag=z.alert,act=flag.u;
 const yCore=mix(270,259,p),radius=mix(159,184,p);

 const actual=cl(-axial/scale,-1,1);
 const sweep=.823;
 const flare=bell(q-.515,.214);
 const degrees=deg(3.75);
 const grow=(x)=>{
    const pod = smo(q,.03+.118*(1-x),.752+.172*(1-x));
    if(!low)return pod;
    // Part the bottom sector first to hold the clear width for the descending numeral block.
    return mix(pod,smo(q,.002,.386),smo(x,.35,.995));
 };
 const sampleArc=(u,side,rad,k,j=0)=>{
    const a=Math.PI*u*side+gap+(side===1?0:0);
    const dest=side*(PI/2+(u*2-1)*sweep);
    let angle=mix(a,dest,k);
    const pulse=sin(PI*k);
    const rr=rad+5.8*pulse;
    let t1=mp(CX,yCore,angle,rr);
    return t1
 };
 cardinals(s,z);
 const fill=smo(q,.421,.928),lift=smo(q,.17,.782);
 for(let side of [-1,1]){
   // Open a matched slot above and below. The original outside ring remains visible.
   const source=u=>sampleArc(u,side,radius-1,grow(u));
   curveTrace(0,1,source,1.26+.24*p,color(themeColor('#34393F','#B9C1CC'),themeColor('#41494E','#A4B1BD'),p));
   for(let slot=0;slot<48;slot++){
     const j=side===1?slot:-(slot+1),i=mod(anchor+j,96),old=bearingStroke(s,i);
     const u=slot/47;
     const k=grow(u);
     if(k<=.000001){if(collectMarks)collectMarks[i]=old;else paintLine(old);continue}
     let theta=gap+j*degrees;
     const v=(slot-23.5)/23.5;
     const final=side*(PI/2+v*sweep);
     const angle=mix(theta,final,k);
     const w=sin(PI*k);
     const open=radius+5.8*w;
     const big=slot===0||slot===47||slot%6===0&&slot<24||(47-slot)%6===0&&slot>=24;
     const travel=fill*actual;
     const hot=+(v*travel>0)*cl((abs(travel)-abs(v))*23.5+.71);
     const tone=big?color(INK,MID,.54*abs(v)):color(themeColor('#9CA6AB','#536170'),themeColor('#555F64','#9AA1A9'),abs(v)*.91);
     const sheen=bell(q-(.23+.44*(1-u)),.097)*(.55+.35*big);
     let col=color(color(old.tint,color(tone,EC,hot),k),EC,sheen);
     const retrace=flag.press*max(bell(flag.time-.10-.27*(1-v),.096),bell(flag.time-.85-.26*(1-v),.096),bell(flag.time-1.6-.26*(1-v),.12));
     col=color(col,hot>.65?INK:EC,.96*retrace);
     let beam=bell((v-travel),.083)*fill;
     let h=mix(i%8===0?26:i%4===0?16:8,big?21:10,k)+sheen*7.6+beam*3+retrace*7;
     const weight=mix(old.width,(big?3.26:2.12)+.6*hot,k);
     if(collectMarks)collectMarks[i]=lineCircle(CX,yCore,angle,open,open-h,col,weight);else polar(CX,yCore,open,angle,open-h,angle,col,weight);
   }
 }
 const diverge=smo(q,.004,.775);
 const drive=smo(q,.384,.957);
 for(const side of [-1,1]){
   const rot=side*(diverge*PI/2+actual*sweep*drive);
   const apex=mix(162,radius-41,diverge);
   const tip=mp(CX,yCore,rot,apex);
   const shaft=smo(q,.302,.847);
   const r=apex+15*shaft;
   if(shaft>.0001){
     const start=mp(CX,yCore,rot,apex+41*shaft);
     const end=mp(CX,yCore,rot,apex+58*shaft);
     ln(...start,...end,BG,8.6*shaft);
     ln(...mp(CX,yCore,rot,apex+9),...end,EC,3.84*shaft);
   }
   const hi=12.4+smo(q,0,.32)*3.4;
   const wide=10-2.28*diverge;
   ctx.save();ctx.translate(...tip);ctx.rotate(rot);
   patch([[0,0],[(wide*side),-hi],[mix(0,-wide*side,shaft),-hi]],EC);
   ctx.restore();
 }
 // Double-sided zero gates.
 isolate(lift,()=>{
    for(let side of [-1,1]){
      const mm=(r)=>[CX+side*r,yCore];
      ln(...mm(167),...mm(191),INK,2.8);
    }
 });
 const l=smo(q,.516,.872);
 const n=smo(q,low?.422:.332,low?.784:.744);
 const foot=smo(q,low?.581:.498,.927);
 const center=CX;
 if(l>.001)isolate(l,()=>{
    const offset=(1-l)*21;
    type(!finite(z.agl)&&finite(z.msl)?'ALT MSL':'RADAR ALT',center,139+offset,23.2,color(METAL,EC,act),'center',2.28,600,'B',174)
 });
 if(n>.001)isolate(n,()=>{
    const offset=20*(1-n),km=abs(altitude)>9999;
    const fixed=numeric(km?altitude/1000:altitude,km?1:0);
    const breathing=flag.press*flag.pulse;
    const h=min(87+7.5*act+1.86*breathing,23600/max(1,numw(fixed,100,8.35)));
    const valCol=color(INK,EC,act*(.94-.29*breathing));
    nums(fixed,center,207+offset-h/2,h,valCol,'center',9.15,8.35);
    if(finite(altitude))type(km?'km':'m',center,284+offset,30,METAL,'center',-.4,400,'M');
 });
 if(foot>.001)isolate(foot,()=>{
    const y=350+(1-foot)*28;
    const dir=smo(axial,.02,1.16),a=abs(axial);
    label('VERTICAL SPEED',CX,y,METAL,'center',20.0,2.01);
    const text=finite(z.vs)?a.toFixed(1):'--';
    const h=min(45,15100/max(numw(text,100,8.9),1)),w=numw(text,h,8.9);
    const width=w+33.5+11+metricWidth('m/s',27,0,'M',400);
    const x=CX-width*.5;
    const baseline=y+63;
    const col=color(INK,EC,act*.32);
    const X=x+10.5,Y=baseline-21;
    isolate(soft(abs(axial),.02,.44),()=>ln(X-10.2,Y,X+10.2,Y,col,h*.094));
    if(dir>0)ln(X,Y-10.2*dir,X,Y+10.2*dir,col,h*.094);
    nums(text,x+33.5+w,baseline-h,h,col,'right',10.6,8.9);
    type('m/s',x+33.5+w+11,baseline-1,27,METAL,'left',-.4,400,'M');
    const seg=104*foot;
    ln(CX-seg,308,CX+seg,308,HAIR,1.65);
    isolate(act,()=>{
      const lx=seg*cl((120-altitude)/95);
      ln(CX-lx,308,CX+lx,308,EC,2.78)
    })
 });
 bearingFigures(s,z);
}
// Divide the 96 live bearings between a signed acceleration axis, a short speed history
// and a load sector. The original orange pointer runs along the new speed trace.
function accelStudy(s,z){
 const {t,q,p,gap,anchor}=z;
 const ax=z.rate??0,a=cl(ax/36,-1,1),force=z.g;
 const x0=539,x1=897,B=244,X=832,Y=351,RR=76,phi=2.045;
 // Locate by sample time so a slow or irregular link never stretches the time axis.
 const samples=z.trace,end=samples.at(-1)?.[0]??0;
 const history=samples.map(row=>row[1]);
 const startAt=cl(1+((samples[0]?.[0]??end)-end)/10000);
 const speedAt=u=>{
   const at=end+(u-1)*10000;
   let lo=0,hi=samples.length-1;
   if(hi<0)return 0;
   while(lo<hi){const i=(lo+hi)>>1;if(samples[i][0]<at)lo=i+1;else hi=i}
   if(!lo)return samples[0][1];
   const [x,a]=samples[lo-1],[y,b]=samples[lo];return mix(a,b,cl((at-x)/(y-x)))
 };
 if(!history.length)history.push(0);
 const mid=(min(...history)+max(...history))*.5,spanV=max(72,(max(...history)-min(...history))*1.22);
 const curve=u=>[mix(x0,731,u),mix(391,292,cl(.5+(speedAt(u)-mid)/spanV))];
 const corner=(u,r=RR)=>mp(X,Y,mix(-phi,phi,u),r);
 const tip=cl(force/10);
 const grow=(u,n)=>smo(q,n===0?.03+.12*abs(2*u-1):n===1?.06+.111*(1-u):.074+.08*u,n===0?.83+.09*abs(2*u-1):n===1?.869+.112*(1-u):.884+.111*u);
 const shapeStart=(u,n,k)=>{
   const t=(n===0?-24+48*u:n===1?72-28*u:44-20*u)*TAU/96+gap;
   const start=coords(t,158);
   const end=n===0?[mix(x0,x1,u),B+1]:n===1?curve(u):corner(u);
   const pt=mixPt(start,end,k);
   const bump=sin(PI*k);
   pt[0]+=bump*(n===2?20:(u-.5)*22);
   pt[1]+=bump*(n===0?-9:n===1?11:-20)*sin(u*PI);
   return pt
 };
 const pathAt=(u,n)=>shapeStart(u,n,grow(u,n));
 cardinals(s,z);
 const warmed=smo(q,.512,.883);
 for(let j=-24;j<72;j++){
   const n=j<=24?0:j<=44?2:1;
   const u=n===0?(j+24)/48:n===1?(72-j)/28:(44-j)/20;
   const idx=mod(anchor+j,96);
   const A=bearingStroke(s,idx),k=grow(u,n),kn=sin(PI*k);
   if(k<=.00001){if(collectMarks)collectMarks[idx]=A;else paintLine(A);continue}
   const zero=j===0,big=j%6===0,axis=(u-.5)*2;
   const energy=n===2?soft(tip-u,-.016,.026):n===0?cl((abs(a)-abs(axis))*24+1)*+(axis*a>0):0;
   const tint=n===2?color(j%5===4?themeColor('#CED3D2','#353F47'):themeColor('#68747A','#868D95'),EC,energy):n===0?color(zero?INK:big?METAL:themeColor('#66737B','#878E96'),EC,energy):color(themeColor('#3D474D','#AFBAC4'),themeColor('#67767A','#848B93'),smo(u,.12,1));
   const th=n===2?2.26+energy*.94:n===0?zero?3.7:big?2.93:2.24+energy*.46:1.76;
   const shimmer=bell(q-(n===0?.287+.39*u:.624-.29*u),.13)*kn*(n===0?.95:.54);
   const col=color(color(A.tint,tint,k),EC,shimmer);
   const root=pathAt(u,n);
   const yaw=deg(j*3.75)+gap;
   const reach=n===0?zero?25:big?19:!(j%3)?14:9.5:n===1?403-(curve(u)[1]+10):j%5===4?14:9;
   const old=idx%8===0?26:idx%4===0?16:8;
   const mag=mix(old,reach,k)+kn*(n===0?17:8)*(.55+.45*sin(u*PI));
   let theta=n===2?yaw+ang(mix(-phi,phi,u),yaw)*k:n===0?yaw*(1-k):mix(yaw,PI,k);
   let A1=[...root],A2;
   const vec=[-sin(theta)*mag,cos(theta)*mag];
   if(n!==2){
     let d=smo(k,.05,.983);
     A1[0]-=vec[0]*d;A1[1]-=vec[1]*d;if(n===1)A1[1]+=10*k;
   }
   A2=[A1[0]+vec[0],A1[1]+vec[1]];
   const weight=mix(A.width,th,k)*(1-z.calm*(n===0?.53:.22));
   if(n===1&&u<startAt&&!collectMarks&&k>.99)continue;
   if(collectMarks)collectMarks[idx]=segment(A1,A2,col,weight);else ln(...A1,...A2,col,weight)
 }
 const v=smo(q,.38,.924);
 const m=color(themeColor('#34393F','#B9C1CC'),themeColor('#576165','#989FA7'),v);
 curveTrace(0,1,u=>pathAt(u,0),1.24+v*.45,m);
 const hue=gradient(x0,0,731,0,[0,color(themeColor('#34393F','#B9C1CC'),themeColor('#727E84','#7C838B'),v)],[.38,color(themeColor('#34393F','#B9C1CC'),themeColor('#CCD2D6','#2B323A'),v)],[.69,color(themeColor('#34393F','#B9C1CC'),INK,v)],[.955,color(themeColor('#34393F','#B9C1CC'),EC,v)],[1,color(themeColor('#34393F','#B9C1CC'),EC,v)]);
 curveTrace(startAt*v,1,u=>pathAt(u,1),1.25+v*2.08,hue);
 curveTrace(0,1,u=>pathAt(u,2),1.26+v*.39,color(themeColor('#34393F','#B9C1CC'),themeColor('#545F64','#8B98A6'),v));
 const read=smo(q,.78,.974);
 isolate(read,()=>{
   if(tip>.001)arc(X,Y,RR,-PI/2-phi,-PI/2-phi+2*phi*tip,EC,3.23);
   if(finite(force)){dot(...corner(tip),7.13,BG);dot(...corner(tip),4.96,EC)}
   if(!finite(z.rate))return;
   if(samples.length)dot(...curve(startAt),3.66,METAL);
   const j=CX+(x1-x0)*.5*a;
   ln(j,B-27,j,B+3,EC,3.7);
   patch([[j,B-22],[j-6.4,B-30],[j+6.4,B-30]],EC);
 });
 bearingFigures(s,z);
 // A single pointer follows the rim to the live end of the ten second graph.
 const spin=smo(q,.044,.702);
 const target=pathAt(1,1),rest=smo(q,.336,.884);
 const pt=mixPt(mp(CX,CY,spin*1.82,176+6*sin(PI*spin)),target,rest);pt[1]-=45*bell(q-.597,.135)*sin(PI*rest);
 const morph=smo(q,.26,.617);
 ctx.save();ctx.translate(...pt);ctx.rotate(spin*PI/2);
 isolate(1-morph,()=>shape('M -10 0 L 10 0 L 0 14 Z',0,0,1-.57*morph,EC));
 dot(0,5*(1-morph),8.5*morph*morph,BG);
 dot(0,5*(1-morph),(6+.7*z.settle)*morph,EC);
 ctx.restore();
 isolate(.39*z.calm,()=>rect(530,265,212,158,BG));
 const l=smo(q,.455,.797),u=smo(q,.614,.917);
 if(l>0)isolate(l,()=>label('ACCELERATION',CX,119+(1-l)*13,METAL,'center',22.8,2.52+(1-l)*1.52));
 if(u>0)isolate(u,()=>{
   const cy=140-10*(1-u);
   const absn=finite(z.rate)?Math.abs(ax).toFixed(1):'--',dx=34;
   const h=min(62,20500/max(1,numw(absn,100,8.9)));
   const widths=max(numw('00.0',h,8.9),numw(absn,h,8.9)),unit=metricWidth('m/s²',29,-.42,'M',400);
   const sx=CX-(widths+unit+2*dx)*.5+11;
   const pos=sx+dx+widths;
   const signL=pos-numw(absn,h,8.9)-40;
   const rise=soft(ax,0,.7);
   isolate(soft(abs(ax),.033,.50),()=>{
      ln(signL,cy+31,signL+27,cy+31,INK,5.58);
      if(rise>0)ln(signL+13.5,cy+31-rise*13.5,signL+13.5,cy+31+rise*13.5,INK,5.58)
   });
   nums(absn,pos,cy,h,INK,'right',9.62,8.9);
   type('m/s²',pos+15,cy+h-1,29,METAL,'left',-.42,400,'M');
 });
 const detail=smo(q,.79,.99);
 isolate(detail,()=>{
   // The trace itself carries the divisions. Keep the caption row clear,
   // including during the fold and when a fallback font is wider.
   const y=438+8*(1-detail);
   type('VELOCITY',x0,y,19.8,METAL,'left',2.12,600,'B',122);
   type('10 s',731,y,19.8,METAL,'right',1.79,600,'B',50);
 });
 // Carry the original G readout across the footer, settling after the hoop has opened.
 const travel=smo(q,.252,.967),labelPhase=smo(q,.333,.99);
 const fmt=numeric(force,1);
 const size=min(mix(46,43,travel)-6.94*sin(PI*travel)**2,9400/max(1,numw(fmt,100,9)));
 const uPx=mix(31,25,travel),gapG=mix(9,7.5,travel);
 const wid=numw(fmt,size,9),ux=metricWidth('G',uPx,-.3,'M',500);
 const start=mix(718,X-(wid+gapG+ux)*.5,travel)+6*sin(PI*travel)+20*bell(travel-.77,.15)*sin(PI*travel);
 const yy=mix(540,Y-20,travel);
 const colorKey=color(INK,EC,.84*sin(PI*travel)**2);
 const ss=nums(fmt,start,yy,size,colorKey,'left',mix(11,10.22,travel),9);
 type('G',start+ss+gapG,yy+size-1,uPx,METAL,'left',-.3,500,'M');
 isolate(1-smo(q,.13,.36),()=>label('G-FORCE',718,520-27*smo(q,.13,.361),DIM,'left',23,2.4));
 isolate(read,()=>label('G-FORCE',X,438+8*(1-read),METAL,'center',19.8,2.04));
}

'use strict';
// A protected strip below the primary number. None of its geometry is
// borrowed by the escape message; orange rails and typography never cross.
function boostPose(s,z){
 const {t}=z;
 const N=s.v.model.resources.boost,ctl=s.extra.flight?.boost;
 const age=t-(ctl?.start??-1e7)/1e3;
 const rel=t-(ctl?.release??-1e7)/1e3;
 const full=t-(ctl?.full??-1e7)/1e3;
 const burst=span(full,0,.32,1.12,1.57);
 const edge=ctl?cl(s.extra.flight.height(ctl,t*1000)):0;
 const burnt=ctl?.empty>=0&&ctl?.empty>=ctl?.start?t-ctl.empty*.001:-1;
 const low=ctl?.low>=0&&ctl?.low>=ctl?.start?t-ctl.low*.001:-1;
 const regen=ctl&&ctl.regen>=0&&ctl.regen>=ctl.release&&!ctl.held?smo(t-ctl.regen*.001,0,.28)*(ctl.full>=ctl.release?1-smo(full,0,.22):1):0;
 const engaged=ctl?.held||false;
 const open=max(edge,burst,.82*regen,ctl?.full>=ctl?.release&&ctl?.full>=0&&!engaged ? .8*(1-soft(full,.20,.34)):0);
 return {N,ctl,age,rel,burst,full,edge,burnt,low,regen,engaged,open}
}
function protectedRail(s,z){
 const {t}=z;
 const a=boostPose(s,z);
 const {N,ctl,age,rel,burst,full,edge,burnt,low,regen,engaged,open}=a;
 const empty=burnt>=0?soft(burnt,0,.11)*(1-soft(rel,0,.195)*(+!engaged)):0;
 const lowNow=low>=0?soft(low,0,.125)*(1-soft(burnt,0,.195))*(1-(!engaged?soft(rel,.0,.21):0)):0;
 const beat=quiet||noFlash?0:empty>.12?.5-.5*cos(TAU*burnt/.39):lowNow>.1?.5-.5*cos(TAU*low/.716):.5-.5*cos(TAU*max(0,full)/.62);
 const power=max(empty,lowNow,burst);
 const whiteHot=power*beat;
 const textTint=color(color(METAL,EC,max(edge,burst)),WHITE,.81*whiteHot);
 const X=mix(155,52,open),X1=mix(422,392,open);
 const Y=mix(390,408,open);
 const inc=norm(age,0,.673);
 const extra=span(age,.0,.116,.44,.674);
 const q=norm(full,.043,1.082);
 // Right anchor and percentage remain steady as the label lifts above the rail.
 const tagX=50,tagY=400-32.2*open;
 const aa=max(edge,burst);
 const current=empty>.015?'EMPTY':lowNow>.015?'LOW':burst>.035?'READY':regen>.1?'REGEN':'ACTIVE';
 label('BOOST',tagX,tagY,textTint,'left',23,2.3);
 const more=soft(open,.28,.8);
 isolate(more,()=>{
   const w=soft(power,0,.63);
   const mark=136;
   ln(mark,tagY+2,mark+6,tagY-16,color(MID,EC,aa),2.14);
   const ink=color(color(METAL,EC,aa),INK,whiteHot*.79);
   const outT=current==='EMPTY'?empty:current==='LOW'?lowNow:current==='READY'?burst:current==='REGEN'?regen:edge;
   type(current,155,tagY+6*(1-outT),23,ink,'left',2.15,600,'B',133);
   if(current==='ACTIVE'){
     let r=norm(age,.1,.812),visible=min(r,1-r);
     isolate(soft(visible,0,.16),()=>ln(248,tagY-8,248+144*r,tagY-8,EC,1.87))
   }
 });
 const hv=mix(22,32.5,open),vy=mix(380,388.85,open);
 const token=!finite(N)?'--':N<.0001?'0':String(max(1,min(N<99.5?99:100,round(N))));
 const u=23+2*open,unitw=u*.78+5;
 const tint=color(INK,EC,(lowNow+empty)*.92*(1-.84*beat));
 nums(token,510-unitw,vy,hv,tint,'right',mix(12.8,10.42,open),7.4);
 type('%',510,vy+hv-1,u,tint,'right',0,500,'M');
 for(let i=0;i<41;i++){
    const f=i/40,x=mix(X,X1,f);
    const act=cl((N||0)*.41-i);
    const wake=bell(f-(N||0)/100+.013,.052)*act;
    const on=bell(f-mix(-.25,1.27,inc),.133)*extra;
    const done=bell(f-mix(-.24,1.2,q),.164)*burst;
    const h=10.2+open*10.7+4.45*(on+done)+regen*wake*3.4;
    const sl=2.22+2.17*open,w=4.15+1.87*open;
    const stub=color(themeColor('#3D474B','#AFBAC4'),themeColor('#FF602A','#E94F1B'),empty*(.32+.44*beat)+lowNow*.143);
    const bright=color(color(themeColor('#C9D0D2','#45515B'),EC,aa),WHITE,min(1,.98*on+.94*done+.82*wake*regen+.42*whiteHot));
    const colorHere=color(stub,bright,act);
    patch([[x-sl-w/2,Y+h],[x+sl-w/2,Y-h],[x+sl+w/2,Y-h],[x-sl+w/2,Y+h]],colorHere)
 }
}
function normalSpeed(s,z){
 const {alert,t}=z;
 const p=alert.u;
 if(!p&&alert.restore){
    const k=alert.restore;
    clip(25,104,503,229,()=>isolate(1-.68*k,()=>{
      ctx.translate(0,31*k);primary(s,s.l,t,0)
    }));
    isolate(k,()=>ln(50,331,50+455*k,331,METAL,2))
 }else if(!p){
    clip(25,104,503,229,()=>primary(s,s.l,t,0))
 }else{
   clip(31,105,483,225,()=>{
      const k=1-p;
      isolate(1-soft(p,.02,.75),()=>{
         ctx.translate(0,-157*p);
         primary(s,s.l,t,0)
      })
   });
   warningField(49,119,455,202,p,alert.time);
 }
 protectedRail(s,z)
}
function quadTerrain(s,z,part){
 const {time,left,u}=z.alert;
 if(u<=0)return;
 // The west shield and both right-hand warnings keep their existing anchors.
 // The upper left and hull data bay switch to vertical telemetry, in place.
 const incoming=u;
 const x=34;
 const shieldFade=soft(u,0,.42);
 isolate(shieldFade,()=>{
   if(part!=='readings')rect(16,16,300,95,BG);
   if(part!=='warning')rect(28,462,270,160,BG)
 });
 if(part!=='warning')isolate(soft(u,.34,1),()=>{
    const dx=-52*(1-incoming);
    ctx.translate(dx,0);
    const meterY=487;
    label('RADAR ALT',x,meterY,EC,'left',21.5,2.19);
    const val=String(round(z.agl)),w=nums(val,x,meterY+13,47,INK,'left',10.1,8.2);
    type('m',x+w+10,meterY+59,28,METAL,'left',-.42,400,'M');
    ln(x,563,284,563,HAIR,1.4);
    const vs=z.vs,str=finite(vs)?(vs>0?'+':'')+vs.toFixed(1):'--';
    type(str+' m/s',x,608,33.7,INK,'left',.08,500,'M',245);
 });
 const v=quiet?u:smo(time,.017,.358)*(1-smo(left,.066,.607));
 if(part!=='readings')warningField(0,26,332.475,75,v,time,true)
}
function coolAmount(t,cue){
 if(!cue)return 0;
 if(quiet)return +(cue.end==null);
 const stop=cue.end==null?t:cue.end*.001;
 return smo(Math.min(t,stop)-cue.start*.001,0,.36)*(1-smo(t-stop,0,.32))
}
function coolRule(t,cue,right=910,y=465.75,room=310){
 const u=coolAmount(t,cue);if(!u||room<100)return;
 const k=min(1,room/310);
 ctx.save();ctx.translate(right,y);ctx.scale(k,k);
 clip(-310*u,-19,310*u,38,()=>{
   rect(-310,-17,310,34,BG);
   const dx=12*(1-u);
   for(let i=0;i<3;i++){
     const x=-278+i*15+dx;
     const glow=quiet?1:.64+.36*sin((t-cue.start*.001)*5+i*1.3);
     ln(x,-8,x-7,8,color(HAIR,SIGNAL,glow),4)
   }
   type('QD COOLDOWN',dx,8.5,24,SIGNAL,'right',2.25,600,'B',221)
 });
 ctx.restore()
}
function dividerCue(t,q,disableMotion=false){
 const a=t-q.born*.001,release=q.active?-99:t-q.exit*.001;
 if(a<0||!Number.isFinite(a)||!q.active&&release>=.36)return false;
 const reduced=quiet||disableMotion;
 const show=reduced?+q.active:smo(a,0,.435)*(1-smo(release,0,.36));
 if(show<.0001)return false;
 const hold=reduced?+(a>=2.36):smo(a,2.13,2.64);
 const scene=hold;
 const rise=reduced?1:smo(a,.075,.346);
 const fade=reduced?0:smo(release,0,.237);
 const live=rise*(1-fade);
 const yy=465.75;
 const tickScale=1-.17*scene;
 const accent=color(EC,'#EB7544',scene*.44);
 const x0=50;
 const blend=smo(a,2.20,2.69),compress=reduced?scene:blend;
 const xn=mix(458,330,compress);
 const lead=x0+(xn-x0)*show;
 const spark=reduced?0:Math.sin(Math.PI*show)**.88;
 // Only a part of the original separator opens. All gauges remain unmodified.
 clip(47,439,474,52,()=>{
   rect(48.5,462,lead-47,8,BG);
   if(spark>.0001){
     const l=58*spark,glow=lead+l;
     const gradient=ctx.createLinearGradient(lead,0,glow+.1,0);
     gradient.addColorStop(0,INK);gradient.addColorStop(.15,EC);gradient.addColorStop(1,HAIR);
     ln(lead,yy,glow,yy,gradient,1.5+1.15*spark);
   }
   if(!reduced){
    const sheen=bell(a-.424,.144);
    if(sheen>.01)isolate(sheen,()=>ln(lead,yy,lead+39,yy,EC,2.2));
   }
   // Four strokes rotate from the rule into a falling graph. The glow passes once.
   for(let j=0;j<4;j++){
     const turn=reduced?1:smo(a,.014+.031*j,.275+.038*j)*(1-smo(release,.109-.026*j,.365-.025*j));
     const x=50.5+j*9.5*tickScale;
     const hot=reduced?0:bell(a-.235-.048*j,.081);
     const ht=(26-j*6)*tickScale*turn;
     const y2=yy+11.8*tickScale*turn;
     const y1=y2-ht;
     const line=color(HAIR,color(accent,INK,.7*hot),turn);
     ln(x+1.9*turn,y2,x+mix(9.65,1.9+.215*(26-6*j)*tickScale,turn),y1,line,1.5+3.1*turn)
   }
   // The separator remains visible outboard of the label during the entire transition.
   const shrink=1-.12*compress;
   const ymid=yy-.2;
   const origin=mix(101,94,compress);
   clip(88,443,Math.max(0,lead-92),46,()=>isolate(live,()=>{
     const yoff=7*(1-rise)-7*fade;
     const left=origin+67*(1-compress);
     const base=ymid+8.9*shrink;
     const note=color(EC,METAL,compress);
     const y=ymid+yoff;
     const gone=reduced?scene:smo(a,2.06,2.34);
     const text=(word,x,dy=0)=>{
        ctx.save();ctx.translate(x,base+yoff+dy);ctx.scale(shrink,shrink);
        label(word,0,0,note,'left',25,2.18);
        ctx.restore();
     };
     // Keep the same word and number alive throughout the fold.
     isolate(1-gone,()=>text('LOW',origin,-17*gone));
     text('SERVER FPS',left);
     const slashX=left+176*shrink;
     isolate(1-gone,()=>ln(slashX,y+11,slashX+8.5,y-11,MID,2.2));
     const sz=mix(28.9,22,compress);
     const right=mix(438,313,compress);
     const value=q.cur.toFixed(1);
     nums(value,right,y-sz*.5,sz,color(INK,themeColor('#D6D9DA','#252C34'),compress),'right',10.5,8.3);
   }))
 });
 return true
}
function rightPanel(s,z){
 const stable={...s,v:{...s.v,model:{...s.v.model,flight:{...s.v.model.flight,heading:z.reading}}},boost:{...s.boost,on:0,fan:0,lock:0}};
 if(!z.q)dial(stable,z.t);
 else if(z.deep)accelStudy(stable,z);else verticalStudy(stable,z)
}
function tickSource(s,z,alpha){
 const saved=collectMarks;
 collectMarks=[];ctx.save();ctx.globalAlpha*=alpha;
 try{rightPanel(s,{...z,anchored:true});return collectMarks}
 finally{ctx.restore();collectMarks=saved}
}
function deckSplit(u,s,x,g,t){
 if(u<=2.265)return;
 const k=norm(u,2.265,3.96),z={...pilotState(s,t),q:1,p:1,anchored:true};
 const a=soft(k,.51,.985),source=tickSource(s,z,a);
 for(let side of [-1,1])for(let j=0;j<48;j++){
   const i=mod(side===1?j:-j-1,96),B=source[i],f=1-j/48;
   const m=smo(k,.17*(1-f),.79+.19*(1-f));
   const arc=sin(m*PI);
   const A=[x+207*side*f,g],E=[x+207*side*(f-1/48),g];
   const bend=pt=>[pt[0]+side*arc*33,pt[1]-arc*41*f];
   const a1=bend(mixPt(A,B.point(0),m)),a2=bend(mixPt(E,B.point(1),m));
   const flame=bell(k-.14-.51*(1-f),.094);
   const col=color(color(EC,B.tint,m),WHITE,flame*.81);
   paintLine(segment(a1,a2,col,mix(3.9,B.width,m)+1.33*flame));
 }
 flightLabel(s,z,a)
}

function frame(s,t){
 const f={...s,key:'flight',g:s.adaptive.g};
 f.l=content(f,t);
 f.l.base[3]=meter('G-FORCE',numeric(f.g,1),'G');
 if(!finite(s.adaptive.agl))f.l.base[0]=heightMeter('ALT MSL',s.adaptive.altitudeMSL);
 return f
}
function adaptiveDeck(s,t){
 return s.adaptive&&['LOW','ALT','DEEP'].includes(s.adaptive.mode)
}
function terrainSide(s,z){
 const fc=s.extra.flight,ev=fc?.threat;
 if(ev){
  rect(521,0,439,105,BG);
  const q={incoming:ev.start/1000,clear:(ev.clear??1e13)/1000};
  // Keep the missile lane independent of the vertical scale.
  ctx.save();ctx.translate(80,0);ctx.scale(.91,.91);
  clip(568,0,418,181,()=>FlightDisplay.upperRight(z.t,1,q,FlightDisplay.inventory(s.v.model,fc,z.t)));
  ctx.restore();
 }
 const hit=fc?.hit;
 if(hit&&hit.end>z.t*1000){
  rect(259,488,218,114,BG);
  type(hit.face+' SHIELD',277,520,22,SIGNAL,'left',1.7,600,'B',196);
  const n=numeric(s.v.model.defense.faces[hit.index]);
  const w=nums(n,277,540,46,INK,'left',11,9);
  type('%',286+w,585,31,METAL,'left',0,500)
 }
}
function draw(h,t,legacy,nav){
 const s=h.current,b=s.brief||{},e=s.extra?.layer?.id;
 if(!s.v.model||s.v.stale&&!b.sync)return legacy(h,t);
 if(b.life||b.gun||b.contract&&!nav)return CrewUI.draw(s,t,h.old);
 const returning=quiet&&(['go','depart'].includes(e)||e==='lift'&&!s.extra.layer.hold);
 const active=b.risk&&e!=='quad'||s.key==='flight'&&s.adaptive&&(!e||returning)&&!s.overlay&&!nav&&
    (h.p>=1||returning||h.old?.key==='landing'&&quiet)&&s.v.dial==='compass';
 if(active){
   const f=frame(s,t),z=pilotState(f,t);
   rect(0,0,W,H,BG);titleBar(f);flightLabel(f,z);deck(f,z);normalSpeed(f,z);
   if(b.risk&&s.extra.flight?.threat){
     ctx.save();ctx.translate(718,301);ctx.scale(.82,.82);ctx.translate(-718,-266);
     rightPanel(f,{...z,anchored:true});ctx.restore();
     bearingFigures(f,z)
   }else rightPanel(f,z);
   if(b.risk)terrainSide(f,z);
   else {
    // Recovery arcs use the circular compass. Never draw them across the vertical tape or acceleration graph.
    if(!z.q)FlightDisplay.rim(f,t);
    else {
     const faces=s.extra.flight?.faces||[],i=faces.findIndex(f=>f.broken||f.regen!=null);
     if(i>=0&&!s.extra.ann&&!s.v.alarms.length){
      rect(512,20,425,67,BG);
      const tag=faces.length===1?'SHIELD':['FRONT','REAR','LEFT','RIGHT'][i]+' SHIELD';
      const amount=s.v.model.defense.faces[i];
      type(tag+'  /  '+(faces[i].broken?'DOWN':amount>=99.5?'FULL':'REGEN '+numeric(amount)+'%'),910,69,24,SIGNAL,'right',2.22,600,'B',389)
     }
    }
    fault(f,t)
   }
   connection(f,t)
 }else{
   legacy(h,t);
   if(e==='quad'&&b.risk)quadTerrain(s,pilotState(s,t))
 }
 if(b.fps&&!nav&&h.p>=1)dividerCue(t,b.fps);
 if(!nav&&!e&&!b.risk&&!s.overlay&&s.key==='flight'&&h.p>=1&&!s.horizon)coolRule(t,s.extra?.cooldown)
}
// Paint once, in the top margin of the final logical artboard on both screens.
// No range, heading or ETA is inferred from the two annunciator levels.
function proximityBand(s,t,w=W){
 const b=s.v.proxBand,id=s.extra?.layer?.id;
 if(!b||s.v.stale||s.overlay||s.brief?.risk||s.brief?.life||
    s.v.alarms.some(x=>/^(MISSILE|HP |HULL )/.test(x))||
    s.brief?.fc?.threat||s.brief?.fc?.hit||s.brief?.fc?.quad||
    ['quad','missile','hit'].includes(id))return;
 const still=quiet||noFlash,dt=max(0,t-b.start*.001);
 const level=b.major?1:.76,off=b.clear==null?0:t-b.clear*.001;
 const opacity=still?1:1-smo(off,.27,.45);
 const cx=w/2,scale=min(1.05,w/900),y=15;
 isolate(opacity,()=>{
   if(id==='land')rect(0,0,w,34,BG);
   ctx.translate(cx,0);ctx.scale(scale,1);
   const run=still?1:soft(dt,0,.27);
   for(let i=0;i<10;i++){
     const k=still?1:soft(dt,.016*(9-i),.105+.016*(9-i));
     const tint=color(HAIR,SIGNAL,k*level);
     const size=(b.major?10:6)*(still?1:.52+.48*k);
     for(const d of [-1,1]){
       const x=d*(66+29*i);
       rect(x-12,y-size*.5,24,size,tint)
     }
   }
   const mark=still?1:.78+.22*run;
   isolate(mark,()=>type('PROX',0,y+7.6,22,SIGNAL,'center',3.25,600,'B',90))
 })
}
const legacy=stage;
stage=(h,t,nav)=>draw(h,t,legacy,nav);
return {draw,coolRule,coolAmount,proximityBand,swapDeck,frame,pilotState,quadTerrain,dividerCue,rightPanel,tickSource,deck,normalSpeed,protectedRail,flightLabel,deckSplit,adaptiveDeck,adjustedBase};
})();
