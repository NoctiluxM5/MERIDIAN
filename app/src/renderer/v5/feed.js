'use strict';
// Synthetic 20 Hz showcase. Loaded only by demo.html. No page or animation is selected here.
const DURATION=156;
function sampleFrame(i){
 // Leave time for fuel after drive cooldown, without forcing a page.
 const tick=i>1959?Math.max(1959,i-96):i, t=tick/20, elapsed=i/20;
 const A=(x,y)=>t>=x&&t<y,S=(x,y)=>soft(t,x,y),L=(x,y)=>cl((t-x)/(y-x));
 if(A(72.65,74.45))return null;
 const flying=A(11.4,114.45),car=A(135.4,141.5),longShip=A(144.05,148.65),seat=flying||car||longShip;
 const eva=A(121.4,130.7),alive=A(4.8,148.65),foot=!seat&&!eva;
 const nav=A(77,98.25),align=A(80.1,85.15),travel=A(85.15,93.45),cool=A(93.45,96.60);
 const landed=longShip||flying&&(t<16.8||t>=111.2);
 const gear=landed?'DEPLOYED':A(16.8,17.75)?'RETRACTING':A(105,106.4)?'DEPLOYING':t>=106.4?'DEPLOYED':'RETRACTED';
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
 const vs=landed?0:t>=105?-4.78*max(0,111.2-t):t>=100?-114:58*sin(t*.33);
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
  contract:{id:'demo',completed:mission,total:4,objective:mission===2?'Deliver the cargo':'Return to hangar'},
  telemetry:{fps:round(86+6*sin(t*8)+5*cos(t*14)),ping:32,serverFps:29,packetLoss:0}
 }
}
