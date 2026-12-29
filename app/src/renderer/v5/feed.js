'use strict';
// @flight
// Synthetic 20 Hz showcase. Loaded only by the two DEMO entry points. No page or animation is selected here.
const DURATION=220;
// The last two seconds of the full flight tour return to the front end.
// Time zero lies inside this continuous clock scene, not at a visual cut.
let demoBucket=-1,demoEpoch=null;
function bridgeDemoStandby(clock,ms){
 const span=DURATION+41;
 const t=clock.age>=span-3?clock.age-span:clock.age;
 if(t>=48)return null;
 const slot=Math.floor((t+.000001)/.45),origin=ms*.001-t;
 // Rebuild from deterministic pre-roll after a seek, never on the seam.
 if(demoEpoch===null||Math.abs(origin-demoEpoch)>.025||slot<demoBucket){
  demoEpoch=origin;demoBucket=slot-80;signals.hardware.length=0
 }
 for(let i=Math.max(demoBucket+1,slot-79);i<=slot;i++){
   const at=i*.45,v=SystemDisplay.demoAt(Math.min(at,40.999)).v;
   sampleHardware({cpuLoadPct:v.u[0],gpuLoadPct:v.u[1],mem:v.u[2]/100,
      cpuTempC:v.temp[0],gpuTempC:v.temp[1],cpuPowerW:v.power[0],gpuPowerW:v.power[1],
      memUsedGB:Number(v.gb),memTotalGB:Number(v.ramCap)},demoEpoch+at)
 }
 demoBucket=slot;
 if(clock.study){
   const f=SystemDisplay.demoAt(t);
   signals.time=f.world;signals.date=f.stamp;
   return null
 }
 const wall=t<0?t:t-41;
 const anchor=SystemDisplay.demoAt(t<0?0:41);
 signals.time=anchor.world+wall;signals.date=anchor.stamp;
 const f=SystemDisplay.demoAt(Math.min(slot*.45,40.999));
 return {wall,v:f.v}
}

