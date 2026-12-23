'use strict';
// In LIVE the only producer of flight data is preload.onTelemetry. No fixture is loaded in index.html.
quiet=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
c.setAttribute('aria-label',showcase?'MERIDIAN 1.5.0 DEMO':'MERIDIAN 1.5.0 LIVE');
const reel=showcase&&window.location.hash==='#random-boarding'?new BoardingReel():null;
let engine=new Motion(),cursor=-1,timebase=null,visible=true,frameAt=-Infinity,count=0,measured=0,reportAt=0,lastPage='',errorAt=-Infinity;
const splash=document.getElementById('loading');
function displayError(e){
 const now=performance.now();
 if(now-errorAt>3000){mon?.report({error:e?.name||'draw'});console.error('MERIDIAN:',e?.name,e?.stack);errorAt=now}
 splash.textContent='MERIDIAN  /  DISPLAY ERROR';splash.hidden=false
}
function modelEvent(m){
 if(showcase||!m||m.source!=='live')return;
 if(m.context?.game==='IN_GAME')startedInClock=false;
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
function drive(ms){
 if(reel)return reel.drive(ms);
 if(showcase){
  const short=window.location.hash==='#highlights',tour=window.location.hash==='#tour';
  const fleet=window.location.hash==='#fleet';
  const skies=window.location.hash==='#horizon';
  const local=(ms-timebase)%((skies?HORIZON_SECONDS:fleet?50:tour?64:short?60:DURATION)*1000),index=floor(local/50);
  if(index<cursor){engine=new Motion();cursor=-1;signals.frames.length=0}
  while(cursor<index){
   const sample=skies?horizonCheck(++cursor):fleet?fleetCheck(++cursor):tour?mobileTour(++cursor):short?flightCheck(++cursor):sampleFrame(++cursor);
   engine.step(sample,cursor*50);if(sample)frameSample(sample,cursor*50)
  }
  engine.step(null,local);return [engine.sample(local),local/1000]
 }
 // Advancing an empty tick only expires effects and stale data. It never refreshes the last valid sample.
 engine.step(null,ms);
 return [engine.sample(ms),ms/1000]
}
// Only during the first idle second. A live reading or alarm removes the title at once.
let startedInClock=true;
function launchTitle(age,scene){
 if(scene!=='clock'||quiet||age>=1.62)startedInClock=false;
 if(!startedInClock)return;
 if(DisplayTheme.light)return paperTitle(age,scene);
 const out=smo(age,1.009,1.46),k=smo(age,.015,.619);
 isolate(1-smo(age,1.266,1.604),()=>rect(0,0,W,H,BG));
 isolate(1-smo(age,.996,1.253),()=>{
   Meridian.word(ctx,480,356,55,INK,soft(age,.09,.76),2+8*(1-smo(age,.12,.72))+8*smo(age,1,1.29));
   isolate(soft(age,.44,.79),()=>label(showcase?'1.5.0   DEMO':'1.5.0   LIVE',480,454,DIM,'center',18,4.2));
 });
 // Keep the header text clear until the moving symbol has reached the margin.
 isolate(1-smo(age,1.432,1.609),()=>rect(89,24,362,73,BG));
 rect(44,42,44,36,BG);
 // Land on the header's actual origin. Do not block the live renderer or wait on a timer.
 Meridian.emblem(ctx,mix(480,66,out),mix(217,60,out),mix(74,18,out),SIGNAL,k);
}
let animation=0,loaded=false;
if(reel)DisplayTheme.watch(()=>{reel.rendered=-1});
function schedule(){if(visible&&loaded&&!animation)animation=requestAnimationFrame(draw)}
function draw(){
 animation=0;
 if(!visible)return;
 schedule();
 const ms=performance.now();
 if(reel&&!reel.cue)return;
 if(reel?.cue.held&&reel.rendered===reel.revision&&ms-frameAt<140)return;
 const resting=engine.active==='clock'&&ms-engine.started>1000&&!showcase;
 const interval=resting?1000/30:1000/60;
 if(ms-frameAt<interval-1.1)return;
 frameAt=ms;timebase??=ms;
 try{
   localClock();
   const [history,t]=drive(ms);signals.demoLocal=t;
   const view=history.current,scene=view.overlay?.kind||view.extra?.layer?.id||view.horizon?.kind||view.key;
   advanceRoad(view,ms);
   ctx.save();
   try{
    stage(history,t);
    FlightUI.proximityBand(view,t);
    launchTitle((ms-timebase)/1000,scene);
    if(showcase&&!startedInClock){
     // Keep the demo mark outside the name and arc of the active dial.
     const x=scene==='quad'?65:926;
     if(view.review)boardingReference(view.review,view.overlay,t,W,H);
     else if(view.overlay?.ship&&Boarding.settled(view.overlay,t))
       type('DEMO',x,632,16,view.overlay.style==='A'?themeColor('#FFFFFF','#161C23'):SIGNAL,'center',1.6,600,'B',62);
     else {rect(x-34,614,68,26,BG);type('DEMO',x,632,16,SIGNAL,'center',1.6,600,'B',62)}
    }
   }finally{ctx.restore()}
   splash.hidden=true;
   count++;
   if(ms-reportAt>=1000){measured=round(1000*count/(ms-reportAt));count=0;reportAt=ms}
   if(scene!==lastPage){mon?.report({id:scene});lastPage=scene}
   if(reel)reel.rendered=reel.revision;
   window.__monitorStats={...(reel?{review:reel.cue}:{}),id:scene,home:view.v.home,stale:view.v.stale,mode:showcase?'demo':'live',
     link:signals.status,fps:measured,transition:history.p<1};
 }catch(err){displayError(err)}
}
if(mon){
 // Read once after the fullscreen transition, then only after a resize.
 let probe;
 const inspect=()=>{
   clearTimeout(probe);probe=setTimeout(()=>{
     const r=c.getBoundingClientRect();
     mon.report({viewport:[innerWidth,innerHeight,screen.width,screen.height,r.x,r.y,r.width,r.height,devicePixelRatio]})
   },840)
 };
 window.addEventListener('resize',inspect);inspect();
 mon.onHardware(sampleHardware);
 mon.onControl(e=>{if(e.theme)DisplayTheme.set(e.theme);if(reel&&e.review)reel.accept(e.review,performance.now());visible=e.visible!==false;if(!visible){cancelAnimationFrame(animation);animation=0}else schedule();if(typeof e.steady==="boolean")noFlash=e.steady});
 if(!showcase){
  mon.onTelemetryStatus(statusEvent);
  mon.onTelemetry(modelEvent)
 }
}
Promise.allSettled(['500 30px B','600 30px B','400 50px M','400 88px I','600 64px C'].map(s=>document.fonts.load(s)))
.then(()=>{loaded=true;schedule()});
