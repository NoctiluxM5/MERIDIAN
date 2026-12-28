// The last 96 quantum ticks, projected light, load samples and compass all
// use the same optical axis. Pose is a pure function of scroll and time.
import {clamp,mix,ramp,windowAt} from './motion.js'
const {min,max,abs,round,sin,cos}=Math
const ink='#f5f4ef',tint='#bac1c4',signal='#ff612d'
function opacity(c,k,fn){if(k<.0001)return;c.save();c.globalAlpha*=clamp(k);fn();c.restore()}
function words(c,s,x,y,px,color,align='left',track=.115){
 c.save();c.font='600 '+px+'px B, sans-serif';c.textAlign=align;c.textBaseline='middle';c.letterSpacing=px*track+'px'
 c.fillStyle=color;c.fillText(s,x,y);c.restore()
}
function title(c,s,x,y,span,ph){
 const z=span/MeridianDemo.measure(s+'.',1,20)
 const l=ph?x-span*.5:x
 MeridianDemo.display(c,s,l,y+z*.5,z,span+.01,ink,'left',20,9.3)
 const r=l+MeridianDemo.measure(s,z,20)+z*.20
 MeridianDemo.display(c,'.',r,y+z*.5,z,span,signal,'left',20,9.7)
 return z
}
// Snapshot the actual compass before entering the component renderer.
function releaseStack(c,state,x,y,size,t,load){
 const k=clamp((state.p-1.432)/.144)
 let optics
 MeridianDemo.draw(c,{time:t,parts:({heading,strokeAt})=>{
   optics={heading,ticks:Array.from({length:96},(_,i)=>strokeAt(i))}
 }})
 Cores.disperse(c,state,x,y,size,t,load,k,optics)
}
const modes=['cpu','gpu','ram']
function metric(c,x,y,n,u,v,tone,scale){
 const s=String(n),wide=s.length>3
 const font=scale*(wide?.79:1)
 const unitSize=scale*.41
 const numwidth=font*(s.includes('.')?2.42:1.42)
 const unitWidth=unitSize*(u==='GB'?1.41:.96)
 const left=x-(numwidth+unitWidth+scale*.15)*.5
 words(c,v,x,y-scale*1.11,clamp(scale*.357,10,18),tone?signal:tint,'center')
 MeridianDemo.draw(c,{parts:({nums})=>{
  const span=nums(s,left,y-font*.5,font,tone?signal:ink,'left',8.7,10)
  words(c,u,left+span+scale*.14,y+font*.5-unitSize*.38,unitSize,tone?signal:tint,'left',.025)
 }})
}
// C opens its lower terminal into G. The three original outlines then
// carry their stems and shoulders into RAM without a masked text cut.
function legend(c,left,y,width,i,u){
 const prop=i?1:u,t=i?u:0
 const a=mix(mix(92,99,prop),86,t),b=mix(85,106,t),d=mix(91,109,t)
 const H=width*100/(a+b+d+68)
 if(!u||u===1){
   const word=['CPU','GPU','RAM'][i+(u===1?1:0)]
   MeridianDemo.display(c,word,left,y+H*.5,H,width,ink,'left',20,9.3)
 }else{
   c.save();c.translate(left,y-H*.5);c.scale(H*.01,H*.01)
   c.strokeStyle=ink;c.lineWidth=9.3;c.lineCap='butt';c.lineJoin='miter'
   const draw=s=>c.stroke(new Path2D(s))
   if(i===0){
     const v=ramp(u,0,.6),w=ramp(u,.14,.99)
     draw('M92 18A51 51 0 1 0 '+(92+7*v)+' '+(82-13*v)+'v'+(-18*min(1,w*3.45))+'h'+(-44*max(0,(w-.29)/.71)))
     c.translate(a+20,0)
     draw('M2 102V2H52C72 2 85 12 85 30S72 58 52 58H2M105 0V58C105 114 192 114 192 58V-1')
   }else{
     const curve=(A,B)=>A.map((n,j)=>mix(n,B[j],t)).join(' ')
     const ring=[82.332,5.681,67.54,-1.513,51.881,-1.513,23.714,-1.513,.881,21.321,.881,49.487,.881,59.165,3.634,68.643,8.82,76.814,18.175,91.556,34.421,100.487,51.881,100.487,72.51,100.487,91.107,88.06,99,69]
     const stem=[85,12,72,2,52,2,37,2,19,2,2,2,2,22,2,38,2,58,20,58,37,58,52,58,72,58,85,48,85,30]
     draw('M'+curve([92,18],[85,30])+'C'+curve(ring,stem))
     const pull=1-ramp(t,0,.52),leg=ramp(t,.26,1)
     if(pull>.0001)draw('M'+curve([99,69],[85,30])+'v'+(-18*min(1,pull*3))+'h'+(-44*max(0,(pull-.333)/.667)))
     if(leg>.0001)draw('M'+curve([8.82,76.814],[2,58])+'v'+(44*leg)+'M'+curve([51.88,100.487],[48,58])+'l'+(35*leg)+' '+(43*leg))
     c.translate(a+20,0)
     draw('M'+curve([2,102],[0,102])+'L'+curve([2,2,52,2],[52,1,54,1])+'C'+curve([72,2,85,12,85,30,85,48,72,58,52,58],[65,22,78,45,89,67,94,77,100,90,106,102]))
     draw('M'+curve([2,58],[19,67])+'L'+curve([52,58],[87,67]))
     c.translate(b+20,0)
     // The two halves of the U bow independently. Their shared centre
     // rises, while both ends grow into the upright legs of the M.
     draw('M2 '+(-t)+'V'+(58+43*t)+'M'+mix(89,107,t)+' '+(-1-t)+'V'+(58+43*t))
     draw('M'+curve([2,58],[2,0])+'C'+curve([2,86,23.75,100,45.5,100,67.25,100,89,86,89,58],[19,23,37,45,54.5,67,72,45,90,22,107,0]))
   }
   c.restore()
 }
 MeridianDemo.display(c,'.',left+width-H*.08,y+H*.5,H,width,signal,'left',20,9.7)
 return H
}
function info(c,meter,state,levels,mode){
 const {w,h,phone:ph,p}=state
 const z=ramp(p,.949,1.020),drop=ramp(p,1.005,1.051)
 const pad=.075*w,m=min(w,h),W=ph?min(w*.87,h*.662):mix(w*.437,w*.326,z)
 const step=W/3
 const left=ph?(w-W)*.5:mix(w*.925-W,pad-.021*w,z)
 const y=h*(ph?.314:mix(.242,.615,drop)),x=ph?w*.5:pad
 const ty=h*(ph?.177:mix(.226,.391,drop))
 const data=[round(levels[0]*100),round(levels[1]*100),(levels[2]*32).toFixed(1)]
 const sz=min(step*.224,h*(ph?.036:.058))
 const cap=ph?min(w*.636,h*.383):min(w*.274,h*.51)
 const selected=p<1.023?-1:mode
 const choices=['CPU','GPU','RAM'],sub=['CENTRAL PROCESSING UNIT','GRAPHICS PROCESSING UNIT','SYSTEM MEMORY']
 const screen=windowAt(p,.870,.903,1.439,1.508)
 const tick=windowAt(p,.94,1.06,1.438,1.514)
 const large=1-ramp(p,ph?.966:.935,ph?1.011:.974)
 const label=ph?'center':'left',gap=clamp(m*.031,15,37),tagSize=clamp(min(w*.0115,h*.019),ph?10:9,21)
 opacity(c,screen*large,()=>{
   const top=ty-(1-large)*.02*h
   const H=title(c,'SYSTEM',x,top,cap,ph)
   words(c,'PERFORMANCE MONITOR',x,top+.5*H+gap,tagSize,tint,label,.126)
 })
 const small=ramp(p,ph?1.008:1.035,ph?1.048:1.072)
 opacity(c,screen*small,()=>{
   const width=min(cap*(ph?.55:.69),h*.335),top=ty+(1-small)*.02*h
   const i=p<1.248?0:1,mid=i?1.329:1.184
   const travel=ramp(p,mid-.018,mid+.018)
   const H=legend(c,ph?x-width*.5:x,top,width,i,travel)
   const tag=travel<.5?i:i+1
   opacity(c,ramp(abs(travel-.5),0,.46),()=>{
     words(c,sub[tag],x,top+.5*H+gap+(tag===i?-travel:1-travel)*tagSize*.55,tagSize,tint,label,.126)
   })
 })
 const usable=screen>.6
 meter.hidden=!usable
 const size=sz*(ph?1:.97)
 for(let i=0;i<3;i++){
  let X=left+(i+.5)*step
  opacity(c,screen,()=>metric(c,X,y,data[i],i===2?'GB':'%',choices[i],selected===i&&tick>.35,size))
  const b=meter.children[i]
  if(usable){
   b.style.width=step+'px';b.style.height=max(43,sz*2.52)+'px'
   b.style.left=(X-step/2)+'px';b.style.top=(y-sz*1.6)+'px'
   b.setAttribute('aria-pressed',String(selected===i))
   b.title='Explore '+choices[i]
  }
 }
}
export function systemPass(canvas,meter){
 const c=canvas.getContext('2d')
 return state=>{
   let {w,h,p,phone:ph,t,lens,x,y,quiet}=state
   if(p<.661||p>1.606){canvas.hidden=meter.hidden=true;return}
   canvas.hidden=false
   const d=min(devicePixelRatio,2.4,Math.sqrt(4050000/(w*h)))
   if(canvas.width!==round(w*d)||canvas.height!==round(h*d)){canvas.width=round(w*d);canvas.height=round(h*d)}
   c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
   const swirl=ramp(p,.661,.754),zoom=ramp(p,.754,.835),unfold=ramp(p,.805,.908),collapse=ramp(p,.937,1.017)
   const r=mix(lens.radius,min(h*.183,w*.207),swirl)
   const X=mix(lens.cx,w*.5,swirl),Y=mix(lens.cy,h*.523,swirl)
   const mode=p<1.184?0:p<1.329?1:2
   const intro=ramp(p,.937,1.055),memory=ramp(p,1.276,1.388)
   const centerX=ph?w*.5:w*mix(.50,.697,intro)
   const centerY=ph?h*mix(.566,.604,intro):h*mix(.552,.49,intro)
   const size=ph?min(w*mix(.78,.692,memory),h*mix(.486,.403,memory)):min(w*.388,h*mix(.663,.583,memory))
   const demo=[.496+.127*sin(t*.82)+.048*cos(t*2.52),.694+.113*sin(t*1.02+1)+.039*cos(t*2.04),.522+.012*sin(t*.53)+.008*cos(t*1.5)]
   if(p<=1.017)opacity(c,ramp(p,.661,.681),()=>{
     window.strands(c,w,h,t,swirl,unfold,collapse,X,Y,r,{zoom,x,y,focus:state.focus,phone:ph,quiet,path:(u,v=0)=>Cores.point(centerX,centerY,size,t,u,v)})
   })
   // Keep the header and transport legible while the lens crosses their rails.
   if(p>.732&&p<.922){
     const mask=c.createLinearGradient(0,0,0,h)
     const z=windowAt(p,.732,.798,.879,.922)
     for(const [u,k] of [[0,.78],[.078,.84],[.122,.60],[.215,0],[.777,0],[.875,.56],[.928,.86],[1,.81]])
       mask.addColorStop(u,'rgba(0,0,0,'+(k*z)+')')
     c.save();c.globalCompositeOperation='destination-out';c.fillStyle=mask;c.fillRect(0,0,w,h);c.restore()
   }
   // The telemetry trace is only used on entry. RAM exits through the compass.
   // In between, mount points move continuously in 3D in either direction.
   if(collapse>.835&&p<1.432){
     const u=clamp((p-1.015)/.073)
     const growth=.82*u+.18*u*u*(3-2*u)
     opacity(c,ramp(collapse,.835,1),()=>{
       let leg=p<1.259?0:1
       const shift=(p-(leg?1.276:1.130))/.112
       if(shift>0&&shift<1)Cores.between(c,leg,centerX,centerY,size,t,demo,shift)
       else Cores.draw(c,modes[mode],centerX,centerY,size,t,demo[mode],growth)
     })
   }
   if(p>=1.432)opacity(c,1-ramp(p,1.595,1.603),()=>{
     releaseStack(c,state,centerX,centerY,size,t,demo[2])
   })
   if(p>.838&&p<1.515)info(c,meter,state,demo,mode)
   else meter.hidden=true
 }
}