function sampleFrame(i,full=false){
 if(full&&i>=(DURATION-2)*20){
   const standby=sampleFrame(0);standby.frameSeq=i;return standby
 }
 if(i>=3120)return instrumentCheck(i-3120);
 // Leave time for fuel after drive cooldown, without forcing a page.
 const tick=i>1959?Math.max(1959,i-96):i, t=tick/20, elapsed=i/20;
 const A=(x,y)=>t>=x&&t<y,S=(x,y)=>soft(t,x,y),L=(x,y)=>cl((t-x)/(y-x));
 if(A(72.65,74.45))return null;
 const flying=A(11.4,114.45),car=A(135.4,141.5),longShip=A(144.05,148.65),seat=flying||car||longShip;
 const eva=A(121.4,130.7),alive=A(4.8,148.65),foot=!seat&&!eva;
 const nav=A(77,98.25),align=A(80.1,85.15),travel=A(85.15,93.45),cool=A(93.45,96.60);
 const landed=longShip||flying&&(t<16.8||t>=111.2);
 const gear=landed?'DEPLOYED':A(16.8,17.55)?'DEPLOYED':A(17.55,18.68)?'RETRACTING':A(104.4,105.8)?'DEPLOYING':t>=105.8?'DEPLOYED':'RETRACTED';
 const state=travel?'TRAVELING':align?'ALIGNING':cool?'COOLDOWN':'IDLE',eta=travel?Math.max(.005,93.45-t):null;
 let mode=nav?'NAV':'SCM';
 const speed=landed?0:car?round(38*S(135.7,138)-38*S(139.8,141.5)):
   round(187*S(16.8,21.3)+145*S(25.85,28.54)-102*S(29,33.4)+33*S(42,48)-68*S(60.8,64.58)+52*S(66.4,70.8)+386*S(77,81)-395*soft(elapsed,94.5,103.65)-202*S(100.5,106.7)-36*S(106.2,111.2));
 const heading=car?95+48*S(136,140):mod(58+47*S(16.8,25)+29*S(25.3,37)+65*S(38,54)-32*S(55,65)+39*S(67,76)+18*S(78,85)-43*soft(elapsed,96,113.8),360);
 const g=1.14+1.4*S(16.8,19)-1.3*S(19.6,21.2)+5*bell(t-27.41,.81)+1.8*bell(t-47.3,.65)+2.41*bell(t-55,.48)+21.4*bell(t-56.1,.018)+.33*bell(t-109,.91);
 const on=A(25.7,28.45),reserve=t<28.45?max(1,round(100*(1-L(25.8,28.45)))):min(100,round(100*L(29.72,33.5)));
 const h2=92-16*S(16.8,34.8)-L(35.35,36.00)-L(38.75,39.10)-23*S(39.1,65.2)-L(65.55,66.20)-L(69,69.30)-23*S(69.3,101.65)-L(101.90,102.60)-L(105.36,106)-3*S(106,113);
 const qf=88-13*S(85.15,92.38);
 const altitude=landed?0:A(71.75,74.85)?undefined:t<100?937*S(16.8,24.5)+15*sin(elapsed*.58)*S(24,30):t<105?937-845*S(100,105):2.39*max(0,111.2-t)**2;
 const vs=landed?0:A(16.8,24.5)?max(1,730*L(16.8,24.5)*(1-L(16.8,24.5))):t>=105?-4.78*max(0,111.2-t):t>=100?-114:58*sin(t*.33);
 const lamps={};
 if(A(39.75,42.22))Object.assign(lamps,{wpn:'MINOR_ON',radr:'MINOR_ON'});
 if(A(42.22,44.22))lamps.thr='MAJOR_ON';
 if(A(54.45,57.58))lamps.misl='MAJOR_FLASHING';
 if(A(62.25,64.61))lamps.prox='MAJOR_ON';
 const faces=nav?[0,0,0,0]:t>=98.25?[.92,.94,.93,.89].map(q=>round(q*100*S(98.25,101.86))):
 [t<50.52?98:round(95*S(53.81,61.5)),94,92,t<45.67?94:t<46.68?68:59+round(35*S(51.3,60.75))];
 const health=t<7.34?96:t<9.85?34:98,oxygen=round(98-11*S(124.6,125.38)+11*S(127.45,128.55));
 const pressure=1-S(120.55,121.79)+S(130.1,131.14),temp=19-83*S(131.22,133.08)+83*S(145,147);
 let index=t<59.22?0:1,mission=t>=117.08?3:2;
 return {source:'demo',frameSeq:i,ship:seat?{name:longShip?'RSI Constellation Andromeda':car?'RSI Ursa Rover':'Origin 400i',manufacturer:longShip||car?'Roberts Space Industries':'Origin Jumpworks'}:null,
  flags:{hasVehicle:seat,landed,shieldPowered:!nav,onFoot:foot,spooled:!A(77,78.05)&&!A(98.25,99.42)},
  context:{menuOpen:A(142,144),game:alive?'IN_GAME':'FRONT_END',motion:seat?'SEATED':eva?'EVA':'ON_FOOT',role:seat?'PILOT':null,
  op:nav?'QUANTUM_NAVIGATION':A(45,61)?'COMBAT':'FLIGHT',kind:car?'GROUND':'SPACESHIP',gear,lamps},
  flight:{speedMps:speed,heading,masterMode:mode,radarAltitude:altitude,altitude,vsi:vs,gForce:g,gPeak:6.1,
   boost:{engaged:on,critical:A(28.45,30.71),reserves:reserve/100,output:+on},ifcs:{coupled:!A(21.26,23.51),gSafe:true,cruise:A(69.7,71.1)}},
  // Departure reference only. Drop the site at ignition like the live feed.
  ...(align?{nav:{system:'STANTON',body:'CRUSADER',site:'CRUSADER',minute:732,reference:true}}:{}),
  resources:{boost:reserve,h2,qf},quantum:{state,etaSeconds:eta,remainingM:travel?Math.ceil(3600000*pow(eta/8.3,2.53)):null,dest:align||travel?'MicroTech':undefined,
  calibration:align?S(80.31,83.3):+travel,spool:align?S(80.11,82.41):+travel},
  vitals:{health,oxygen,pressure,breathable:pressure>.8,heartRate:round(72+34*bell(t-8,.83)+35*S(120,125)-31*S(128,134)+4*sin(t)),envTemp:temp,gravity:eva?0:1,bodyTemp:36.8},
  defense:{shield:round(faces.reduce((a,b)=>a+b,0)/4),faces,hull:100},location:{hierarchy:['STANTON',t<93.45?'CRUSADER':'MICROTECH']},
  systems:Array.from({length:9},()=>({online:true})),
  weapons:{available:seat,groupIndex:index,preset:index?'All cannons':'Main battery',list:Array.from({length:4},(_,j)=>({ready:j<3||t>60.1,preset:true})),countermeasures:[{type:'DECOY',amount:t<55.55?24:21},{type:'NOISE',amount:5}]},
  contract:{id:'demo',tracked:true,title:'Cargo delivery',giver:'Covalex',completed:mission,total:4,objective:mission===2?'Deliver the cargo':'Return to hangar'},
  telemetry:{fps:round(86+6*sin(t*8)+5*cos(t*14)),ping:32,serverFps:A(30,34)?15:29,packetLoss:0}
 }
}

