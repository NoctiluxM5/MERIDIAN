'use strict';
// Setup owns an isolated instance of the actual flight and performance renderers.
// No live bridge or OS sampler is consulted. Times are seconds within each cut.
const SetupPreview=(()=>{
 const S=SystemDisplay;
 const chapter=(at,key,en,zh)=>({at,key,en,zh});
 const clock=chapter(0,'stand','Standby','待机'),fps=t=>chapter(t,'game','FPS','性能');
 // @flight
 const board=t=>chapter(t,'welcome','Boarding','登舰');
 const lift=t=>chapter(t,'lift','Launch','起飞');
 // @endflight
 const clips={
 // @flight
  auto:{duration:23,points:[clock,fps(4.45),board(6.44),lift(11.38),chapter(18.12,'flight','Flight','飞行')],
   sections:[[0,'system',0],[5.1,'ship',11.7]]},
  sc:{duration:36,points:[board(0),lift(5.08),chapter(15.95,'tunnel','Quantum','量子航行'),chapter(26.26,'combat','Combat','战斗')],
   sections:[[0,'ship',12.94],[12,'travel',82.64],[25,'combat',45.62]]},
  pin:{duration:18,points:[fps(0),chapter(2.80,'server','Server FPS','服务器帧率'),chapter(8.88,'cpu','CPU','CPU'),chapter(11.95,'both','Combined','联合负载'),fps(16.45)],
   sections:[[0,'pin',21.36]]},
 // @endflight
  system:{duration:41,points:[clock,fps(4.45),chapter(8.07,'gpu','GPU','GPU'),chapter(17.83,'ram','Memory','内存'),chapter(25.75,'cpu','CPU','CPU'),chapter(30.24,'both','Combined','联合负载'),fps(34.84),chapter(40.55,'stand','Standby','待机')],
   sections:[[0,'system',0]]},
  pure:{duration:33,points:[fps(0),chapter(3.62,'gpu','GPU','GPU'),chapter(13.38,'ram','Memory','内存'),chapter(21.30,'cpu','CPU','CPU'),chapter(25.79,'both','Combined','联合负载'),fps(30.39)],
   sections:[[0,'system',4.45]]}
 };
 const motionStarts={ship:6,travel:75,combat:36};
 const isSystem=key=>key==='system'||key==='pin';
 let flight=null,lastKey='',tick=-1,lastSample=null,deck=null;
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 quiet=!!reduced?.matches;
 reduced?.addEventListener?.('change',e=>{quiet=e.matches});
 let boarding=null;
 // @flight
 // Match fitOriginal() in the desktop player, including on portrait strips.
 function fitFlight(shade,paint){
  const k=min(c.width/W,c.height/H),x=(c.width-W*k)*.5,y=(c.height-H*k)*.5;
  ctx.save();
  try{
   if(shade>0&&(x>.001||y>.001)){
    ctx.save();ctx.globalAlpha=shade;
    ctx.beginPath();ctx.rect(0,0,c.width,c.height);ctx.rect(x,y,W*k,H*k);
    ctx.fillStyle=BG;ctx.fill('evenodd');ctx.restore()
   }
   ctx.translate(x,y);ctx.scale(k,k);
   ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();paint()
  }finally{ctx.restore()}
 }
 function flightView(key,t,backdrop){
  // Pre-roll the entry conditions, including the ship change, on a seek.
  const stop=floor(t*20+1e-6);
  if(!flight||key!==lastKey||stop<tick){
   flight=new Motion();tick=motionStarts[key]*20-1;
   signals.frames.length=0;signals.road=signals.speed=signals.turn=0;
   signals.lastRoad=t*1000;signals.lastHeading=null;signals.last=-Infinity
  }
  while(tick<stop){
   const m=sampleFrame(++tick),ms=tick*50;
   flight.step(m,ms);
   if(m)frameSample(m,ms);
   flight.sample(ms)
  }
  signals.demoLocal=t;
  const h=flight.sample(t*1000);
  advanceRoad(h.current,t*1000);
  const o=h.current.overlay;
  if(o?.kind==='welcome'&&o.ship)boarding={o,now:t};
  if(boarding&&backdrop){
   ctx.drawImage(backdrop,0,0);
   fitFlight(smo(t-o.start/1000,.09,.56),()=>Boarding.paint(o,t,W,H))
  }else{
   ctx.fillStyle=BG;ctx.fillRect(0,0,c.width,c.height);
   fitFlight(0,()=>{stage(h,t);FlightUI.proximityBand(h.current,t)})
  }
  return h.current.overlay?.kind||h.current.extra?.layer?.id||h.current.horizon?.kind||h.current.key
 }
 // @endflight
 let lastFrame=-1;
 function instrument(key,source){
  const stop=min(2459,round(source*60));
  if(lastKey!==key||stop<lastFrame){
   S.resetPreview();lastFrame=key==='pin'?1281:-1;lastSample=null
  }
  // Reconstruct the regular 60 Hz sample history even after a backwards seek.
  // Draw just the requested frame and never feed generated values into LIVE.
  function at(n){
   const time=n/60,f=S.select(time*1000,'clock',true,true,time);
 // @flight
   if(key==='pin'){
    const index=floor((time-21.36)*6+.00001);
    if(!lastSample||lastSample.index!==index){
     const server=index<5?null:index<8?28.6:index<10?23.2:index<15?14.8:29.4;
     lastSample={index,v:{...f.v,server,serverLow:server!==null&&server<=15}}
    }
    f.v=lastSample.v;
    f.previewServer=smo(time,22.19,22.34)
   }
 // @endflight
   return f
  }
  for(let i=lastFrame+1;i<stop;i++)S.prepareFrame(at(i));
  const f=at(stop);
  S.draw(f,c.width,c.height);lastFrame=stop;
  if(f.v.server&&f.b==='game'&&source<27)return 'server'; // @flight-only
  return f.b
 }
 function render(section,pos,backdrop=null){
  boarding=null;
  const [start,key,from]=section,d=pos-start;
  const time=from+(key==='pin'?(d<6?d*.38:2.28+d-6):d);
  let scene;
  if(isSystem(key))scene=instrument(key,time);
  else scene=flightView(key,time,backdrop); // @flight-only
  lastKey=key;return scene
 }
 function stamp(a){
  a=a||document.createElement('canvas');
  if(a.width!==c.width)a.width=c.width;if(a.height!==c.height)a.height=c.height;
  a.getContext('2d').drawImage(c,0,0);return a
 }
 // For unrelated scenes, lift the two drawings through a travelling band of
 // paper. The centre is fully opaque, so readings never overlap or tear.
 let incoming;
 function transfer(old,k,dir){
  if(k>=1||quiet||!old||old.width!==c.width||old.height!==c.height)return;
  if(k<=0){ctx.drawImage(old,0,0);return}
  incoming=stamp(incoming);
  const w=c.width,h=c.height,feather=.44*h;
  const u=.68*k+.32*smo(k,0,1);
  const y=round(mix(-feather,h+feather,dir>0?u:1-u));
  const paper=ctx.createLinearGradient(0,y-feather,0,y+feather);
  for(const [v,alpha] of [[0,'00'],[.1,'0a'],[.25,'73'],[.41,'ec'],[.496,'ff'],[.504,'ff'],[.59,'ec'],[.75,'73'],[.9,'0a'],[1,'00']])
   paper.addColorStop(v,BG+alpha);
  ctx.save();ctx.fillStyle=BG;ctx.fillRect(0,0,w,h);
  function layer(image,lo,hi,dy){
   if(hi<=lo)return;
   ctx.save();ctx.beginPath();ctx.rect(0,lo,w,hi-lo);ctx.clip();
   ctx.drawImage(image,0,dy);ctx.restore()
  }
  const split=max(0,min(h,y));
  layer(old,dir>0?split:0,dir>0?h:split,-dir*h*.035*u*u);
  layer(incoming,dir>0?0:split,dir>0?split:h,dir*h*.035*(1-u)*(1-u));
  ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);ctx.restore()
 }
 const active=(mode,t)=>clips[mode].sections.slice().reverse().find(r=>r[0]<=t)||clips[mode].sections[0];
 let cut=null,fromImage=null,transition=null;
 function draw(mode,t){
  const chapter=active(mode,t),since=t-chapter[0],idx=clips[mode].sections.indexOf(chapter);
  const k=since/.63;
  if(!quiet&&idx>0&&k<1){
   const id=[mode,idx,DisplayTheme.light,noFlash,c.width,c.height].join('.');
   if(cut!==id){
    render(clips[mode].sections[idx-1],chapter[0]-1/60);
    fromImage=stamp(fromImage);cut=id
   }
  }
  const blend=!quiet&&idx>0&&k<1;
  const scene=render(chapter,t,blend?fromImage:null);
  if(blend&&!boarding)transfer(fromImage,k,1);
  deck={mode,t,scene,boarding};return scene
 }
 function capture(mode,t,dir,kind){
  // Each click takes ownership of the *currently visible* frame. Never queue
  // intermediate selections, even with a keyboard rapidly cycling five modes.
  if(!deck||quiet){transition=null;return 0}
  const src=deck,dst=active(mode,t),pre=active(src.mode,src.t);
  const a=src.t-pre[0]+pre[2],b=t-dst[0]+dst[2];
  const same=!transition&&pre[1]===dst[1]&&Math.abs(a-b)<.015;
  if(same&&kind!=='wrap'){transition=null;return 0}
  // Reuse the real clock/FPS mechanism (including the moving orange marker)
  // wherever both ends lie on the original continuous scene.
  const linked=!transition&&pre[1]==='system'&&dst[1]==='system'&&
     ((a<1.5&&b>=3.37&&b<5.15)||(b<1.5&&a>=3.37&&a<5.15));
  let leaving=null;
  if(!transition&&src.boarding&&Boarding.settled(src.boarding.o,src.boarding.now))leaving=src.boarding; // @flight-only
  const entering=dst[1]==='ship'&&b>=12.8&&b<13.5;
  const nearby=kind==='seek'&&!transition&&pre[1]==='system'&&dst[1]==='system'&&
    abs(a-b)<5.1&&(S.demoAt(max(a,b))?.a===S.demoAt(min(a,b))?.b);
  const server=!transition&&src.mode==='pin'&&mode==='pin'&&max(t,src.t)<5;
  transition={old:stamp(transition?.old),dir,linked:linked||nearby,a,b,leaving,entering,server,at:src.t};
  if(server)return 860;
  return linked?1190:nearby?1040:entering?990:leaving?820:kind==='seek'?420:kind==='wrap'?530:640
 }
 function paint(mode,t,progress=1){
  if(!transition||quiet||progress>=1){transition=null;return draw(mode,t)}
  // Take the exact pixels at the first tick, including antialiased letterbox edges.
  if(progress<=0){ctx.drawImage(transition.old,0,0);return deck.scene}
  if(transition.server)return render(clips.pin.sections[0],mix(transition.at,t,progress)); // @flight-only
  if(transition.linked){
    const {a,b}=transition;
    return render([0,'system',0],mix(a,b,progress))
  }
  const {old,dir,entering,leaving}=transition;
  const result=draw(mode,t);
 // @flight
  // Fly over the previous dashboard using the same ship, path, trail and
  // manufacturer lockup as boarding in flight. Its own exit reveals the target.
  if(entering&&boarding){
   const {o,now}=boarding;
   ctx.drawImage(old,0,0);
   fitFlight(smo(progress,.08,.64),()=>Boarding.paint(o,mix(o.start/1000,now,progress),W,H))
   return result
  }else if(leaving){
   const {o,now}=leaving;
   fitFlight(1-smo(progress,.28,.87),()=>Boarding.paint(o,mix(now,o.end/1000,1-Math.pow(1-progress,2)),W,H))
   return result
  }
  // @endflight
  transfer(old,progress,dir);
  return result
 }
 return Object.freeze({clips,capture,paint,cancel(){transition=null},get moving(){return !!transition}})
})();
