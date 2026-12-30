'use strict';
// Send only inputs read by the instrument. Never forward raw game, account, host or profile objects.
const pick=(o,names)=>Object.fromEntries(names.split(' ').flatMap(key=>{
 const v=o?.[key];
 if(typeof v==='boolean'||Number.isFinite(v))return [[key,v]];
 if(typeof v==='string')return [[key,v.slice(0,180)]];
 return [];
}));
// @flight
const array=(v,n=96)=>Array.isArray(v)?v.slice(0,n):[];
function gauges(){
 let last=null,revision=0;
 return m=>{
  const c=m.contract||{};
  if(!c.pending&&last!==c.id){revision++;last=c.id}
  const pods=m.weapons?.countermeasures;
  const values=array(m.defense?.faces,8);
  return {
   source:m.source==='offline'?'offline':'live',...pick(m,'frameSeq timestamp routeFraction'),
   life:m.life?pick(m.life,'phase serial age place'):undefined,
   ship:m.ship?pick(m.ship,'name manufacturer code'):null,
   boarding:m.boarding?pick(m.boarding,'id style edition age'):undefined,
   flags:pick(m.flags,'hasVehicle landed shieldPowered onFoot spooled'),
   nav:m.nav?pick(m.nav,'system body city site minute phase rise set reference'):undefined,
   solarForecast:m.solarForecast?pick(m.solarForecast,'minute phase'):undefined,
   context:{...pick(m.context,'vtol lock epoch game landingKnown role motion op turret kind gear menuOpen missileKnown'),
    session:Number.isSafeInteger(m.context?.session)?m.context.session:undefined,
    lamps:pick(m.context?.lamps,'misl prox pwr thr shld cool qdrv wpn radr')},
   flight:{...pick(m.flight,'speedMps heading masterMode altitude radarAltitude vsi gForce atmosphere'),
    boost:pick(m.flight?.boost,'engaged critical output reserves'),ifcs:pick(m.flight?.ifcs,'coupled gSafe cruise')},
   resources:pick(m.resources,'h2 qf boost'),
   quantum:pick(m.quantum,'dest state etaSeconds remainingM calibration spool'),
   vitals:pick(m.vitals,'health oxygen hunger thirst heartRate bodyTemp gravity pressure envTemp breathable'),
   defense:{...pick(m.defense,'shield hull'),faces:values.every(Number.isFinite)?values:[]},
   systems:array(m.systems).map(z=>pick(z,'online')),
   location:{hierarchy:array(m.location?.hierarchy).filter(z=>typeof z==='string').slice(-1).map(z=>z.slice(0,70)),...pick(m.location,'jurisdiction')},
   weapons:{...pick(m.weapons,'available groupIndex preset staggered lag single night'),list:array(m.weapons?.list).map(z=>pick(z,'name powered ready preset')),
    countermeasures:array(pods).map(z=>pick(z,'type amount'))},
   contract:{id:c.id?String(revision):'',...pick(c,'completed total tracked pending revision expired giver'),
    title:String(c.title||'').slice(0,1024),objective:String(c.objective||'').slice(0,2048)},
   telemetry:pick(m.telemetry,'fps ping serverFps packetLoss frameTime')
  }
 }
}
// @endflight
function hardware(data){
 let fields='cpuLoadPct gpuLoadPct mem cpuTempC gpuTempC gpuPowerW cpuPowerW memUsedGB memTotalGB cpuMHz gpuMHz gpuMemoryUsedMB gpuMemoryTotalMB gameFps lowFps frameMs rateRevision sensorState directSensors';
 fields+=' serverFps serverLow'; // @flight-only
 return pick(data,fields)
}
module.exports={hardware,
 gauges, // @flight-only
};
