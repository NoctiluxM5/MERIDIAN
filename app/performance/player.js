'use strict';
// Both displays consume only local samples. The mobile connection owns visibility.
(()=>{
 const mobile=document.body.dataset.device==='mobile',splash=document.getElementById('loading');
 const mode=showcase?'demo':'live',S=SystemDisplay;
 let visible=!mobile,loaded=false,animation=0,timebase=null,frameAt=-Infinity,moving=true;
 let count=0,measured=0,reportAt=0,lastPage='',revealed=false;
 quiet=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 c.setAttribute('aria-label',document.title);
 S.config({suite:'system',pin:false});
 rect(0,0,c.width,c.height,BG);
 if(splash)splash.hidden=true;
 function schedule(){if(visible&&loaded&&!animation)animation=requestAnimationFrame(draw)}
 function draw(){
  animation=0;
  if(!visible)return;
  const ms=performance.now();
  if(mobile?ms-frameAt<1000/(moving?60:30)-1.1:!DesktopQuality.due(ms,!moving)){schedule();return}
  frameAt=ms;timebase??=ms;
  try{
   localClock();
   const clock=S.timeline(ms,timebase,showcase?'system':'');
   const pose=S.select(ms,'clock',showcase,clock.study,clock.age);
   const face=S.resolve(ms,pose,clock,false,'clock',null,false);
   const scene=S.nameOfPose(face);
   let geom;
   if(mobile)geom=MobileView.system(face);
   else{
    viewport();
    if(c.width/c.height<1.07)startedInClock=false;
    const landing=startedInClock&&!showcase?{}:null;
    ctx.save();
    try{
     S.draw(face,c.width,c.height,landing);
     if(landing)launchTitle((ms-timebase)/1000,scene,landing)
    }finally{ctx.restore()}
   }
   moving=showcase||(!mobile&&startedInClock)||S.animate(face);
   count++;
   if(ms-reportAt>=1000){measured=round(1000*count/(ms-reportAt));count=0;reportAt=ms}
   window.__monitorStats={width:c.width,height:c.height,dpr:devicePixelRatio,reduced:quiet,visible:!document.hidden,
    painted:Math.round(ms),id:scene,mode,fps:measured,system:true,transition:face.u<1,...geom};
   if(scene!==lastPage){
    mon?.report({id:scene,diag:[mode,scene,c.width,c.height,devicePixelRatio,quiet?'reduced':'motion',measured].join(',')});
    lastPage=scene
   }
   if(mobile&&!revealed){revealed=true;mon.reveal()}
   schedule()
  }catch(e){console.error('MERIDIAN Performance display',e?.stack);mon?.report({error:'display'})}
 }
 if(!mobile&&mon){
  let probe;
  const inspect=()=>{
   clearTimeout(probe);probe=setTimeout(()=>{
    const r=c.getBoundingClientRect();
    mon.report({viewport:[innerWidth,innerHeight,screen.width,screen.height,r.x,r.y,r.width,r.height,devicePixelRatio]})
   },840)
  };
  window.addEventListener('resize',inspect);inspect()
 }
 mon?.onHardware(s=>{if(!showcase){sampleHardware(s);S.sample(s)}});
 mon?.onControl(e=>{
  if(!mobile)DesktopQuality.configure(e.renderQuality,e.outputPixels);
  S.config({...e,suite:'system'});
  if(e.theme&&!mobile)DisplayTheme.set(e.theme);
  if(typeof e.steady==='boolean')noFlash=e.steady;
  visible=e.visible!==false;
  if(!visible){
   cancelAnimationFrame(animation);animation=0;lastPage='';frameAt=-Infinity;revealed=false;
   timebase=null;signals.hardware.length=0
  }else schedule()
 });
 window.mobileReady=Promise.allSettled(['500 30px B','600 30px B','400 50px M','400 88px I','600 64px C'].map(s=>document.fonts.load(s)))
  .then(()=>{loaded=true;schedule()});
})();
