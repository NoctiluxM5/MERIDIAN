'use strict';
// In LIVE the only producer of flight data is preload.onTelemetry. No fixture is loaded in index.html.
quiet=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
c.setAttribute('aria-label',showcase?'MERIDIAN 1.6.0-dev DEMO':'MERIDIAN 1.6.0-dev LIVE');
const suiteDemo=showcase?SystemDisplay.preview(window.mobileMode?.study||window.location.hash.slice(1)):'';
const reel=showcase&&window.location.hash==='#random-boarding'?new BoardingReel():null;
let systemMoving=false;
let engine=new Motion(),cursor=-1,timebase=null,visible=true,frameAt=-Infinity,count=0,measured=0,reportAt=0,lastPage='',errorAt=-Infinity;
const splash=document.getElementById('loading');
// The opaque canvas starts black. Prime it before the font promise settles
// so the window paper continues into frame zero without a status card.
rect(0,0,c.width,c.height,BG);
if(splash)splash.hidden=true;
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
function drive(ms,base=timebase){
 if(reel)return reel.drive(ms);
 if(showcase){
  const short=window.location.hash==='#highlights',tour=window.location.hash==='#tour';
  const fleet=window.location.hash==='#fleet';
  const skies=window.location.hash==='#horizon';
  const local=(ms-base)%((skies?HORIZON_SECONDS:fleet?50:tour?64:short?60:DURATION)*1000),index=floor(local/50);
  if(index<cursor){engine=new Motion();cursor=-1;signals.frames.length=0}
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
// Only during the first idle second. A live reading or alarm removes the title at once.
let startedInClock=true;
function launchTitle(age,scene,landing){
 if(scene!=='clock'||quiet||age>=1.62)startedInClock=false;
 if(!startedInClock)return;
 // Both palettes draw the same wordmark, with one clock and one path.
 // A responsive dashboard covers the whole screen. Flight uses the 3:2 stage.
 const w=landing?c.width:W,h=landing?c.height:H,s=min(w/W,h/H);
 const mark=landing||{x:66,y:60,scale:1};
 const out=smo(age,1.009,1.46),k=smo(age,.015,.619);
 isolate(1-smo(age,1.266,1.604),()=>rect(0,0,w,h,BG));
 isolate(1-smo(age,.996,1.253),()=>{
   ctx.translate((w-W*s)/2,(h-H*s)/2);ctx.scale(s,s);
   Meridian.word(ctx,480,356,55,INK,soft(age,.09,.76),2+8*(1-smo(age,.12,.72))+8*smo(age,1,1.29));
   isolate(soft(age,.44,.79),()=>label(showcase?'1.6.0-dev   DEMO':'1.6.0-dev',480,454,DIM,'center',18,4.2));
 });
 // Cover the stationary mark while its moving instance is in flight.
 ctx.save();
 ctx.translate(mark.x,mark.y);ctx.scale(mark.scale,mark.scale);
 isolate(1-smo(age,1.432,1.609),()=>rect(23,-36,362,73,BG));
 rect(-22,-18,44,36,BG);
 ctx.restore();
 const scale=mix(s,mark.scale,out);
 ctx.save();
 ctx.translate(mix(w/2,mark.x,out),mix(h/2-103*s,mark.y,out));
 ctx.scale(scale,scale);
 Meridian.emblem(ctx,0,0,mix(74,18,out),SIGNAL,k);
 ctx.restore();
}
let animation=0,loaded=false;
if(reel)DisplayTheme.watch(()=>{reel.rendered=-1});
function schedule(){if(visible&&loaded&&!animation)animation=requestAnimationFrame(draw)}
// Layout is in logical pixels. Apply the monitor scale once, to the backing store.
function viewport(){
 const w=Math.max(1,window.innerWidth||960),h=Math.max(1,window.innerHeight||640);
 const density=Math.min(window.devicePixelRatio||1,Math.sqrt(2560000/(w*h)),4096/Math.max(w,h));
 const width=Math.max(1,Math.round(w*density)),height=Math.max(1,Math.round(h*density));
 if(c.width!==width||c.height!==height){c.width=width;c.height=height}
 if(c.style){c.style.width='100vw';c.style.height='100vh'}
}
function fitOriginal(){
 const scale=min(c.width/W,c.height/H);
 ctx.translate((c.width-W*scale)/2,(c.height-H*scale)/2);ctx.scale(scale,scale);
 ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip()
}
function draw(){
 animation=0;
 if(!visible)return;
 schedule();
 const ms=performance.now();
 if(reel&&!reel.cue)return;
 if(reel?.cue.held&&reel.rendered===reel.revision&&ms-frameAt<140)return;
 const resting=!startedInClock&&engine.active==='clock'&&!systemMoving&&ms-engine.started>1000&&!showcase;
 const interval=resting?1000/30:1000/60;
 if(ms-frameAt<interval-1.1)return;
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
   if(!system)advanceRoad(view,ms);
   viewport();SystemDisplay.before(c,ms,!!system,urgent,!!face?.idle,history,face);
   ctx.save();
   try{
    if(face){
      if(c.width/c.height<1.07)startedInClock=false;
      const landing=startedInClock&&!showcase?{}:null;
      SystemDisplay.draw(face,c.width,c.height,landing);
      if(landing)launchTitle((ms-timebase)/1000,scene,landing);
    }else{
    if(c.width!==W||c.height!==H)rect(0,0,c.width,c.height,BG);
    fitOriginal();stage(history,t);
    if(view.v.cabin)qtCabinStrip(view,t,960);
    FlightUI.proximityBand(view,t);
    launchTitle((ms-timebase)/1000,scene);
    if(showcase&&!startedInClock){
     // Keep the demo mark outside the name and arc of the active dial.
     const x=scene==='quad'?65:926;
     if(suiteDemo==='full'&&(scene==='clock'||history.old?.key==='clock'))label('DEMO',480,629,SIGNAL,'center',12,2.22);
     else if(view.review)boardingReference(view.review,view.overlay,t,W,H);
     else if(view.overlay?.ship&&Boarding.settled(view.overlay,t))
       type('DEMO',x,632,16,view.overlay.style==='A'?themeColor('#FFFFFF','#161C23'):SIGNAL,'center',1.6,600,'B',62);
     else {rect(x-34,614,68,26,BG);type('DEMO',x,632,16,SIGNAL,'center',1.6,600,'B',62)}
    }
    }
    SystemDisplay.after(c,ms);systemMoving=SystemDisplay.joining||SystemDisplay.animate(face)
   }finally{ctx.restore()}
   splash.hidden=true;
   count++;
   if(ms-reportAt>=1000){measured=round(1000*count/(ms-reportAt));count=0;reportAt=ms}
   if(scene!==lastPage){
     const a=window.meridianTrace?.at(-1);
     const diag=[showcase?'demo':'live',scene,c.width,c.height,devicePixelRatio,quiet?'reduced':'motion',measured,
       a?.leg,a?.from,a?.to,a?.reason,+!!a?.known,+!!a?.matched,+!!a?.eta,+!!a?.range,a?.age].join(',');
     mon?.report({id:scene,diag});lastPage=scene
   }
   if(reel)reel.rendered=reel.revision;
   window.__monitorStats={build:'1.6.0-dev',width:c.width,height:c.height,dpr:devicePixelRatio,reduced:quiet,visible:!document.hidden,painted:Math.round(ms),...(reel?{review:reel.cue}:{}),id:scene,home:view.v.home,stale:view.v.stale,mode:showcase?'demo':'live',
     link:signals.status,fps:measured,system:!!system,transition:SystemDisplay.joining||(system?system.u<1:history.p<1)};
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
 mon.onHardware(s=>{sampleHardware(s);if(!showcase)SystemDisplay.sample(s)});
 mon.onControl(e=>{SystemDisplay.config(e);if(e.theme)DisplayTheme.set(e.theme);if(reel&&e.review)reel.accept(e.review,performance.now());visible=e.visible!==false;if(!visible){cancelAnimationFrame(animation);animation=0}else schedule();if(typeof e.steady==="boolean")noFlash=e.steady});
 if(!showcase){
  mon.onTelemetryStatus(statusEvent);
  mon.onTelemetry(modelEvent)
 }
}
Promise.allSettled(['500 30px B','600 30px B','400 50px M','400 88px I','600 64px C'].map(s=>document.fonts.load(s)))
.then(()=>{loaded=true;schedule()});
