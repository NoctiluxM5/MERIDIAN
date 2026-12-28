const numeric=(n,prec=0)=>finite(n)?n.toFixed(prec):'--';
const meter=(name,v,unit='',hot=false)=>[name,v==null?'--':String(v),unit,hot];
function activeBank(w){
 // Proto3 also supplies false for an omitted membership flag. An inventory
 // alone does not establish which barrels belong to the selected preset.
 return w.available===false?[]:(w.list||[]).filter(z=>z.preset===true);
}
function content(s,t){
 const {key:k,v}=s,m=v.model;
 if(k==='clock'){
   const page=standbyName(t);
   return {page,status:signals.date,time:signals.time,setup:page.includes('PASS')||page.includes('ERROR'),
    base:['CPU','GPU','MEMORY'].map((l,i)=>meter(l,numeric(hardwareValue(i,t)),'%'))}
 }
 const {vitals:a,defense:d,flight:f,resources:r,context:x,quantum:q}=m;
 const mode=f.masterMode||'INSTRUMENTS';
 const ready=q.calibration>=.995&&q.spool>=.995;
 const velocity=meter('VELOCITY',numeric(f.speedMps),'m/s'),alt=finite(f.radarAltitude)&&f.radarAltitude>9999?
  meter('RADAR ALT',numeric(f.radarAltitude/1000,1),'km'):meter('RADAR ALT',numeric(f.radarAltitude,f.radarAltitude<99?1:0),finite(f.radarAltitude)?'m':'');
 const disabled=m.flags.shieldPowered===false;
 const shield=meter('SHIELDS',disabled?'OFF':numeric(d.shield),disabled?'':'%',v.contact||(!disabled&&d.shield<25));
 const hull=meter('HULL',numeric(d.hull),'%',d.hull<30),g=meter('G-FORCE',numeric(s.g??f.gForce,1),'G',false);
 const boost=meter('BOOST',numeric(r.boost),'%',f.boost.critical),fuel=meter('H-FUEL',numeric(r.h2),'%',r.h2<10);
 const headg=meter('HEADING',headingText(f.heading));
 const defense=[velocity,shield,hull,boost],standard=[alt,shield,hull,g];
 const oxygen=meter('BLOOD O2',numeric(a.oxygen),'%',a.oxygen<93),hp=meter('HEALTH',numeric(a.health),'%',a.health<40);
 const pulse=meter('HEART RATE',numeric(a.heartRate),'bpm'),temp=meter('EXT TEMP',numeric(a.envTemp),'°C');
 const vitals=[pulse,oxygen,temp,meter('PRESSURE',numeric(a.pressure,2),'atm',a.pressure<.8)];
 const cms=m.weapons.countermeasures;
 function ammo(kind){
   const groups=cms.filter(cm=>cm.type===kind&&finite(cm.amount));
   return meter(kind,groups.length?groups.reduce((sum,cm)=>sum+cm.amount,0):'--','',k==='missile')
 }
 const attack=[ammo('DECOY'),ammo('NOISE'),velocity,shield];
 const location=shorten(m.location.hierarchy.at(-1)||m.location.jurisdiction||'VITALS',26).toUpperCase(),nav=mode==='NAV';
 const fuelLevel=r.qf??q.fuel;
 const qf='NAV   /   Q-FUEL  '+(finite(fuelLevel)&&fuelLevel>=0&&fuelLevel<=100?numeric(fuelLevel,1)+'%':'--');
 function page(page,status,title,value,unit,base,opts={}){
   return {page,status,title,value:String(value??'--'),unit,base,...opts}
 }
 switch(k){
  case 'pulse':return page(v.home==='crew'?'CREW':'ON FOOT',location,a.health<40?'LOW HEALTH':'HEALTH',numeric(a.health),'%',vitals,{ink:a.health<40?SIGNAL:INK});
  case 'health':return page(v.home==='eva'?'EVA':'ON FOOT','VITALS','LOW HEALTH',numeric(a.health),'%',vitals,{large:true});
  case 'eva':return page('EVA',a.pressure<.01?'VACUUM':'EXTRAVEHICULAR','BLOOD OXYGEN',numeric(a.oxygen),'%',[pulse,meter('BODY TEMP',numeric(a.bodyTemp,1),'°C'),hp,meter('GRAVITY',numeric(a.gravity,1),'G')],{ink:a.oxygen<93?SIGNAL:INK});
  case 'park':return page('FLIGHT','LANDED','ON GROUND',0,'m/s',[headg,shield,hull,fuel],{park:true});
  case 'flight':{
    const coupled=s.extra?.coupled??f.ifcs.coupled;
    const state=s.boost?.limit?'BOOST LIMITED':s.boost?.held?'BOOST ACTIVE':v.dial==='calibration'?(ready?'CALIBRATED':'CALIBRATION '+numeric(q.calibration*100)+'%'):
      x.gear==='DEPLOYED'?'GEAR DEPLOYED':f.ifcs.cruise?'CRUISE':coupled==null?'':coupled?'COUPLED':'DECOUPLED';
    return page('FLIGHT',mode+(state?'   /   '+state:''),'',numeric(f.speedMps),'m/s',standard,{speed:true,nav})
  }
  case 'hit':{
   const side=v.notice?.face||'ALL',ix=['FRONT','REAR','LEFT','RIGHT'].indexOf(side);
   return page('DEFENSE','SHIELD HIT',side==='ALL'?'SHIELD':side+' SHIELD',numeric(ix<0?d.faces[0]??d.shield:d.faces[ix]),'%',defense,{ink:SIGNAL})
  }
  case 'weapons':{
   const w=m.weapons,bank=activeBank(w),unconfirmed=w.available!==false&&!bank.length&&w.list?.length;
   return page('COMBAT',v.home==='gunner'?'TURRET':shorten(w.preset||('GROUP '+(finite(w.groupIndex)?w.groupIndex+1:'--')),24).toUpperCase(),
    unconfirmed?'GROUP UNCONFIRMED':'WEAPONS READY',
    w.available===false||unconfirmed?'--':bank.filter(o=>o.powered!==false&&o.ready).length,'',attack,{count:bank.length})
  }
  case 'missile':return page('COMBAT','MISL','INCOMING','','',attack,{words:['MISSILE','INBOUND'],alarm:true});
  case 'align':return page('QUANTUM',mode,ready?'READY':q.spool<q.calibration?'SPOOLING':'CALIBRATING','','',[],{words:splitName(q.dest||'QUANTUM DRIVE'),prep:true});
  case 'tunnel':return page('QUANTUM',qf,'','','',[],{tunnel:true});
  case 'planet':return page('QUANTUM',qf,'ARRIVED','','',[],{words:splitName(v.notice?.target||'ROUTE COMPLETE'),complete:true});
  case 'ended':return page('QUANTUM',mode,'ROUTE UNCONFIRMED','','',[velocity,headg,fuel,boost],{words:['QT','ENDED']});
  case 'landing':return page('LANDING',mode+'   /   APPROACH','RADAR ALTITUDE',numeric(f.radarAltitude,1),'m',[velocity,headg,shield,hull],{landing:true});
  case 'contact':return page('LANDING','LANDED','TOUCHDOWN','','',[velocity,headg,shield,hull],{contact:true});
  case 'systems':{
   const groups=m.systems.filter(z=>z.online!=null),on=groups.filter(z=>z.online).length,cooler=m.systems[3]?.online;
   return page('SYSTEMS','CREW','GROUPS ONLINE',groups.length?on:'--','',[meter('COOLERS',cooler==null?'--':cooler?'ON':'OFF','',cooler===false),shield,hull,hp],{count:groups.length,ink:on<groups.length?SIGNAL:INK})
  }
  case 'road':return page('DRIVE',x.kind||'SURFACE','VELOCITY',numeric(f.speedMps),'m/s',[headg,shield,hull,hp]);
  case 'hull':return page('DEFENSE','HULL CRITICAL','HULL INTEGRITY',numeric(d.hull),'%',[velocity,shield,hp,boost],{ink:SIGNAL,alarm:true});
  case 'mission':return page('CONTRACT','OBJECTIVE UPDATED','NEXT OBJECTIVE','','',[meter('COMPLETED',m.contract.completed),meter('TOTAL',m.contract.total),hp,oxygen],{words:splitName(m.contract.objective||'OBJECTIVE UPDATED')});
  case 'diagnostics':{
    const a=m.telemetry;
    return page('PERFORMANCE','GAME   /   DEBUG','CLIENT FPS',numeric(a.fps),'',[meter('SERVER FPS',numeric(a.serverFps>0?a.serverFps:null)),meter('PING',numeric(a.ping),'ms'),meter('LOSS',numeric(a.packetLoss,1),'%'),meter('GAME FRAME',numeric(a.frameTime>0?a.frameTime:null,1),'ms')])
  }
 }
}
// Balance two display lines using the loaded instrument font. Prefer intact words at equal widths.
function splitName(s){
 const text=shorten(s,58),chars=[...text];
 ctx.save();ctx.font='500 80px B, "Microsoft YaHei UI", sans-serif';ctx.letterSpacing='-3.5px';
 const outlined=DisplayTheme.light&&Number.isFinite(HorizonFace.width(text.toUpperCase()));
 const width=txt=>outlined?HorizonFace.width(txt.toUpperCase(),52,19):ctx.measureText(txt).width;
 const candidates=[];
 for(let i=1;i<chars.length;i++)if(chars[i]===' ')candidates.push(i);
 if(!candidates.length&&width(text)<500){ctx.restore();return [text,'']}
 if(!candidates.length)candidates.push(Math.ceil(chars.length/2));
 let best=Infinity,out=[text,''];
 for(const i of candidates){
  const a=chars.slice(0,i).join('').trim(),b=chars.slice(i).join('').trim(),cost=max(width(a),width(b));
  if(cost<best){best=cost;out=[a,b]}
 }
 function fit(str){
  const a=[...str];
  if(width(str)<=818)return str;
  while(a.length&&width(a.join('')+'…')>818)a.pop();
  return a.join('')+'…'
 }
 out=out.map(fit);ctx.restore();return out
}
// Keep target, speed and status on separate baselines throughout alignment.
function prepSpeed(s,l,center=false){
 const m=s.v.model,number=numeric(m.flight.speedMps);
 const place=String(m.quantum.dest||'QUANTUM DRIVE').trim();
 const outline=DisplayTheme.light&&Number.isFinite(HorizonFace.width(place.toUpperCase()));
 const measure=str=>displayLineWidth(str,100,-4.4,outline);
 const room=outline?436:452;
 const words=measure(place)*.60<=room?[place]:l.words.filter(Boolean);
 const size=min(words.length>1?57:94,room*100/max(1,...words.map(measure)));
 const anchor=center?277:50,align=center?'center':'left';
 label(l.title,anchor,146,SIGNAL,align,25,2.4);
 words.forEach((word,i)=>{
   const y=220+.35*size+(i-(words.length-1)/2)*size*1.04;
   largeText(word,anchor-(center?0:5),y,size,INK,456,align,outline)
 });
 const height=min(113,100*332/max(1,numw(number,100,9)));
 const left=center?anchor-(numw(number,height,9)+96)/2:anchor;
 const w=nums(number,left,414-height,height,INK,'left',8.7,9);
 type('m/s',left+w+18,414,44,METAL,'left',-.5,500,'B',88)
}
function prepDial(m,x,y){
 const q=m.quantum,sp=cl(q.spool||0),cal=cl(q.calibration||0);
 const lock=soft(min(cal,sp),.93,.995);
 // The fully closed sight is the first frame of launchRings.
 for(let j=0;j<4;j++)polar(x,y,174-10*lock,j*PI/2,159-15*lock,j*PI/2,SIGNAL,3);
 const r=10+16*lock;
 ln(x-r,y,x+r,y,INK,2.8);ln(x,y-r,x,y+r,INK,2.8);
 dot(x,y,10,BG);dot(x,y,6,SIGNAL);
 isolate(1-lock,()=>arc(x,y,22-6*sp,0,TAU,METAL,1.65))
}
function prepReadings(s,left=50,right=910,height=640){
 const m=s.v.model,q=m.quantum;
 const width=(right-left-58)*.5,y=height-76;
 const dest=(q.dest||'QUANTUM').toUpperCase(),lock=soft(min(q.spool||0,q.calibration||0),.965,1);
 const cx=left+14,cy=height-171;
 const cap=min(520,right-left-336),nameW=min(cap,metricWidth(dest,36,1.4,'B',600));
 const word=q.spool>=.995&&q.calibration>=.995?'READY':q.spool<q.calibration?'SPOOLING':'CALIBRATING';
 const ww=metricWidth(word,25,2.2,'B',600);
 ln(left+58+nameW,cy,right-ww-24,cy,HAIR,1.5);
 for(let j=0;j<4;j++){
  const a=j*PI/2-.35*(1-lock);
  arc(cx,cy,12,a+.14,a+PI/2-.14,SIGNAL,2.4)
 }
 dot(cx,cy,3+3*lock,SIGNAL);
 type(dest,left+43,cy+12,36,INK,'left',1.4,600,'B',cap);
 type(word,right,cy+9,25,SIGNAL,'right',2.2,600,'B',250);
 for(let j=0;j<2;j++){
   const x=left+j*(width+58),value=j?q.calibration:q.spool;
   label(j?'CALIBRATION':'SPOOL',x,y-26,DIM,'left',25,2.3);
   type(finite(value)?round(value*100)+'%':'--',x+width,y-23,39,INK,'right',0,500,'B',126);
   progressLine(x,y,width,finite(value)?cl(value):0,value>=.995?INK:SIGNAL)
 }
 const shield=m.flags.shieldPowered===false?'OFF':finite(m.defense.shield)?numeric(m.defense.shield)+'%':'--';
 const g=s.g??m.flight.gForce,fuel=m.resources.qf??q.fuel;
 function read(tag,value,x,align){
   const w=metricWidth(tag,21,1.9,'B',600);
   const n=min(102,metricWidth(value,28,0,'B',500));
   x-=(w+n+17)*align;
   label(tag,x,height-26,DIM,'left',21,1.9);
   type(value,x+w+17,height-25,28,INK,'left',0,500,'B',102)
 }
 read('SHIELD',shield,left,0);
 if(!qtForecastVisible(s))read('Q-FUEL',finite(fuel)&&fuel>=0&&fuel<=100?numeric(fuel,1)+'%':'--',(left+right)*.5,.5);
 read('G-FORCE',finite(g)?numeric(g,1)+' G':'--',right,1)
}
function primary(s,l,t,white){
 const k=s.key,m=s.v.model,f=m?.flight;
 let ink=color(l.ink||INK,WHITE,white),meta=color(METAL,PEARL,white);
 if(l.time!=null){
   const z=l.time,base=floor(z/60),hm=n=>pad(mod(floor(n/60),24))+':'+pad(mod(n,60));
   roll(hm(base-1),hm(base),quiet?1:mod(z,60)/.49,45,185,165,INK,8.6,9.7,SIGNAL);return
 }
 if(l.tunnel||l.contact)return;
 if(l.prep){
   const pilot={...s,key:'flight'};
   const face=content(pilot,t);
   if(s.adaptive&&s.extra?.flight){
     pilot.l=face;
     return FlightUI.normalSpeed(pilot,FlightUI.pilotState(pilot,t))
   }
   return primary(pilot,face,t,white)
 }
 if(l.words){
  label(l.title,50,159,SIGNAL,'left',25,2.4);
  const outlined=DisplayTheme.light&&l.words.every(x=>!x||Number.isFinite(HorizonFace.width(x.toUpperCase())));
  const room=outlined?457:468;
  const size=min(104,room*100/max(...l.words.map(x=>displayLineWidth(x||'',100,-4.4,outlined)),1));
  const step=size*1.02;
  for(let i=0;i<2;i++)largeText(l.words[i],43,292+.35*size+(l.words[1]?(i-.5)*step:0),size,INK,475,'left',outlined);
  return
 }
 const yy=l.speed?154:l.landing?198:209;
 const limit=l.count?215:l.speed?373:k==='pulse'||k==='diagnostics'?308:l.landing?354:365;
 const h=min(l.speed?155:l.landing?123:l.large?174:166,limit*100/max(1,numw(l.value,100,9.5)));
 if(!l.speed)label(l.title,50,yy-42,l.ink===SIGNAL?SIGNAL:l.large?WHITE:meta,'left',l.large?35:26,2.45);
 const w=nums(l.value,44,yy,h,ink,'left',8.65,9.5);
 if(l.unit)type(l.unit,44+w+22,yy+h-1,l.unit==='m/s'?49:l.unit==='m'?47:72,meta,'left',-.7,400,'M');
 if(l.count){
   ln(49+w+24,yy+h,49+w+71,yy+9,HAIR,4);
   const ch=min(104,h,14800/numw(String(l.count),100));nums(String(l.count),w+142,yy+h-ch,ch,METAL,'left',8.8)
 }
 if(l.landing){
   for(let j=0;j<3;j++)shape('M-10 -5 L0 2 L10 -5',62,366+j*12,1,color(HAIR,SIGNAL,.38+.62*bell(frac(t*1.13)-j*.26,.19)),3.1);
   type(numeric(f.vsi,1)+' m/s',95,398,40,INK,'left',0,400,'M')
 }
 if(l.speed)reserve(t,s);
}
function footSlot(l,i,t,white){
 const info=l.base[i];if(!info)return;
 if(l.time!=null&&typeof SystemDisplay!=='undefined'&&SystemDisplay.clockSlot(i))return;
 let [key,val,unit,warn]=info;
 const x=l.time!=null?50+302*i:[50,284,503,718][i];
 const y=l.time!=null?464:520;
 const labelCol=color(warn?SIGNAL:DIM,PEARL,white),col=color(warn?SIGNAL:INK,WHITE,white);
 if(['ON','OFF'].includes(val)){
   label(key,x,y,labelCol,'left',23,2.3);label(val,x,y+65,col,'left',49,2.4);return
 }
 const h=min(46,100*(207-(unit.length>1?68:unit?43:0))/numw(val,100,9));
 metric(x,y,key,val,unit,{h,col,label:labelCol,unitCol:color(METAL,PEARL,white),unitPx:unit.length>1?26:31,sep:9,px:23,dy:66-h,gap:9});
 if(l.time!=null){
   trace(i,t,x,600,251,51);
   const extra=(text,dy,px=24)=>type(text,x+253,y+dy,px,color(METAL,PEARL,white),'right',.1,500,'B',114);
   if(i<2){
    const watts=hardwareValue(i?'gpuPower':'cpuPower',t),degC=hardwareValue(i?'gpuTemp':'cpuTemp',t);
    if(finite(watts))extra(numeric(watts)+' W',26);
    if(finite(degC))extra(numeric(degC)+' °C',63,26)
   }else{
    const used=hardwareValue('memUsed',t),total=hardwareValue('memTotal',t);
    if(finite(used)&&finite(total)){extra(numeric(used,1)+' GB',26);extra('/ '+numeric(total)+' GB',63)}
   }
 }
}
function specialFooter(s,l,t){
 if(l.prep){
   prepReadings(s)
 }else if(l.tunnel||l.complete){
   const r=s.v.transit,q=s.v.model.quantum;
   const p=l.complete?1:routeAmount(s);
   if(l.complete)label('ROUTE COMPLETE',50,523,INK,'left',25,2.3);
   else{
    label('REMAINING',50,522,DIM,'left',25,2.35);
    const value=!finite(q.remainingM)?'--':q.remainingM<1000?round(q.remainingM)+' m':round(q.remainingM/1000).toLocaleString('en-US')+' km';
    type(value,248,525,37,INK,'left',-.45,500,'B',485);
   }
   if(p===null)unknownRoute(50,575,860,t);
   else{
    if(!l.complete&&qtTrack(s,t,p,50,910,562,608,525))return;
    type((l.complete?100:min(99,floor(p*100)))+'%',910,525,43,INK,'right',.3,500);
    progressLine(50,575,860,p,SIGNAL);dot(50,577,6,SIGNAL);dot(910,577,6,l.complete?SIGNAL:MID);
    dot(50+p*860,577,12,BG);dot(50+p*860,577,8,SIGNAL)
   }
 }
}
function ornament(s,t,amount=1){
 const {key:k,v}=s,m=v.model,f=m?.flight;
 let d=Math.max(0,t-s.at/1000),x=718,y=267;
 if(k==='clock'){
   const blade=Meridian.clockBlade(signals.time,signals.clockWall??t);
   const sec=mod(signals.time,60),n=floor(sec);
   roll(pad(mod(n-1,60)),pad(n),quiet?1:(sec-n)/.235,746-numw('00',47,10)/2,244.5,47,INK,10.4,10);
   Meridian.secondsTrail(ctx,blade,SIGNAL);
   dot(...blade.head,7,SIGNAL);
 }else if(k==='health'){
   const u=1+.08*bell(d-.37,.14)+.05*bell(d-.81,.13);
   rect(x-58*u,y-18*u,116*u,36*u,WHITE);rect(x-18*u,y-58*u,36*u,116*u,WHITE)
 }else if(k==='flight'){
   compassFace(s)
 }else if(k==='weapons'||k==='missile'||k==='hit'||k==='ended'){
   const hot=k==='missile',side=['RIGHT','REAR','LEFT','FRONT'].indexOf(v.notice?.face);
   for(let j=0;j<4;j++){
     const a=PI/2*j,s=.70-(hot?.1:0);
     arc(x,y,155,a-s,a+s,hot||k==='hit'&&(side===j||side<0)?SIGNAL:METAL,3.5)
   }
   if(k==='hit'){
     const wave=soft(d,.13,.66);
     for(let i=0;i<3;i++){
       const u=norm(d,.09*i,.58+.09*i),a=.125+u*.48;
       isolate(pow(1-u,1.25),()=>arc(x,y,146+u*42,side<0?0:side*PI/2-a,side<0?TAU:side*PI/2+a,SIGNAL,6-u*4))
     }
     shape('M0 -77 L11 -55 L22 -8 L66 29 L69 44 L26 35 L13 58 L-13 58 L-26 35 L-69 44 L-66 29 L-22 -8 L-11 -55Z',x,y,1,INK);
     shape('M0 -33 L8 7 L0 1 L-8 7Z',x,y,1,BG);
     if(side>=0)shape('M99 -17 L84 0 L99 17',x,y,1+.06*wave,SIGNAL,4,side*PI/2)
   }else if(hot){
     const step=frac(d*1.24);
     for(const j of [-1,1]){
       const a=j>0?0:PI;
       for(let i=0;i<2;i++){let h=frac(step+i*.5);isolate(.15+.85*sin(h*PI),()=>arc(x,y,72+37*h,a-.56,a+.56,SIGNAL,4-2*h))}
     }
     shape('M0 -87 Q-16 -65 -16 -44 L-16 22 L-45 57 V74 L-14 58 L-11 70 H11 L14 58 L45 74 V57 L16 22 V-44 Q16 -65 0 -87Z',x,y-5,1,INK);
     shape('M-9 0 L0 20 L9 0Z',x,y+72,1+.22*sin(d*12),SIGNAL)
   }else if(k==='ended'){
     shape('M-31 -31 L31 31 M-31 31 L31 -31',x,y,1,INK,7)
   }else{
     for(let j=0;j<4;j++){const a=j*PI/2;polar(x,y,40+5*cos(d*3),a,86,a,INK,4)}
     dot(x,y,8,SIGNAL);arc(x,y,23,0,TAU,SIGNAL,2)
   }
 }else if(k==='hull'){
   rect(x-5,y-42,10,52,INK);dot(x,y+34,6,INK)
 }else if(k==='systems'){
   dot(x,y,44,BG);arc(x,y,44,0,TAU,v.alarms.length?SIGNAL:INK,2);
   for(let j=0;j<3;j++){const A=PI*j/3;polar(x,y,22,A,22,A+PI,INK,3)}
   for(let i=0;i<9;i++){
    const a=(i+.5)*TAU/9;arc(x,y,169,a-.28,a+.28,m.systems[i]?.online==null?HAIR:m.systems[i].online?INK:SIGNAL,4)
   }
 }else if(k==='diagnostics'){
   label('FRAME TIME',483,158,METAL,'left',24,2.1);
   ln(479,245,908,245,SIGNAL,2.4);rect(615,199,297,40,BG);label('60 FPS REF · 16.7 ms',902,230,SIGNAL,'right',21,1.5)
 }else if(k==='mission'){
   const a=-3.15+2.88*soft(d,.21,1.25);
   for(const j of [-3.15,-.27,a]){
      const p=rotPt(x,y,145*cos(j),90*sin(j),-.53);
      dot(...p,13,BG);dot(...p,j===a?8:5,INK)
   }
   shape('M-24 2 L-7 19 L26 -18',x,y,1,INK,5.4)
 }else if(k==='road'){
   shape('M0 -36 L22 18 L0 7 L-22 18Z',697,407,1,SIGNAL);
   for(let j=0;j<9;j++){const b=frac(roadPos(t)/9*-1+j/9),r=b*b;const X=695+55*signals.turn*(1-r);
    ln(X,164+210*r,X,164+210*r+3+14*r,INK,2+3*r)}
 }else if(k==='align'){
   prepDial(m,x,y)
 }
}
function landingGear(s,t,z){
 const d=max(0,t-s.at/1000),k=s.key,touch=k==='contact',land=k==='landing';
 const gear=s.v.model.context.gear;
 const down=gear==='RETRACTED'?0:gear==='RETRACTING'?.25:gear==='DEPLOYING'?min(.94,.26+soft(d,0,1.72)*.74):1;
 const g=deckY(s,d),base=touch?343:296;
 const x=touch?480:701;
 const slide=land?4+6*(1-down):0;
 const r=touch?1.42:1;
 const bounce=touch?bell(d-.27,.108)*8-2*bell(d-.48,.11):0;
 return {x,y:base-r*61-slide+bounce,r,down,settled:land?0:1+bounce/(4*r),g}
}
function jet(s,t,old,p){
 const isJet=k=>['park','landing','contact'].includes(k),b=isJet(s.key),a=old&&isJet(old.key);
 if(!a&&!b)return;
 let B=b?landingGear(s,t):{x:718,y:176,r:.32,down:0,settled:0,g:381};
 let A=a?landingGear(old,t):{x:703,y:184,r:.4,down:0,settled:0,g:440};
 const f=smo(p,0,1),lerp=key=>mix(A[key],B[key],f),x=lerp('x'),y=lerp('y'),r=lerp('r');
 const amount=a&&b?1:a?1-soft(p,0,.64):soft(p,.22,.85);
 isolate(amount,()=>{
   ctx.translate(x,y);ctx.scale(r,r);struts(0,0,t,lerp('down'),lerp('settled'));
   const d=t-s.at/1000;
   if(b&&s.key==='landing'){
     const h=lerp('g')-y-72;
     if(h>12)for(let i=0;i<3;i++){
       let u=frac(d*.61+i/3);
       isolate(sin(u*PI)*cl(h/49),()=>shape('M-10 -5 L0 2 L10 -5',0,70+u*h,1,SIGNAL,3))
     }
   }
 });
 if(b&&s.key==='contact'){
   const d=t-s.at/1000;
   for(const sign of [-1,1]){
     const u=cl((d-.22)/.63);
     isolate(sin(u*PI),()=>ln(480+sign*109,343,480+sign*(109+296*out(u,0,1)),343,SIGNAL,5))
   }
 }
}
