'use strict';
// In LIVE the only producer of flight data is the paired read-only channel.
quiet=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
c.setAttribute('aria-label',showcase?'MERIDIAN 1.6.2-dev R2 DEMO':'MERIDIAN 1.6.2-dev R2 LIVE');
const suiteDemo=showcase?SystemDisplay.preview(window.mobileMode?.study||window.location.hash.slice(1)):'';
const reel=showcase&&window.mobileMode?.random?new BoardingReel():null;
let systemMoving=false;
const playback=arrivalMonitor(data=>mon?.report(data));
let engine=new Motion(),cursor=-1,timebase=null,visible=false,frameAt=-Infinity,count=0,measured=0,reportAt=0,lastPage='';
let animation=0,loaded=false,reported=false,protectedView=false;
function displayError(e){
 console.error('MERIDIAN display',e?.name,e?.stack);
 mon.report({error:'display'})
}
function modelEvent(m){
 if(showcase||!m||m.source!=='live')return;

 const now=performance.now();
 try{
   engine.step(m,now);
   if(engine.router.last===now)frameSample(m,now)
 }catch(err){displayError(err)}
}
function statusEvent(s){
 if(showcase||!s)return;
 if(s.kind!=='connecting')signals.previous=s.kind;
 signals.status=s.kind;
 if(s.kind!=='connected'){
   if(engine.router.page||engine.router.seq!=null){engine.router.reset();engine.step(null,performance.now())}
   signals.phase='';signals.frames.length=0;signals.last=-Infinity;
 }
}
function drive(ms,base=timebase){
 if(reel)return reel.drive(ms);
 if(showcase){
  const {highlights:short,tour}=window.mobileMode;
  const fleet=!!window.mobileMode.fleet;
  const skies=!!window.mobileMode.horizon;
  const local=(ms-base)%((skies?HORIZON_SECONDS:fleet?50:tour?64:short?60:DURATION)*1000),index=floor(local/50);
  if(index<cursor){engine=new Motion();cursor=-1;MobileView.reset();signals.frames.length=0}
  while(cursor<index){
   const sample=skies?horizonCheck(++cursor):fleet?fleetCheck(++cursor):tour?mobileTour(++cursor):short?flightCheck(++cursor):sampleFrame(++cursor,suiteDemo==='full');
   engine.step(sample,cursor*50);if(sample)frameSample(sample,cursor*50)
  }
  engine.step(null,local);return [engine.sample(local),local/1000]
 }
 // Advancing an empty tick only expires effects and stale data. It never refreshes the last valid sample.
 engine.step(null,ms);
 return [engine.sample(ms),ms/1000]
}

if(reel)DisplayTheme.watch(()=>{reel.rendered=-1});
function schedule(){
 if(visible&&loaded&&!animation)animation=requestAnimationFrame(draw)
}
function draw(){
 animation=0;
 if(!visible||document.hidden)return;
 schedule();
 const ms=performance.now();
 if(reel&&!reel.cue)return;
 if(reel?.cue.held&&reel.rendered===reel.revision&&ms-frameAt<140)return;
 const rest=engine.active==='clock'&&!systemMoving&&ms-engine.started>1100&&!showcase;
 if(ms-frameAt<1000/(rest?24:60)-1.1)return;
 frameAt=ms;timebase??=ms;
 try{
  localClock();
  const clock=SystemDisplay.timeline(ms,timebase,suiteDemo);
   const [history,t]=clock.study?[null,clock.age]:drive(ms,clock.base);signals.demoLocal=t;
  const view=history?.current??{v:{home:'clock'},key:'clock'};
   const flightScene=view.overlay?.kind||view.extra?.layer?.id||view.horizon?.kind||view.key;
   const system=SystemDisplay.select(ms,flightScene,showcase,clock.study,clock.age);
   const scene=system?SystemDisplay.nameOfPose(system):flightScene;
   const urgent=!!(view.v.proxBand||view.v.alarms?.length||view.brief?.risk||view.brief?.life||view.brief?.fc?.threat||view.overlay||['missile','quad','hull','health'].includes(scene));
   const face=SystemDisplay.resolve(ms,system,clock,suiteDemo==='full',flightScene,history,urgent);
   const arriving=playback.select(engine.router.trace,view,!face&&scene==='arrival',ms);
   if(!system)advanceRoad(view,ms);
   SystemDisplay.before(c,ms,!!system,urgent,!!face?.idle,history,face);
  const busy=!!(view.horizon||view.brief?.risk||view.brief?.life||view.brief?.gun||view.brief?.fps||view.boost?.held||
     view.extra?.layer||view.v.proxBand||view.v.alarms?.length||view.v.notice||view.v.home==='quantum');
  if(busy!==protectedView){
    protectedView=busy;document.body.classList.toggle('instrument-alert',busy)
  }
  const geom=face?MobileView.system(face):MobileView.draw(history,t,ms);
  SystemDisplay.after(c,ms);systemMoving=SystemDisplay.joining||SystemDisplay.animate(face);
  if(arriving)playback.draw(ms);
  count++;
  if(ms-reportAt>=1000){measured=round(1000*count/(ms-reportAt));count=0;reportAt=ms}
  if(reel)reel.rendered=reel.revision;
  window.__monitorStats={build:'1.6.2-dev R2',width:c.width,height:c.height,dpr:devicePixelRatio,reduced:quiet,visible:!document.hidden,painted:Math.round(ms),...(reel?{review:reel.cue}:{}),id:scene,home:view.v.home,stale:view.v.stale,mode:showcase?'demo':'live',
   link:signals.status,fps:measured,system:!!system,transition:SystemDisplay.joining||(system?system.u<1:history.p<1),...geom};
  if(scene!==lastPage){mon.report({id:scene});lastPage=scene}
  if(!reported){reported=true;mon.reveal()}
 }catch(err){displayError(err)}
}
mon.onHardware(s=>{sampleHardware(s);if(!showcase)SystemDisplay.sample(s)});
mon.onControl(e=>{SystemDisplay.config(e);
 if(reel&&e.review)reel.accept(e.review,performance.now());
 visible=e.visible!==false;
 if(typeof e.steady==='boolean')noFlash=e.steady;
 if(!visible){
  cancelAnimationFrame(animation);animation=0;lastPage='';frameAt=-Infinity;reported=false;
  timebase=null;cursor=-1;signals.frames.length=0;signals.hardware.length=0;
  engine=new Motion();MobileView.reset()
 }else schedule()
});
if(!showcase){
 mon.onTelemetryStatus(statusEvent);
 mon.onTelemetry(modelEvent)
}
window.mobileReady=Promise.allSettled(['500 30px B','600 30px B','400 50px M','400 88px I','600 64px C'].map(s=>document.fonts.load(s)))
.then(()=>{loaded=true;schedule()});