// A separate one-minute telemetry fixture for rapid hardware checks. No screen IDs.
function flightCheck(i){
 const m=sampleFrame(420),t=i/20,at=(a,b)=>t>=a&&t<b,S=(a,b)=>soft(t,a,b),L=(a,b)=>norm(t,a,b);
 m.frameSeq=i;
 m.flags.landed=t<3.6||t>=55.6;
 const f=m.flight;
 m.context.gear=t<4.36?'DEPLOYED':t<5.52?'RETRACTING':t<41.6?'RETRACTED':t<42.75?'DEPLOYING':'DEPLOYED';
 f.heading=mod(340+63*S(5.8,12.7)+112*S(15,30)-49*S(34,44)+21*S(47,51),360);
 f.speedMps=round(169*S(3.6,8.3)+157*S(11.4,15.5)-109*S(17,25)+75*S(35,37)-261*S(38,43.8)-22*S(44,46.34)+67*S(46.4,49.17)-76*S(49.17,55.6));
 function alt(d){return 612*soft(d,3.6,10)-295*soft(d,33,41)-310*soft(d,41.8,46.28)+91*soft(d,46.28,49.48)-98*soft(d,49.48,55.60)}
 f.radarAltitude=f.altitude=alt(t);
 f.vsi=m.flags.landed?0:(alt(t+.025)-alt(t-.025))*20;
 const held=at(11.4,16.4)||at(18.05,18.9)||at(35,37.98);
 const charge=100-100*L(11.44,14.86)+43*L(16.9,18.05)-21*L(18.05,18.88)+78*L(19.1,21.55)-78*L(35,37.98)+78*L(38.28,40.51);
 m.resources.boost=cl(charge,0,100);
 f.boost={engaged:held,critical:at(14.86,16.97),reserves:m.resources.boost/100,output:+(held&&charge>0)};
 const faces=[100,100,100,100];
 for(const [stamp,id,n] of [[8.2,2,74],[8.8,2,57],[9.25,3,62],[10.2,0,83],[11.6,3,46],[12.37,1,57],[13.18,2,42],[14.2,0,59],[15.31,0,43],[16.61,2,25],[17.8,3,13],[18.9,0,0],[20.03,3,7],[21.25,1,35]])
  if(t>=stamp)faces[id]=n;
 for(let k=0;k<4;k++)faces[k]+=S(24.27,27.35)*(100-faces[k]);
 if(t>=35.7)faces[3]=(t>=37.32?26:t>=36.54?53:71)+74*S(38.6,41.2);
 m.defense.faces=faces;m.defense.shield=faces.reduce((a,b)=>a+b)/4;
 m.context.lamps.misl=at(10.3,17.6)||at(29,33.94)?'MAJOR_FLASHING':'NOMINAL';
 m.weapons.countermeasures[0].amount=24-3*[11.3,12.55,12.92,15.44,30.61,31.98].filter(q=>t>=q).length;
 f.ifcs.coupled=true;
 return m
}

