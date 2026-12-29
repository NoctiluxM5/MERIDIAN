import {systemPass} from './performance.js?v=91966f25f0'
import {arrangement,surfaces} from './arrangement.js'
import {createMechanism} from './mechanism.js'
import {createLimb} from './limb.js'
import {mix,clamp,ramp,windowAt} from './motion.js'
import {stars,tunnel} from './transit.js?v=f7c3a21ccf'
import {flightLens,releaseEnd} from './ignition.js'
import {liquid} from './duality.js'
import {audio} from './sound.js'
import {stops,position,timeline,tourAt,timeAt,length,sweep,screens} from './flightpath.js?v=b1c3126864'

const $=id=>document.getElementById(id)
const root=document.documentElement,stage=$('stage'),play=$('play')
const meter=play.querySelector('.progress')
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const portrait=matchMedia('(max-aspect-ratio:11/10)')
const coarse=matchMedia('(pointer:coarse)')
const theme=document.querySelector('meta[name=theme-color]')
const nav=Array.from(document.querySelectorAll('nav button'))
document.querySelectorAll('h1,h2').forEach(MeridianDemo.decorate)
document.querySelectorAll('nav b').forEach(MeridianDemo.indexFigures)
const mechanism=createMechanism($('parts')),limb=createLimb($('limb'))
const sky=stars($('dust')),quantum=tunnel($('warp')),sound=audio($('sound'))
const duality=liquid($('liquid')),systems=systemPass($('performance'),$('modes'))
root.style.setProperty('--trip',((screens+1)*100)+(CSS.supports('height:100svh')?'svh':'vh'))
$('sound').addEventListener('click',()=>requestAnimationFrame(invalidate))
let w,h,phone,range,safeTop,px=.5,py=.5,x=.5,y=.5,focus=0,held=false,until=0
let boost=0,travel=0,previous=0,elapsed=0,current=-1,dest=null,playing=false,seconds=0
let gesture=null,lastPos=0,dirty=true,stopAt=0,paused=false,oldHint='',failed=false
const invalidate=()=>{dirty=true}
const on=(name,fn)=>window.addEventListener(name,fn,{passive:true})
const scrollToProgress=p=>scrollTo(0,range*position(p))

