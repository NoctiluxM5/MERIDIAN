import {approach,countdown} from './flightpath.js?v=b1c3126864'
import {clamp,mix,ramp,windowAt} from './motion.js'
import {rimPhase,rimTransfer} from './ignition.js'
const sample=seed=>{const x=Math.sin(seed*74.4317+119.09)*71317.3711;return x-Math.floor(x)}
const tau=Math.PI*2
// The original 900 background sources are reprojected only during the flyby.
// Keep the stellar layer behind the disc, including the two compressed wings.
export function stars(c){
 const g=c.getContext('2d')
 const {cos,sin,abs,atan2,sqrt,min,max,PI}=Math
 const points=Array.from({length:900},(_,i)=>{
  const u=sample(.9+i),v=sample(i*7+81),z=sample(457+i)**3,a=sample(i+.3)
  return {u,v,z,depth:1.29+.39*a,alpha:(.09+.61*z)*clamp((.82-v)/.22),
    size:.28+.77*z,ink:a>.85?'#ffe2c9':'#e9f1ff'}
 })
 const farSky=Array.from({length:83},(_,i)=>{
   const z=sample(34.64+i),u=sample(341.4+i)-.5
   return {dx:u*1.86,dy:(sample(1.71+i)-.5)*.24,depth:.014+.227*(sample(i+1.54)**1.54),
     width:.004+.018*z,brightness:.16+.84*z,weight:.62+.69*z,warm:sample(i*.7+9)>.81}
 })
 let w,h,m,active=false
 function base(){
   g.clearRect(0,0,w,h)
   for(const {u,v,alpha,size,ink} of points){
     g.fillStyle=ink;g.globalAlpha=alpha
     g.beginPath();g.arc(u*w,v*h,size,0,tau);g.fill()
   }
 }
 function resize(W,H){
   w=W;h=H;m=min(w,h)
   const k=min(devicePixelRatio,2,sqrt(2100000/(w*h)))
   c.width=w*k;c.height=h*k;g.setTransform(k,0,0,k,0,0)
   base();active=false
 }
 resize.paint=state=>{
   const {p,phone,lens,x,y,t}=state
   if(!w||!h)return
   const strength=windowAt(p,.671,.737,.798,.858)
   if(!strength){if(active)base();active=false;return}
   active=true
   const swirl=ramp(p,.661,.754),zoom=ramp(p,.754,.835),scale=Math.pow(phone?3.8:3.29,zoom)
   const root=mix(lens.radius,min(h*.183,w*.207),swirl),R=root*scale
   const cx=mix(lens.cx,w*.5,swirl)-root*(scale-1)*.24+w*(x-.5)*.028
   const cy=mix(lens.cy,h*.523,swirl)-root*(scale-1)*.095+h*(y-.5)*.031
   const unfold=ramp(p,.805,.908)
   const {turn,tilt,span}=window.strands.optics(t,swirl,unfold,zoom,phone,x-.5,y-.5)
   const ct=cos(turn),st=sin(turn),a=mix(1,span,swirl),b=mix(1,span*tilt,swirl)
   const px=min(1.16,max(.75,m/720)),expand=1+.145*zoom*strength
   const ox=root*(.21*sin(t*.41+.2)+.39*(x-.5)+.23*zoom)*strength
   const oy=root*(.083*cos(t*.34)+.30*(y-.5)+.072*zoom)*strength
   const gate=windowAt(p,.674,.724,.819,.857)
   g.clearRect(0,0,w,h);g.save();g.lineCap='round'
   // Polar intersection with the upper or lower outer filament. Hide sky
   // just inside that envelope rather than cutting the projected wire with a ring.
   function image(star,d,X,Y,stretch,secondary){
     const dx=X*d,dy=Y*d,sx=cx+dx,sy=cy+dy
     if(sx<-10||sx>w+10||sy<-10||sy>h+10)return
     const u=X*ct+Y*st,v=Y*ct-X*st
     const radius=a*b/sqrt(u*u*b*b+v*v*a*a)
     const s=abs(v)*radius/b,edge=radius*.5+sqrt(.25*radius*radius+(v<0?2.243:1.253)*swirl*s*s*s)
     const gap=d/R-edge
     const clear=mix(1,ramp(gap,-.095,.21),gate)
     if(clear<.002)return
     const mag=1+stretch*stretch*.68
     const fade=1-strength*.67*(1-ramp(min(sy,h-sy)/h,.06,.179))
     const opacity=clear*fade*star.alpha*mag*(secondary?.43*stretch:1)
     if(opacity<.008)return
     const width=star.size*mix(1,.96*px,strength)
     // Mild tangential magnification. Taper to points for distant sources.
     const length=min(.085*R,root*(.038+.162*star.z)*stretch**3.2)*strength
     const arc=length/max(1,d)
     g.globalAlpha=clamp(opacity)
     g.beginPath()
     if(length<=.26*width){
       g.fillStyle=star.ink;g.arc(sx,sy,width,0,tau);g.fill()
     }else{
       const angle=atan2(Y,X)
       g.lineWidth=width*(2-.86*ramp(length/width,0,3))
       g.strokeStyle=star.ink;g.arc(cx,cy,d,angle-arc,angle+arc);g.stroke()
     }
   }
   for(const star of points){
     if(!star.alpha)continue
     const u=(star.u*w-cx)*expand+ox,v=(star.v*h-cy)*expand+oy
     const D=sqrt(u*u+v*v+1e-8),E=star.depth*R*strength
     const outer=.5*(sqrt(D*D+4*E*E)+D),inner=outer-D
     const stretch=E/(D+E+.01),X=u/D,Y=v/D
     image(star,outer,X,Y,stretch,false)
     if(inner>R*.98)image(star,inner,-X,-Y,stretch,true)
   }
   // A few distant pinpoints at the outer caustic. For these nearly
   // aligned sources, measure the image offset in the local normal frame.
   const trans=windowAt(p,.698,.747,.781,.82)
   if(trans>0){
     const du=.37*sin(.61*t-1.1)+.18*(x-.5)+.086*zoom
     const dv=.287+.036*cos(.38*t)+.068*(y-.5)
     const gain=trans*(1-.51*zoom)*(phone?1.42:1.24)
     for(const source of farSky){
        const xS=du+source.dx,yS=dv+source.dy
        const k=sqrt(xS*xS+yS*yS)
        const a0=atan2(-yS,xS)
        const half=source.width/(k+.15)
        const tint=source.warm?'#ffd8b8':'#d7e0e7'
        for(let side=0;side<2;side++){
          const dir=a0+side*PI
          const energy=gain*(side?.61:.91)*source.brightness/(1+1.45*k*k)
          if(energy<.035)continue
          const depth=source.depth*(side?.72:.96)+.048*k
          const point=angle=>{
             const u=cos(angle),v=sin(angle)
             const rad=a*b/sqrt(u*u*b*b+v*v*a*a)
             const s=abs(v)*rad/b,edge=rad*.5+sqrt(.25*rad*rad+(v<0?2.243:1.253)*swirl*s*s*s)
             const d=R*(edge+depth)
             return [cx+d*(ct*u-st*v),cy+d*(st*u+ct*v)]
          }
          const [sx,sy]=point(dir),[ex,ey]=point(dir-half),[fx,fy]=point(dir+half)
          const len=Math.hypot(fx-ex,fy-ey)
          const fade=(1-ramp(len/R,.16,.42))*ramp(min(sy,h-sy)/h,.08,.23)
          if(fade<=0||len<.1)continue
          const shade=g.createLinearGradient(ex,ey,fx,fy)
          shade.addColorStop(0,tint+'00');shade.addColorStop(.53,tint);shade.addColorStop(1,tint+'00')
          g.lineWidth=source.weight*px;g.globalAlpha=clamp(energy*fade);g.strokeStyle=shade
          g.beginPath();g.moveTo(ex,ey);g.quadraticCurveTo(2*sx-.5*(ex+fx),2*sy-.5*(ey+fy),fx,fy);g.stroke()
        }
     }
   }
   g.restore()
 }
 return resize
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
