// Shared optical axis for the compass and the quantum flight computer.
import {clamp,ramp,windowAt} from './motion.js'
export const releaseEnd=.401
export function flightLens({p,x,y,w,h}){
  const ease=windowAt(p,.345,.425,.62,.68)
  const size=Math.min(w/625,h/910)
  return {roll:ramp(p,.282,.326),cx:w*(.5+(x-.5)*.15*ease),cy:h*(.5+(y-.5)*.12*ease),size,radius:size*187}
}
// Fixed launch depth, colour and delay, indexed by the original compass stroke.
// The first wave starts near the orange heading index and travels both ways.
const seed=i=>{const a=Math.sin(184.195*i+6.5)*7841;return a-Math.floor(a)}
const lanes=Array.from({length:96},(_,i)=>{
  const a=2*Math.PI*i/96-287*Math.PI/180
  const start=.215+.018*Math.acos(Math.cos(a))/Math.PI+.011*seed(i)
  const span=.116+.036*seed(i+202)
  return {start,span,fan:(seed(i+301)-.5)*.045,
    exposure:.22+.33*seed(i+441),gain:.63+.55*seed(i+851),
    orange:i%24===0 || i%11===3 || Math.cos(a)>.996}
})
// Perspective expansion at the front and back of one shutter interval.
// Tail and head share the same lane. Their depth is a pure function of scroll.
const expand=s=>s*s/(1.014-s)
export function beamFlight(i,p){
  const {start,span,fan,exposure,gain,orange}=lanes[i]
  const q=clamp((p-start)/span)
  const fire=ramp(q,0,.52),free=ramp(q,.19,.77)
  const tail=clamp((q-exposure)/(1-exposure))
  return {fire,free,gain,orange,fan:fan*free,head:156*gain*expand(q),tail:156*gain*expand(tail)}
}

// Quad corners are the projected ends of the original metal graduation.
// A luminous taper grows down its length. No replacement sprite or cut.
export function emit(g,outer,inner,paint,flight,major,unit){
  const {fire,gain,orange}=flight
  if(!fire)return paint
  const [x,y]=outer,[u,v]=inner
  const grad=g.createLinearGradient(x,y,u,v)
  grad.addColorStop(0,paint)
  grad.addColorStop(.13,paint)
  grad.addColorStop(.51,paint+alpha(1-fire*.38))
  grad.addColorStop(1,paint+alpha(1-fire*.97))
  const hot=orange?'#ff6826':'#abcaff'
  if(fire>.016 && (major||orange||gain>1.02)){
    g.save();g.globalCompositeOperation='lighter'
    const glow=g.createLinearGradient(x,y,u,v)
    glow.addColorStop(0,hot);glow.addColorStop(1,hot+'00')
    g.strokeStyle=glow;g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
    for(const k of [1,2.4]){
      g.lineWidth=Math.max(2,(major?10:5)*unit*k)
      g.globalAlpha=fire*(orange?.25:.105)/(k*k);g.stroke()
    }
    if(major||orange){
      const r=Math.max(3,unit*(major?28:16))
      const tip=g.createRadialGradient(x,y,0,x,y,r)
      tip.addColorStop(0,'#fffaf4');tip.addColorStop(.14,hot+'ad');tip.addColorStop(.48,hot+'28');tip.addColorStop(1,hot+'00')
      g.globalAlpha=fire*.89;g.fillStyle=tip;g.fillRect(x-r,y-r,2*r,2*r)
    }
    g.restore()
  }
  return grad
}
function alpha(n){return Math.round(255*clamp(n)).toString(16).padStart(2,'0')}

// The small graduations left on the hub become the progress ring. Both scenes
// use the same phase and thickness at the transfer. The tunnel draws it once.
export const rimTransfer=.31
export function rimPhase({t,p,quiet}){
  return -287*Math.PI/180 + (quiet?0:.21*Math.sin(.63*t)) + 4*clamp((p-.388)/.268)
}
