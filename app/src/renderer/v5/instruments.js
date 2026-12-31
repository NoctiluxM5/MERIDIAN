'use strict';
const showcase=document.body.dataset.mode==='demo';
const mon=window.monitor;
// @flight
const transportNames={idle:'STANDBY',connected:'LINKED',connecting:'CONNECTING',waiting_game:'STANDBY',
 waiting_auth:'SET PASSPHRASE',auth_error:'CHECK PASSPHRASE',error:'LINK ERROR',demo:'DEMO'};
 // @endflight
const signals={status:showcase?'demo':'idle',phase:'',last:-Infinity,hardware:[],frames:[],time:0,date:'',road:0,speed:0,turn:0,
 lastHeading:null,lastRoad:0,latest:null};
function localClock(){
 const date=new Date();
 signals.time=date.getHours()*3600+date.getMinutes()*60+date.getSeconds()+date.getMilliseconds()/1000;
 signals.date=['SUN','MON','TUE','WED','THU','FRI','SAT'][date.getDay()]+'   /   '+pad(date.getDate())+' '+
 ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][date.getMonth()]
}
function sampleHardware(s,sec=performance.now()/1000){
 if(!s)return;
 const entry={sec,values:[s.cpuLoadPct,s.gpuLoadPct,finite(s.mem)?s.mem*100:null],gpuTemp:s.gpuTempC,cpuTemp:s.cpuTempC,cpuPower:s.cpuPowerW,direct:s.directSensors===true,gpuPower:s.gpuPowerW,memUsed:s.memUsedGB,memTotal:s.memTotalGB};
 const a=signals.hardware;
 // Keep the timestamp of the last accepted point. Replacing it on each
 // 250 ms update would keep postponing the next 450 ms slot indefinitely.
 if(a.length&&sec<a.at(-1).sec-.001)a.length=0;
 if(a.length&&sec-a.at(-1).sec<.45-1e-6)return;
 a.push(entry);
 while(a.length>80)a.shift()
}
function hardwareValue(index,t){
 if(showcase)t=performance.now()/1000-signals.demoLocal+t;
 return hardwareField(index,t)
}
function hardwareField(index,t){
 const a=signals.hardware;
 if(!a.length)return null;
 for(let i=a.length-1;i>=0;i--){
  const e=a[i];if(e.sec>t)continue;
  const field=z=>typeof index==='number'?z.values[index]:z[index];
  const v=field(e),n=a[i+1],age=t-e.sec;
  if(!finite(v)||age>4.5)return null;
  if(!n||!finite(field(n)))return v;
  if(n.sec-e.sec>2.5)return age<=1.25?v:null;
  return mix(v,field(n),ease(cl(age/max(.001,n.sec-e.sec))))
 }
 return null
}
// Linux: leave out CPU fields without a reading instead of drawing a placeholder.
const directSensors=()=>signals.hardware.at(-1)?.direct===true;
function trace(index,t,x,y,w,h){
 // 32 seconds on screen. Empty history and unavailable sensors have no curve.
 const a=signals.hardware;let prev;
 ln(x,y,x+w,y,HAIR,1.2);
 if(!a.length)return;
 for(let i=0;i<=136;i++){
  const u=i/136,v=hardwareValue(index,t-32*(1-u));
  if(!finite(v)){prev=null;continue}
  const pt=[x+w*u,y-cl(v/100)*h];
  if(i%2===0)ln(pt[0],y,pt[0],pt[1],color(themeColor('#252B2F','#E3E8EE'),themeColor('#707A7E','#9CA6AF'),.25*u+.46*v/100),2.35);
  if(prev)ln(...prev,...pt,METAL,2.35,'round');
  if(i===136)dot(...pt,4.6,SIGNAL);
  prev=pt
 }
}
// @flight
function standbyName(t){
 if(showcase)return 'STANDBY';
 if(signals.status==='connected'){
   if(t*1000-signals.last>2500)return 'NO FRAMES';
   if(signals.phase==='LOADING')return 'LOADING';
   if(signals.phase==='FRONT_END')return 'MAIN MENU';
   return 'LINKED'
 }
 if(signals.status==='connecting'&&signals.previous)return transportNames[signals.previous]||'STANDBY';
 return mon?(transportNames[signals.status]||'STANDBY'):'NO BRIDGE'
}
function frameSample(m,ms){
 signals.last=ms;signals.phase=m.context?.game;
 const stats=m.telemetry;
 const val=stats?.frameTime>0?stats.frameTime:null;
 const a=signals.frames;
 if(a.length&&ms-a.at(-1).at>500)a.length=0;
 a.push({ms:val,at:ms});
 if(a.length>96)a.shift()
}
function historyBar(_t,u){
 const a=signals.frames,v=a[a.length-96+round(u*95)]?.ms;
 return finite(v)?cl(v/21.11111):0
}
function advanceRoad(s,ms){
 const f=s.v.model?.flight;
 const elapsed=cl((ms-signals.lastRoad)*.001,0,.15);signals.lastRoad=ms;
 const speed=abs(f?.speedMps||0);
 signals.speed=s.v.home==='surface'&&!s.v.stale?speed:0;
 signals.road-=signals.speed*.025*elapsed;
 if(finite(f?.heading)&&elapsed>0){
  const delta=signals.lastHeading===null?0:mod(f.heading-signals.lastHeading+180,360)-180;
  signals.turn=mix(signals.turn,signals.speed>0?cl(delta*1.25,-1,1):0,1-Math.exp(-6*elapsed));
  signals.lastHeading=f.heading
 }else if(!finite(f?.heading)){signals.turn=0;signals.lastHeading=null}
}
function roadPos(){return signals.road}
function shorten(s,n){const a=[...String(s||'').trim().replace(/\s+/g,' ')];return a.length>n?a.slice(0,n-1).join('')+'…':a.join('')}
function headingText(n){return finite(n)?pad(mod(round(n),360),3)+'°':'--'}
function gearLabel(x){
 return ({DEPLOYED:'GEAR DEPLOYED',DEPLOYING:'DEPLOYING',RETRACTED:'GEAR RETRACTED',RETRACTING:'RETRACTING'})[x]||'GEAR  --'
}
// @endflight
