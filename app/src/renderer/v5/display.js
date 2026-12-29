function strokeBridge(old,s,t,p){
 const key=s.key,prev=old?.key,final=p>=1||!old;
 const launch=key==='tunnel',landing=key==='planet';
 // At engine ignition, the actual circles expand independently through the viewport.
 if(launch||landing||final){
  for(let i=0;i<COUNT;i++){
    const L=form(s,t,i);
    if(landing&&!final){
      const u=smo(p,0,1),dx=480+238*u,dy=299-32*u;
      const fn=L.point;
      const h=soft(p,.16+i/360,.77+i/465);
      L.point=z=>{const a=fn(z);return [dx+(a[0]-718)*u*h,dy+(a[1]-267)*u*h]};
      L.opacity*=h;L.width*=h
    }
    paintLine(L)
  }
  return
 }
 let marks;
 if(key==='align'&&old?.alignSource!=null){
   const time=old.alignSource/1000,f=FlightUI.frame(old,time),z=FlightUI.pilotState(f,time);
   if(z.q)marks=FlightUI.tickSource(f,z,1-soft(p,0,.28))
 }
 const linear=key==='contact'&&prev==='landing'||key==='park'&&prev==='contact';
 const drift=key==='health'||prev==='health';
 for(let i=0;i<COUNT;i++){
   // Sort the compass by bearing before linking marks to the next gauge.
   const phase=(node,other,index)=>{
     if(node.key!=='flight')return index;
     if(!['weapons','hit','missile'].includes(other.key))return index;
     const bearing=-41;
     return mod(index+round(((node.v.model.flight.heading||0)+bearing)*COUNT/360),COUNT);
   };
   const a=marks?.[i]||form(old,t,phase(old,s,i)),b=form(s,t,phase(s,old,i));
   if(a.opacity<.001&&b.opacity<.001)continue;
   const f=i/(COUNT-1);
   const lag=linear?0:drift?.13*f:.18*f;
   let v=smo(p,lag,lag+(linear?1:drift?.87:.82));
   if(v<=0){paintLine(a);continue}
   if(v>=1){paintLine(b);continue}
   const bend=sin(PI*v),amp=bend*bend;
   const weight=mix(a.opacity,b.opacity,v);
   const l=linear?0:(drift?17:29)*amp;
   const n=max(a.n,b.n);
   const opacity=weight*(1-(linear?0:drift?.31:.07)*amp);
   const tint=color(color(a.tint,b.tint,v),SIGNAL,linear?0:amp*(i%12===0?.91:.055));
   const width=mix(a.width,b.width,v)*(1-(linear?0:.26)*amp);
   let curve=stroke(z=>{
     const A=a.point(z),B=b.point(z),phase=sin(PI*z);
     let X=mix(A[0],B[0],v),Y=mix(A[1],B[1],v);
     if(!linear){
       const cx=715;
       const bend=.16*amp;
       const h=X-cx,k=Y-265;
       X+=k*bend+l*.57*phase*sin(f*5.8);
       Y-=h*bend+l*(sin(f*TAU+1.5)*.7+phase*.72);
     }
     return [X,Y]
   },tint,width,opacity,n);
   paintLine(curve)
 }
}
function instrumentPanel(history,t){
 const {current:s}=history,p=quiet?1:history.p,old=p<1?history.old:null;
 const k=s.key,prev=old?.key,now=t*1e3,d=(now-s.at)/1000;
 const a=old?content(old,t):null,b=content(s,t);
 const white=k==='health'?soft(p,.06,.79):prev==='health'?1-soft(p,.12,.85):0;
 const pulse=quiet?0:pulseTrain(d-.11,.53,2,.48);
 const bg=color(BG,color(themeColor('#C53A0B','#FFD8C5'),themeColor('#DE4814','#FFB892'),pulse),white);
 rect(0,0,W,H,bg);
 if(k==='tunnel')tunnelBackdrop(s,t);
 if(k==='planet')orbital(s,t,p,false);
 // The only full field of orange follows a low-health edge, never its sustained level.
 if(white>0)isolate(white,()=>hudLights(480,14,466,5,22,1,color(bg,WHITE,.27+.73*pulse),bg,8,4));
 const sameTitle=a&&a.page===b.page;
 function pairDraw(fn,lag=0,distance=38,limit=[0,0,960,640]){
   if(!old){fn(s,b);return}
   const v=cl((p-lag)/(1-lag));
   let back=soft(v,0,.39),front=out(v,.36,1);
   if(k==='planet'&&distance>65)front=out(v,.58,.98);
   if(k==='tunnel'&&distance>65)back=soft(v,0,.285);
   if(distance===35&&(k==='landing'||k==='park'))front=out(v,.65,1);
   if(distance===35&&(prev==='landing'||prev==='park'))back=soft(v,0,.28);
   if(distance===62){front=out(v,.26,.92);back=soft(v,0,.34)}
   clip(...limit,()=>{
     isolate(1-back,()=>{ctx.translate(0,k==='tunnel'&&prev==='align'?0:-distance*back);fn(old,a)});
     isolate(front,()=>{ctx.translate(0,distance*(1-front));fn(s,b)})
   })
 }
 // The two peaks move briefly along the climb vector, then share their baseline.
 Meridian.emblem(ctx,66,60,18,color(SIGNAL,WHITE,white),1,quiet||sameTitle?0:sin(PI*smo(p,0,.94))**2);
 const htitle=(ss,l)=>pageTitle(l.page,101,69,l.setup?SIGNAL:INK,327);
 if(sameTitle)htitle(s,b);else pairDraw(htitle,0,34,[94,28,377,61]);
 const status=(ss,l)=>{
    if(ss.key==='flight'&&ss.boost?.lock>.19)return;

    const danger=ss.v.alarms[0];
    let txt=l.status,hot=ss.key==='flight'&&ss.boost?.held||l.alarm||l.complete||l.prep||l.contact||ss.key==='eva'||ss.key==='systems'&&danger;
    if(danger&&criticalAlertsBy(ss.v.alarms)&&!['health','missile','hull'].includes(ss.key)){txt=ss.v.alarms.slice(0,2).join('   /   ');hot=true}
    if(['align','tunnel'].includes(ss.key)&&qtFuelStrip(ss,t,910,58,1))return;
    if(ss.key==='tunnel'&&(!danger||ss.extra?.qFuel&&!ss.extra.ann?.major&&!criticalAlertsBy(ss.v.alarms)))return quantumStatus(ss,t,910,69,453,INK);
    if(ss.key==='flight'&&!old&&!danger)return rollStatus(ss,t,txt,910,69,416,hot?SIGNAL:INK);
    type(txt,910,69,25,color(hot?SIGNAL:INK,WHITE,white),'right',2.5,600,'B',453)
 };
 if(old&&s.v.estimate&&old.v.estimate&&['align','tunnel'].includes(k)&&['align','tunnel'].includes(prev))status(s,b);
 else if(old&&a.status===b.status)status(s,b);else pairDraw(status,.08,34,[248,28,680,61]);
 if(k==='planet'&&old?.key==='tunnel')isolate(1-soft(p,0,.25),()=>dialFace({...old,key:'closing',v:{...old.v,cue:null}},t));
 strokeBridge(old,s,t,p);
 if(k==='planet')orbital(s,t,p,true);
 if(k==='tunnel')dialFace(s,t);
 if(old&&prev==='planet')isolate(1-soft(p,0,.57),()=>orbital(old,t,1,true));
 jet(s,t,old,p);
 if(old&&old.alignSource==null&&!(prev==='align'&&k==='tunnel'))isolate(1-soft(p,.05,.47),()=>ornament(old,t));
 isolate(soft(p,.48,1),()=>ornament(s,t));
 const main=(ss,l)=>primary(ss,l,t,white);
 if(k==='align'&&prev==='flight'||k==='flight'&&prev==='align')main(s,b);
 else if((k==='health'&&prev==='pulse')||(k==='pulse'&&prev==='health'))main(s,b);
 else if(old&&['flight','park','landing','hit','road','hull','pulse','clock','diagnostics','systems','weapons','eva'].includes(k)&&['flight','park','landing','hit','road','hull','pulse','clock','diagnostics','systems','weapons','eva'].includes(prev)){
  // Roll the numeral column around a virtual drum; the dial stays in its own plane.
  const f=smo(p,.01,.92);
  for(let j=0;j<2;j++){
    const phase=(j?1-f:-f),alpha=pow(Math.max(0,cos(phase*PI*.5)),1.45);
    const cy=269+191*sin(PI*.50*phase),scaleY=1-.56*phase*phase;
    const boundary=436-328*f;
    clip(31,j?boundary:108,546,j?436-boundary:boundary-108,()=>isolate(alpha,()=>{
       ctx.translate(0,cy);ctx.scale(1-.055*phase*phase,scaleY);ctx.translate(0,-269);
       main(j?s:old,j?b:a)
    }))
  }
  if(f>.03&&f<.97){
    const w=old.key==='clock'||k==='clock'?573:473;
    for(const y of [108,436]){
       const z=ctx.createLinearGradient(0,y,0,y+(y===108?58:-58));
       z.addColorStop(0,BG);z.addColorStop(1,BG+'00');rect(31,y===108?108:378,w,58,z)
    }
  }
 }
 else pairDraw(main,0,96,[28,102,503,342]);
 const contact=(ss,l)=>{
   if(l.contact)label('TOUCHDOWN',480,155,SIGNAL,'center',38,5.2);
   if(l.landing||l.park)label(gearLabel(ss.v.model.context.gear),701,158,l.park?METAL:SIGNAL,'center',25,2.4)
 };
 if(['park','landing','contact'].includes(k)||['park','landing','contact'].includes(prev))pairDraw(contact,.12,35,[175,106,739,70]);
 const rule=l=>l.time==null&&!l.prep&&!l.tunnel&&!l.complete;
 const bar=!old?+rule(b):mix(+rule(a),+rule(b),smo(p,0,1));
 if(bar>0)rect(50,465,860*bar,1.6,color(HAIR,PEARL,.64*white));
 // Unchanged readouts stay in place. Other readouts retract into their own baselines.
 for(let i=0;i<4;i++){
   const draw=(ss,l)=>footSlot(l,i,t,white);
   if(old&&a.base[i]&&a.base[i][0]===b.base[i]?.[0])draw(s,b);
   else pairDraw(draw,k==='align'?.016*i:.055*i,62,[30,434,906,174])
 }
 if(old&&(a.prep||a.tunnel||a.complete)||b.prep||b.tunnel||b.complete){
   pairDraw((ss,l)=>specialFooter(ss,l,t),k==='align'?.22:0,40,[36,440,892,185])
 }
}

// Environment takes over the existing footer. For another home, blend only its outer handoff.
function stage(history,t){
 const s=history.current,o=s.overlay;
 if(o&&(o.kind==='pressure'||o.kind==='thermal'&&finite(s.v.model.vitals.envTemp))){
   const age=t-o.start/1000,remaining=o.end/1000-t;
   const mixin=quiet||s.key==='pulse'&&s.v.home==='foot'&&!history.old?1:soft(min(age,remaining),0,.207);
   if(mixin<1)instrumentPanel(history,t);
   isolate(mixin,()=>{
     rect(0,0,W,H,BG);
     if(o.kind==='pressure')pressureView(s,t,o);else thermalView(s,t,o)
   });
   return
 }
 instrumentPanel(history,t);

 if(o?.kind==='welcome')welcomePlate(s,t,o);
}
