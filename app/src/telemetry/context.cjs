'use strict';
const {navigation,isLevskiTarget}=require('./navigation.cjs');
function frameUtc(raw,fallback){
 const stamp=raw.header?.gameTimeUnixMs;
 const utc=typeof stamp==='string'&&/^\d+$/.test(stamp)?Number(stamp):stamp;
 return Number.isSafeInteger(utc)&&utc>0?utc:fallback
}
// Only use server milliseconds for solar calculations. Reject seconds,
// microseconds and invalid dates without comparing to the user's wall clock.
function solarUtc(raw){
 const utc=frameUtc(raw);
 return utc>=946684800000&&utc<253402300800000?utc:null
}
// Extend the incoming telemetry frame with the controls and states needed for automatic routing.
// Keep missing values distinct from known zeros. Never synthesize a time, position or arrival.
function withContext(model,raw){
 const state=raw.vehicle?.state, actor=raw.actor?.state, inst=state?.flight?.instruments;
 const shorten=(s,prefix)=>typeof s==='string'?s.replace(prefix,''):undefined;
 const lamps={};
 for(const [key,val] of Object.entries(state?.annunciators||{}))
   lamps[key]=shorten(val,'ANNUNCIATOR_STATE_');
 const mode=shorten(state?.masterMode?.mode,'VEHICLE_MASTER_MODE_');
 const f=model.flight, nav=mode==='NAVIGATION';
 f.masterMode=nav?'NAV':mode==='SCM'||mode==='STEALTH'?mode:undefined;
 if(!Number.isFinite(inst?.heading))f.heading=undefined;
 for(const [name,prop] of [['coupled','ifcsCoupled'],['gSafe','ifcsGSafe']]){
   if(!state?.flight?.settings?.[prop])f.ifcs[name]=undefined;
 }
 if(!state?.power)for(const s of model.systems)s.online=null;
 if(!raw.actor?.environment)model.vitals.breathable=undefined;
 if(!inst?.boost)f.boost.output=0;
 // Some parked/uninitialized frames emit FLT_MAX (3.4028235e38) for radar altitude.
 // It is finite but not a distance; treating it as metres breaks the bottom readout.
 if(!Number.isFinite(inst?.radarAltitude)||inst.radarAltitude<0||inst.radarAltitude>1e9)f.radarAltitude=undefined;
 if(model.quantum.remainingM<0)model.quantum.remainingM=null;
 if(state?.quantumTravel?.etaSeconds<0)model.quantum.etaSeconds=null;
 if(!state?.quantumTravel||state.quantumTravel.state==='QUANTUM_TRAVEL_STATE_UNSPECIFIED')model.quantum.state=undefined;
 if(isLevskiTarget(state?.quantumTravel?.destination))model.quantum.dest='Levski';
 const tc=actor?.trackedContract,d=actor?._contract||tc?.details;
 const ends=Number(d?.endsAtUnixMs);
 // Both contract deadlines and the frame header use server UTC. Keep the
 // receive timestamp for other consumers, including recordings without UTC.
 const contractTime=frameUtc(raw,model.timestamp);
 const contract={id:d?.contractId||'',tracked:!!(tc||d),pending:!!tc&&!d,revision:tc?.revision,
   expired:ends>0&&ends<=contractTime,title:String(d?.title||'').slice(0,1024),
   giver:String(d?.giverName||'').slice(0,180),objective:String(d?.currentObjective?.text||'').slice(0,2048),
   completed:d?.objectivesCompleted,total:d?.objectivesTotal};
 const w=raw.weapons?.settings;
 Object.assign(model.weapons,{staggered:w?.staggeredFire,lag:w?.useLagPips,single:w?.useSinglePips,
   night:raw.turret?.lightAmplification});
 model.telemetry.frameTime=raw.game?.debug?.frameTimeMs;
 model.weapons.available=!!raw.weapons;
 // Return only the information used on the display.
 const {flight,defense,flags,location,resources,systems,quantum,weapons,vitals,telemetry,source,timestamp}=model;
 const title=String(state?.name||'').trim()||String(state?.className||'').replace(/_/g,' ').trim();
 const ship=state?{name:title.slice(0,180),code:String(state.className||'').trim().slice(0,100),manufacturer:String(state.manufacturer||'').trim().slice(0,100)}:null;
 return {flight,defense,flags,location,resources,systems,quantum,weapons,vitals,telemetry,source,timestamp,ship,
   nav:navigation(actor?.location?.hierarchy,solarUtc(raw)),contract,
   frameSeq:raw.header?.sequence==null?undefined:String(raw.header.sequence),
   context:{
    vtol:shorten(state?.flight?.state?.vtol,'VEHICLE_COMPONENT_DEPLOYMENT_STATE_'),
    lock:shorten(state?.doors?.lockState,'DOOR_LOCK_STATE_'),
    menuOpen:raw.game?.menuOpen,
    landingKnown:typeof state?.flight?.state?.isLanded==='boolean',
    missileKnown:!!lamps.misl&&lamps.misl!=='UNSPECIFIED',
    game:shorten(raw.game?.state,'GAME_STATE_'),
    motion:shorten(actor?.locomotion,'ACTOR_LOCOMOTION_STATE_'),
    role:shorten(actor?.crewRole,'ACTOR_CREW_ROLE_'),
    op:shorten(actor?.operatorMode,'ACTOR_OPERATOR_MODE_'),
    turret:!!raw.turret,
    kind:shorten(state?.type,'VEHICLE_TYPE_'),
    gear:shorten(state?.flight?.state?.gear,'VEHICLE_COMPONENT_DEPLOYMENT_STATE_'),lamps
   }}
}
module.exports={withContext,frameUtc,solarUtc};
