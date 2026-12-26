'use strict';
// Standalone, synthetic standard flight. Never touch the live drive history.
(()=>{
 const ship={name:'Origin M80',code:'ORIG_m80',manufacturer:'Origin Jumpworks'};
 const drive=QTDrive.models.find(d=>d.name==='XL-1');
 const range=12.5e9,duration=drive.seconds(range/2)*2,period=duration+11;
 const timeAt=x=>x<=range/2?drive.seconds(x):duration-drive.seconds(range-x);
 let loop=new Motion(),prev=-1,origin=null,clock=0,paused=false,rate=1;
 signals.status='connected';
 function advance(i){
  const m=horizonCheck(950),u=i/20-6,travel=u>=0&&u<duration;
  let lo=0,hi=range;
  for(let n=0;n<36;n++){const mid=(lo+hi)/2;if(timeAt(mid)<u)lo=mid;else hi=mid}
  const covered=u<0?0:travel?lo:range;
  Object.assign(m,{source:'demo',frameSeq:i+1,ship,nav:u<0?{system:'STANTON',body:'MICROTECH',site:'MICROTECH',reference:true,minute:732}:{system:'STANTON'},location:{hierarchy:[u<duration?'Stanton':'Crusader']}});
  m.flight.masterMode='NAV';m.context.op='QUANTUM_NAVIGATION';m.flags.landed=false;
  m.resources.qf=84.5-covered/1e9*.021/.046;m.telemetry.serverFps=30;
  m.quantum={state:u<0?'IDLE':travel?'TRAVELING':'COOLDOWN',calibration:cl((u+6)/4.8),spool:1,
    dest:'CRUSADER',remainingM:travel?range-covered:null,etaSeconds:travel?duration-u:null};
  loop.step(m,i*50)
 }
 function frame(ms){
  const dt=origin==null?0:Math.min(ms-origin,100);origin=ms;
  if(!paused)clock+=dt*rate;
  if(clock>=period*1000){clock=0;prev=-1;loop=new Motion()}
  while(prev<floor(clock/50))advance(++prev);
  loop.step(null,clock);
  const history=loop.sample(clock),s=history.current;
  ctx.save();stage(history,clock/1000);
  if(s.v.cabin)qtCabinStrip(s,clock/1000,960);
  else JourneyStrip.draw(s,clock/1000);
  ctx.restore();
  document.body.dataset.scene=s.horizon?.kind||s.key;
  document.body.dataset.drive=s.v.estimate?.name||'';
  document.body.dataset.phase=s.v.transit?.phase??'';
  requestAnimationFrame(frame)
 }
 document.addEventListener('keydown',e=>{
  if(e.repeat)return;
  if(e.code==='Space'){e.preventDefault();paused=!paused}
  if(e.code==='KeyT')DisplayTheme.set(DisplayTheme.light?'dark':'light');
  if(e.code==='KeyR'){clock=0;prev=-1;loop=new Motion();paused=false}
  if(e.code==='ArrowRight')clock+=5000;
  if(e.code==='KeyF')rate=rate===1?4:1
 });
 document.fonts.ready.then(()=>requestAnimationFrame(frame))
})();
