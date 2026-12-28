import {approach,countdown} from './flightpath.js?v=b1c3126864'
import {clamp,mix,ramp,windowAt} from './motion.js'
import {rimPhase,rimTransfer} from './ignition.js'
const sample=seed=>{const x=Math.sin(seed*74.4317+119.09)*71317.3711;return x-Math.floor(x)}
const tau=Math.PI*2
// Use one sky throughout. Only during the fly-by do we re-project individual
// sources. The disk still belongs to the 96 instrument filaments above it.
export function stars(c){
 const g=c.getContext('2d')
 const {cos,sin,exp,atan2,atan,sqrt,min,max,PI}=Math
 let w,h,m,active=false,ready=false
 const points=Array.from({length:900},(_,i)=>[sample(.9+i),sample(i*7+81),sample(457+i)**3,sample(i+.3)])
 const white='#e9f1ff',pearl='#ffe2c9'
 // Positions, brightness and depth of the distant cluster never change.
 const cluster=Array.from({length:315},(_,i)=>{
   const q=sample(9.1+i),z=sample(54.2+i),k=sample(22.13+i)
   return {x:(q-.5)*2.43,y:.184*(k-.5),phase:6*q,depth:1.74+.198*(sample(i*.33)-.5),
     luma:.09+.64*z**3,gain:sin(PI*q)**2,size:.51+.97*z*z,ink:k>.88?pearl:white,arc:.014+.038*z}
 })
 const base=()=>{
   g.clearRect(0,0,w,h)
   for(const [u,v,z,a] of points){
     g.fillStyle=a>.85?pearl:white;g.globalAlpha=(.09+.61*z)*clamp((.82-v)/.22)
     g.beginPath();g.arc(u*w,v*h,.28+.77*z,0,tau);g.fill()
   }
 }
 const resize=(W,H)=>{
   w=W;h=H;m=min(w,h)
   const k=min(devicePixelRatio,2,sqrt(2100000/(w*h)))
   c.width=w*k;c.height=h*k;g.setTransform(k,0,0,k,0,0)
   base();active=false;ready=true
 }
 const hermite=u=>{u=clamp(u);return u*u*(3-2*u)}
 resize.paint=state=>{
   const {t,phone,x,y,p,lens}=state
   if(!ready)return
   const strength=windowAt(p,.671,.737,.797,.858)
   if(!strength){if(active)base();active=false;return}
   active=true
   const swirl=ramp(p,.661,.754),zoom=ramp(p,.754,.835),scale=Math.pow(phone?3.8:3.29,zoom)
   const root=mix(lens.radius,min(h*.183,w*.207),swirl),R=root*scale
   const cx=mix(lens.cx,w*.5,swirl)-root*(scale-1)*.24+w*(x-.5)*.028
   const cy=mix(lens.cy,h*.523,swirl)-root*(scale-1)*.095+h*(y-.5)*.031
   const sweep=windowAt(p,.683,.741,.803,.854)
   const ray=R*strength,zoomSky=1+.31*zoom*strength
   const distScale=m/720,px=min(1.24,max(.75,distScale))
   const ox=root*(.45*sin(t*.61+.2)+.76*(x-.5)+.42*zoom)*strength
   const oy=root*(.16*cos(t*.46)+.54*(y-.5)+.17*zoom)*strength
   g.clearRect(0,0,w,h);g.save();g.lineCap='round'
   // A finite angular source forms a pair of tangential images outside
   // the shadow. Solve r^2 - beta*r - E^2 = 0 in screen coordinates.
   const lit=(r,theta,half,alpha,width,ink,accent)=>{
      if(alpha<=.008||r<.2)return
      const a=cx+r*cos(theta),b=cy+r*sin(theta)
      const pad=width*2+half*r
      if(a<-pad||a>w+pad||b<-pad||b>h+pad)return
      const opacity=alpha*(1-.76*hermite((.18-min(b,h-b)/h)/.105)*strength)
      if(half*r<width*.33){
         g.fillStyle=ink;g.globalAlpha=clamp(opacity);g.beginPath();g.arc(a,b,width*.5,0,tau);g.fill();return
      }
      g.beginPath();g.arc(cx,cy,r,theta-half,theta+half)
      if(accent){
        const gradient=g.createLinearGradient(cx+r*cos(theta-half),cy+r*sin(theta-half),cx+r*cos(theta+half),cy+r*sin(theta+half))
        gradient.addColorStop(0,ink+'00');gradient.addColorStop(.29,ink+'98');gradient.addColorStop(.48,ink);gradient.addColorStop(.54,'#ffffff');gradient.addColorStop(.73,ink+'a6');gradient.addColorStop(1,ink+'00')
        g.strokeStyle=gradient;g.globalAlpha=.11*clamp(opacity);g.lineWidth=width*3.8;g.stroke()
        g.globalAlpha=.23*clamp(opacity);g.lineWidth=width*1.9;g.stroke()
      }else g.strokeStyle=ink
      g.globalAlpha=clamp(opacity);g.lineWidth=width;g.stroke()
   }
   const pair=(u,v,depth,luma,size,ink,arc,accent=false)=>{
      const d=sqrt(u*u+v*v+.000001),E=depth*ray
      const outer=.5*(sqrt(d*d+4*E*E)+d),inner=outer-d
      const theta=atan2(v,u),stretch=E/(d+E+.01)
      const shadow=R*.997*strength
      const span=min(1.1,atan(arc*strength/(d+.012*R))*stretch**(accent?1.34:3.65))
      const regular=mix(1,hermite(d/(root*.066)),strength)
      luma*=regular
      const mag=1+stretch*stretch*1.46
      const pen=size*(1+stretch*.13)
      if(outer>=shadow-1)lit(outer,theta,span,luma*mag*hermite((outer-shadow)/max(1,R*.08)),pen,ink,accent)
      if(inner>shadow)lit(inner,theta+PI,span,luma*mag*.88*hermite((inner-shadow)/(R*.16))*stretch,pen*.91,ink,accent)
   }
   for(let i=0;i<points.length;i++){
     const [u,v,z,a]=points[i]
     const dx=(u*w-cx)*zoomSky+ox,dy=(v*h-cy)*zoomSky+oy
     const edge=clamp((.82-v)/.22)
     const fade=hermite(min(u,v,1-v,1-u)*12)
     const alpha=(.09+.61*z)*edge*mix(1,.79+.44*fade,strength)
     const size=(.56+1.54*z)*mix(1,px,strength)
     pair(dx,dy,1.31+.57*a,alpha,size,a>.85?pearl:white,(.018+.106*z)*root)
   }
   // Extended sources behind the disk trace the same projection as the
   // pinpoints. Different source depths keep their two images paired.
   if(sweep>0){
     const turn=t*.46+2.09
     const arcSource=(u,v,depth,width,power,ink,angle,seed)=>{
       for(let j=-3;j<=3;j++){
         const n=j/3,amp=exp(-n*n*2.7)
         pair((u+n*.011)*root,(v+n*.006)*root,depth+n*.036,power*sweep*amp,px*width*(j?.61:1),ink,root*angle*(1-.3*n+.04*sin(j*9.3+seed)),true)
       }
     }
     arcSource(.33*sin(turn)+.30*(x-.5),-.145+.038*cos(turn*1.38)+.111*(y-.5),1.73,1.74,.99,'#dceaff',.156,9)
     arcSource(-.55+.26*cos(turn*.7),.265*sin(turn*1.21)+.16-.45*(y-.5),1.89,1.44,.8,'#ffcd96',.124,3)
     arcSource(.39*cos(turn*1.28)+.15,.33+.18*sin(turn)+.17*(x-.5),1.49,1.13,.91,'#e9f1ff',.092,4)
     // Resolve a narrow cluster into a bent upper image and a smaller
     // inverted counterpart. Its sources share the camera, not a screen-space path.
     const drift=.54*sin(t*.44)+.45*(x-.5)-.22*zoom
     const axis=-.208+.09*(y-.5),ct=cos(axis),st=sin(axis)
     for(const star of cluster){
       const u=star.x+drift
       const v=-.36-.15*(y-.5)+.113*sin(star.phase+t*.25)+star.y
       pair((ct*u-st*v)*root,(st*u+ct*v)*root,star.depth,sweep*star.luma*star.gain,px*star.size,star.ink,root*star.arc)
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
