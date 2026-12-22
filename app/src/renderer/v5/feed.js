'use strict';
// Synthetic 20 Hz showcase. Loaded only by the two DEMO entry points. No page or animation is selected here.
const DURATION=220;
function sampleFrame(i){
 if(i>=3120)return instrumentCheck(i-3120);
 // Leave time for fuel after drive cooldown, without forcing a page.
 const tick=i>1959?Math.max(1959,i-96):i, t=tick/20, elapsed=i/20;
 const A=(x,y)=>t>=x&&t<y,S=(x,y)=>soft(t,x,y),L=(x,y)=>cl((t-x)/(y-x));
 if(A(72.65,74.45))return null;
 const flying=A(11.4,114.45),car=A(135.4,141.5),longShip=A(144.05,148.65),seat=flying||car||longShip;
 const eva=A(121.4,130.7),alive=A(4.8,148.65),foot=!seat&&!eva;
 const nav=A(77,98.25),align=A(80.1,85.15),travel=A(85.15,93.45),cool=A(93.45,96.60);
 const landed=longShip||flying&&(t<16.8||t>=111.2);
 const gear=landed?'DEPLOYED':A(16.8,17.55)?'DEPLOYED':A(17.55,18.68)?'RETRACTING':A(105,106.4)?'DEPLOYING':t>=106.4?'DEPLOYED':'RETRACTED';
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
