'use strict';
// Join recent SC samples with foreground measurements where available. No PID, shard identifier
// or window title enters a display message. This module owns no ETW session.
const valid=(x,max)=>Number.isFinite(x)&&x>0&&x<=max;
function createRates(platform=process.platform){
 let epoch=null,low=false,recovery=null,last=-Infinity,serial=0,source='';
 function clear(){epoch=null;low=false;recovery=null;last=-Infinity}
 function merge(input,model,now=Date.now()){
   const s={...input},c=model?.context,t=model?.telemetry;
   // Linux has no Windows foreground probe. SC is a game counter, never
   // a measurement of another foreground application or its 1% lows.
   const live=(platform==='linux'||s.scForeground===true)&&model?.source==='live'&&c?.game==='IN_GAME'&&c.menuOpen!==true&&
       Number.isFinite(model.timestamp)&&now>=model.timestamp&&now-model.timestamp<500;
   const changed=live&&epoch!==c.epoch;
   if(!live||changed||now-last>900||now<last)clear();
   if(live){last=now;epoch=c.epoch}
   const value=live&&valid(t?.serverFps,9999)?t.serverFps:null;
   if(value===null||value>=17){low=false;recovery=null}
   else if(value<=15){low=true;recovery=null}
   else if(low){recovery??=now;if(now-recovery>=2000){low=false;recovery=null}}
   s.serverFps=value;s.serverLow=low;
   // Prefer measured presents. If unavailable, a fresh game counter can
   // supply only the client reading and any actual reported frame time.
   if(live&&!valid(s.gameFps,9999)&&valid(t?.fps,9999)){
     s.gameFps=t.fps;s.frameMs=valid(t.frameTime,2000)?t.frameTime:null;
     s.frameSource='SC';s.lowFps=null
   }
   const id=(s.frameSource||'')+'/'+(live?'flight':'other')+'/'+(s.focusSerial??0);
   if(id!==source||changed){serial++;source=id}
   s.rateRevision=serial;
   delete s.scForeground;delete s.focusSerial;
   return s
 }
 return {merge,reset(){clear();source='';serial++}}
}
module.exports={createRates,frameStatus:require('./rates.cjs').frameStatus};