function resize(){
 const initial=!range
 const width=stage.clientWidth,height=stage.clientHeight
 if(!width||!height)return
 const change=initial||width!==w||height!==h
 w=width;h=height;phone=portrait.matches
 safeTop=parseFloat(getComputedStyle(stage).getPropertyValue('--safe-top'))||0
 const newRange=Math.max(1,root.scrollHeight-innerHeight)
 if(initial){
   lastPos=clamp(scrollY/newRange);travel=timeline(lastPos)
 }else if(w&&newRange!==range){
   // A rotation, toolbar resize or split-screen move must not seek to another shot.
   scrollTo(0,lastPos*newRange)
 }
 range=newRange
 if(change)sky(w,h)
 $('explore').lastElementChild.textContent=coarse.matches?'Swipe':'Scroll'
 invalidate()
}
function playback(active){
 playing=active
 play.classList.toggle('playing',active)
 const text=active?'Pause flight':travel>=1.895?'Replay flight':'Play flight'
 play.setAttribute('aria-label',text);play.title=text
 invalidate()
}
function interrupt(){
 dest=null;paused=false;invalidate()
 if(playing)playback(false)
}
function go(p,after=false){
 interrupt()
 const closeup=p===.182&&travel<.096
 const through=p===.528&&travel<.29||p===.182&&travel>.31&&travel<.683
 const duration=through?3500+2200*clamp((.18-travel)/.18):closeup?3250:750+4430*Math.abs(position(p)-position(travel))
 if(reduced.matches||Math.abs(p-travel)<.0008){
   scrollToProgress(p);travel=p;invalidate()
   if(after){seconds=timeAt(p);playback(true)}
   return
 }
 dest={from:position(travel),to:position(p),age:0,duration:duration/1000,through,after}
 invalidate()
}
function toggle(){
 if(playing){
   interrupt();scrollToProgress(travel);paused=true
   return
 }
 if(travel>=1.895){go(0,true);return}
 dest=null;seconds=timeAt(travel);paused=false;playback(true)
}
document.querySelectorAll('[data-go]').forEach(el=>el.onclick=()=>go(+el.dataset.go))
play.onclick=toggle
$('replay').onclick=()=>{
 play.focus({preventScroll:true})
 go(0,!reduced.matches)
}
function key(e){
 if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented)return
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault()
   const here=dest?timeline(dest.to):travel
   go(e.key==='ArrowRight'?stops.find(s=>s>here+.012)??1.9:stops.findLast(s=>s<here-.012)??0)
 }else if(e.key===' '&&!e.target.closest('button,a')){
   e.preventDefault()
   if(!e.repeat)toggle()
 }else if(e.key==='Escape'){
   interrupt();scrollToProgress(travel)
 }else if(['ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))interrupt()
}
window.addEventListener('keydown',key)
on('resize',resize)
on('wheel',interrupt)
on('scroll',invalidate)
on('pageshow',()=>{previous=0;resize()})
on('pagehide',()=>{previous=0})
document.addEventListener('visibilitychange',()=>{previous=0;invalidate()})
reduced.addEventListener('change',()=>{interrupt();invalidate()})
document.fonts.ready.then(invalidate)
function point(e){
 px=clamp(e.clientX/w);py=clamp(e.clientY/h)
 until=performance.now()+(e.pointerType==='touch'?880:1850)
 invalidate()
}
function release(){
 held=false;gesture=null
 stage.classList.remove('dragging')
}
on('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||e.target.closest('button,a'))return
 interrupt();point(e);held=true
 if(travel>=1.65&&travel<=1.82){
   gesture={id:e.pointerId,x:e.clientX,y:e.clientY,p:travel,dragging:false}
   stage.setPointerCapture(e.pointerId)
 }
})
on('pointermove',e=>{
 if(!e.isPrimary)return
 if(!gesture&&e.target.closest('button,a')){until=0;return}
 point(e)
 if(!gesture||gesture.id!==e.pointerId)return
 const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
 if(!gesture.dragging){
   if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>6){release();return}
   if(Math.abs(dx)<5)return
   gesture.dragging=true;stage.classList.add('dragging')
 }
 travel=sweep(gesture.p,dx/w)
 scrollToProgress(travel)
})
on('touchmove',e=>{
 if(e.touches.length!==1||gesture?.dragging)return
 interrupt()
})
for(const name of ['pointerup','pointercancel','blur','lostpointercapture'])on(name,release)
on('pointerout',e=>{if(!e.relatedTarget&&!held&&e.pointerType==='mouse')until=0})

function fade(el,a,offset){
 const hidden=a<.003
 el.style.visibility=hidden?'hidden':'visible';el.style.opacity=a
 el.style.transform='translate('+offset+'%,-50%)'
 el.inert=a<.4
}
// Elide the complete optional layer on missing data, failed imports and
// unsupported canvases. It is never required to start or finish the flight.
let visitorSky,loadingSky=false,visitorCount=null,visitorArrival=0
function readVisitors(){
 const snapshot=window.meridianSkySnapshot
 if(!snapshot||!Number.isSafeInteger(snapshot.count)||snapshot.count<0){
   if(visitorCount!==null){visitorCount=null;invalidate()}
   return
 }
 const signal=Number.isSafeInteger(snapshot.arrival)&&snapshot.arrival>=0?snapshot.arrival:0
 if(snapshot.count!==visitorCount||signal!==visitorArrival){
   visitorCount=snapshot.count;visitorArrival=signal;invalidate()
 }
 if(!loadingSky){
   loadingSky=true
   import('./visitor-sky.js?v=5c7055a753').then(({createVisitorSky})=>{
     visitorSky=createVisitorSky($('dust'));invalidate()
   }).catch(()=>{})
 }
}
function opening(state){
 sky.paint(state)
 const {p,w,h,phone,x,y}=state
 const dust=$('dust')
 dust.style.transform='translate3d('+((x-.5)*-2.8)+'%,'+((y-.5)*-3.1)+'%,0)'
 let visitorMix=0
 if(visitorSky){
   try{visitorMix=visitorSky.paint(state,visitorCount,visitorArrival)}
   catch{visitorSky.dispose();visitorSky=null}
 }
 dust.style.opacity=(1-visitorMix)*(.53+.47*ramp(p,0,.125))*(1-.75*ramp(p,.719,.895))*(1-ramp(p,.94,1.02))
 if(p>=releaseEnd){$('parts').hidden=true;return}
 const hud=arrangement(w,h,phone)
 // Follow the actual compass origin as the surrounding readouts retract.
 const follow=ramp(p,.012,.079)
 const radius=mix(159*hud.scale,phone?Math.min(w*.318,h*.186):Math.min(w*.178,h*.25),follow)
 const cx=mix(hud.hubX,w*(phone?.50:.728),follow)
 const cy=mix(hud.hubY,h*(phone?.548:.448),follow)
 mechanism(state,{cx,cy,radius,hud})
}

