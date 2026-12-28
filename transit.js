import {approach,countdown} from './flightpath.js?v=91966f25f0'
import {clamp,mix,ramp,windowAt} from './motion.js'
import {rimPhase,rimTransfer} from './ignition.js'
const sample=seed=>{const x=Math.sin(seed*74.4317+119.09)*71317.3711;return x-Math.floor(x)}
const tau=Math.PI*2
export function stars(c){
 let points=Array.from({length:900},(_,i)=>[sample(.9+i),sample(i*7+81),sample(457+i)**3,sample(i+.3)])
 return (w,h)=>{
   const k=Math.min(devicePixelRatio,2,Math.sqrt(2100000/(w*h)))
   c.width=w*k;c.height=h*k
   const g=c.getContext('2d')
   g.scale(k,k)
   for(const [u,v,z,a] of points){
    g.fillStyle=a>.85?'#ffe2c9':'#e9f1ff'
    g.globalAlpha=(.09+.61*z)*clamp((.82-v)/.22)
    g.beginPath();g.arc(u*w,v*h,.28+.77*z,0,tau);g.fill()
   }
 }
}
// A second, deeper field extends MERIDIAN v1.6's projected flightStars beyond its artboard.
const particles=Array.from({length:1660},(_,i)=>{
 const a=tau*(i+sample(i+51)*.85)/1660
 return [Math.cos(a),Math.sin(a),sample(i*3.1+201),sample(1414+i),55+77*sample(i+4.3),i%6===0]
})
export function tunnel(c){
 const g=c.getContext('2d')
 let age=0,prior=24,from=24,stamp=-1000
 return state=>{
   const {w,h,t,dt,p,boost,quiet,phone,lens}=state
   const opacity=windowAt(p,.228,.309,.696,.748)
   if(opacity<=0){c.style.visibility='hidden';age=0;prior=p>.5?0:24;from=prior;stamp=-1000;return}
   c.style.visibility='visible';c.style.opacity=opacity
   const k=Math.min(1.8,devicePixelRatio,Math.sqrt(2100000/(w*h)))
   if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){c.width=Math.round(w*k);c.height=Math.round(h*k)}
   const {traveled:travel,eta}=approach(p),jet=windowAt(p,.242,.384,.59,.666)
   const {cx:centerX,cy:centerY,size,radius:aperture}=lens
   // The 96 foreground trails lead the eye. More distant particles only
   // accelerate once those trails are visibly off the original dial.
   const far=ramp(p,.26,.352)*(1-ramp(p,.676,.739)),near=ramp(p,.287,.372)*(1-ramp(p,.665,.708))
   const step=countdown(eta,prior)
   if(step){
     stamp=t*1000
     from=step.from;prior=step.to
   }
   const dial=windowAt(p,.281,.309,.664,.678)
   g.setTransform(k,0,0,k,0,0)
   g.fillStyle='#050608';g.fillRect(0,0,w,h)
   g.save();g.translate(centerX,centerY)
   const radius=Math.hypot(w,h)*.62
   const haze=g.createRadialGradient(0,0,0,0,0,radius)
   haze.addColorStop(0,'#d55325');haze.addColorStop(Math.min(.44,aperture/radius+.025),'#5e2919')
   haze.addColorStop(.68,'#100e11');haze.addColorStop(1,'#020304')
   g.globalAlpha=.7*jet;g.fillStyle=haze;g.fillRect(-w,-h,w*2,h*2)
   g.globalAlpha=1
   const brake=ramp(eta,0,1.8)
   if(!quiet)age+=dt*(.43+.51*jet+boost*1.62)*far*brake
   const d=age+travel*2.45+1.01
   const dist=(d-.25*(1-Math.exp(-d*4)))*.64
   const exposure=.006+(.018+.129*jet+boost*.18)*brake
   // Long streaks with the same perspective and variable exposure as the flight display.
   g.save()
   g.scale(radius/680,radius/680)
   const minR=(aperture*680/radius)*.93
   g.globalCompositeOperation='lighter'
   for(let i=0;far>0&&i<(phone?910:particles.length);i++){
     const [u,v,z0,f,rho,amber]=particles[phone?i*29%1660:i]
     const z=1-((z0+dist*(.8+.25*f))%1),r=rho/(z+.004)
     const a=Math.max(minR,rho/(z+.004+exposure*(.28+.88*f)))
     if(r<minR||a>735)continue
     g.globalAlpha=far*(.06+.61*f**3)*clamp((r-minR)/120)
     g.lineWidth=.25+f**7*1.64*clamp((r-a)/160)
     g.strokeStyle=amber?'#ff7938':'#c6d3e3'
     g.beginPath();g.moveTo(u*a,v*a);g.lineTo(u*r,v*r);g.stroke()
   }
   g.restore()
   if(near>0){
     g.save();g.scale(size,size);g.translate(-480,-299)
     g.globalAlpha=.82*near
     MeridianDemo.draw(g,{scene:'fly',time:t,age:d,eta,quiet,exposure:.98+boost*.9,scrollFlight:true})
     g.restore()
   }
   if(p>=rimTransfer){
     // Unroll the arrival ring into the actual 96 compass graduations.
     // A 64-tick offset keeps each major tick on a major tick, with no full turn.
     const join=0,angle=rimPhase(state),turn=ramp(p,.653,.695)
     function rim(parts){
       g.save()
       const pitch=tau/96,ratio=187/159
       g.rotate(mix(angle,parts?64*pitch-parts.heading*Math.PI/180:angle,join))
       for(let i=0;i<96;i++){
         const line=parts?.strokeAt((i+64)%96)
         const major=i%8===0
         const width=mix(major?3:2,(line?.width||2)*ratio,join)*size
         const height=mix(major?15:6,(major?26:i%4===0?16:8)*ratio,join)*size
         const top=mix(194*size+height,aperture,join)
         const ink=i<96*travel?'#ff612d':major?'#ffffff':'#bbc1c5'
         g.globalAlpha=mix(i<96*travel||major?1:2/3,1,join)
         g.fillStyle=line?parts.color(ink,line.tint,join):ink
         if(turn===0)g.fillRect(-width*.5,-top,width,height)
         else{
           const delta=(i%8)*.0015
           const tension=ramp(p,.652+delta,.696+delta)
           const tangential=(.031+tension*.012)*tension
           const R=mix(top-height,aperture,tension)
           const a=-tangential/2,b=tangential/2
           const tip=mix(top,R,tension)
           g.beginPath();g.moveTo(R*Math.sin(a),-R*Math.cos(a))
           g.quadraticCurveTo(0,-mix(tip,R,.48),tip*Math.sin(b),-tip*Math.cos(b))
           g.strokeStyle=g.fillStyle;g.lineWidth=mix(width,Math.max(.6,size*.89),tension);g.stroke()
         }
         g.rotate(pitch)
       }
       g.restore()
     }
     if(join>0)MeridianDemo.draw(g,{time:t,parts:rim})
     else rim(null)
   }
   g.save();g.scale(size,size);g.translate(-480,-299)
   g.globalAlpha=dial
   // Clip the original top lamps here. They reappear across the full viewport below.
   g.beginPath();g.rect(-1000,41,2960,1050);g.clip()
   MeridianDemo.draw(g,{scene:'quantum',time:t,eta,quiet,entry:lens.roll,exit:ramp(p,.664,.678),rollAt:stamp,rollFrom:from,approachAt:(t-(10-eta))*1000,dest:'CRUSADER'})
   g.restore()
   g.restore()

   const shade=g.createLinearGradient(0,0,0,h)
   shade.addColorStop(0,'#040405e5');shade.addColorStop(.18,'#04040500');shade.addColorStop(.8,'#04040500');shade.addColorStop(1,'#040405e5')
   g.fillStyle=shade;g.fillRect(0,0,w,h)
   if(eta<4.5){
     g.save();g.translate(0,state.safeTop||0);g.scale(w/960,Math.min(1.6,h/780))
     g.globalAlpha=1-ramp(p,.658,.683)
     MeridianDemo.draw(g,{scene:'lights',eta,time:t,quiet});g.restore()
   }
 }
}
