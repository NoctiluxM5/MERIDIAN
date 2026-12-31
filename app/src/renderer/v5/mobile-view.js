'use strict';
// Logical units, never stretched. Screen geometry is sampled only on resize.
// Preserve all v5 events and the original renderer for specialised inserts.
const MobileView=(()=>{
 // @flight
 const {upperRight,lowerRight,inventory,compassOrder,alertCore,arrowShip,readPct}=FlightDisplay;
 let CHALK,ASHES,STEEL,RED,LINEN;
 DisplayTheme.watch(()=>{
  CHALK=themeColor('#D9DFDF','#313B47');
  ASHES=themeColor('#758087','#6C7B8A');
  STEEL=themeColor('#C3C9CB','#343B43');
  RED=WARN;
  LINEN=themeColor('#FFDBC1','#B84216');
 });
 const axis=(x,y,a,r)=>[x+r*sin(a),y-r*cos(a)];
 const band=(x,y,r,a,b,paint,w)=>arc(x,y,r,a-PI*.5,b-PI*.5,paint,w);
 const inkPaths=(pts,paint,w)=>{ctx.beginPath();ctx.lineWidth=w;ctx.strokeStyle=paint;ctx.lineJoin='round';ctx.moveTo(...pts[0]);for(const pt of pts.slice(1))ctx.lineTo(...pt);ctx.stroke()};
 const shift=(o,x,y,f)=>isolate(o,()=>{ctx.translate(x,y);f()});
 // @endflight
 let W=1300,H=600,X=650,Y=300,LEFT=85,RIGHT=1215,ratio=2.1667;
 let dirty=true,portrait=false,tall=false,turn=0,wd,ht,ox,oy,scale,sep=null;
 let modeTracker=new MeridianMasterModes.Tracker(); // @flight-only
 let sizeInfo={},fadeFrom=null,was='',start=-1,paintedHull='';
 // A layout crossfade holds pixels from the previous palette. Discard only that snapshot.
 DisplayTheme.watch(()=>{fadeFrom=null;was=''});
 const signal=()=>{dirty=true};
 for(const m of ['resize','orientationchange','fullscreenchange','pageshow','meridian-direction'])window.addEventListener(m,signal);
 document.addEventListener('fullscreenchange',signal);
 document.addEventListener('webkitfullscreenchange',signal);
 window.screen.orientation?.addEventListener?.('change',signal);
 if(window.ResizeObserver)new ResizeObserver(signal).observe(document.documentElement);
 window.visualViewport?.addEventListener('resize',signal);
 window.visualViewport?.addEventListener('scroll',signal);
 navigator.devicePosture?.addEventListener?.('change',signal);
 matchMedia('(horizontal-viewport-segments: 2)').addEventListener?.('change',signal);
 matchMedia('(vertical-viewport-segments: 2)').addEventListener?.('change',signal);
 function geometry(){
   dirty=false;
   const vp=window.visualViewport,px=getComputedStyle(document.getElementById('limits'));
   // visualViewport can lag the layout viewport for a frame on rotation.
   const swapped=vp&&Math.abs(vp.scale-1)<.015&&(innerWidth-innerHeight)*(vp.width-vp.height)<0;
   const width=max(1,swapped?innerWidth:vp?.width||innerWidth),height=max(1,swapped?innerHeight:vp?.height||innerHeight);
   const [l,r,u,b]=['Left','Right','Top','Bottom'].map(k=>parseFloat(px['padding'+k])||0);
   const dpi=cl(min(devicePixelRatio||1,2160/max(width,height),sqrt(2400000/width/height)),.4,3);
   const xi=round(width*dpi),yi=round(height*dpi);
   Object.assign(c.style,{width:width+'px',height:height+'px',left:(vp?.offsetLeft||0)+'px',top:(vp?.offsetTop||0)+'px'});
   if(c.width!==xi||c.height!==yi){c.width=xi;c.height=yi}
   ox=l;oy=u;wd=max(width-l-r,4);ht=max(height-u-b,4);sep=null;
   // A real hinge may obscure the centre. Use two independent panes only for an actual gap.
   let segments=window.viewport?.segments||vp?.segments;
   if(segments?.length===2){
    const [a,z]=[...segments].sort((x,y)=>x.left-y.left||x.top-y.top);
    const xgap=z.left-(a.left+a.width),ygap=z.top-(a.top+a.height);
    if(xgap>1||ygap>1){
     const safe=q=>({x:max(q.left,l),y:max(q.top,u),w:min(width-r,q.left+q.width)-max(q.left,l),h:min(height-b,q.top+q.height)-max(q.top,u)});
     const q=safe(a),p=safe(z);
     if(min(q.w,q.h,p.w,p.h)>110){ox=q.x;oy=q.y;wd=q.w;ht=q.h;sep=p}
    }
   }
   ({wd,ht,portrait,tall,turn,ratio,W,H}=instrumentLayout(wd,ht,window.mobileTurn?.(),!!sep));
   X=W*.5;Y=H*.5;
   scale=min(wd/W,ht/H);
   LEFT=cl(W*.058,48,89);RIGHT=W-LEFT;
   sizeInfo={ratio,logical:[W,H],pixels:[xi,yi],insets:[l,r,u,b],portrait,tall,turn,split:!!sep};
   sizeInfo.dpi=dpi;fadeFrom=null;was='';
 }
// @flight
const axisLine=(x,y,a,r1,r2,tint,w=2)=>ln(x+r1*sin(a),y-r1*cos(a),x+r2*sin(a),y-r2*cos(a),tint,w);

function at(x,y,s,f,a=0){ctx.save();ctx.translate(x,y);ctx.scale(s,s);if(a)ctx.rotate(a);f();ctx.restore()}
function cross(x,y,r,a,col,line=2){for(let k=0;k<4;k++)axisLine(x,y,k*PI/2,a,r,col,line)}
function dot2(x,y,r,c,k){dot(x,y,r+4.5,k);dot(x,y,r,c)}
function wide(t,x,y,sz,col=INK,wid=650,align='left',spacing=-.042){type(t,x,y,sz,col,align,spacing*sz,400,'I',wid)}
function title(name,x=LEFT,y=65,col=INK,t=0,markPulse=0){
 Meridian.emblem(ctx,x+19,y-10,19,SIGNAL,1,markPulse);
 pageTitle(name,x+55,y,col,265,true)
}
function val(s,x,y,h,unit='%',align='left',ink=INK,uc=METAL,size=h*.58,th=9.55,space=8.9,sep=8){
 s=String(s);
 const uw=unit?metricWidth(unit,size,-.48,'M',400):0;
 const span=numw(s,h,space)+(unit?sep+uw:0);
 let start=x-(align==='center'?span*.5:align==='right'?span:0);
 const w=nums(s,start,y,h,ink,'left',th,space);
 if(unit)type(unit,start+w+sep,y+h-1,size,uc,'left',-.48,400,'M');
 return span
}
function rail(x,y,w,p,l=4,ink=SIGNAL,r=6){
 const u=x+w*cl(p);
 ln(x,y,x+w,y,HAIR,l);
 ln(x,y,u,y,ink,l);
 if(r>0)dot(u,y,r,ink)
}
function clockLabel(v){let u=max(0,v);return pad(floor(u/60))+':'+pad(u%60)}
function smallRead(labelText,s,x,y,unit,h=47,da=22){
 label(labelText,x,y,DIM,'left',da,2.15);val(s,x,y+17,h,unit,'left',INK,METAL,h*.6,10.25,8.3,8)
}
const particles=Array.from({length:512},(_,j)=>{
 const b=TAU*(j+.9*sample(99+j))/512;
 return {x:cos(b),y:sin(b),depth:sample(j*2.584+101),bright:sample(j+850),r:70+115*sample(j+1.224),speed:.82+.33*sample(j+41),warm:j%7===0||j%19===1};
});
function flightStars(t,x,y,d,eta,fade,exposureScale=1){
 if(fade<=.002)return;
 if(quiet)d*=.23;
 const launch=soft(d,0,.83),brake=soft(eta,0,.85),pace=launch*brake;
 const flight=(d-.27*(1-Math.exp(-d*3.7))-.595*(max(0,.85-eta)**2))*.647;
 const extra=bell(d-.86,.33);
 const radius=116+65*smo(d,0,.81);
 const velocity=(.026+.096*pace+.101*extra)*exposureScale;

 const edge=(H-600)*.5;
 isolate(fade,()=>{
   for(let i=0;i<5;i++){
    const z=1-frac(flight*.601+i/5),R=138/(z+.052);
    const strength=soft(R,168,239)*(1-soft(R,531,893))*soft(d,.22,.95);
    const ink=i%3===0?SIGNAL:STEEL;
    if(strength<.009)continue;
    const long=cl((R-150)/620);
    isolate(strength*(.2+.12*long),()=>arc(x,y,R,0,TAU,ink,1.5+long));
    for(let j=0;j<16;j++){
     const a=TAU*j/16;
     isolate(strength*(j%4===0?.712:.442),()=>{
      band(x,y,R,a-.057,a+.057,ink,1.65+long*2.4);
      axisLine(x,y,a,R+1,R+(j%4?7:16)+6*long,ink,1.8+long*1.54)
     })
    }
   }
   for(const z of particles){
    const depth=1-frac(z.depth+flight*z.speed);
    const r=z.r/(depth+.002),tail=max(radius,z.r/(depth+.002+velocity*(.42+.96*z.bright)));
    if(r<radius||r>1800||tail>840||abs(z.y*tail)>273+edge)continue;
    const a=(.20+.79*z.bright)*soft(r,radius,radius+136)*(1-soft(tail,560,820));
    if(a<.012)continue;
    const width=(.77+1.78*z.bright*soft(r,120,524))*(1+.15*extra);
    const mid=tail*.43+r*.57;
    const ink=z.warm?(z.bright>.58?themeColor('#FF6B31','#D84A16'):themeColor('#FFB88C','#DF6D2B')):z.bright>.6?INK:themeColor('#B0BFCD','#3E454D');
    const low=z.y*tail+y,high=z.y*mid+y;
    const x0=x+z.x*tail,x1=x+z.x*mid;
    isolate(a*.34,()=>ln(x0,low,x1,high,ink,width*.67));
    isolate(a,()=>ln(x1,high,x+r*z.x,y+r*z.y,ink,width))
   }
   rect(0,-edge-2,W,164+edge*.28,gradient(0,-edge,0,162-edge*.72,[0,BG],[.4,BG],[.61,BG+'C8'],[1,BG+'00']));
   rect(0,410+edge*.72,W,192+edge*.28,gradient(0,410+edge*.72,0,570+edge,[0,BG+'00'],[.68,BG+'F7'],[1,BG]));
 })
}
function shiftLight(eta,flash){
 const fill=lengthFor(eta),finish=soft(1.69-eta,0,.34),rise=soft(3.21-eta,0,1.8);
 if(fill<.0001)return;
 const [y,h]=lampBand(6,13+rise*11),sl=h*.37,n=max(14,round((X-LEFT)/29)),len=X-LEFT,step=len/n;
 for(let side of [-1,1])at(X,0,1,()=>{
  ctx.scale(side,1);
  clip(0,0,X,31,()=>{for(let i=0;i<n;i++){
    const progress=cl(fill*n-i);
    if(progress<=.001)break;
    const x=len-step*i;
    const width=(step-4)*progress+(i===n-1?(sl+3.7)*finish:0);
    const peak=bell(i+.45-fill*n,1.07)*(1-finish);
    const ink=color(color(color('#E74B18',SIGNAL,rise),LINEN,peak),WHITE,flash);
    if(i===n-1&&finish>=.999){patch([[x+sl/2,y],[x-sl/2,y+h],[0,y+h],[0,y]],ink);continue}
    patch([[x+sl/2,y],[x-sl/2,y+h],[x-sl/2-width,y+h],[x+sl/2-width,y]],ink)
  }})
 })
 if(finish>=.999)rect(X-3,y,6,h,color(color('#E74B18',SIGNAL,rise),WHITE,flash))
}
function approachWings(eta,fl){
 for(const sign of [-1,1]) at(X,283,1,()=>{
  ctx.scale(sign,1);
  for(let i=0;i<3;i++){
    const enter=smo(2.26-eta,.072*i,.58+.072*i);
    const x=(tall?366:277+(X-455)*.18)+(2-i)*(tall?43:min(78,(X-335)*.39))+118*(1-enter)-10*fl,h=57+i*11,deep=42+.26*h;
    const alpha=enter*(.4+.285*i);
    isolate(alpha,()=>inkPaths([[x,-h],[x-deep,0],[x,h]],color(SIGNAL,WHITE,fl),2.84+i*.96))
  }
 })
}
function orbitalPlanet(x,y,p,t){
 const r=140*p,rx=mix(184,219,p),ry=mix(184,45,p),incl=-.42*p;
 const path=(a,b,col,w)=>{ctx.lineWidth=w;ctx.strokeStyle=col;ctx.beginPath();ctx.ellipse(x,y,rx,ry,incl,a,b);ctx.stroke()};
 path(PI,TAU,color(STEEL,MID,p),2.18);
 dot(x,y,r+1,BG);
 if(p>.004){
 at(x,y,p,()=>{
  for(let j=-52;j<=52;j++){
   const dy=140*j/52,r=sqrt(max(0,140*140-dy*dy)),heat=1-soft(j,-39,49);
   const tint=color(themeColor('#6C2714','#F6CCBA'),SIGNAL,.055+.94*heat);
   ln(-r,dy,r,dy,tint,1.12+heat*1.31);
  }
 },incl);
 }
 path(0,PI,BG,10*p+.11);path(0,PI,INK,2.6);
 const a=PI*(.99-.865*smo(t,0,2.19));
 if(t>=0)isolate(soft(t,0,.42),()=>dot2(x+rx*cos(a)*cos(incl)-ry*sin(a)*sin(incl),y+rx*cos(a)*sin(incl)+ry*sin(a)*cos(incl),7.9,WHITE,BG))
}
function hoops(t,x,y,initial,spool,cal,ign){
 const lock=soft(min(spool,cal),.895,.995),spin=.94*t+.28*sin(1.76*t);
 const u=1.045-ign*.1;
 const t0=initial;
 for(let i=0;i<32;i++){
   const n=i/31,ang=mix((n-.5)*PI*(1.36-.62*cal)+spin,PI*1.5,lock);
   const r=150-i*2.12,anim=smo(t0,i*.0074,1.05+i*.0074);
   const zoom=1/(1-anim*.918);
   const rx=u*zoom*mix(166-35*sin(n*PI),r,lock),ry=u*zoom*mix(32+52*sin(n*PI)+23*spool+25*cal,r,lock);
   const a=(i%6===0||i===1?1:1-lock)*(1-soft(rx,363,845))*(1-smo(t0,.43,.856));
   if(a<.004)continue;
   const hue=i<=4?SIGNAL:color(themeColor('#485459','#A5ACB4'),INK,.59+.41*cos(TAU*n+1.42*spin));
   isolate(a,()=>{
    ctx.strokeStyle=color(hue,i===1?SIGNAL:INK,lock);
    ctx.lineWidth=(i===0||i===31?3:1.85)*(1+.35*ign)*min(1.7,zoom);
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,ang,0,TAU);ctx.stroke()
   })
 }
 isolate(lock*(1-smo(t0,0,.21)),()=>{
  for(let k=0;k<4;k++)axisLine(x,y,k*PI/2,159,184,SIGNAL,3);
  cross(x,y,26,9,INK,2.75);dot(x,y,5.7,SIGNAL)
 })
}
const faces=['FRONT','RIGHT','REAR','LEFT'];
function guardRing(t,states,alert,sa,ageMissile,ship){
 const r=137;
 for(let {i,v,age,z,prev,down,heat,shine,hue,recharge} of states){
  const a=i*PI/2;
  for(let j=0;j<24;j++){
    const k=j-11.5,theta=a+k*(PI/2-.108)/24;
    const wave=bell(age-.085-.023*abs(k),.116);
    const on=cl(v*.24-j);
    const flowing=4*recharge*(1-recharge)*bell(v*.24-j-.39,1.64);
    const off=down?color(themeColor('#61251A','#FFCCC1'),RED,.205+.10*(noFlash||quiet?0:cos(t*7.05))):color(HAIR,themeColor('#562519','#F0CABB'),heat);
    const ink=color(color(off,color(CHALK,hue,heat),on),WHITE,cl(wave*(.25+.75*on)+flowing*.87));
    const radius=r-10*wave+5*shine+2*flowing;
    const len=17+5*heat+6.6*wave+5*flowing;
    axisLine(X,Y,theta,radius-len,radius,ink,5.02+heat*.55)
  }
  const span=.72;
  band(X,Y,r+9,a-span,a+span,color(themeColor('#555D63','#9CA3AB'),hue,heat),2+heat*1.95+shine*1.56);
  for(let j=0;j<2;j++){
    const p=norm(age,.033+j*.102,.72+.164*j);
    const R=r+10+(i%2?62:16)*out(p,0,1);
    const half=.048+.66*soft(p,0,.73);
    isolate((1-p)**1.58,()=>band(X,Y,R,a-half,a+half,hue,3.4-j*.89))
  }
  for(let j=0;j<(down?2:1);j++){
   const point=axis(X,Y,a,r-40-13*j-7.8*shine);
   isolate(heat,()=>shape('M-12.5 5.2 L0 -4.5 L12.5 5.2',...point,1,color(hue,WHITE,.42*shine),3.85,a+PI))
  }
 }
 const move=states.map(s=>s.shine);
 const shown=1-soft(alert,0,.5);
 isolate(shown,()=>{
  const x=X+4*(move[3]-move[1]),y=Y+4*(move[0]-move[2]),scale=1-.38*alert;
  if(!Fleet.center(ship,x,y,65*scale,INK))arrowShip(x,y,1.17*scale,INK)
 });
 if(alert>0)alertCore(X,Y,alert,ageMissile,sa);
}
function faceText(s){
 const {i,v,heat,hue,shine,down,age}=s;
 const lateral=i%2,extra=tall?H*.259-212:min(90,max(0,H-630)*.29);
 const x=[X,W*(tall?.83:.786),X,W*(tall?.17:.214)][i],y=[Y-250-extra,Y-58,Y+193+extra,Y-58][i];
 const h=tall?46:lateral?46:41,txt=faces[i];
 const tint=color(METAL,hue,heat);
 const span=metricWidth(txt,h,1.9,'B',600);
 label(txt,x,y,color(tint,WHITE,shine*.40),'center',h,1.9);
 for(let d of [-1,1]){
   let len=14+17*shine;
   const b=x+d*(span/2+14+4*shine);
   isolate(heat,()=>ln(b,y-h*.338,b+d*len,y-h*.338,hue,3.86))
 }
 const sz=(lateral?min(90,W*.083):tall?93:69);
 const top=y+(lateral?26:14);
 at(x,top+sz/2,1+.024*shine,()=>val(readPct(s.raw),0,-sz/2,sz,'%','center',down?RED:INK,down?RED:METAL,.49*sz,9.5,8.3,9));
 if(lateral){
   const w=min(198,W*.189);
   rail(x-w/2,Y+90,w,v/100,3,color(ASHES,hue,heat),0);
   isolate(heat,()=>ln(x-w/2+w*cl(v/100)-2,Y+90-4.4,x-w/2+w*cl(v/100)-2,Y+90+4.4,hue,4))
 }
}
function quad(s,t){
 const fc=s.extra.flight,m=s.v.model,sa=inventory(m,fc,t);
 const q={incoming:(fc.threat?.start??1e13)*.001,clear:(fc.threat?.clear??1e13)*.001};
 const warning=!fc.threat?0:quiet?1:span(t,q.incoming,q.incoming+.427,q.clear,q.clear+.391);
 const states=compassOrder.map((idx,i)=>{
   const z=fc.faces[idx],raw=m.defense.faces[idx],age=quiet?99:max(0,t-z.time*.001),down=raw===0;
   const heat=down?1:1-soft(age,.57,1.53),shine=quiet?0:bell(age-.12,.115);
   return {i,raw,age,v:mix(finite(z.was)?z.was:raw,raw,out(age,.01,.34)),heat,shine,down,hue:down?WARN:SIGNAL,
    recharge:z.regen==null?0:cl(raw/100)}
 });
 const entry=quiet?1:out(t-s.extra.layer.start*.001,0,.51);
 const fromSeat=s.extra.layer.seatPhase!=null&&entry<1&&!warning&&!s.brief?.risk&&!quiet;
 const bay=fromSeat&&!tall?nativeBays(s):null;
 const phase=fromSeat?smo(s.extra.layer.seatPhase,.06,.878):0;
 const start=fromSeat&&tall?portraitBays():null;
 const x=fromSeat?mix(tall?mix(711,X,phase):bay.xx+mix(711,718,phase)*bay.scale,X,entry):X;
 const y=fromSeat?mix(tall?mix((H-640)*.39+266,start.two+180*start.k,phase):bay.yy+mix(266,270,phase)*bay.scale,Y,entry):Y;
 at(x,y,.92+.08*entry+min(tall?.23:.11,max(0,H-630)/1800),()=>{ctx.translate(-X,-Y);guardRing(t,states,warning,sa,t-q.incoming,m.ship)});
 states.forEach((st,i)=>shift(.63+.37*entry,0,(1-entry)*(i===0?-20:20),()=>faceText(st)));
 const k=tall?1.26:cl(W/1120,.89,1.14);
 const risk=s.brief?.risk;
 if(!risk)title('DEFENSE',LEFT,65,INK,t,1-entry);
 else {
  const z=FlightUI.pilotState(s,t);
  at(0,0,k,()=>clip(0,0,342,123,()=>FlightUI.quadTerrain(s,z,'warning')));
  at(0,H-640*k,k,()=>clip(0,451,301,189,()=>FlightUI.quadTerrain(s,z,'readings')))
 }
 if(fc.threat&&warning>0)at(W-960*k,0,k,()=>upperRight(t,warning,q,sa));
 else if(!fc.threat||t>=q.clear+.39){
   const down=states.some(z=>z.down);
   label(down?'SHIELD DOWN':'MULTI HIT',RIGHT,65,down?WARN:METAL,'right',24,2.3)
 }
 const h=min(63,W*.047),yy=H-110;
 if(!risk)smallRead('HULL',numeric(m.defense.hull),LEFT,yy,'%',h);
 const speed=numeric(m.flight.speedMps),xx=LEFT+W*.164;
 const speedSize=min(h,100*(X-115-xx)/(numw(speed,100,8.3)+122));
 if(!risk&&speedSize>=21)smallRead('VELOCITY',speed,xx,yy,'m/s',speedSize);
 const sc={...s,key:'flight'};
 sc.l=content(sc,t);
 at(W-960*k,H-640*k,k,()=>clip(608,454,410,186,()=>lowerRight(sc,1,fc,t)));
}
function routeBar(s,done,t){
 const r=s.v.transit,q=s.v.model.quantum;
 const p=done?1:routeAmount(s);
 const y=H-91;
 if(done)label('ROUTE COMPLETE',LEFT,y,INK,'left',26,2.4);
 else{
  label('REMAINING',LEFT,y,DIM,'left',25,2.35);
  const value=!finite(q.remainingM)?'--':q.remainingM<1000?round(q.remainingM)+' m':round(q.remainingM/1000).toLocaleString('en-US')+' km';
  type(value,LEFT+193,y+2,44,INK,'left',-.5,500,'B',W-2*LEFT-407)
 }
 if(p==null)return unknownRoute(LEFT,H-51,RIGHT-LEFT,t);
 if(!done&&qtTrack(s,t,p,LEFT,RIGHT,H-58,H-18,y+2,min(1.22,W/960)))return;
 val(done?100:min(99,floor(p*100)),RIGHT,y-37,44,'%','right');
 rail(LEFT,H-49,RIGHT-LEFT,p,4,SIGNAL,0);
 dot(LEFT,H-49,5,SIGNAL);dot(RIGHT,H-49,5,done?SIGNAL:MID);
 dot2(mix(LEFT,RIGHT,p),H-49,8,SIGNAL,BG)
}
function dest(l,x,y,width){
 let words=l.words.filter(Boolean);
 const name=words.join(' ');
 const outlined=DisplayTheme.light&&Number.isFinite(HorizonFace.width(name.toUpperCase()));
 const measure=s=>displayLineWidth(s,100,-4.2,outlined);
 const px=measure(name);
 if(px<width*1.19)words=[name];
 const sz=min(words.length===1?139:104,...words.map(a=>100*(outlined?width-12:width)/max(1,measure(a))));
 const size=max(48,sz),top=y+size*(words.length>1?-.164:.36);
 label(l.title,x,top-size-19,SIGNAL,'left',31,2.05);
 words.forEach((w,i)=>{
  const baseline=top+i*size*1.04;
  if(outlined&&HorizonFace(w.toUpperCase(),x+4,baseline-size*.08,size*.65,width-12,INK,'left',19,8.5))return;
  wide(w,x,baseline,size,INK,width)
 })
}
function prepBays(s){
 prepReadings(s,LEFT,RIGHT,H)
}
function quantum(s,t,previous){
 const l=content(s,t),q=s.v.model.quantum,r=s.v.transit;
 const d=quiet?5:max(0,t-s.at/1000),lock=s.key==='align',done=s.key==='planet',cruise=!lock&&!done;
 const cue=cruise?ignitionLights(s,t):null;
 const cy=Y-17;
 const stack=H>=845?1:0;
 const home=mix(min(.75*W,RIGHT-193),X,stack),baseY=stack?cy+(tall?H*.079:103):done?cy:min(cy,H-352);
 // Keep the last lock ring and first ignition ring on the same pivot.
 const ringScale=stack||done?1:cl((baseY-87)/192,.82,1);
 const zoom=tall?cl(H/970,1.18,1.55):1,head=tall?cy-H*.278:cy-234;
 const u=smo(d,0,.885),angle=quiet?0:d;
 const target=(block,progress)=>{
  if(progress<=0)return;
  const limit=min(.75*W,RIGHT-193)-LEFT-241;
  if(block.prep){
    const frame=lock?s:previous;
    if(!stack){
      const bay=nativeBays(frame);
      const k=min(bay.scale,(H-194)/428);
      at(bay.xx,bay.yy,k,()=>isolate(progress,()=>primary(frame,block,t,0)));
      return
    }
    const room=W-2*LEFT;
    const cap=baseY-192*zoom-106;
    const k=min(room/480,cap/326,1.53);
    const y=mix(106,baseY-192*zoom-310*k,.5);
    shift(progress,-24*(1-progress),0,()=>at(X-227*k,y,k,()=>{
     ctx.translate(-50,-116);primary(frame,block,t,0)
    }));
    return
  }
  shift(progress,-28*(1-progress),0,()=>{
   isolate(1-stack,()=>dest(block,LEFT,cy+9,limit));
   isolate(stack,()=>{
    const width=W-2*LEFT,word=block.words.filter(Boolean).join(' ');
    const outlined=DisplayTheme.light&&Number.isFinite(HorizonFace.width(word.toUpperCase()));
    const size=min(102,100*(outlined?width-12:width)/max(1,displayLineWidth(word,100,-4.2,outlined)));
    label(block.title,X,head,SIGNAL,'center',29,2.05);
    const baseline=head+28+min(84,size*.9);
    if(outlined&&HorizonFace(word.toUpperCase(),X,baseline-size*.08,size*.65,width-12,INK,'center',19,8.5))return;
    wide(word,X,baseline,max(41,size),INK,width,'center')
   })
  })
 };
 if(lock||done){
   const k=lock?1:u;
   const bay=portraitBays(),b=nativeBays(s),enter=lock&&!quiet?smo(d,0,.52):1;
   const x=lock?mix(tall?X:b.xx+718*b.scale,home,enter):mix(X,home,k);
   const y=lock?mix(tall?bay.two+180*bay.k:b.yy+270*b.scale,baseY,enter):mix(cy,baseY,k);
   const spool=cl(q.spool||0),cal=cl(q.calibration||0);
   const z=quiet||done?1:soft(d,0,.415);
   at(x,y,zoom*ringScale,()=>{ctx.translate(-x,-y);
   isolate(z,()=>{
    if(lock)hoops(angle,x,y,-1,spool,cal,0);
    else orbitalPlanet(x,y,k,d)
   });
   if(done&&d<.45){
    isolate(1-smo(d,.02,.38),()=>{
     type(shorten(s.v.notice?.target||'ARRIVED',22).toUpperCase(),x,y-81,24,METAL,'center',2.5,600,'B',284);
     nums('00:00',x,y-43,84,INK,'center',9.8,9.5,SIGNAL);
     label('ARRIVAL',x,y+105,SIGNAL,'center',26,2.8)
    })
   }
   });
   target(l,lock?z:smo(d,.39,.887));
   if(lock)prepBays(s);
   else routeBar(s,true)
 }else{
  const eta=q.etaSeconds,x=mix(home,X,u),alpha=finite(eta)&&eta<1.35?soft(d,.015,.19):soft(d,.34,.79);
  if(d<.4&&previous?.key==='align'){
   const prev=content(previous,t),vis=1-smo(d,0,.40);
   target(prev,vis);
   shift(1-smo(d,0,.21),0,14*(1-vis),()=>prepBays(previous))
  }
  at(0,Y-300,1,()=>{
   if(!quiet)flightStars(t,x,283+(baseY-cy)*(1-u),d,cue?.eta??999,soft(d,0,.69)*(cue?soft(cue.eta,-.09,.55):1));
   const center=283+(baseY-cy)*(1-u);
   if(d<1.12)at(x,center,zoom*mix(ringScale,1,u),()=>hoops(angle,0,0,d,1,1,u));
   at(x,283,zoom,()=>{ctx.translate(-x,-283);
   isolate(alpha,()=>{
    dot(x,283,186,BG);arc(x,283,187,0,TAU,MID,1.7);
    qtDestinationSky(s,x,283);
    type(shorten(r?.dest||q.dest||'IN TRANSIT',22).toUpperCase(),x,202,24,METAL,'center',2.5,600,'B',284);
    const n=Math.ceil(eta||0),slide=qtEtaPhase(r,t*1000);
    if(finite(eta)&&n>=5999){
     const str=clockLabel(n),a=min(76,29600/numw(str,100,9.5));nums(str,x,283-a*.5,a,INK,'center',9.8,9.5,SIGNAL)
    }else if(finite(eta))roll(clockLabel(n+1),clockLabel(n),slide,x-numw('00:00',84,9.5)/2,240,84,INK,9.8,9.5,SIGNAL,true);
    else nums('--:--',x,240,84,MID,'center');
    if(cue)arrivalText(x,388,cue.eta,cue.hot);
    else etaCaption(s,t,x,388)
   })
   });
   if(cue)isolate(soft(cue.eta,0,.25),()=>approachWings(cue.eta,cue.hot))
  });
  isolate(soft(d,.05,.52),()=>routeBar(s,false,t));
  if(cue)isolate(soft(cue.eta,0,.17),()=>shiftLight(cue.eta,cue.hot))
 }
 const off=cue?14*smo(4.5-cue.eta,0,.29):0;
 title('QUANTUM',LEFT,65+off,INK,t,cruise?1-u:0);
 if(done||!qtFuelStrip(s,t,RIGHT,56+off,min(1.3,(W-LEFT*2-335)/548),LEFT))quantumStatus(s,t,RIGHT,65+off,W*.51,INK)
}
function cruise(s,t){
 const m=s.v.model,l=content(s,t),boost=s.boost||{},k=cl(max(boost.width||0,boost.lock||0,boost.ready||0));
 const cy=Y-20;title('FLIGHT',LEFT,65,INK,t,boost.on||0);
 const active=boost.limit||boost.lock>.12,txt=!active?l.status:boost.empty<1030?'BOOST EMPTY':boost.limit?'BOOST LIMITED':boost.regen>.1?'BOOST RECHARGING':l.status;
 rollStatus(s,t,txt,RIGHT,65,W*.51,active?SIGNAL:INK);
 at(X,cy,1.07,()=>{
   ctx.translate(-718,-270);
   for(let i=0;i<96;i++)paintLine(bearingStroke(s,i));
   compassFace(s)
 });
 const area=X-205-LEFT;
 const h=min(159,100*(area-10)/(numw(l.value,100,8.1)+60));
 val(l.value,LEFT,cy-h*.66,h,'m/s','left',INK,METAL,h*.246,7,8.1,8);
 const sx=X+221,sy=cy-94,left=RIGHT-sx,rs=min(56,left*.161);
 const shield=l.base[1];
 label('SHIELDS',sx,sy,DIM,'left',22,2);
 if(shield[1]==='OFF')label('OFF',sx,sy+rs+16,METAL,'left',rs,.8);
 else val(shield[1],sx,sy+16,rs,'%','left',shield[3]?SIGNAL:INK);
 smallRead('HULL',l.base[2][1],sx+left*.54,sy,'%',rs);
 shift(1-soft(k,.02,.51),0,-24*k,()=>smallRead('G-FORCE',l.base[3][1],sx,cy+56,'G',rs*.89));
 const density=mix(min(1,area/462),(W-2*LEFT)/860,k);
 at(LEFT,cy+114+22*k,density,()=>{
   ctx.scale(1,min(1,1.29/density));
   ctx.translate(-50,-390);reserve(t,s)
 });
 const lineY=H-120,y=lineY+10*FlightUI.coolAmount(t,s.extra?.cooldown);
 ln(LEFT,lineY,RIGHT,lineY,HAIR,2);
 FlightUI.coolRule(t,s.extra?.cooldown,RIGHT,lineY);
 if(s.brief.fps)at(LEFT-50,lineY-465.75,1,()=>FlightUI.dividerCue(t,s.brief.fps));
 const a=l.base[0];
 for(const [name,tx,suffix,xx] of [[a[0],a[1],a[2],LEFT],['H-FUEL',numeric(m.resources.h2),'%',LEFT+(RIGHT-LEFT)*.455],['Q-FUEL',numeric(m.resources.qf),'%',LEFT+(RIGHT-LEFT)*.744]]){
  const size=name===a[0]?min(46,100*(W*.38-172)/(numw(tx,100,9)+100)):min(46,W*.033);
  label(name,xx,y+74,DIM,'left',23,2);
  const k=name===a[0]&&!quiet?smo(t*1000-s.extra.altEdge,0,340):1;
  if(k<1){
    const last=s.extra.altOld,unit=finite(last)?last>9999?'km':'m':'';
    const txt=last>9999?numeric(last/1000,1):numeric(last,last<99?1:0);
    shift(1-k,0,-27*k,()=>val(txt,xx+167,y+75-size,size,unit))
  }
  shift(k,0,27*(1-k),()=>val(tx,xx+(name===a[0]?167:110),y+75-size,size,suffix))
 }
}
// Portrait retains the same glyphs, traces and event timeline as landscape.
function uprightClock(s,t){
 const l=content(s,t),z=l.time,b=floor(z/60),hm=n=>pad(mod(floor(n/60),24))+':'+pad(mod(n,60));
 title(l.page,LEFT,72,l.setup?SIGNAL:INK,t);
 label(l.status,RIGHT,72,METAL,'right',25,2.4);
 const h=min(192,H*.107);
 roll(hm(b-1),hm(b),quiet?1:mod(z,60)/.49,X-numw('00:00',h,9.7)/2,H*.184-h*.5,h,INK,8.6,9.7,SIGNAL);
 at(X,H*.438,cl(H*.00082,1,1.83),()=>{
  ctx.translate(-746,-268);
  for(let j=0;j<96;j++)paintLine(form(s,t,j));
  ornament(s,t)
 });
 const size=min(82,H*.04);
 for(let i=0;i<3;i++){
  const y=H*(.623+i*.119);
  ln(LEFT,y,RIGHT,y,HAIR,2);
  const a=hardwareValue(['cpuPower','gpuPower','memUsed'][i],t),b=hardwareValue(['cpuTemp','gpuTemp','memTotal'][i],t);
  smallRead(l.base[i][0],l.base[i][1],LEFT,y+H*.033,'%',size,26);
  trace(i,t,328,y+H*.087,310,H*.058);
  const format=(v,dec,unit)=>finite(v)?numeric(v,dec)+unit:'--';
  const show=v=>finite(v)||i!==0||!directSensors();
  if(show(a))type(format(a,i===2?1:0,i===2?' GB':' W'),RIGHT,y+H*.048,34,METAL,'right',.1,500,'B',220);
  if(show(b))type(format(b,0,i===2?' GB':' °C'),RIGHT,y+H*.086,39,INK,'right',.1,500,'B',220)
 }
}
function grid(rows,top,bottom,back=null){
 const dy=(bottom-top)/2,w=(RIGHT-LEFT-42)/2;
 const fit=(value,unit)=>min(83,dy*.414,100*(w-16)/(numw(value,100,8.3)+max(1,unit?.length||0)*53));
 rows.forEach(([key,value,unit],i)=>{
  const x=LEFT+(i%2)*(w+42),y=top+dy*floor(i/2),txt=String(value);
  ln(x,y,x+w,y,HAIR,2);
  const h=fit(txt,unit);
  const baseline=y+dy*.312;
  if(!i&&back){
   const a=back.fade;
   // Keep the two live readings one full row apart, even on tall phones.
   clip(x-2,y+2,w+4,dy-3,()=>{
     shift(soft(a,.12,.77),0,-dy*(1-a),()=>smallRead('VELOCITY',back.speed,x,baseline,'m/s',fit(back.speed,'m/s'),25));
     shift(1-soft(a,.25,.92),0,dy*a,()=>smallRead(key,txt,x,baseline,unit,h,25))
   })
  }else if(txt==='OFF'){
   label(key,x,baseline,DIM,'left',25,2.15);
   label(txt,x,baseline+h+17,METAL,'left',h,.8)
  }else smallRead(key,txt,x,baseline,unit,h,25)
 })
}
// Portrait reserves two independent instrument bays and a full-width rule.
// All four readings stay in the bottom grid when the heading moves into it.
function portraitBays(){
 const start=H*.748,top=106,space=start-top-46;
 const k=min(1.76,space/693),dy=(space-693*k)/3;
 const one=top+dy,two=one+330*k+dy;
 return {start,k,dy,one,two}
}
function stackedPilot(s,t){
 const f=FlightUI.frame(s,t),z=FlightUI.pilotState(f,t);
 const rows=FlightUI.adjustedBase(f,z);
 const {start,k,dy,one,two}=portraitBays();
 const a=s.horizon,city=a?.kind==='city',solar=a?.kind==='solar',state=a?.kind==='status';
 const age=a?(t*1000-a.start)/(a.end-a.start):0;
 const sky=(which)=>HorizonSky(a,t,f,z,which);
 StudioParts.titleBar(f);FlightUI.flightLabel(f,z);
 if(s.extra.ann||s.v.alarms.length)StudioParts.fault(f,t);
 if(city||solar){
    const port=HorizonTrack.port(a.nav),loc=port?a.nav:s.v.model.nav;
    hzPaint.top(f,z,quiet?1:hzPaint.V(f,age*6.8,6.8)(.78,1.46,.03),port?'ARRIVAL':city?'LOCAL TIME':loc.reference?'REFERENCE':'SOLAR TIME',city?loc.body:shorten(loc.site,19))
 }
 at(X,one,k,()=>{ctx.translate(-278,-104);FlightUI.normalSpeed(f,z);
   if(city)clip(12,92,514,361,()=>sky('left'))
 });
 at(X,two,k,()=>{ctx.translate(-718,-90);clip(506,78,428,379,()=>FlightUI.rightPanel(f,{...z,anchored:true}));
    if(solar)clip(512,89,417,371,()=>sky('right'));
    if(city)clip(458,89,521,371,()=>sky('right'))});
 if(s.brief.risk)rows[0]=meter('VELOCITY',numeric(s.v.model.flight.speedMps),'m/s');
 if(z.low&&!finite(z.reading))rows[3]=meter('HEADING','--');
 if(state){
   const top=(H-23+start)/2,dy=H-23-top;
   const progress=quiet?1:hzPaint.V(f,age*3.24,3.24)(0,.43,.03);
   clip(0,start-3,W,top-start+1,()=>grid(rows,start,H-23));
   clip(0,top-2,W,dy+4,()=>isolate(1-progress,()=>{
      ctx.translate(0,dy*progress);grid(rows,start,H-23)
   }));
   const k=min((W-2*LEFT)/426,dy/152);
   at(X,top+.5*dy,k,()=>{ctx.translate(-703,-535);HorizonStatus(a,t,f,z,true)});
   return
 }
 const fps=s.brief.fps,cue=s.extra?.cooldown;
 const fpsLift=fps?(quiet?+fps.active:smo(t-fps.born*.001,0,.435)*(fps.active?1:1-smo(t-fps.exit*.001,0,.36))):0;
 const span=RIGHT-LEFT,cueScale=min(1,span/750);
 if(fps)at(LEFT-50*cueScale,start-465.75*cueScale,cueScale,()=>FlightUI.dividerCue(t,fps));
 FlightUI.coolRule(t,cue,RIGHT,start,310*cueScale);
 grid(rows,start+35*max(fpsLift,FlightUI.coolAmount(t,cue)),H-23,z.alert.restore?{fade:z.alert.restore,speed:numeric(s.v.model.flight.speedMps)}:null)
}
function uprightFlight(s,t){
 const l=content(s,t),b=s.boost||{},k=cl(max(b.width||0,b.lock||0,b.ready||0));
 title('FLIGHT',LEFT,69,INK,t,b.on||0);
 const active=b.limit||b.lock>.12;
 const txt=!active?l.status:b.empty<1030?'BOOST EMPTY':b.limit?'BOOST LIMITED':b.regen>.1?'BOOST RECHARGING':l.status;
 rollStatus(s,t,txt,RIGHT,69,W*.51,active?SIGNAL:INK);
 const h=min(208,H*.12,(W-2*LEFT-20)*100/(numw(l.value,100,8.1)+71));
 val(l.value,X,H*.19-h*.5,h,'m/s','center',INK,METAL,h*.258,7,8.1);
 at(X,H*.448,cl(H/1000,1.14,1.86),()=>{
  ctx.translate(-718,-270);
  for(let i=0;i<96;i++)paintLine(bearingStroke(s,i));
  compassFace(s)
 });
 at(X,H*.673,mix(1.46,.984,k),()=>{
  ctx.translate(-mix(280,480,k),-390);reserve(t,s)
 });
 FlightUI.coolRule(t,s.extra?.cooldown,RIGHT,H*.73,RIGHT-LEFT);
 grid([l.base[0],l.base[1],l.base[2],l.base[3]],H*.73+32*FlightUI.coolAmount(t,s.extra?.cooldown),H*.985)
}
// Mobile travel uses its own full-canvas ring. Carry that exact centre
// and radius to the new artboard before exposing any auxiliary instruments.
function mainPanel(h,t,nav,x,y,k){
 const s=h.current,a=s.horizon,trip=a?.trip;
 const age=trip&&!quiet?max(0,t-a.start*.001):1;
 if(!trip||age>=.82){
   at(x,y,k,()=>clip(0,0,960,640,()=>stage(h,t,nav)));return 1
 }
 const progress=smo(age,.035,.775),zoom=tall?cl(H/970,1.18,1.55):1;
 const time=trip.exit*.001-.001;
 const initial=mix(H>=845?X:min(.75*W,RIGHT-193),X,smo(time-trip.at*.001,0,.885));
 if(age<.434){
    const before={...s,key:'tunnel',at:trip.at,v:trip.v,horizon:null,overlay:null};
    quantum(before,time,null);
    isolate(soft(age,.025,.163),()=>rect(0,H-147,W,85,BG));
    dot(initial,Y-17,191*zoom,BG);
    isolate(soft(age,.042,.434),()=>rect(0,0,W,H,BG))
 }
 const cx=mix(initial,x+480*k,progress),cy=mix(Y-17,y+299*k,progress);
 const carried={...h,current:{...s,horizon:{...a,nativeExit:true}}};
 at(cx,cy,mix(zoom,k,progress),()=>{
    ctx.translate(-480,-299);
    clip(0,0,960,640,()=>stage(carried,t,nav))
 });
 return smo(age,.41,.82)
}
// Keep the original heartbeat and event clock. Portrait draws the individual instruments
// in their own slots so that the warning is not reduced to a letterboxed desktop view.
function responsiveMedical(input,t){
 const s={...input,key:'pulse'},life=s.brief.life;
 const z=CrewUI.actorPicture(t,life),{d,e,r,toAid,signalOff,home,returnWave}=z;
 s.l=content(s,t);s.l.status=life.place||'';z.direct=life.phase==='DEAD'&&life.previous!=='DOWNED';
 z.last=life.phase==='RESPAWN'?life.oldPlace:life.place;
 const k=smo(d,.018,.72)*(1-smo(r,1.96,2.933)),kick=smo(e,.28,.97);
 const hide=smo(e,.08,.815)*(1-smo(r,1.974,2.62));
 const recover=smo(r,.008,.656);
 if(!tall){
   const zoom=H/640,extra=W/zoom-960;
   at(X,Y,zoom,()=>{
     ctx.translate(-480,-320);
     const w=extra*.39,p=toAid*(1-signalOff);
     at(-w*k,0,1,()=>{clip(0,0,466,114,()=>CrewUI.lifeHeader(s,z))});
     at(w*k,0,1,()=>{clip(463,0,500,113,()=>CrewUI.lifeHeader(s,z))});
     at(480,290,1+min(.22,extra/1800)*p,()=>{
       ctx.translate(-480,-290);CrewUI.lifeLines(s,z);
       if(p>.005)at(-12*p,0,1,()=>CrewUI.lifeWords(s,z));else CrewUI.lifeWords(s,z)
     });
     CrewUI.lifeDeck(s,z)
   });return
 }
 const y0=(H-640)*.39,mid=H*.475,settle=smo(d,0,.82)*(1-smo(r,1.77,2.88));
 const rise=smo(d,.08,.875)*(1-smo(e,.08,.875));
 const fit=cl((H-1190)/740,0,1);
 const header=mix(y0,50+fit*22,k);
 at(0,header,1,()=>CrewUI.lifeHeader(s,z));
 isolate(1-soft(k,0,.45),()=>{
   Meridian.emblem(ctx,X,y0*.51,min(60,y0*.21),SIGNAL,1,0);
   grid(readings(s,t),y0+640+min(52,H*.019),H-29)
 });
 const alive=1-smo(d,0,.405)+smo(r,2.35,2.984);
 isolate(alive,()=>at(0,y0-(1-alive)*56,1,()=>primary(s,s.l,t,0)));
 const showAid=z.direct?0:smo(d,.442,.957)*(1-smo(e,.005,.452));
 const chest=1+smo(d,.46,1.04)*(1-smo(e,0,.58))*(.36+.57*fit);
 const bx=mix(786,480,rise),by=mix(266+y0,mid,rise);
 const base=mix(by,mix(y0+266,mid-91,settle),kick);
 at(bx,base,chest,()=>{
   ctx.translate(-786,-266);CrewUI.lifeLines(s,z)
 });
 const titleY=mix(367,H*.235,fit);
 isolate(showAid,()=>{
   const offset=(1-showAid)*(e<0?85:-79);
   label('MEDICAL AID REQUIRED',480,titleY-148+offset,SIGNAL,'center',32,3.95);
   eventTitle('INCAPACITATED',480,titleY+offset,141,INK,'center',.8+(1-showAid)*2.5,600,'C',857)
 });
 const missing=smo(e,.402,1.123)*(1-smo(r,.018,.481));
 const born=smo(r,.394,.953)*(1-smo(r,1.767,2.257));
 const mdy=mid-116-fit*80;
 isolate(missing,()=>eventTitle('DECEASED',480,mdy-105*(1-missing),143,INK,'center',1.4+6*(1-missing),500,'B',850));
 isolate(born,()=>eventTitle('REGENERATED',480,mdy+(r>1?-130:112)*(1-born),138,INK,'center',.5+4*(1-born),500,'B',846));
 const note=smo(e,.65,1.416)*(1-smo(r,.01,.47)),here=smo(r,.44,1.046)*(1-smo(r,1.78,2.27));
 const py=mid+159+fit*110;
 if(z.last)isolate(note,()=>{
   label('LAST LOCATION',480,py+29*(1-note),DIM,'center',30,3.8);
   type(z.last,480,py+82+29*(1-note),55,INK,'center',3.5,500,'B',842)
 });
 isolate(here,()=>type(s.l.status,480,py+37*(1-here),58,INK,'center',3.5,500,'B',842));
 const deck=[...s.l.base];
 if(d>.48&&r<2.13)deck[2]=meter('HEALTH',numeric(s.v.model.vitals.health),'%',true);
 const gw=smo(d,.16,.91)*(1-smo(r,1.925,2.72));
 isolate((1-soft(gw,0,.29))*(1-hide),()=>at(0,y0+gw*36,1,()=>{
    rect(50,465,860,1.5,HAIR);for(let j=0;j<4;j++)footSlot(s.l,j,t,0)
 }));
 isolate(soft(gw,.45,1)*(1-hide),()=>grid(deck,H*.666+70*(1-gw+hide),H*.961+70*(1-gw+hide)))
}

function uprightInsert(h,t,nav){
 const s=h.current,y=(H-640)*(s.brief?.life?.phase==='DEAD'?.5:.39),o=s.overlay;
 const p=o?.kind==='welcome'?(quiet?1:span(t-o.start*.001,.04,.5,(o.end-o.start)*.001-.6,(o.end-o.start)*.001-.09)):0;
 const extra=mainPanel(h,t,nav,0,y,1);
 isolate((1-p)*extra,()=>{
  Meridian.emblem(ctx,X,y*.51,min(60,y*.21),SIGNAL,1,0);
  if(!s.v.stale&&!s.brief?.life)crewReadings(h,t,view=>grid(readings(view,t),y+640+min(52,H*.019),H-29))
 });
 isolate(p,()=>{
  rect(0,0,W,H,SIGNAL);
  Meridian.emblem(ctx,X,y*.51,min(60,y*.21),INK,1,1-p)
 });

}
function standby(s,t){
 const l=content(s,t),top=Y-63,scale=min(1.27,max(.87,(W-LEFT*2-286)/576),1+max(0,H-640)/700);
 const rx=RIGHT-172*scale;
 title(l.page,LEFT,65,l.setup?SIGNAL:INK,t);
 label(l.status,RIGHT,65,METAL,'right',25,2.4);
 const z=l.time,b=floor(z/60),hm=n=>pad(mod(floor(n/60),24))+':'+pad(mod(n,60));
 const h=min(215,(rx-199*scale-LEFT)*100/numw('00:00',100,9.7),174+(H-600)*.23);
 roll(hm(b-1),hm(b),quiet?1:mod(z,60)/.49,LEFT,top-h*.5,h,INK,8.6,9.7,SIGNAL);
 at(rx,top,scale,()=>{
  ctx.translate(-746,-268);
  for(let j=0;j<96;j++)paintLine(form(s,t,j));
  ornament(s,t)
 });
 const gap=W*.04,w=(W-2*LEFT-gap*2)/3,sz=min(60,w*.182);
 const y=H-160-min(65,max(0,H-640)*.16);
 for(let i=0;i<3;i++){
  const x=LEFT+(w+gap)*i;
  smallRead(l.base[i][0],l.base[i][1],x,y,'%',sz,24);
  const a=hardwareValue(['cpuPower','gpuPower','memUsed'][i],t),b=hardwareValue(['cpuTemp','gpuTemp','memTotal'][i],t);
  if(finite(a))type(numeric(a,i===2?1:0)+(i===2?' GB':' W'),x+w,y+31,25,METAL,'right',.1,500,'B',w*.42);
  if(finite(b))type(i===2?'/ '+numeric(b)+' GB':numeric(b)+' °C',x+w,y+65,26,INK,'right',.1,500,'B',w*.42);
  trace(i,t,x,H-38,w,H-y-67-sz)
 }
}
function readings(s,t){
 const m=s.v.model;
 if(!m||s.key==='clock')return [
  directSensors()&&!finite(hardwareValue('cpuPower',t))?['CPU TEMP',numeric(hardwareValue('cpuTemp',t)),'°C']:
  ['CPU POWER',numeric(hardwareValue('cpuPower',t)),'W'],
  ['GPU POWER',numeric(hardwareValue('gpuPower',t)),'W'],
  ['MEM USED',numeric(hardwareValue('memUsed',t),1),'GB'],
  ['MEM TOTAL',numeric(hardwareValue('memTotal',t),1),'GB']];
 if(s.brief?.gun)return [['HULL',numeric(m.defense.hull),'%'],['SHIELDS',numeric(m.defense.shield),'%'],
   ['VELOCITY',numeric(m.flight.speedMps),'m/s'],['HEALTH',numeric(m.vitals.health),'%']];
 if(s.adaptive?.mode==='DEEP')return [['HEADING',headingText(s.adaptive.bearing),''],['HEALTH',numeric(m.vitals.health),'%'],
   ['HEART RATE',numeric(m.vitals.heartRate),'bpm'],['BLOOD O2',numeric(m.vitals.oxygen),'%']];
 if(!m.flags.hasVehicle)return [
  ['HEALTH',numeric(m.vitals.health),'%'],['BLOOD O2',numeric(m.vitals.oxygen),'%'],
  ['EXT TEMP',numeric(m.vitals.envTemp),'°C'],['PRESSURE',numeric(m.vitals.pressure,2),'atm']];
 // The narrow alarm layout already shows precise Q-FUEL in the alignment footer.
 return [['H-FUEL',numeric(m.resources.h2),'%'],
   s.key==='align'?['HULL',numeric(m.defense.hull),'%']:['Q-FUEL',numeric(m.resources.qf,s.key==='tunnel'?1:0),'%'],
   (s.key==='align'||s.extra.layer?.id==='approach'||s.adaptive&&!s.extra.layer)?['HEALTH',numeric(m.vitals.health),'%']:['BOOST',numeric(m.resources.boost),'%'],
   s.adaptive?.mode==='LOW'?['G-FORCE',numeric(s.adaptive.g,1),'G']:
   ['lift','approach','land','go','depart','gear'].includes(s.extra?.layer?.id)||['park','landing','contact'].includes(s.key)?
   ['G-FORCE',numeric(s.g??m.flight.gForce,1),'G']:['HEADING',headingText(m.flight.heading),'']]
}
function side(s,t,x,y,width,height,hinge=false){
 const info=readings(s,t),center=x+width/2,vert=height>width*1.22;
 const scale=min(width/(vert?300:940),height/(vert?588:162));
 at(center,y+height*.5,scale,()=>{
  if(vert){
    ln(-145,-255,-145,255,HAIR,2);
    for(let i=0;i<4;i++){
     const [k,a,u]=info[i],yy=-213+i*138;
     smallRead(k,a,-91,yy,u,min(54,19800/(numw(a,100,9)+u.length*39)));
    }
  }else{
   ln(-434,-79,434,-79,HAIR,2);
   for(let i=0;i<4;i++){
    const [k,a,u]=info[i],sz=min(50,18300/(numw(a,100,9)+u.length*39));
    smallRead(k,a,-434+231*i,-18,u,sz)
   }
  }
 })
}
function crewReadings(h,t,paint){
 const {current:s,old}=h,gun=s.brief?.gun;
 if(!gun||quiet||gun.interrupted||s.brief.fc?.threat||s.brief.fc?.hit)return paint(s);
 const age=t-gun.entered*.001;
 // Let the previous labels leave before the new readings slide into place.
 if(age<.25&&old?.key==='pulse'&&old.v?.model&&!old.v.stale){
   const out=smo(age,0,.25);
   shift(1-out,0,-14*out,()=>paint(old))
 }
 const a=smo(age,.22,.61);
 shift(a,0,18*(1-a),()=>paint(s))
}
function nativeBays(s){
 const scale=min(W/960,H/640),w=960*scale,a=640*scale;
 const wide=!s.brief?.life&&W-w>=256,high=!s.brief?.life&&H-a>=141;
 const xx=wide?max(0,(W-w-439)*.45):(W-w)/2,yy=high?(H-a-min(H-a,225))*.5:(H-a)/2;
 return {scale,w,a,wide,high,xx,yy}
}
function native(h,t,nav){
 const s=h.current,{scale,w,a,wide,high,xx,yy}=nativeBays(s);
 const extra=mainPanel(h,t,nav,xx,yy,scale);
 if(!wide&&!high){
  if(s.overlay?.kind==='welcome'){
    const o=s.overlay,e=t-o.start*.001,d=(o.end-o.start)*.001;
    isolate(quiet?1:span(e,.04,.5,d-.6,d-.09),()=>{
     rect(0,0,xx+.3,H,SIGNAL);rect(W-xx-.3,0,xx+.3,H,SIGNAL);
     rect(0,0,W,yy+.3,SIGNAL);rect(0,H-yy-.3,W,yy+.3,SIGNAL)
    })
  }
  return
 }
 const more=(view=s)=>s.brief?.life?null:wide?side(view,t,w+xx,0,min(W-w-xx,439),H):side(view,t,0,a+yy,W,min(H-a-yy,225));
 if(s.overlay?.kind==='welcome'){
   const o=s.overlay,e=t-o.start*.001,d=(o.end-o.start)*.001;
   const p=quiet?1:span(e,.04,.5,d-.6,d-.09);
   isolate(1-p,more);
   isolate(p,()=>{
    if(wide){rect(w+xx-1,yy,W,a,SIGNAL);rect(0,0,xx+.3,H,SIGNAL)}
    else{rect(xx,a+yy-1,w,H,SIGNAL);rect(0,0,W,yy+.3,SIGNAL)}
    Meridian.emblem(ctx,wide?(W+w+xx)*.5:X,wide?Y:(H+a+yy)*.5,wide?62:44,INK,1,1-p)
   })
 }else isolate(extra,()=>crewReadings(h,t,more))
}
function pane(s,t){
 const {x,y,w,h}=sep;
 const z=min(w/460,h/650);
 at(x+w/2,y+h/2,z,()=>{
  Meridian.emblem(ctx,-170,-265,20,SIGNAL,1,0);Meridian.word(ctx,-42,-264,16.5,INK,1,2.2);
  const ship=s.v.model?.ship?.name;
  const caption=ship||'TELEMETRY';
  if(!DisplayTheme.light||!HorizonFace(HorizonFace.model(caption),-189,-133,35,377,INK,'left',15,9))
    wide(caption,-192,-133,55,INK,383);
  ln(-190,-83,190,-83,HAIR,2);
  readings(s,t).forEach(([a,v,u],i)=>smallRead(a,v,-190+(i%2)*202,-3+123*floor(i/2),u,min(50,17100/(numw(v,100)+u.length*41))));
  ln(-190,245,190,245,HAIR,2);label(signals.date,-190,294,DIM,'left',22,2.4)
 })
}
function interrupted(s,t){
 const view={...s,key:'flight',horizon:null,v:{...s.v,notice:null}};
 const home=tall&&!!view.adaptive;
 const {scale:k,xx,yy,wide}=nativeBays(view),bay=portraitBays();
 const g={mobile:true,w:W,h:H,tall:home,left:LEFT,origin:H>=845?X:min(.75*W,RIGHT-193),
   ox:X,oy:Y-17,oz:tall?cl(H/970,1.18,1.55):1,
   mx:home?X:W*.74,my:home?H*mix(.553,.51,soft(H,1200,1810)):Y-39,scale:home?cl(H/820,1.33,1.88):cl(min(H/653,W/995),.92,1.24),
   side:wide?xx+k*960:W,percent:(n,y)=>val(n,RIGHT,y-37,44,'%','right'),
   lights:cue=>{at(0,Y-300,1,()=>approachWings(cue.eta,0));shiftLight(cue.eta,0)},
   textScale:home?1:cl(W/960,1,1.26),ty:yy,k,
   fx:home?LEFT:xx+k*50,fr:home?RIGHT:xx+k*910,rule:home?bay.start:yy+k*465.8,
   rx:home?X:xx+k*718,ry:home?bay.two+180*bay.k:yy+k*270,rz:home?bay.k:k};
 QuantumInterrupt(s,t,g,(x,y,d,eta,fade,blur)=>{
   at(0,Y-300,1,()=>flightStars(t,x,y-(Y-300),d,eta,fade*soft(d,0,.69),blur))
 },()=>home?stackedPilot(view,t):native({current:view,p:1,old:null},t,null))
}
// Geometry follows the current artboard. No stored screen coordinates
// or captured bitmaps survive a rotation or cross a phone hinge.
function handoff(h,t,layout){
 const s=h.current,old=h.old,ts=old.frozen*.001;
 const prev={current:old,old:null,p:1},next={current:s,old:null,p:1};
 const before=nativeBays(old),after=nativeBays(s),bay=portraitBays();
 const q=layout==='quantum',cut=old.horizon?.kind==='interrupt';
 const stacked=tall&&(q||old.key==='flight');
 const from=()=>cut?interrupted(old,ts):stacked?stackedPilot(old,ts):
   tall?uprightInsert(prev,ts,null):native(prev,ts,null);
 const to=()=>q?quantum(s,t,null):layout==='stacked'?stackedPilot(s,t):
   tall?uprightInsert(next,t,null):native(next,t,null);
 const k=tall?stacked?bay.k:1:before.scale,off=(H-640)*.39;
 if(q){
   const g={k,w:W,h:H,x:tall?X+114*k:before.xx+832*k,y:tall?bay.two+261*k:before.yy+351*k,
     logo:tall?[66,60,18]:[before.xx+66*k,before.yy+60*k,18*k],
     cx:X,cy:Y-17,zoom:tall?cl(H/970,1.18,1.55):1};
   return InstrumentFlow.paint(h,t,from,to,g)
 }
 const pulse=s.key==='pulse',fly=old.key==='flight',zoom=tall?pulse?1:bay.k:after.scale;
 const g={k,w:W,h:H,stacked,zoom,
   x:cut?(tall?X:W*.74):stacked?X:(tall?0:before.xx)+(fly?718:711)*k,
   y:cut?(tall?H*mix(.553,.51,soft(H,1200,1810)):Y-39):stacked?bay.two+180*k:(tall?off:before.yy)+(fly?270:266)*k,
   cx:tall?(pulse?680:X):after.xx+(pulse?680:718)*zoom,
   cy:tall?(pulse?off+263:bay.two+180*zoom):after.yy+(pulse?263:270)*zoom,
   split:cut?W*.5:(tall?0:before.xx)+508*k,
   top:stacked?(cut?H*.34:bay.two-12*k):cut?92:(tall?off:before.yy)+91*k,
   bottom:stacked?(cut?H*.74:bay.start):cut?H-149:(tall?off:before.yy)+460*k};
 InstrumentFlow.paint(h,t,from,to,g)
}
let terrainWasVisible=false;
function draw(h,t,ms){
 if(dirty)geometry();
 const s=h.current,v=s.v,e=s.extra?.layer,nav=modeTracker.sample(h,t);
 // A canvas snapshot can outlive Motion's history. Never blend two ships.
 const hull=qtHull(v.model);
 if(hull&&paintedHull&&hull!==paintedHull){fadeFrom=null;was=''}
 paintedHull=hull;
 const plain=!s.overlay&&!v.stale&&!s.extra?.ann&&!v.alarms?.length;
 let layout='classic';
 if(s.key==='clock')layout='clock';
 else if(!s.overlay&&!v.stale&&e?.id==='quad'&&v.model?.defense?.faces?.length===4&&!['health','hull','planet','ended'].includes(s.key))layout='shield';
 else if(s.brief?.life||s.brief?.gun||s.brief?.contract)layout='crew';
 else if(s.horizon){
   const transit=['arrival','exit','system'].includes(s.horizon.kind);
   layout=s.horizon.kind==='interrupt'?'interrupt':transit?'horizon':tall?'stacked':'adaptive'
 }
 else if(s.brief?.risk||s.adaptive&&s.key==='flight'&&!e&&!s.overlay&&!nav){
    layout=tall&&!e&&!s.extra.rim&&!s.extra.flight?.faces?.some(z=>z.broken||z.regen!=null)&&v.dial==='compass'&&(h.p>=1||h.old?.key==='planet'||h.old?.transfer==='fire')?'stacked':'adaptive'
 }
 else if((plain||!s.overlay&&qtForecastVisible(s))&&!e&&!nav&&['tunnel','align'].includes(s.key))layout='quantum';
 else if(plain&&!e&&!nav&&s.key==='flight'&&(W>=1160||tall)&&v.dial==='compass'&&!v.arrivalBlocked&&!s.extra.rim&&!s.extra.flight?.faces?.some(z=>z.broken||z.regen!=null)&&t*1000-s.extra.restore>=1080)layout=tall?'upright':'wide';
 const alarm=v.alarms?.length||v.proxBand||s.extra?.ann?.major||terrainWasVisible||s.brief?.risk||s.brief?.life||s.brief?.fc?.threat||v.stale||h.old?.v.stale||s.overlay?.kind==='pressure'||['health','hull','missile'].includes(s.key)||e?.id==='missile';
 terrainWasVisible=!!s.brief?.risk;
 const welcome=s.overlay?.kind==='welcome'&&s.overlay.ship;
 const organic=welcome||s.brief?.gun;
 const carried=h.old?.transfer||layout==='interrupt'||was==='interrupt'||layout==='horizon'&&!!s.horizon?.trip||
   was==='horizon'&&layout==='adaptive'||layout==='shield'&&e.seatPhase!=null;
 if(alarm||quiet||organic||carried||SystemDisplay.joining)fadeFrom=null;
 if(was!==layout){
   if(was&&!quiet&&!alarm&&!organic&&!carried&&!SystemDisplay.joining){
    const a=document.createElement('canvas');a.width=c.width;a.height=c.height;
    a.getContext('2d',{alpha:false}).drawImage(c,0,0);fadeFrom=a;start=ms;
   }
   was=layout
 }
 ctx.save();
 try{
  ctx.resetTransform();rect(0,0,c.width,c.height,BG);
  ctx.scale(sizeInfo.dpi,sizeInfo.dpi);
  if(sep&&!s.brief?.life)pane(s,t);
  ctx.translate(ox,oy);
  if(turn===1){ctx.translate(ht,0);ctx.rotate(PI/2)}
  else if(turn===-1){ctx.translate(0,wd);ctx.rotate(-PI/2)}
  ctx.translate(wd/2,ht/2);ctx.scale(scale,scale);ctx.translate(-X,-Y);
  clip(0,0,W,H,()=>{
   if(welcome){
    const bed={...h,current:{...s,overlay:null}};
    if(tall)uprightInsert(bed,t,nav);else native(bed,t,nav);
    Boarding.paint(s.overlay,t,W,H)
   }else if(s.brief?.life&&layout==='crew'&&(tall||W>1110))responsiveMedical(s,t);
   else if(layout==='clock')(tall?uprightClock:standby)(s,t);
   else if(h.old?.transfer&&!alarm&&!e&&!nav&&['classic','adaptive','stacked','quantum'].includes(layout))handoff(h,t,layout);
   else if(layout==='quantum')quantum(s,t,h.old);
   else if(layout==='interrupt')interrupted(s,t);
   else if(layout==='shield')quad(s,t);
   else if(layout==='stacked')stackedPilot(s,t);
   else if(layout==='wide')cruise(s,t);
   else if(layout==='upright')uprightFlight(s,t);
   else if(tall)uprightInsert(h,t,nav);
   else native(h,t,nav);
   if(s.v.cabin)qtCabinStrip(s,t,W);
   else if(['wide','upright','quantum'].includes(layout))JourneyStrip.draw(s,t,W,LEFT,layout==='upright'?58:55,false);
   else if(layout==='stacked')JourneyStrip.draw(s,t);
   else {
     const b=nativeBays(s);
     at(tall?0:b.xx,tall?(H-640)*.39:b.yy,tall?1:b.scale,()=>JourneyStrip.draw(s,t))
   }
   if(showcase){
     const tx=layout==='shield'?LEFT:X;
     if(s.review)boardingReference(s.review,s.overlay,t,W,H);
     else if(welcome&&Boarding.settled(s.overlay,t))type('DEMO',tx,H-7,16,themeColor('#FFFFFF','#161C23'),'center',1.6,600,'B',62);
     else {rect(tx-34,H-25,68,25,BG);type('DEMO',tx,H-7,16,SIGNAL,'center',1.6,600,'B',62)}
   }
   if(fadeFrom){
    const a=smo(ms-start,0,layout==='shield'?248:397);
    if(a>=1){fadeFrom=null;return}
    // A new layout may have its own continuous animation. Do not cut
    // across it with an independent diagonal wipe or luminous scan line.
    ctx.save();ctx.resetTransform();ctx.globalAlpha=1-a;ctx.drawImage(fadeFrom,0,0);ctx.restore()
   }
  });
  FlightUI.proximityBand(s,t,W)
 }finally{ctx.restore()}
 return {...sizeInfo,layout}
}
function reset(){modeTracker=new MeridianMasterModes.Tracker();dirty=true;was='';fadeFrom=null;terrainWasVisible=false}
// @endflight
function system(f){
 if(dirty)geometry();
 // If a crew page returns to idle, aim its existing layout transition
 // directly at the common clock. Never capture a standby-to-standby frame.
 if(!SystemDisplay.joining&&f.entry!=null&&!quiet&&was&&was!=='clock'){
   fadeFrom=document.createElement('canvas');fadeFrom.width=c.width;fadeFrom.height=c.height;
   fadeFrom.getContext('2d',{alpha:false}).drawImage(c,0,0)
 }else if(f.entry==null||quiet||SystemDisplay.joining)fadeFrom=null;
 was=f.entry==null?'':'clock';
 ctx.save();
 try{
   ctx.resetTransform();rect(0,0,c.width,c.height,BG);
   ctx.scale(sizeInfo.dpi,sizeInfo.dpi);ctx.translate(ox,oy);
   if(turn===1){ctx.translate(ht,0);ctx.rotate(PI/2)}
   else if(turn===-1){ctx.translate(0,wd);ctx.rotate(-PI/2)}
   SystemDisplay.draw(f,wd,ht);
   if(fadeFrom&&f.entry!=null&&fadeFrom.width===c.width&&fadeFrom.height===c.height){
     ctx.resetTransform();ctx.globalAlpha=1-smo(f.entry,0,1);ctx.drawImage(fadeFrom,0,0)
   }
 }finally{ctx.restore()}
 return {...sizeInfo,layout:portrait?'system-stacked':'system'}
}
return {system,
 draw,reset, // @flight-only
};
})();