function drive(dt,quiet){
 if(dest){
   dest.age+=dt
   const phase=clamp(dest.age/dest.duration)
   const eased=dest.through?phase-Math.sin(phase*2*Math.PI)/(2*Math.PI)*.54:ramp(phase,0,1)
   travel=timeline(mix(dest.from,dest.to,eased))
   scrollToProgress(travel)
   if(phase===1){
     travel=timeline(dest.to)
     if(dest.after){seconds=0;playback(true)}
     dest=null
   }
 }else if(playing){
   seconds=Math.min(length,seconds+dt)
   travel=tourAt(seconds);scrollToProgress(travel)
   if(seconds>=length)playback(false)
 }else if(!gesture?.dragging){
   const target=timeline(clamp(scrollY/range))
   const delta=target-travel
   if(Math.abs(delta)>.0004)paused=false
   travel=quiet||Math.abs(delta)<.00002?target:travel+delta*(1-Math.exp(-dt*(phone?16:11)))
 }
 lastPos=dest||playing?position(travel):clamp(scrollY/range)
}
// Expose settled sections, never the intermediate frames of a navigation jump.
// The renderer has no dependency on the optional audience script.
let lastScene
function captions(p){
 const scene=dest?'':p<.1?'instrument':p>=.388&&p<=.656?'quantum':
   p>=.742&&p<=.8?'lens':p>=.895&&p<=1.49?'system':p>=1.88?'horizon':''
 if(scene!==lastScene){lastScene=scene;stage.dataset.scene=scene}
 const head=1-ramp(p,.003,.062),end=ramp(p,1.822,1.89)
 fade($('intro'),head,phone?0:(head-1)*12)
 const cue=$('explore')
 cue.style.opacity=head;cue.style.visibility=head<.02?'hidden':'visible';cue.inert=head<.35
 fade($('outro'),end,phone?0:(end-1)*22)
 const index=p<.31?0:p<.823?1:p<1.584?2:3
 if(index!==current){
   current=index
   nav.forEach((el,i)=>{if(i===current)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')})
 }
 const hint=p>1.877?'Horizon light theme. Replay the flight or download MERIDIAN.':
   ['Flight instrument. Simulated data.','Quantum travel to Crusader. Scroll to advance.','System performance. Scroll or select CPU, GPU or memory.','Duality. Drag horizontally to compare the two themes.'][index]
 if(hint!==oldHint){$('current').textContent=hint;oldHint=hint}
 stage.classList.toggle('cross',p>1.60)
 stage.classList.toggle('comparing',p>=1.65&&p<=1.82)
 meter.setAttribute('stroke-dashoffset',String(100*(1-position(p))))
 if(!playing&&((p>=1.895)!==(play.title==='Replay flight')))playback(false)
 const paper=p>1.838
 if(root.classList.contains('horizon')!==paper){
   root.classList.toggle('horizon',paper)
   if(guestOpen)labelGuest()
   theme.content=surfaces[+paper]
 }
}
function frame(ms){
 if(failed||document.hidden)return
 readVisitors()
 const quiet=reduced.matches&&!playing
 const active=ms<until||held
 // Stable end frames keep real telemetry animation at 30 Hz. During input
 // the renderer follows the display. Reduced motion sleeps between events.
 const still=!playing&&!dest&&!active&&focus<.002&&ms>stopAt
 if(!dirty&&still&&(quiet||paused||((travel<.002||travel>1.891)&&ms-previous<32)))return
 const dt=previous&&ms-previous<750?Math.min(.12,(ms-previous)/1000):1/60
 previous=ms
 const before=travel
 drive(dt,quiet)
 const moving=Math.abs(before-travel)
 if(moving>.000001)stopAt=ms+180
 dirty=false
 boost=mix(boost,quiet?0:clamp(moving/Math.max(.001,dt)*2.4),1-Math.exp(-dt*7))
 focus=mix(focus,+active,1-Math.exp(-dt*(active?8:3)))
 x=mix(x,active?px:.5,1-Math.exp(-dt*(active?9:2)))
 y=mix(y,active?py:.5,1-Math.exp(-dt*(active?9:2)))
 if(!quiet&&!paused)elapsed+=dt
 const p=travel,t=elapsed+travel*6
 const state={w,h,phone,p,x:quiet?.5:x,y:quiet?.5:y,focus:quiet?0:focus,t,quiet,boost,dt:paused?0:dt,clock:ms*.001,safeTop}
 state.lens=flightLens(state)
 limb(state);opening(state);quantum(state);systems(state);duality({...state,p:p-.9})
 captions(p)
 sound(boost,windowAt(p,.31,.43,.6,.71),t,paused)
}
function tick(ms){
 try{frame(ms)}catch(error){
   failed=true;release();sound(0,0,0,true)
   root.classList.remove('running','horizon')
   theme.content=surfaces[0]
   console.error(error)
   return
 }
 requestAnimationFrame(tick)
}
root.classList.add('running')
resize()
requestAnimationFrame(tick)

// Secret Frequency
const badge=$('brand'),crew=$('crew'),off=$('off')
let down,hold,skip=false,away,seq,guestOpen=false
function closeGuest(){
 guestOpen=false;badge.setAttribute('aria-expanded','false');clearTimeout(away);clearTimeout(seq);crew.classList.remove('on');off.hidden=true
 if(crew.contains(document.activeElement)||off===document.activeElement)badge.focus({preventScroll:true})
 setTimeout(()=>{if(!guestOpen)crew.hidden=true},380)
}
function renew(){clearTimeout(away);away=setTimeout(closeGuest,16500)}
function labelGuest(){
 const white=root.classList.contains('horizon')
 $('msg').textContent=white?'Horizon online.':'o7, Captain!'
 $('jump').textContent=white?'JUST FLY  ↗︎':'HORIZON  ↗︎'
}
// Keep static portraits until both transparent animations are ready.
let wavesLoading=false
function loadWaves(){
 if(wavesLoading||reduced.matches||typeof Image==="undefined")return
 wavesLoading=true
 const load=src=>new Promise((resolve,reject)=>{
   const image=new Image()
   image.onload=resolve;image.onerror=reject;image.src=src
 })
 Promise.all(["meridia-wave-a1.webp?v=3","meridia-wave-a4.webp?v=3"].map(load))
  .then(()=>crew.classList.add("waving"))
  .catch(()=>{wavesLoading=false})
}
function hail(){
 if(guestOpen){closeGuest();return}
 loadWaves()
 guestOpen=true;badge.setAttribute('aria-expanded','true');labelGuest();crew.hidden=off.hidden=false;crew.offsetWidth;crew.classList.add('on');renew()
}
badge.setAttribute('aria-expanded','false')
badge.setAttribute('aria-keyshortcuts','M')
function cancelHold(){down=null;clearTimeout(hold);badge.classList.remove('tuning')}
badge.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return
 down=[e.clientX,e.clientY];skip=false;badge.setPointerCapture(e.pointerId);badge.classList.add('tuning')
 hold=setTimeout(()=>{skip=true;cancelHold();hail()},680)
})
for(const ev of ['pointerup','pointercancel','lostpointercapture'])badge.addEventListener(ev,cancelHold)
badge.addEventListener('pointermove',e=>{
 if(down && Math.hypot(e.clientX-down[0],e.clientY-down[1])>14){skip=true;cancelHold()}
})
window.addEventListener('blur',cancelHold)
badge.oncontextmenu=e=>e.preventDefault()
badge.onclick=e=>{if(skip&&(e.detail||e.pointerType)){skip=false;return}closeGuest();go(0)}
window.addEventListener('keydown',e=>{
 if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
 if(e.key.toLowerCase()==='m')hail()
 if(e.key==='Escape')closeGuest()
})
off.onclick=closeGuest
crew.onclick=()=>{
 renew();clearTimeout(seq)
 const white=root.classList.contains('horizon')
 $('msg').textContent=white?'Lights out!':'Hold tight!'
 $('jump').textContent='IN TRANSIT'
 go(white?0:1.9)
 seq=setTimeout(labelGuest,3150)
}