// A continuous 64 s check of take-off, quantum drive, defence and landing.
// Only samples are spliced, never page IDs. Both consumers run the same router.
function mobileTour(i){
 const m=i<60?sampleFrame(i):i<220?flightCheck(i-60):i<610?sampleFrame(i+1300):i<954?flightCheck(i-470):flightCheck(i-134);
 if(m){
  m.frameSeq=i;
  if(i>=220&&i<610){
   if(m.flight.masterMode!=='NAV'){m.defense.faces=[100,100,100,100];m.defense.shield=100}
   m.weapons.groupIndex=0;m.weapons.preset='Main battery';
   m.resources.h2=90
  }
  if(i>=610){m.resources.qf=75;m.resources.h2=90}
 }
 return m
}

// Final 64 seconds of the full demo, isolated from the live entry point.
// Generate instrument inputs only. The display uses the regular state machines.
function instrumentCheck(i){
 const t=i/20,seat=t<22||t>=36&&t<49;
 const m=sampleFrame(seat?700:120),f=m.flight,c=m.context;
 m.frameSeq=i+3120;m.contract={tracked:false};
 m.location.hierarchy=['STANTON',t<57?'CRUSADER':'AREA18'];
 if(t<22){
   f.gForce=.25;
   f.speedMps=220+58*soft(t,4,7)-159*soft(t,9,12);
   if(t<8){delete f.radarAltitude;delete f.altitude;f.atmosphere=0}
   else{
    f.radarAltitude=235-152*soft(t,8,13)-48*soft(t,13,17)+132*soft(t,17,22);
    f.altitude=f.radarAltitude+510;f.vsi=t<12?-11:t<17?-27:24
   }
   m.telemetry.serverFps=t>=4&&t<9?15:t>=11&&t<19?7.4:24;
   f.boost.engaged=t>=12.2&&t<17.8;
   m.resources.boost=100-100*soft(t,12.2,17)+100*soft(t,17.8,20.2);
   if(t>=11)m.defense.faces[3]=68;
   if(t>=11.45)m.defense.faces[0]=53;
   if(t>=11.7&&t<18.25)c.lamps.misl='MAJOR_ON';
   if(t>14.6)m.weapons.countermeasures[0].amount=21;
 }else if(t>=23&&t<36){
   const n=t<27.35?0:t<31.65?1:2;
   m.contract={tracked:true,id:'cargo',revision:n+1,title:'Priority cargo',giver:'Covalex',
     objective:['Collect 5 SCU at Area18','Deliver 5 SCU to Port Tressler',''][n],completed:n,total:2}
 }else if(t>=36&&t<49){
   c.role='GUNNER';c.op='TURRET';c.turret=true;
   const w=m.weapons;w.night=t>41;w.lag=t>42;w.staggered=t>40.6;w.groupIndex=t<41?0:t<43?1:2;
   w.list=w.list.map((o,j)=>({...o,ready:j!==3||t>46,powered:true,
     name:j<2?'M7A':'CF-447 Rhino Laser Repeater',preset:t>=43||(t<41?j<2:j>=2)}));
   if(t>=44)m.defense.faces[3]=51;
   if(t>=45&&t<47.6)c.lamps.misl='MAJOR_ON';
   if(t>=46)m.weapons.countermeasures[0].amount=21
 }else if(t>=50&&t<61){
   const [phase,serial,edge]=t<53.5?['DOWNED',1,50]:t<57?['DEAD',2,53.5]:['RESPAWN',3,57];
   m.life={phase,serial,age:(t-edge)*1000,place:m.location.hierarchy.at(-1)};
   m.vitals.health=t<57?0:98;m.vitals.heartRate=t<53.5?113:t<57?undefined:78
 }
 return m
}

// Paired desktop/mobile gallery. These frames exercise the production transitions.
// The two deterministic cuts here make both easy to inspect without the game.
function fleetCheck(i){
 const t=i/20, a=t>=1.2&&t<6.2,b=t>=10&&t<14.8,d=t>=19&&t<24;
 const g=t>=27&&t<34,q=t>=36;
 const m=g?instrumentCheck(i-540+720):q?flightCheck(i-720+145):sampleFrame(a||b||d?260:210);
 if(a||b||d||g||q){
   m.ship=a?{name:'Origin 400i',manufacturer:'Origin Jumpworks',code:'ORIG_400i'}:
     b?{name:'RSI Scorpius',manufacturer:'Roberts Space Industries',code:'RSI_Scorpius'}:
       {name:'Idris-M',manufacturer:'Aegis Dynamics',code:'AEGS_Idris_M'};
   if(a||b||d)m.boarding={id:a?1:b?2:3,age:i*50-(a?1200:b?10000:19000),style:b?'02':'A'}
 }
 m.contract={tracked:false};m.frameSeq=i;
 m.vitals.heartRate=round(75+4*sin(t*1.6)+3*sin(t*.53));
 return m
}

