'use strict';
// Shared logical header. On mobile the caller supplies exactly the transform used by
// the active instrument. No canvas readback, wall clock or telemetry extrapolation.
const JourneyStrip=(()=>{
 const TM=n=>pad(floor(n/60))+':'+pad(n%60);
 let blocked=-Infinity,prevTime=-Infinity,position=null;
 function bounds(s,t,width,margin,adaptive,compact){
  if(s.brief.gun)return [395,726];
  const l=content(s,t),measure=(text,px=25,gap=2.5)=>metricWidth(text,px,gap,'B',600);
  if(compact){
    // Studio's small warning ends at x=488. Never occupy the code, divider
    // or right status. The flight subtitle is already masked in this state.
    const alarm=s.extra.ann.keys.slice(0,2).join('  /  ');
    const start=s.key==='flight'?273:margin+66+min(327,measure(l.page,29,3.55));
    return [start,488-min(187,measure(alarm,21,1.6))-16]
  }
  if(['approach','land'].includes(s.extra?.layer?.id)){
    // Reserve both labels throughout the roll into TOUCHDOWN and LANDED.
    return [margin+66+measure('LANDING',29,3.55),
      width-margin-16-max(measure('TOUCHDOWN'),measure('SCM   /   APPROACH'),measure(l.status))]
  }
  const left=adaptive?277+measure(s.adaptive?.mode==='LOW'?'LOW ALTITUDE':'PLANETARY',23.3,2.34):
    margin+55+min(327,measure(l.page,29,3.55));
  let right=measure(l.status);
  // Coupling opens a small link glyph to the left of the mode text.
  if(adaptive&&s.extra?.clutch)right=min(275,right)+77;
  const h=s.header;
  if(h)right=max(right,measure(content({...s,v:h.v,boost:h.boost,extra:{coupled:h.coupled}},t).status));
  if(['align','tunnel'].includes(s.key)){
    const scale=width===960&&margin===50?1:min(1.3,(width-margin*2-335)/548);
    if(qtForecastVisible(s)){
      const {edge,tagX,tagW}=qtHeaderLayout(s,t,width-margin,scale,margin);
      return [max(left,tagX+tagW)+10,edge-20]
    }
  }
  return [left+11,width-margin-min(right,width===960?453:width*.51)-12]
 }
 function rail(a,t,mid,y,space){
 const secs=(a.due??0)/1000-t;
 if(a.total<1||secs<=0||secs>5999||space<199){
   if(a.est)return;
   const age=t-a.born/1000;
   isolate(quiet?1:soft(age,0,.14),()=>{
    type('QT',mid-54,y+9,23,SIGNAL,'left',2.2,600,'B',48);
    for(let j=0;j<3;j++){
     const n=quiet?1:soft(age,j*.05,j*.05+.24),x=mid+5+j*17;
     ln(x,y-7,x+6,y,color(HAIR,SIGNAL,n),3.4);ln(x+6,y,x,y+7,color(HAIR,SIGNAL,n),3.4)
    }
   });
   return
 }
 const enter=quiet?1:smo(t-a.born/1000,0,.33)*smo(secs,0,.22),est=a.est;
 const destination=a.name&&space>271?a.name.toUpperCase():'';
 const showHead=!!destination&&space>310;
 const unit=est?'EST.':'ETA',num=TM(Math.min(5999,Math.ceil(secs))),numH=29;
 const w=numw('00:00',numH,10),span=showHead?295:197;
 const near=secs<=12,ink=near?SIGNAL:INK;
 isolate(enter,()=>{
  ctx.translate(mid,y-9*(1-enter));
  const r=span/2,l=-span/2;
  const tail=r-w;
  const draw=(right,str)=>type(str,right,8,18,METAL,'right',1.24,600,'B',51);
  if(showHead){
    type('QT',l,8,23,SIGNAL,'left',2,600,'B',40);
    type(destination,l+47,8,20,INK,'left',1.4,600,'B',94)
  }else type('QT',l,8,21,SIGNAL,'left',1.2,600,'B',31);
  if(est&&t-a.cut/1000<.24){const p=smo(t-a.cut/1000,0,.24);clip(tail-65,-18,63,35,()=>{
    isolate(1-p,()=>{ctx.translate(0,-25*p);draw(tail-13,'ETA')});isolate(p,()=>{ctx.translate(0,24*(1-p));draw(tail-13,'EST.')})})}
  else draw(tail-13,unit);
  const pass=Math.ceil(secs)-secs;
  if(pass<.19&&!quiet&&t-a.born/1000>.27)roll(TM(Math.ceil(secs)+1),num,pass/.19,tail,-16,numH,ink,10,10,ink,true);
  else nums(num,tail,-16,numH,ink,'left',10,10,ink);
  rect(l,23,span,2,HAIR);const fill=cl(1-secs/a.total);rect(l,23,span*fill,2.4,SIGNAL);
  dot(l+span*fill,24,2.75,SIGNAL)
 })
}

 // The completion mark is the lowest-priority header item. Never change
 // the position, timing or visibility of the clock to make room for it.
 function refillMark(cue,t,lo,hi,y,center){
  const age=t-cue.at*.001;
  if(age<0||age>=2)return;
  const name=cue.label,measure=str=>metricWidth(str,25,2.45,'B',600);
  const left=measure(name),right=measure('FULL'),span=30+left+12+right;
  const scale=min(1,(hi-lo)/span);
  if(scale<.76)return;
  const half=span*scale/2,x=cl(center,lo+half,hi-half);
  const enter=quiet?1:smo(age,0,.22),leave=quiet?0:smo(age,1.64,2);
  isolate(enter*(1-leave),()=>{
   ctx.translate(x-half,y+6*(1-enter)-7*leave);ctx.scale(scale,scale);
   ln(1,0,7,6,SIGNAL,2.8,'round');ln(7,6,18,-6,SIGNAL,2.8,'round');
   type(name,30,9,25,INK,'left',2.45,600,'B',left);
   type('FULL',42+left,9,25,SIGNAL,'left',2.45,600,'B',right);
   const extent=quiet?1:smo(age,0,.30)*(1-smo(age,1.36,2));
   rect(0,17,span*extent,1.8,SIGNAL)
  })
 }
 function draw(s,t,width=960,margin=50,y=58,adaptive=s.key==='flight'&&!!s.adaptive){
  const {v,brief:b,extra:e}=s;
  if(t<prevTime){blocked=-Infinity;position=null}
  prevTime=t;
  const ann=e?.ann,layer=e?.layer;
  // Only share space after a minor message has finished folding away.
  // Never change the annunciator state, its priority, duration or artwork.
  const compact=ann&&!ann.major&&ann.until==null&&!layer&&
    ['park','flight','road','systems'].includes(s.key)&&
    (quiet||t-ann.since*.001>=1.87)&&v.alarms.length&&v.alarms.every(k=>ann.keys.includes(k));
  const deck=layer?.id==='approach'&&t-layer.start*.001>=1.66||
    layer?.id==='land'&&t-layer.start*.001>=1.31;
  if(!v.model||v.stale||v.cabin||v.notice||s.overlay||s.horizon||b?.risk||b?.life||b?.contract||
     v.proxBand||criticalAlertsBy(v.alarms)||v.alarms.length&&!b?.gun&&!v.crewQt&&!compact||
     ann?.major||ann&&['align','tunnel'].includes(s.key)||ann?.until!=null&&!v.crewQt||
     layer&&!deck||e?.qFuel||e?.rim||
     b?.fc?.threat||b?.fc?.hit||b?.fc?.quad||s.boost?.held||s.boost?.lock>.12||
     e?.flight?.faces?.some(f=>f.broken||f.regen!=null)||
     v.cue!=null||['clock','planet','ended','health','hull','hit','missile','contact','mission'].includes(s.key)||
     b?.gun&&!b.gun.interrupted&&!quiet&&t-b.gun.entered/1000<3.4){
   blocked=t;position=null;return
  }
  const a=v.crewQt,clock=b?.clock;
  const refill=b?.refill;
  if(!a&&!clock&&!refill){position=null;return}
  const [lo,hi]=bounds(s,t,width,margin,adaptive,compact),space=hi-lo;
  if(a){
   blocked=t;position=null;
   if(space>=119)rail(a,t,(lo+hi)/2,y-1,space);
   return
  }
  if(!clock){
   position=null;
   refillMark(refill,t,lo,hi,y,width*.5);return
  }
  const {minute,ref,prior,at}=clock;
  const h=24,gap=10,w=numw('00:00',h,gap),total=w+(ref?46:0);
  const zoom=min(1,space/total);
  if(zoom<.78){blocked=t;position=null;return}
  const target=cl(b.gun?550:adaptive?(lo+hi)*.5:width*.5,lo+total*zoom/2,hi-total*zoom/2),side=total*zoom/2;
  position=cl(position==null||quiet?target:mix(position,target,.28),lo+side,hi-side);
  if(refill){
   const left=position-side-20,right=position+side+20;
   if(hi-right>=left-lo)refillMark(refill,t,right,hi,y,(right+hi)/2);
   else refillMark(refill,t,lo,left,y,(lo+left)/2)
  }
  const opacity=quiet?1:smo(t-blocked,.4,.67);
  isolate(opacity,()=>{
   ctx.translate(position,y-7*(1-opacity));ctx.scale(zoom,zoom);
   const x=-total/2,k=(t-at/1000)/.46;
   if(!quiet&&prior!=null&&k<1)roll(TM(prior),TM(minute),cl(k),x,-h/2,h,INK,10.1,gap,INK);
   else nums(TM(minute),x,-h/2,h,INK,'left',10.1,gap);
   if(ref)type('REF',x+w+10,9,17,METAL,'left',1.3,600,'B',36)
  })
 }
 return {draw}
})();
