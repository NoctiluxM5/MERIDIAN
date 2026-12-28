// One analytic arc under the heading and the velocity trace. The 51 samples
// leave this same curve as the camera starts moving into the flight display.
import {ramp} from './motion.js'
export function horizon(u,h,phone){
 const q=u-(phone?.68:.78)
 return h*((phone?.8:.766)+(phone?.092:.167)*q*q)
}
export function createLimb(canvas){
 const ctx=canvas.getContext('2d')
 let last=''
 function draw(w,h,phone,k){
   canvas.width=Math.round(w*k);canvas.height=Math.round(h*k)
   ctx.setTransform(k,0,0,k,0,0)
   const at=phone?.32:.256
   const y=u=>horizon(u,h,phone)
   const sx=w*at,sy=y(at)
   const slope=(y(at+.001)-y(at-.001))/(w*.002)
   const arc=new Path2D()
   for(let i=0;i<=192;i++)arc.lineTo(i*w/192,y(i/192))
   const atmosphere=new Path2D(arc)
   atmosphere.lineTo(w,0);atmosphere.lineTo(0,0);atmosphere.closePath()
   // The atmosphere is cropped at the mathematical limb, without a texture.
   ctx.save();ctx.clip(atmosphere)
   ctx.translate(sx,sy);ctx.rotate(Math.atan(slope))
   const glow=(rx,ry,stops)=>{
     ctx.save();ctx.scale(rx,ry)
     const g=ctx.createRadialGradient(0,0,0,0,0,1)
     for(const [u,c] of stops)g.addColorStop(u,c)
     ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
   }
   const r=Math.min(w*.35,h*.75)
   glow(1.9*r,.55*r,[[0,'#b3481ea8'],[.28,'#9f371841'],[.68,'#6f271410'],[1,'#77261800']])
   glow(r,.21*r,[[0,'#ffad54'],[.12,'#ff682fc9'],[.32,'#ff4e1b46'],[.65,'#f84e1518'],[1,'#e63b1400']])
   glow(r*.49,r*.065,[[0,'#fffcda'],[.12,'#ffc979'],[.40,'#fa67295b'],[1,'#ff612d00']])
   glow(r*.115,r*.115,[[0,'#ffffff'],[.17,'#ffebbc'],[.5,'#ffac4e5c'],[1,'#ff743c00']])
   ctx.restore()
   ctx.save()
   const tint=ctx.createLinearGradient(0,0,w,0)
   for(const [u,c] of [[0,'#ff582222'],[at*.6,'#ff662aaa'],[at-.026,'#ffad5a'],[at,'#fffbd9'],[at+.035,'#ffb570'],[.52,'#ff6534ab'],[.86,'#ff784738'],[1,'#ff87571c']])tint.addColorStop(u,c)
   ctx.lineWidth=Math.max(1,Math.min(2,h/735));ctx.strokeStyle=tint;ctx.stroke(arc)
   ctx.restore()
 }
 return ({w,h,p,phone})=>{
   const visible=1-ramp(p,.006,.094)
   if(!visible){canvas.hidden=true;return}
   canvas.hidden=false
   const k=Math.min(devicePixelRatio,2,Math.sqrt(2300000/(w*h)))
   const key=[w,h,phone,k].join('/')
   if(last!==key){draw(w,h,phone,k);last=key}
   canvas.style.opacity=visible
 }
}