const HORIZON_SECONDS=108;
// Offline instrument rehearsal. This produces input frames only.
function horizonCheck(i){
 const t=i*.05;
 if(t<22.6){
    const visit=min(2,floor(t/7.7)),u=t-visit*7.7;
    const [name,maker]=[['Fury','Mirai'],['Idris-M','Aegis'],['Javelin','Aegis']][visit];
    const seat=u>=1.16&&u<6.06;
    const m=sampleFrame(seat?260:206);
    if(seat){
      m.ship={name,manufacturer:maker};
      m.boarding={id:visit+1,age:round((u-1.16)*1000),style:visit===1?'02':'A'}
    }
    m.frameSeq=i;m.contract={tracked:false};return m
 }
 const m=sampleFrame(488),deep=t<45.7;
 m.context={...m.context,epoch:deep?1:2,vtol:t<77?'RETRACTED':t<77.35?'DEPLOYING':'DEPLOYED',lock:t<80.3?'UNLOCKED':'LOCKED',landingKnown:true,lamps:{},op:deep?'QUANTUM_NAVIGATION':'FLIGHT'};
 m.frameSeq=i;m.contract={tracked:false};
 m.flight={...m.flight,speedMps:deep?round(827+14*sin(t)):round(172+3*sin(t*.91)),heading:deep?42:84+6*sin(t*.86),masterMode:deep?'NAV':'SCM',radarAltitude:deep?undefined:round(1843+11*cos(t)),altitude:deep?undefined:2694,vsi:deep?undefined:3,gForce:deep?.78:1.24};
 m.resources={h2:82,qf:74,boost:100};
 m.flags.shieldPowered=!deep;m.defense.shield=deep?0:100;m.defense.faces=Array(4).fill(m.defense.shield);
 const end=t<34?30:39.65,eta=end-t,travel=eta>0&&eta<5.3;
 m.quantum={state:travel?'TRAVELING':'IDLE',dest:travel?(end===30?'microTech':'Pyro'):undefined,etaSeconds:travel?eta:null,remainingM:travel?round(110000*eta**2):null,spool:+travel,calibration:+travel};
 if(t>=99){
   const local=t-99,travel=local<4.5;
   const ratio=.468*pow(min(local/4.5,1),1.32);
   m.context.epoch=3;m.context.op='QUANTUM_NAVIGATION';
   m.nav={system:'NYX'};m.location={hierarchy:['NYX']};
   m.flight={...m.flight,masterMode:'NAV',speedMps:round(186+41*soft(local,5.65,8.95)),heading:mod(227+9*soft(local,5.43,8.22),360),
     radarAltitude:undefined,altitude:undefined,vsi:undefined,gForce:1.1+.4*bell(local-6.4,.65)};
   m.flags.shieldPowered=false;m.defense.shield=0;m.defense.faces=[0,0,0,0];
   m.resources.qf=82;
   m.quantum={state:travel?'TRAVELING':local<7.8?'COOLDOWN':'IDLE',
     dest:travel?'Levski':undefined,etaSeconds:travel?12.25-local:null,
     remainingM:travel?round(376000000*(1-ratio)):null,spool:+travel,calibration:+travel};
   return m
 }
 if(t>=84){
   m.context.epoch=3;
   // Levski: a real travel state followed by an explicit exit. The drive
   // stops providing both measurements 300 ms before returning to IDLE.
   const remaining=(1780-i)*.05,jumping=i>=1700&&i<1780,measured=jumping&&i<=1774;
   const here=i>=1784;
   m.quantum={state:jumping?'TRAVELING':'IDLE',dest:measured?'Levski':undefined,
     etaSeconds:measured?remaining:null,remainingM:measured?round(110000*remaining**2):null,
     spool:+jumping,calibration:+jumping};
   if(jumping){
     m.context.op='QUANTUM_NAVIGATION';m.flight.masterMode='NAV';
     m.flight.speedMps=round(827+14*sin(t));m.flight.radarAltitude=m.flight.altitude=m.flight.vsi=undefined;
   }
   m.nav=here?{system:'NYX',body:'DELAMAR',site:'LEVSKI',city:'LEVSKI'}:{system:'NYX'};
   m.location={hierarchy:here?['NYX','DELAMAR','LEVSKI']:['NYX','DELAMAR']};
   return m
 }
 const system=deep&&t>=39.3?'PYRO':'STANTON';
 m.nav={system};m.location={hierarchy:[system]};
 if(!deep){
   const towns=[['HURSTON','LORVILLE'],['ARCCORP','AREA18'],['CRUSADER','ORISON'],['MICROTECH','NEW BABBAGE']];
   const j=floor((t-48)/6.08);
   if(j>=0&&j<4){
     const [body,city]=towns[j],u=t-48-j*6.08;
     m.nav={system,body,site:city,city,reference:false,minute:u<3.17?1079:1080,rise:360,set:1080,phase:'SUNSET'};
     m.location.hierarchy.push(body,city)
   }else if(j===4){
     m.nav={system,body:'MICROTECH',site:'SHUBIN MINING FACILITY',reference:false,minute:t<75.05?1079:1080,rise:360,set:1080,phase:'SUNSET'};
   }
 }
 return m
}

