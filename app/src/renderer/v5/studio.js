'use strict';
let StudioParts;
// Paint each transient with the underlying panel's own heading, fonts and telemetry.
// This file never creates a clock, network connection or demonstration value.
function detailReserve(t,s){
 const z=s.boost,B=s.v.model.resources.boost;
 if(!finite(B)){reserve(t,{...s,boost:{...z,lock:0,ready:0}});return}
 const amount=cl(B/100),locked=z.lock||0,ready=z.ready||0,dock=max(ready,locked*smo(z.lockAge,0,325));
 const expanded=max(ready,locked,z.width),act=z.on*(1-dock);
 const empty=locked*(1-soft(z.empty,925,1210))*soft(z.empty,-20,95);
 const y=390-4*expanded,x0=mix(155,mix(69,248,dock),expanded),x1=422+293*expanded;
 const q=soft(z.r,.16,1.16),glow=quiet?0:bell(z.empty-185,112);
 for(let i=0;i<41;i++){
   const u=i/40,v=cl(amount*41-i),x=mix(x0,x1,u);
   const pulse=quiet?0:bell(u-mix(-.21,1.24,q),.145)*ready;
   const shock=quiet?0:bell(z.empty-55-380*u,104)*locked;
   const h=10.2+expanded*(17+11*act+5*pulse+3*bell(u-amount,.07)*z.regen+7.4*shock-14*empty*(1-shock));
   const lean=2.22+expanded*(6+4*act+2.8*shock),width=mix(4.15,mix(10.7,7.5,dock),expanded);
   let c=color(color('#353D42','#40251D',locked*.84),color('#C9D0D2',SIGNAL,expanded),v);
   c=color(c,SIGNAL,shock*.81+empty*.065);
   c=color(c,WHITE,pulse+.89*z.regen*bell(u-amount,.07)*v*(1-ready));
   patch([[x-lean-width/2,y+h],[x+lean-width/2,y-h],[x+lean+width/2,y-h],[x-lean+width/2,y+h]],c)
 }
 const h=22+(B<99.5?39:28)*expanded,tx=mix(510,908,expanded),un=23+12*expanded,sy=y-h/2;
 const hot=color(SIGNAL,INK,.79*glow);
 nums(String(B===0?0:B<1?1:round(B)),tx-un-4,sy,h,color(INK,hot,locked),'right',mix(12.8,9.2,expanded),7.5);
 type('%',tx,sy+h,un,color(METAL,SIGNAL,locked),'right',0,400,'M');
 isolate(1-soft(expanded,0,.38),()=>label(z.regen>.64?'REGEN':'BOOST',50-15*expanded,400,METAL,'left',23,2.3));
 isolate(soft(dock,.40,.92),()=>{
   label('BOOST',50,374,METAL,'left',22,2.7);
   const mode=ready>.15?'READY':empty>.4?'EMPTY':B===0?'EMPTY':z.regen>.35?'REGEN':z.limit?'LIMITED':'BOOST';
   type(mode,49,418+6*(1-dock),39,hot,'left',1.65,600,'B',180)
 })
}
(() => {
const original=stage;
const ORA=SIGNAL, ASH='#889198', ICE='#D8DDDC', VOID='#14191D', GOLD='#FFB265', COPPER='#763215';
const ringTick=(a,r,rr,c,w=2,opacity=1,x=718,y=270)=>lineCircle(x,y,a,r,rr,c,w,opacity);
const glyph=(s,x,y,px,col=INK,align='left',width=470)=>type(s,x,y,px,col,align,-px*.043,400,'I',width);
function word(a,b,x,y,k,align='left',ca=INK,cb=ORA,h=25,tr=2.5,ww=520,d=42){
 if(a===b){type(a,x,y,h,color(ca,cb,k),align,tr,600,'B',ww);return}
 clip(align==='left'?x-6:align==='right'?x-ww-6:x-ww/2-6,y-h*1.08,ww+12,h*1.43,()=>{
   isolate(1-soft(k,.08,.65),()=>type(a,x,y-d*k,h,ca,align,tr,600,'B',ww));
   isolate(soft(k,.28,.97),()=>type(b,x,y+d*(1-k),h,cb,align,tr,600,'B',ww))
 })
}
function titleBar(s,p=0,page='FLIGHT',status='',hot=ORA,logo=ORA){
 Meridian.emblem(ctx,66,60,18,logo,1,quiet?0:sin(PI*p)**2);
 word(s.l.page,page,101,69,p,'left',INK,INK,27,3.3,348);
 word(s.l.status,status,910,69,p,'right',INK,hot,25,2.5,472)
}
function cutover(k,left,right,dx=0,dy=85,area=[25,103,507,349]){
 if(k<=0){left();return}if(k>=1){right();return}
 let [X,Y,W,H]=area;
 let u=soft(k,.01,.99),edge=Y+H*(1-u);
 let n=6.5*sin(PI*u);
 const scale=(j,v,fn)=>{
   if(v<.00001)return;
   let y0=Y+H*.5, hsin=sin(PI*.5*(j?1-u:u));
   isolate(.22+.78*v,()=>{
     ctx.translate(X+W/2,y0+(j?1:-1)*H*.76*hsin);
     ctx.scale(1-.04*hsin*hsin,1-.35*hsin*hsin);
     ctx.translate(-X-W/2,-y0);fn()
   })
 }
 if(edge>Y+n)clip(X,Y,W,edge-Y-n,()=>scale(0,1-u,left));
 if(edge<Y+H-n)clip(X,edge+n,W,Y+H-edge-n,()=>scale(1,u,right));

}
function footer(s,t,p=0,next=[],strokeCol=null,bar=true){
 if(bar)bottomRule();
 for(let i=0;i<4;i++){
  const alt=next[i],draw=l=>footSlot(l,i,t,0),l=s.l;
  if(!alt||p<.00001)draw(l);
  else if(alt[0]===l.base[i][0]&&alt[1]===l.base[i][1])draw({base:next});
  else {let k=smo(p,.056*i,.83+.056*i);cutover(k,()=>draw(l),()=>draw({base:next}),0,67,[35,483,896,118])}
 }
 if(strokeCol)rect(50,465,860*p,2,strokeCol)
}
function dial(s,t,p=0,target,center,angle=0){
 if(!finite(s.v.model.flight.heading)&&p<=0){compassFace(s);return}
 if(p<=0){for(let i=0;i<96;i++)paintLine(bearingStroke(s,i));compassFace(s);return}
 let n0=round(((s.v.model.flight.heading||0)+angle)/3.75);
 for(let i=0;i<96;i++){
   let j=i/95,delay=.204*j,k=smo(p,delay,.796+delay);
   let a=bearingStroke(s,mod(i+n0,96)),b=target(i,j);
   if(k<.0001){paintLine(a);continue} if(k>.9999){paintLine(b);continue}
   let v=sin(k*PI)**2,tint=color(color(a.tint,b.tint,k),ORA,v*(i%8===0?.62:.065));
   let L=stroke(u=>{
     let A=a.point(u),B=b.point(u),x=mix(A[0],B[0],k),y=mix(A[1],B[1],k);
     let f=v*(1+.1*sin(j*TAU));
     return [x+(y-270)*.143*f+sin(PI*u)*7*f, y-(x-718)*.143*f-19*f*sin(j*TAU)]
   },tint,mix(a.width,b.width,k)*(1-.19*v),mix(a.opacity,b.opacity,k),max(4,a.n,b.n));paintLine(L)
 }
 isolate(1-soft(p,0,.42),()=>compassFace(s));
 if(center)isolate(soft(p,.5,.98),()=>center(p))
}
function panelPage(s,t,p,page,status,text,lines,center,base=[],angl=0,hot=ORA){
 titleBar(s,p,page,status,hot);
 dial(s,t,p,lines,center,angl);
 cutover(p,()=>primary(s,s.l,t,0),text);
 footer(s,t,p,base)
}
function bigVal(title,value,unit='%',col=INK,ext,unitPx=64){
 label(title,50,155,ORA,'left',27,2.9);
 const h=min(161,36900/numw(value,100,8.6)),y=345-h;
 const w=nums(value,44,y,h,col,'left',8.65,8.6);
 if(unit)type(unit,65+w,343,unitPx,METAL,'left',-.6,400,'M');
 if(ext)ext()
}
function paired(a,b,col=INK,w=462){
 const px=min(112,100*min(w/metricWidth(a,100,-4.1),w/metricWidth(b,100,-4.1)));
 glyph(a,44,266,px,col,'left',w);glyph(b,44,266+px,px,col,'left',w)
}
const kitePath='M0 -45 L34 36 L0 18 L-34 36 Z';
function kite(x,y,v=1,col=INK,dir=0){
 shape(kitePath,x,y,v,col,0,dir)
}
function crosshair(x,y,r,amt=1,col=HAIR){
 for(let j=0;j<4;j++)arc(x,y,r,j*PI/2-.184*amt,j*PI/2+.184*amt,col,2.2)
}
function orbitDot(x,y,a,r,size,tint=ORA){
 const c=mp(x,y,a,r);dot(...c,size+4,BG);dot(...c,size,tint)
}
function bandSlice(x,y,a,b,r,w,c){arc(x,y,r,a-PI/2,b-PI/2,c,w)}
function stripeFill(x,y,w,h,spacing,slant,width,tint,offset=0){
 clip(x,y,w,h,()=>{for(let i=-2*slant-spacing;i<w+2*slant;i+=spacing)ln(x+i+offset,y+h,x+i+slant+offset,y,tint,width)})
}
function waveRule(t,a,z=.68,dir=1){
 let k=norm(t,a,a+z);
 if(k<=0||k>=1)return;
 let x=dir>0?mix(22,944,k):mix(944,22,k);
 clip(50,461,860,10,()=>{
    let c=gradient(x-105,0,x+105,0,[0,ORA+'00'],[.49,ORA],[.53,WHITE],[1,ORA+'00']);
    rect(x-105,464.3,210,2.8,c)
 })
}
function transition(ev,t,enter=.335,leave=.36){
 if(quiet)return 1;
 return min(smo(t-ev.start*.001,0,enter),smo(ev.end*.001-t,0,leave))
}
function headerText(str,col=INK){
 rect(422,18,529,70,BG);
 type(str,910,69,25,col,'right',2.34,600,'B',473)
}
function fault(s,t){
 const x=s.extra,a=x.ann,ms=t*1000,m=s.v.model;
 const {alarms}=s.v;
 if(s.v.stale||s.key==='clock'||s.overlay||['health','hull','planet','ended'].includes(s.key))return;
 if(x.layer&&x.layer.id!=='land')return;
 const danger=alarms.find(k=>!systemNames[k]);
 if(danger){
   if(s.key==='eva'||danger.startsWith('O2 '))return;
   const text=danger==='MISSILE'?'MISSILE WARNING':danger==='PROXIMITY'?'PROXIMITY':danger;
   headerText(text,ORA);return
 }
 const l=s.l;
 if(x.rim?.down&&s.key==='flight'){
   headerText((x.rim.face==='ALL'?'':x.rim.face+' ')+'SHIELD DOWN',WARN);return
 }
 if(s.key==='flight'&&(s.boost.lock>.018||s.boost.limit)){
   let k=s.boost.empty;
   let name=s.boost.limit?'BOOST LIMITED':s.boost.regen>.12?'BOOST RECHARGING':l.status;
   if(!m.resources.boost&&finite(m.resources.boost)&&k<2300||k<980)name='BOOST EMPTY';
   if(!a?.major){headerText(name,name===l.status&&!s.boost.limit?INK:ORA);return}
 }
 if(!a||s.key==='clock')return;
 let age=(ms-a.since)/1000,z=quiet?1:soft(age,0,.29),back=a.until&&!quiet?soft(ms,a.until-300,a.until):0;
 const full=a.keys.slice(0,2).map(k=>systemNames[k]).join('   /   ');
 const exit=quiet?1:soft(age,1.44,1.87);
 if(!a.major&&s.key==='tunnel'&&s.v.cue)return;
 const normal=()=>{
   type(l.status,910,69,25,INK,'right',2.5,600,'B',459)
 };
 const small=()=>{
   type(l.status,910,69,25,INK,'right',2.35,600,'B',339);
   type(a.keys.slice(0,2).join('  /  '),488,68,21,GOLD,'right',1.6,600,'B',187);
   for(let j of [-1,1])ln(515+j*6-4,70,515+j*6+4,49,ORA,4);
   ln(545,48,545,71,HAIR,1.8)
 };
 const name=()=>{
   const caption=full+(a.major&&a.keys.length===1?' FAULT':'');
   const w=min(476,metricWidth(caption,25,2.4,'B',600)),xx=910-w-31;
   if(a.major){
     const flash=quiet?0:bell(age-.43,.119)+.68*bell(age-.86,.12);
     shape('M0 -13 L14 11 L-14 11 Z',xx,59,1+.14*flash,ORA,2.8);
     ln(xx,54,xx,61,ORA,2.4);dot(xx,65,1.6,ORA);
     rect(910-w*z,82,w*z,2.2,color(COPPER,ORA,.35+.56*flash))
   }else for(let j of [-1,1])ln(xx+j*7-4,70,xx+j*7+4,49,GOLD,4.3);
   type(caption,910,69,25,a.major?ORA:GOLD,'right',2.4,600,'B',476)
 };
 const trans=(k,o,n)=>cutover(k,o,n,0,37,[312,28,614,60]);
 rect(290,25,638,62,BG);
 if(back)trans(back,a.major||exit<.5?name:small,normal);
 else if(z<1)trans(z,normal,name);
 else if(!a.major)trans(exit,name,small);
 else name()
}
function aft(s,t){
 const r=s.extra.rim;if(!r||s.key!=='flight'||s.v.dial!=='compass'||s.boost?.fan>.04)return;
 const a=({FRONT:0,REAR:2,LEFT:3,RIGHT:1})[r.face];
 let phase=quiet?0:bell(t-r.at/1000-.10,.20),w=.245+.23*phase;
 isolate(r.down?1:soft(r.end-t*1000,0,485),()=>{
   if(a==null)arc(718,270,166,0,TAU,ORA,3);
   else bandSlice(718,270,a*PI/2-w,a*PI/2+w,166,3.5+2*phase,r.down?WARN:ORA)
 })
}
function absoluteFooter(s){
 let m=s.v.model,off=m.flags.shieldPowered===false;
 return [meter('SPEED',numeric(m.flight.speedMps),'m/s'),meter('SHIELD',off?'OFF':numeric(m.defense.shield),off?'':'%',!!s.v.contact),
 meter('HULL',numeric(m.defense.hull),'%',m.defense.hull<30),meter('BOOST',numeric(m.resources.boost),'%',s.boost.limit)]
}
function damage(s,t,e,p){
 const m=s.v.model,faces=m.defense.faces,face=e.face,index=e.index;
 const phi=({FRONT:0,RIGHT:1,REAR:2,LEFT:3,ALL:0})[face],center=phi*PI/2;
 const now=t*1000,actual=faces[index];if(!finite(actual))return;
 const left=face==='ALL'?'SHIELD':face+' SHIELD',down=actual<=0,hot=down?WARN:ORA;
 const hits=quiet?[]:e.pulses.map(n=>(now-n)*.001);
 const f=max(0,...hits.map(h=>bell(h-.205,.14))),gl=max(0,...hits.map(h=>bell(h-.26,.11)));
 const fillIdx=g=>faces.length===1?0:faces.length===2?(g===0?0:g===2?1:null):[0,3,1,2][g];
 const loss=max(0,round(e.before-actual));
 const leftData=()=>{
    const name=face==='ALL'?'SHIELD':face;
    const dt=(now-e.tick)*.001,age=(now-e.start)*.001,tail=(e.end-now)*.001;
    const first=quiet?1:out(age,.015,.20),last=quiet?1:smo(tail,.134,.356);
    const load=quiet?1:smo(age,.052,.281)*last;
    const change=e.pulses.length===1;
    const j=quiet||!change?1:out(dt,0,.218);
    // A single fixed landing position. A repeat hit leaves the direction locked.
    const dx=face==='RIGHT'?20:face==='LEFT'?-13:0,dy=face==='FRONT'?-15:face==='REAR'?15:0;
    const held=quiet?0:bell(dt-.081,.084);
    isolate(first*last,()=>{
      ctx.translate(dx*(1-j),dy*(1-j));
      const t0=down?WARN:SIGNAL;
      type(name,43,236,140,color(t0,PEARL,.28*held),'left',-1.45,600,'B',461)
    });
    const primary=String(down?0:max(1,round(actual)));
    const step=(now-e.tick)*.001;
    const prev=String(round(e.prev)),nH=primary.length===3?95:110;
    const amount=quiet?1:load*(change?.40+.60*j:1);
    isolate(amount,()=>{
      ctx.translate(0,21*(1-load));
      const w=numw(primary,nH,8.6);
      if(!quiet&&!change&&!down&&prev.length===primary.length&&step<.2)
       roll(prev,primary,step/.2,45,390-nH,nH,INK,8.85,8.6,null,true);
      else nums(primary,45,390-nH,nH,INK,'left',8.85,8.6);
      type('%',45+w+12,390,48,METAL,'left',-.7,400,'M');
      const x=down?207:primary.length===3?352:292;
      const u=quiet?1:out(age,.09,.42);
      ln(x,390,x,390-u*107,HAIR,1.8);
      if(down){
       type('BREACH',x+30,353,54,WARN,'left',1.15,600,'B',253);
      }else{
       label('LOSS',x+30,306,METAL,'left',22,2.5);
       const v=String(loss);
       const h=47,tint=color(INK,SIGNAL,held*.8);
       nums(v,x+29,387-h,h,tint,'left',10,9);
       type('PT',x+39+numw(v,h,9),386,25,METAL,'left',.8,600,'B');
      }
    })
 };
 const shieldReadouts=absoluteFooter(s);
 if(faces.length>1)shieldReadouts[1][0]='TOTAL SHIELD';
 function sidePanel(s,t,p,page,status,text,lines,center,base,angl,hot){
  titleBar(s,p,page,status,hot);
  dial(s,t,p,lines,center,angl);
  const k=quiet?1:smo(now-e.start,0,241)*smo(e.end-now,0,330);
  const source=s.l,from=shieldReadouts[0],v=from[1];
  const x=mix(44,50,k),hi=min(155,37300/max(1,numw(v,100,9.5))),lo=min(46,13900/max(1,numw(v,100,9)));
  const sy=mix(154,586-lo,k),height=mix(hi,lo,v.length>3?out(k,0,.9):k);
  // The speed readout docks in the footer. The face name is revealed in its wake.
  bottomRule();

  clip(270,526,218,80,()=>footSlot({base:shieldReadouts},1,t,0));
  const span=metricWidth('TOTAL ',23,2.4,'B',600),hasTotal=faces.length>1?smo(k,.02,.86):0;
  isolate(hasTotal,()=>clip(280,488,span*hasTotal,42,()=>label('TOTAL',284,520,DIM,'left',23,2.4)));
  label('SHIELD',284+span*hasTotal,520,DIM,'left',23,2.4);
  footSlot(source,2,t,0);
  cutover(smo(k,.02,.98),()=>footSlot(source,3,t,0),()=>footSlot({base:shieldReadouts},3,t,0),0,42,[701,485,227,117]);
  isolate(1-soft(k,0,.19),()=>{ctx.translate(0,35*soft(k,0,.19));footSlot(source,0,t,0)});
  isolate(1-soft(k,0,.14),()=>{ctx.translate(-87*soft(k,0,.14),0);reserve(t,s)});
  clip(28,98,493,cl(sy-109,0,334),text);
  if(sy+height>464&&sy<467)rect(40,463,cl(numw(v,height,9)+112,0,413),6,BG);
  const w=nums(v,x,sy,height,color(INK,MID,.91*bell(k-.26,.212)*soft(k,0,.09)), 'left',mix(8.65,11,k),mix(9.5,9,k));
  type('m/s',x+w+mix(22,9,k),sy+height-1,mix(49,26,k),METAL,'left',mix(-.7,-.3,k),k>.55?500:400,'M');
  isolate(soft(k,.87,1),()=>clip(35,482,171,cl(sy-487,0,53),()=>label('SPEED',50,520,DIM,'left',23,2.4)));
 }
 sidePanel(s,t,p,'DEFENSE',down?'SHIELD DOWN':'SHIELD HIT',leftData,(i,u)=>{
   const n=faces.length, count=96/n,slot=floor(i/count),k=(i%count+.5)/count;
   const id=n===4?fillIdx(slot):slot,hit=id===index;
   const a=slot*TAU/n+(k-.5)*(TAU/n-(n===1?0:.136));
   const w=hit?max(0,...hits.map(q=>bell(q-.245-.48*abs(k-.5),.131))):0;
   let r=147-14*w+(hit?6*f:0),ink=hit?color(hot,WHITE,.8*w):ICE;
   const fraction=cl(faces[id]*count/100-(i%count));
   return ringTick(a,r,r-(hit?24:16)-5*w,color(hit?down?color(COPPER,hot,.14+.7*gl):'#50251C':HAIR,ink,fraction),hit?6.6:5.2)
 },()=>{
   for(let j=0;j<faces.length;j++){
     const id=faces.length===4?fillIdx(j):j,h=id===index;
     const a=j*TAU/faces.length,w=PI/faces.length-(faces.length===1?0:.065);
     bandSlice(718,270,a-w,a+w,157,h?4.2:2.8,h?hot:'#58646A')
   }
   for(const a of hits)for(let j=0;j<2;j++){
     let z=norm(a,.16+.127*j,.95+.14*j),r=155+32*out(z,0,1);
     let w=faces.length===1?PI:.07+.72*soft(z,0,.73);
     isolate((1-z)**1.6,()=>bandSlice(718,270,center-w,center+w,r,3.1-1.6*z,hot))
   }
   const move=faces.length===1?0:6*f;kite(718-sin(center)*move,270+cos(center)*move,1.27);
   for(let j of [-1,1])ln(718+j*47,289,718+j*74,295,MID,2.4);
   if(faces.length>1)for(let j=0;j<(down?2:1);j++)shape('M -15 8 L0 -5 L15 8',...mp(718,270,center,102-j*17-12*f),1,color(hot,WHITE,gl),4.2,center+PI)
 },absoluteFooter(s),-41,hot);
 if(!quiet)waveRule(t,e.tick/1000,.6,-1)
}
function fuel(s,t,e){
 FuelContours.draw(s,t,e,{titleBar,absoluteFooter,cutover,waveRule})
}

function clutch(s,time,e,p){
 const t=quiet?1.2:time-e.start/1000+.22,v=e.to?1-smo(t,.27,.88):smo(t,.27,.88);
 titleBar(s);primary(s,s.l,time,0);dial(s,t);footer(s,t);
 for(let j of [-1,1]){
   let aa=PI/2*j+v*.49;
   let w=1.37*(1-.44*v),r=165+9.5*v+3.3*bell(t-.77,.16);
   isolate(p,()=>{
     bandSlice(718,270,aa-w,aa+w,r,3.4,color(INK,ORA,v));
     for(let k of [-1,1])polar(718,270,r-4,aa+w*k,r+5,aa+w*k,INK,3.1)
   });
 }
 const k=p;
 isolate(k,()=>{
    rect(47,352,472,78,BG);
    let u=cl((t-.42)/.56);
    for(let j of [-1,1]){
      ctx.save();ctx.translate(81+j*(11+12*v),390);ctx.rotate((j>0?PI:0)-.60*v);
      shape('M13 -14 H-3 A14 14 0 0 0 -3 14 H13',0,0,.95,color(INK,ORA,v),3.8);ctx.restore()
    }
    ln(69+10*v,390,93-10*v,390,color(INK,BG,v),4);
    word('COUPLED','DECOUPLED',146,402,v,'left',INK,ORA,32,2.2,353,43);
 });
 if(!quiet)waveRule(t,.55,.69)
}
function cool(s,time,e,p){
 let t=quiet?1:time-e.start/1000+.25;
 const m=s.v.model,delta=e.done?time-e.done/1000:-1,b=quiet?+(delta>=0):smo(delta,0,.43),x=718,y=270,id=1-b;
 titleBar(s,p,'QUANTUM',(m.flight.masterMode||'')+(finite(m.resources.qf)?'   /   Q-FUEL  '+round(m.resources.qf)+'%':''),INK);
 cutover(p,()=>primary(s,s.l,t,0),()=>{
    label('QUANTUM DRIVE',50,166,ORA,'left',26,2.4);
    cutover(b,()=>glyph('Cooling',42,303,116),()=>glyph('Standby',42,303,115),0,82,[27,191,494,161]);
    word('COOLDOWN','IDLE',51,389,b,'left',METAL,ORA,27,3.4,342);
    let q=norm(delta,0,.57);
    if(q>0)ln(165,382,165+237*q,382,color(ORA,HAIR,q),2.2)
 });
 dial(s,t,p,(i,j)=>{
   let u=i/96,d=u*TAU,sweep=(t-.8)*2.18;
   let turn=.19*sin(t*1.54+d*3)*id;
   let z=d+sweep*.142+turn;
   let e=bell(ang(z,sweep),.63),w=1.5+1.95*e;
   return ringTick(z,155,142-(12+20*e)*id,color('#59636A',color(ORA,WHITE,b),.44+.56*e),w,1)
 },()=>{
    for(let j=0;j<3;j++){
      let age=frac(t*.78+j/3),r=42+(1-age)*78;
      let k=(1-b)*sin(age*PI);
      isolate(k,()=>{bandSlice(x,y,t*1.7+j*2.09,t*1.7+j*2.09+4.47,r,2.4,j?METAL:ORA)})
    }
    let a=t*2.1;
    bandSlice(x,y,-.72+a*(1-b),5.56+a*(1-b),36+46*b,2.45,color(INK,ORA,b));
    orbitDot(x,y,a*(1-b),36+46*b,5.6);
    isolate(1-b,()=>dot(x,y,6.7,INK));
    isolate(b,()=>mark(x,y,28))
 },0);

 footer(s,time,p,absoluteFooter(s));if(!quiet)waveRule(delta,0,.58)
}
function proximity(s,time,e,p){
 const t=quiet?1.3:time-e.start/1000+.34,y=270;
 titleBar(s,p,'FLIGHT','PROXIMITY',ORA);
 clip(28,95,498,240,()=>primary(s,s.l,t,0));
 cutover(p,()=>clip(35,349,490,90,()=>primary(s,s.l,t,0)),()=>{
   for(let j=-1;j<2;j+=2){
      for(let k=0;k<2;k++){
        const u=frac(t*1.36-.32*k);
        isolate(.45+.55*sin(u*PI),()=>shape('M-8 -13 L1 0 L-8 13',73+j*(18-11*u),389,1,ORA,3.2,j===1?PI:0))
      }
   }
   label('PROXIMITY',132,401,ORA,'left',36,3.25)
 },0,42,[34,335,479,109]);
 dial(s,t,p,(i,j)=>{
    let z=i*TAU/96,h=abs(cos(z*2)),m=.74+.26*sin(2*PI*t);
    return ringTick(z,161,153-8*pow(h,6),color('#657178',ICE,pow(h,4)),i%12?1.85:3)
 },()=>{
   for(let j=0;j<4;j++){
     let phi=j*PI/2;
     for(let k=0;k<3;k++){
       let u=frac((t-.42)*.994+k/3),r=147-76*u;
       let w=.535-.18*u;
       isolate(.95*sin(PI*u)**.86,()=>bandSlice(718,y,phi-w,phi+w,r,2.4+2.3*u,color(METAL,ORA,soft(u,0,.54))))
     }
   }
   crosshair(718,y,59,1.59,'#737B7F');kite(718,y,1.02,INK)
 });
 footer(s,t);waveRule(t,.42,.63,-1)
}

function oxygen(s,time){
 const x0=s.extra,o=numeric(s.v.model.vitals.oxygen);
 let a=(time-x0.o2At/1000),p=x0.lowO2?soft(a,0,.33):1-soft(time-x0.o2Clear/1000,0,.66);
 if(quiet)p=+x0.lowO2;
 const t=quiet?1.45:time-s.at/1000;
 titleBar(s,p,s.key==='pulse'?'ON FOOT':'EVA','LOW BLOOD O2',ORA);
 let rt=sin(t*3.46-.2),x=718,y=269;
 for(let i=0;i<25;i++){
   let u=i/24,f=.5+.5*cos(t*3.09-u*4.26);
   let r=72+u*79+13*(1-u)*rt;
   let col=color(color('#35414B',INK,Math.pow(f,4)),color('#5C2A1D',ORA,.28+.72*f),p);
   paintLine(stroke(v=>{
     let phi=v*TAU,d=r+(9.2+9*f)*sin(3*phi+u*2.04-t*1.13)+5.6*cos(2*phi-u+t*2.14)+4.7*cos(4*phi-t*.75);
     return mp(x,y,phi,d)
   },col,1.62+.85*f,1,96))
 }
 label('O',x-7,y+20,INK,'center',59,.3);
 type('2',x+17,y+31,31,INK,'left',0,500,'M');
 label('BLOOD OXYGEN',50,155,color(METAL,ORA,p),'left',27,2.42);
 const w=nums(String(o),44,187,151,color(INK,ORA,bell(a-.28,.19)*.63),'left',8.6,9);
 type('%',67+w,335,66,METAL,'left',0,400,'M');
 for(let j=0;j<3;j++) {
    let d=frac(t*1.34+j/3);dot(57+j*16,395,3.8+1.2*sin(d*PI),color(MID,ORA,.55+.45*sin(d*PI)))
 }

 if(s.v.alarms.includes('KEEP HELMET ON')||s.v.model.vitals.pressure<.8)
    label('KEEP HELMET ON',115,404,INK,'left',26,2.33);
 else label(x0.lowO2?'LOW OXYGEN':'EXTRAVEHICULAR',115,404,INK,'left',25,2.1);
 footer(s,time);if(!quiet)waveRule(a,.12,.82,-1)
}
function routePin(x,y,z,k,tint){
 ctx.save();ctx.translate(x,y);ctx.scale(z,z);
 shape('M0 55 C-20 30 -44 9 -44 -14 A44 44 0 1 1 44 -14 C44 9 20 30 0 55 Z',0,0,1,tint,3.7);
 arc(0,-14,15+4*k,0,TAU,tint,3.6);ctx.restore()
}
function contract(s,t,e,p){
 const u=quiet?2:t-e.start/1000,h=s.v.model.contract,q=soft(u,.36,1.12),v=out(u,.98,1.7);
 const n=finite(h.total)&&h.total>0?Math.min(9,h.total):1;
 const den=finite(h.total)&&h.total>0?h.total:null;
 const step=den?cl(mix(e.was,h.completed,q)/den):.5;
 const tx=551+348*step;
 const l=content({...s,key:'mission'},t);
 titleBar(s,p,'CONTRACT','OBJECTIVE UPDATED');
 cutover(p,()=>primary(s,s.l,t,0),()=>primary(s,l,t,0));
 for(let i=0;i<96;i++){
   const z=i/95,x=551+348*z,a=form(s,t,i);
   const k=smo(p,.16*z,.84+.16*z);
   paintLine(stroke(w=>{
     let f=a.point(w);return [mix(f[0],x,k),mix(f[1],379+w,k)]
   },color(a.tint,z<=step?ORA:HAIR,k),mix(a.width,3,k),mix(a.opacity,1,k),k===1?1:a.n))
 }
 isolate(soft(p,.5,1),()=>{
   ln(551,379,899,379,HAIR,2.6);ln(551,379,tx,379,ORA,3.8);
   if(den&&den<=9)for(let j=1;j<=n;j++){
      let x=551+(n===1?348:(j-1)*348/(n-1));x=551+348*j/n;
      dot(x,379,12,BG);dot(x,379,7,x<=tx+.05?ORA:MID)
   }
   dot(551,379,5.3,ORA);dot(tx,379,9,INK);
   const mn=cl(tx,606,856);
   orbit(mn,340,51+7*cos(u*2.4),8,0,0,TAU,HAIR,2.3);
   routePin(mn,254-39*sin(q*PI)+2.7*sin(u*3),1.25,.5+.5*cos(2*u),INK);
   if(v>0&&v<1)isolate(1-v,()=>arc(tx,379,8+v*41,0,TAU,ORA,2.52))
 });
 footer(s,t,p,l.base)
}
function globe(t){
 const x=718,y=267;
 isolate(.58*soft(t,.55,1.18),()=>{
   ctx.translate(x,y);ctx.rotate(-.43);
   ctx.beginPath();ctx.arc(0,0,123,0,TAU);ctx.clip();
   ctx.beginPath();ctx.moveTo(0,-123);
   for(let j=0;j<=96;j++){let a=j*PI/96;ctx.lineTo(64*cos(t*.57)*sin(a),-cos(a)*123)}
   ctx.lineTo(133,124);ctx.lineTo(133,-124);ctx.closePath();ctx.fillStyle='#06080AB8';ctx.fill()
 });
}
function connection(s,t){
 const x=s.extra,v=s.v,age=v.stale?t-x.heldAt*.001:t-x.restore*.001;
 if(!v.stale&&!(age<1.08))return;
 const z=quiet?+v.stale:v.stale?soft(age,0,.31):1-soft(age,0,.45);
 isolate(.44*z,()=>rect(0,91,960,549,BG));
 if(s.key==='flight'){
   rect(50,461,860,11,BG);
   for(let i=0;i<86;i++){
     const xp=50+i*10,q=abs(i/85-.5)*2;
     const k=quiet?z:v.stale?soft(age,q*.322,.18+q*.32):1-soft(age,(1-q)*.36,.17+(1-q)*.36);
     ln(xp,465,xp+10-6*k,465,color(color(HAIR,MID,k),ORA,4*k*(1-k)),1.61+1.1*k+9*k*(1-k))
   }
 }
 if(v.stale){
   headerText('LINK HOLD',GOLD);
   for(let j=0;j<4;j++)ln(629+j*10,69,629+j*10,62-6*j,j===0?GOLD:HAIR,5)
 }else if(!s.overlay&&!x.layer&&!v.alarms.length&&!v.notice&&!['tunnel','clock'].includes(s.key)){
   rect(422,25,509,58,BG);
   word('LINK RESTORED',s.l.status,910,69,soft(age,.69,1.08),'right',INK,INK,25,2.5,465);
   if(!quiet)waveRule(age,0,.59)
 }
}
function altitude(s,t){
 const x=s.extra;
 if(s.key!=='flight'||s.v.stale||x.layer||quiet||s.overlay)return;
 const k=soft(t*1000-x.altEdge,0,340);
 if(k===1)return;
 const last=x.altOld,amount=last>9999?numeric(last/1000,1):numeric(last,last<99?1:0);
 const was={base:[meter('RADAR ALT',amount,!finite(last)?'':last>9999?'km':'m')]};
 rect(35,480,235,125,BG);
 cutover(k,()=>footSlot(was,0,t,0),()=>footSlot(s.l,0,t,0),0,48,[35,481,233,120])
}
StudioParts={titleBar,dial,word,connection,fault};
const layers={proximity,fuel,cool,clutch,mission:contract};
stage=function instrumentStage(h,t){
 const s=h.current,x=s.extra,v=s.v;
 if(!x||!v.model||s.key==='clock'){original(h,t);return}
 const e=x.layer,layer=e?.id;
 const n=v.stale&&x.heldAt!=null?x.heldAt/1000:t;
 const base={...s,l:content(s,n)};
 // A contextual instrument is replaced only for its own finite event.
 let handled=false;
 if(!s.overlay&&x.flight&&!v.stale&&FlightDisplay.render(base,n,e,damage)){
    handled=true
 }else if(e&&!s.overlay&&layers[layer]&&(s.key==='flight'||s.key==='pulse'&&layer==='mission')){
    const p=transition(e,n,.34,.36);
    rect(0,0,W,H,BG);layers[layer](base,n,e,p);handled=true
 }else if(!s.overlay&&(s.key==='eva'||s.key==='pulse'&&x.lowO2&&v.home==='foot')&&h.p>=1){
    rect(0,0,W,H,BG);oxygen(base,n);handled=true
 }
 if(!handled){
   original(h,n);
   if(s.key==='planet'&&h.p>=1)globe(quiet?1:n-s.at/1000);

   if(!s.overlay&&s.key==='flight'&&!v.stale&&!FlightDisplay.rim(base,n))aft(base,n);
   if(!v.stale&&['missile','proximity'].includes(layer)&&s.key!=='flight'){
     headerText(layer==='missile'?'MISSILE WARNING':'PROXIMITY',ORA)
   }
 }
 if(!handled&&h.p>=1)altitude(base,n);
 if(!v.stale&&!handled)fault(base,n);
 connection(base,t)
};
})();
