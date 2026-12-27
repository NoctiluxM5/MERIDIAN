'use strict';
// Shared logical header. On mobile the caller supplies exactly the transform used by
// the active instrument. No canvas readback, wall clock or telemetry extrapolation.
const JourneyStrip=(()=>{
 const drop=new Path2D('M0 -151C-27 -99 -114 -24 -114 39C-114 104 -63 149 0 149C63 149 114 104 114 39C114 -24 27 -99 0 -151Z');
 const apple=new Path2D('M0 -72C-35 -75 -59 -102 -106 -74C-177 -29 -122 103 -69 139C-42 157 -25 138 0 138C25 138 42 157 69 139C122 103 177 -29 106 -74C59 -102 35 -75 0 -72Z');
 const leaf=new Path2D('M4 -92C4 -140 39 -162 83 -161C75 -114 49 -93 4 -92Z');
 function reserveIcon(food,x,y,scale,age,value,p){
  const phase=quiet?0:age;
  const turn=quiet?0:(1-p)*.57;
  const level=150-300*value/100;
  isolate(1,()=>{
   ctx.translate(x,y);ctx.scale(scale,scale);
   const path=food?apple:drop;
   for(let i=0;i<20;i++){
    const k=i/19,enter=quiet?1:smo(p,.14*(1-k),.8+.14*(1-k));
    isolate((.39+.61*k)*enter,()=>{
     const size=(.16+.84*k)*(.82+.18*enter);
     ctx.translate((1-k)*sin(phase*1.7+k*2)*15,(1-k)*(food?36:35)+7*(1-k)*cos(phase*1.86));
     ctx.rotate((1-k)*sin(phase*2.2+k*3.4)*.25+(1-k)*turn);
     ctx.scale(size,size);
     const z=(level-(1-k)*35)/size;
     let g=ctx.createLinearGradient(0,z-2,0,z+2);
     g.addColorStop(0,color(METAL,INK,.08+.84*k));g.addColorStop(1,SIGNAL);
     ctx.lineWidth=(i===19?2.9:1.7)/size;ctx.strokeStyle=g;ctx.stroke(path);
    })
   }
   if(food)isolate(p,()=>{
    for(let i=0;i<5;i++){
     const k=1-i*.16;
     isolate(1-i*.13,()=>{
      ctx.translate(42,-126);ctx.rotate(.04*sin(phase*2));ctx.scale(k,k);ctx.translate(-42,126);
      ctx.lineWidth=1.9/k;ctx.strokeStyle=INK;ctx.stroke(leaf)
     })
    }
    shape('M0 -73Q2 -119 -31 -138',0,0,1,INK,3)
   });
   isolate(p,()=>{
    ctx.clip(path);
    for(let j=0;j<2;j++){
     ctx.beginPath();
     for(let u=-160;u<=160;u+=2){
      const v=level+sin(u*.032+phase*3.8+j*2.3)*(food?2:6)+cos(u*.054-phase*2)*2;
      if(u===-160)ctx.moveTo(u,v);else ctx.lineTo(u,v)
     }
     ctx.lineWidth=2;ctx.strokeStyle=SIGNAL;ctx.stroke();
     ctx.lineTo(160,170);ctx.lineTo(-160,170);ctx.closePath();
     ctx.fillStyle=SIGNAL+(j?'94':'50');ctx.fill()
    }
   });
   for(const d of [-1,1])isolate(p,()=>{
    for(let i=0;i<=10;i++){
     const yy=-150+i*30;
     if(abs(yy-level)>8)ln(d*181,yy,d*(i%5?174:167),yy,i%5?MID:METAL,i%5?1.6:2.3)
    }
    const swell=quiet?1:1+.10*sin(phase*5);
    shape('M-8 -7L7 0L-8 7Z',d*174,level,swell,SIGNAL,0,d<0?0:PI)
   })
  })
 }
 function reservePage(s,event,t){
  const age=t-event.at/1000,left=event.end/1000-t;
  const p=quiet?1:min(smo(age,0,.45),smo(left,0,.38));
  if(p<=0)return;
  const a=quiet?1.2:age,v=s.v.model.vitals;
  const dual=event.mask===3,food=event.mask===2;
  const level=n=>max(0,min(19,floor(n)));
  const liquid=level(v.thirst),meal=level(v.hunger);
  const orange=themeColor(SIGNAL,'#CA4111');
  const name=dual?'LOW RESERVES':food?'LOW FOOD':'LOW WATER';
  const pulse=quiet?1:1+.65*bell(a-.42,.16)+.35*bell(a-.88,.14);
  isolate(smo(p,0,.72),()=>rect(0,0,960,640,BG));
  isolate(smo(p,.18,.86),()=>{
   Meridian.emblem(ctx,66,60,18,SIGNAL,1,0);pageTitle('SURVIVAL',101,69);
   const tw=metricWidth(name,25,2.5,'B',600);
   dot(910-tw-21,60,5*pulse,SIGNAL);
   type(name,910,69,25,orange,'right',2.5,600,'B');
   rect(50,465,860,1.7,HAIR);
   rect(50,465,860*cl(left/3.3),2.5,SIGNAL)
  });
  const large=(k,z,x,y,h)=>{
   const str=String(z),gap=9;
   isolate(p,()=>{
    ctx.translate(x,y+23*(1-p));
    type(k,2,-35,dual?23:26,orange,'left',2.55,600,'B');
    const w=numw(str,h,gap);
    clip(-9,-5,w+18,h+10,()=>{
     for(let i=0;i<str.length;i++){
      const r=quiet?1:smo(p,.09*i,.85+.09*i);
      dig(str[i],h*.75*i,(1-r)*h,h,INK,8.8)
     }
    });
    type('%',w+16,h-2,h*.4,METAL,'left',-.6,400,'M');
   })
  };
  if(dual){
   large('WATER',liquid,49,222,100);large('FOOD',meal,505,222,100);
   reserveIcon(false,367,263,.55,a,liquid,p);reserveIcon(true,818,263,.55,a,meal,p);
   isolate(p,()=>ln(478,151,478,388,HAIR,1.5))
  }else{
   large(food?'NUTRITION':'HYDRATION',food?meal:liquid,47,176,167);
   isolate(p,()=>{
    const offset=quiet?0:18*(1-p);
    for(let i=0;i<3;i++)dot(55+i*18,401+offset,4.8,SIGNAL);
    type(food?'EAT FOOD':'DRINK WATER',117,410+offset,27,INK,'left',2.5,600,'B')
   });
   reserveIcon(food,716,273,1,a,food?meal:liquid,p)
  }
  for(const [i,[key,val,unit]] of [['WATER',v.thirst,'%'],['FOOD',v.hunger,'%'],['HEALTH',v.health,'%'],['BLOOD O2',v.oxygen,'%']].entries()){
   const hot=i<2&&Number.isFinite(val)&&val<20,col=hot?orange:INK;
   const text=Number.isFinite(val)?String(hot?level(val):round(val)):'--';
   isolate(smo(p,i*.045,.85+i*.045),()=>{
    ctx.translate([50,278,506,735][i],26*(1-p));
    label(key,0,520,hot?orange:DIM,'left',23,2.4);
    const w=nums(text,0,540,46,col,'left',11,10);
    type(unit,w+8,585,28,hot?orange:METAL,'left',0,400,'M')
   })
  }
 }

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

 // Use the same tabular paths as the clock. Only changed columns move,
 // including a blank leading position on the 9→10 and 99→100 carries.
 function rollLevel(value,edge,h,gap){
  const k=floor(value),frac=value-k,a=String(k);
  if(!frac){nums(a,edge,-h/2,h,SIGNAL,'right',11,gap);return}
  const b=String(k+1),p=frac*.8+.2*smo(frac,0,1);
  for(let i=0;i<b.length;i++){
   const old=a[a.length-1-i],fresh=b[b.length-1-i],x=edge-h*.66-i*h*(.66+gap/100);
   if(old===fresh)dig(old,x,-h/2,h,SIGNAL,11);
   else clip(x-1,-h*.54,h*.66+2,h*1.08,()=>{
    if(old!=null)isolate(1-p**2,()=>dig(old,x,-h/2-h*1.13*p,h,SIGNAL,11));
    isolate(1-(1-p)**2,()=>dig(fresh,x,-h/2+h*1.13*(1-p),h,SIGNAL,11))
   })
  }
 }
 function refillMark(cue,t,lo,hi,y,center){
  const now=t*1000;
  RefillTrack.present(cue,now);
  const age=now-cue.at,left=cue.end-now;
  if(age<0||left<=0)return;
  // Fit once for the widest outcome, even if this packet only says 99.
  // Keep label, unit and digit weights tied to the live instrument theme.
  const room=hi-lo,tight=room<230,px=tight?22:24,track=tight?1:1.9;
  const name=cue.label,n=metricWidth(name,px,track,'B',600);
  const old=String(cue.from),h=tight?24:26,gap=tight?10:12;
  const start=n+(tight?8:14),arrow=start+numw(old,22,gap)+(tight?6:11);
  const base=arrow+(tight?22:29)+numw('00',h,gap),cell=h*(.66+gap/100);
  const unit=tight?22:26,tick=tight?22:28;
  const zoom=min(1,room/(base+cell+unit+tick));
  if(zoom<.69){
   if(y<85)refillMark(cue,t,center-135,center+135,98,center);
   return
  }
  const third=cue.to===100?(quiet?1:smo(now-cue.start,0,min(180,cue.duration))):0;
  const check=cue.full?(quiet?1:smo(now-cue.start-cue.duration,0,220)):0;
  const edge=base+cell*third,span=edge+unit+check*tick;
  const half=span*zoom/2,x=cl(center,lo+half,hi-half);
  const enter=quiet?1:smo(age,0,184),leave=quiet?0:smo(350-left,0,350);
  const number=quiet?cue.to:RefillTrack.value(cue,now);
  isolate(enter*(1-leave),()=>{
   ctx.translate(x-half,y+6*(1-enter)-7*leave);ctx.scale(zoom,zoom);
   type(name,0,9,px,INK,'left',track,600,'B',n);
   nums(old,start,-11,22,METAL,'left',11,gap);
   ln(arrow,0,arrow+15,0,SIGNAL,2.3,'round');
   ln(arrow+9,-6,arrow+15,0,SIGNAL,2.3,'round');
   ln(arrow+9,6,arrow+15,0,SIGNAL,2.3,'round');
   rollLevel(number,edge,h,gap);
   type('%',edge+4,11,20,SIGNAL,'left',0,400,'M',19);
   if(check>0)isolate(check,()=>{
    const xx=edge+unit+(tight?3:5);
    ln(xx,0,xx+5,5,SIGNAL,2.8,'round');ln(xx+5,5,xx+16,-6,SIGNAL,2.8,'round')
   });
   const extent=quiet?1:smo(age,0,300)*(1-smo(450-left,0,450));
   rect(0,20,span*extent,1.8,HAIR);
   rect(0,20,span*extent*number/100,2,SIGNAL)
  })
 }
 function draw(s,t,width=960,margin=50,y=58,adaptive=s.key==='flight'&&!!s.adaptive){
  const {v,brief:b,extra:e}=s;
  if(t<prevTime){blocked=-Infinity;position=null}
  prevTime=t;
  if(b?.warn&&!s.horizon&&!s.overlay&&!v.stale){reservePage(s,b.warn,t);return}
  const ann=e?.ann,layer=e?.layer;
  // Only share space after a minor message has finished folding away.
  // Never change the annunciator state, its priority, duration or artwork.
  const compact=ann&&!ann.major&&ann.until==null&&!layer&&
    ['park','flight','road','systems'].includes(s.key)&&
    (quiet||t-ann.since*.001>=1.87)&&v.alarms.length&&v.alarms.every(k=>ann.keys.includes(k));
  const deck=layer?.id==='approach'&&t-layer.start*.001>=1.66||
    layer?.id==='land'&&t-layer.start*.001>=1.31;
  // The oxygen artwork stays up to 92% even after the alarm clears at
  // 90%. Only narrow the refill slot, leaving the clock and ETA untouched.
  const oxygenEdge=b?.refill&&(e?.lowO2||s.key==='eva'&&t-e?.o2Clear*.001<.66)?
    width-margin-metricWidth('LOW BLOOD O2',25,2.5,'B',600)-36:width;
  if(!v.model||v.stale||v.cabin||v.notice||s.overlay||s.horizon||b?.risk||b?.life||b?.contract||
     v.proxBand||criticalAlertsBy(v.alarms)||v.alarms.length&&!b?.gun&&!v.crewQt&&!compact||
     ann?.major||ann&&['align','tunnel'].includes(s.key)||ann?.until!=null&&!v.crewQt||
     layer&&!deck||e?.qFuel||e?.rim||
     b?.fc?.threat||b?.fc?.hit||b?.fc?.quad||s.boost?.held||s.boost?.lock>.12||
     e?.flight?.faces?.some(f=>f.broken||f.regen!=null)||
     v.cue!=null||['clock','planet','ended','health','hull','hit','missile','contact','mission'].includes(s.key)||
     b?.gun&&!b.gun.interrupted&&!quiet&&t-b.gun.entered/1000<3.4){
   // Leave the clock blocked as usual. Reserve the actual oxygen warning width.
   if(['pulse','eva'].includes(s.key)&&b?.refill&&v.alarms.length&&v.alarms.every(k=>/^(O2|FOOD|WATER) /.test(k))&&
      !e?.layer&&!ann&&!s.horizon&&!e?.rim&&!e?.qFuel&&!s.overlay&&!v.stale){
     const [l,r]=bounds(s,t,width,margin,adaptive,false);
     const alertWidth=min(453,metricWidth(v.alarms.slice(0,2).join('   /   '),25,2.5,'B',600));
     refillMark(b.refill,t,l,min(r,oxygenEdge,width-margin-alertWidth-22),y,width/2)
   }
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
   refillMark(refill,t,lo,min(hi,oxygenEdge),y,width*.5);return
  }
  const {minute,ref,prior,at}=clock;
  const h=24,gap=10,w=numw('00:00',h,gap),total=w+(ref?46:0);
  const zoom=min(1,space/total);
  if(zoom<.78){blocked=t;position=null;return}
  const target=cl(b.gun?550:adaptive?(lo+hi)*.5:width*.5,lo+total*zoom/2,hi-total*zoom/2),side=total*zoom/2;
  position=cl(position==null||quiet?target:mix(position,target,.28),lo+side,hi-side);
  if(refill){
   const left=position-side-20,right=position+side+20,end=min(hi,oxygenEdge);
   if(max(end-right,left-lo)<179)refillMark(refill,t,width*.5-143,width*.5+143,98,width*.5);
   else if(end-right>=left-lo)refillMark(refill,t,right,end,y,(right+end)/2);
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