// Random boarding. Replay independent docked visits through the actual motion
// director, including name matching, hull size, animation duration and layout.
// The preview starts on the settled parked page, immediately before the name
// arrives. This avoids shortening the real boarding lockout or faking an overlay.
function boardingSample(i,cue){
 const m=sampleFrame(260);
 m.ship={name:i<24?'':cue.model,manufacturer:cue.maker};
 m.frameSeq=i;m.contract={tracked:false};
 if(i>=24)m.boarding={id:cue.serial,age:(i-24)*50,style:cue.style};
 return m
}
class BoardingReel {
 constructor(){this.cue=null;this.revision=0}
 accept(cue,ms){
   if(!cue||!Number.isFinite(cue.elapsed)||!Number.isInteger(cue.serial)||
     !BoardingStyles.options(cue).includes(cue.style)||!cue.maker||!cue.model)return;
   this.cue=cue;this.received=ms;this.revision++;
   this.still=null;
   this.engine=new Motion();this.index=-1;
   signals.frames.length=0;signals.last=-Infinity;
 }
 drive(ms){
   // Held frames change only on a new gallery action. Keep the motion model,
   // never a screenshot, so a new palette or viewport can repaint it immediately.
   if(this.still)return this.still;
   const q=this.cue,age=cl(q.elapsed+(q.held?0:ms-this.received),0,3800);
   const local=1100+age,n=floor(local/50);
   while(this.index<n){
     const sample=boardingSample(++this.index,q),at=this.index*50;
     this.engine.step(sample,at);frameSample(sample,at)
   }
   this.engine.step(null,local);
   const history=this.engine.sample(local);
   history.current.review=q;
   const frame=[history,local/1000];
   if(q.held)this.still=frame;
   return frame
 }
}
// The reference line uses the requested catalogue entry, independently of the
// lookup result. A mismatch must remain visible even when the artwork is wrong.
function boardingReference(q,o,t,w,h){
 const displayed=o?.ship;
 if(!displayed||!Boarding.settled(o,t)){
   type('DEMO',w-35,h-8,16,SIGNAL,'center',1.4,600,'B',62);return
 }
 const k=w/960,logical=h/k,z=cl(logical/640,.69,1.38);
 const mismatch=displayed.model!==q.model||displayed.maker!==q.maker;
 const text='DEMO    '+pad(q.position,3)+' / '+q.count+'    '+q.style+(q.held?'    HOLD':'');
 const name=(mismatch?'CHECK    ':'')+q.maker+'    /    '+q.model;
 const ink=DisplayTheme.light?INK:q.style==='02'?BG:themeColor('#FFFFFF','#161C23');
 const y=logical-17*z;
 ctx.save();ctx.scale(k,k);
 type(text,50,y,17.6*z,ink,'left',1.55*z,600,'B',310);
 type(name,910,y,18.4*z,ink,'right',1.12*z,600,'B',520);
 ctx.restore()
}
// @endflight

// Synthetic 41 second motion study. DEMO document only.
window.meridianSystemReel=({director,cl,mix,smo,bell,ramp,norm,mod,round,floor,min,max,abs,sin,TAU})=>{
const END=41,timeIn=1.45,timeOut=37.66,returnTime=1.75,HZsDemo=60;
const valley=(x,a,b,c,d)=>smo(x,a,b)*(1-smo(x,c,d));
const loopF=(t,m,p=0)=>sin(t*m*TAU/END+p);
function evalData(t){
 const game=valley(t,1.95,3.76,37.72,39.42);
 const c=valley(t,22.03,23.02,35.65,36.74);
 const g=valley(t,3.69,4.73,17.04,18.46)+valley(t,25.66,26.65,35.75,36.42);
 const m=valley(t,12.94,14.37,19.32,20.82);
 const w=(fr,p=0)=>sin(t*TAU*fr+p);
 let cpu=mix(12+3*loopF(t,9)+2*loopF(t,18),52+5.4*w(.36)+3*w(.93,2.2)+5*w(.107,1.83),game);
 let gpu=mix(6+2*loopF(t,7,.9)+1.3*loopF(t,19),78+4.9*w(.314,1.26)+3*w(1.11,.16),game);
 let mem=mix(31+1.08*loopF(t,3)+.4*loopF(t,6),48+1.7*w(.126,.98)+2*w(.049),game);
 if(t<0){
    cpu+=18*bell(t+3.8,1.4)+41*bell(t+4.1,.38)+9*bell(t+10.44,.8)+33*bell(t+16.31,1.44)+13*bell(t+18.42,.22);
    gpu+=31*bell(t+4.72,1.35)+8*bell(t+8,.29)+18*bell(t+15.33,1.22)+42*bell(t+16,.31);
    mem+=11.5*valley(t,-18,-14,-11,-7)+5*bell(t+4.87,2.21)
 }
 // GPU stays pinned to 100% through the first return, then releases and joins a new CPU event.
 const both=valley(t,26.46,26.82,35.56,36.34);
 cpu=mix(cpu,97.3+.82*w(.46,1)+.92*w(.701,3.8),c);
 cpu=mix(cpu,100,both);
 cpu=mix(cpu,99.3,bell(t-12.02,.16));
 gpu=mix(gpu,100,g);
 mem=mix(mem,95.36+.97*w(.21,1.42)+.56*w(.58,-.46),m);
 const vram=mix(12+1.34*w(.10),54+2.1*w(.134)+21*g+7.4*m,game);
 const cpuT=39+.352*cpu+4.65*c+1.02*w(.232),gpuT=32+.366*gpu+2.3*g+.7*w(.32,1.4);
 let watts=[22+.74*cpu+26*c+2.76*w(.26,1),10+2.97*gpu+17*g+3.1*w(.38)];
 let freq=[3.91+1.08*game-.19*c+.042*w(.627,2)+.03*w(1.21),.675+1.92*game+.156*g+.045*w(.72,.26)];
 const ms=7.64+.72*c+1.11*g+.42*both+.85*m+.159*w(.37)+.243*w(.62,.1)+.124*w(1.83,.53)
    +.125*w(5.2,.74)+.091*w(8.4)+.05*w(11.48,.94)
    +.72*bell(t-.43,.066)+1.37*bell(t-.56,.066)+2.12*bell(t-1.63,.071)
    +.69*bell(t-1.77,.055)+1.07*bell(t-2.21,.05)+.7*bell(t-2.34,.075)+.43*bell(t-3.76,.1)
    +2.64*bell(t-4.4,.08)+.91*bell(t-4.61,.046)+1.1*bell(t-5.47,.067)+.45*bell(t-5.85,.055)
    +1.43*bell(t-19.62,.132)+.45*bell(t-20.66,.087)+1.24*bell(t-21.59,.056)+.6*bell(t-21.74,.056)
    +1.93*bell(t-22.77,.082)+.72*bell(t-23.009,.06)+.72*bell(t-28.83,.149)+1.45*bell(t-30.23,.11)
    +.73*bell(t-30.52,.082)+.86*bell(t-31.63,.094)+1.10*bell(t-10.15,.089)+1.72*bell(t-11.99,.113)+.82*bell(t-12.4,.129)+.63*bell(t-14.0,.139)+.93*bell(t-34.36,.128)+.43*bell(t-34.58,.09)+1.39*bell(t-36.5,.09);
 return {loads:[cpu,gpu,mem,1000/ms,vram],freq,watts,thermal:[cpuT,gpuT],ms}
}
// Constant-rate input stream. Stage selection only sees the samples already received.
const raw=[],HZs=60, tick0=-36*HZs;
for(let j=tick0;j<=CEIL((END+2)*HZs);j++)raw.push(evalData(j/HZs));
function CEIL(a){return Math.ceil(a)}
const at=i=>raw[cl(i-tick0,0,raw.length-1)];
const stat=t=>at(round(t*HZs));
function demoSeries(t,channel){
 const n=t*HZs,i=floor(n),u=n-i,a=at(i),b=at(i+1);
 return channel===5?mix(a.ms,b.ms,u):mix(a.loads[channel],b.loads[channel],u)
}
// This prototype evaluates samples at 60 Hz, independent of the video frame rate.
// A trigger is consumed once. Only a new continuous low interval arms that input again.
const events=[{t:0,key:'stand'},{t:timeIn,key:'game',duration:1.92}];
const directorLive=director(),traceTicks=[];
for(let j=0;j<END*HZs;j++){
 const t=j/HZs,now=at(j);
 const change=directorLive.tick(j,now.loads,t>=timeIn+1.92&&t<timeOut);
 traceTicks.push({flags:directorLive.rows.map(x=>x.active),timers:directorLive.rows.map(x=>x.under)});
 if(change)events.push(change)
}
events.push({t:timeOut,key:'stand',duration:returnTime});
const structure=events.map((e,i)=>({...e,from:events[max(i-1,0)].key}));
const snapCache=new Map();
function snapshot(t){
 const q=floor(t*6+1e-5),i=floor(q/3),j=i*30;
 if(snapCache.has(q))return snapCache.get(q);
 let z=at(j);const cur=at(q*10);
 if([0,1,2].some(a=>abs(z.loads[a]-cur.loads[a])>5.3))z=cur;
 let mean=0;
 for(let k=j-29;k<=j;k++)mean+=at(k).ms/30;
 const low=round(1000/mean*(.741+.017*sin(i*.5*.32)));
 let u=z.loads.map(x=>round(x));u[3]=round(1000/mean);
 const snap={u,loads:z.loads,gb:(z.loads[2]*.64).toFixed(1),vr:(z.loads[4]*.24).toFixed(1),ramCap:'64',vrCap:'24',free:(64-z.loads[2]*.64).toFixed(1),fps:u[3],low,ms:mean.toFixed(1),freq:z.freq.map(x=>x.toFixed(2)),power:z.watts.map(round),temp:z.thermal.map(round)};
 snapCache.set(q,snap);
 return snap
}
function pose(t,scene){
 let i=structure.length-1;while(i>0&&t<structure[i].t-1e-6)i--;
 const e=structure[i];
 const u=i?cl((t-e.t)/e.duration):1;
 const a=e.from,b=e.key,mode=u===1?b:a;
 const back=e.from==='game'&&b==='stand',sleep=a==='stand' || b==='stand';
 const p=sleep?(back?1-u:(a===b?0:u)):1;
 const wall=t+(60-END)*ramp(norm(t,12,36.5),.23,.23);
 const sec=mod(49.55+wall,60);
 const world=(20*60+48)*60+49.55+wall;
 const v=snapshot(t),d=stat(t),heat=traceTicks[cl(floor(t*60),0,traceTicks.length-1)];
 return {demo:true,stamp:'THU   /   24 DEC',a,b,mode,sleep,p,u,t,back,v,d,sec,world,wall:t>36?t-END:t,scene,heat,e};
}

return {pose,series:demoSeries,events:structure};
};
