// Preserve the opening and the previous quantum countdown distance.
// Lengths are viewport heights. Cut the countdown alone by exactly one third.
import {clamp,mix,ramp} from './motion.js'
export const stops=[0,.182,.528,.764,.918,1.109,1.257,1.411,1.734,1.9]
const before=p=>8.9*(p<.347?p*.485/.347:.485+(p-.347)*.515/.653)
const atQT=before(.388), atExit=atQT+(before(.656)-atQT)*2/3
// Give the fully formed lens a little more room. Both directions use the
// same smooth curve, with no timer, scroll lock or duplicate frames.
const lensIn=.754,lensOut=.779,lensTravel=.12,lensSeconds=.8
const stride=5.56/.914
const distance=p=>atExit+stride*(p-.656)+lensTravel*ramp(p,lensIn,lensOut)
const atRing=distance(1.57)
export const screens=atRing+8.9-before(.670)
export const position=p=>(p<=.388?before(p):p<=.656?atQT+(before(p)-atQT)*2/3:p<=1.57?distance(p):atRing+before(p-.9)-before(.670))/screens
export function timeline(t){
 const q=t*screens
 const original=distance=>distance<8.9*.485?distance*.347/(8.9*.485):.347+(distance/8.9-.485)*.653/.515
 if(q<=atQT)return original(q)
 if(q<=atExit)return original(atQT+(q-atQT)*1.5)
 if(q<=distance(lensIn))return .656+(q-atExit)/stride
 if(q<distance(lensOut)){
   // Only invert the extra travel within the short interval it occupies.
   let lo=lensIn,hi=lensOut
   for(let i=0;i<24;i++){
     const mid=(lo+hi)*.5
     if(distance(mid)<q)lo=mid
     else hi=mid
   }
   return (lo+hi)*.5
 }
 if(q<=atRing)return .656+(q-atExit-lensTravel)/stride
 return .9+original(before(.670)+q-atRing)
}
const beats=[
 [0,0],[1.35,.016],[3.8,.085],[7.1,.179],[8.5,.212],[10.8,.307],
 [12.4,.388],[15.06666667,.541],[16.533333,.606],[19.53333333,.656],
 [20.1,.665],[21.43,.712],[22.82,.756],[23.84,.779],[26.27,.891],
 [27.92,.937],[29.96,1.017],[31.82,1.089],[33.3,1.132],[34.69,1.184],
 [36.24,1.239],[37.72,1.278],[39.14,1.329],[40.75,1.385],[42.38,1.432],
 [43.94,1.493],[46.16,1.572],[47.05,1.600],[49.15,1.663],
 [51.65,1.730],[53.05,1.749],[55.15,1.815],[57.35,1.900]
]
const rates=beats.slice(1).map(([s,v],i)=>(v-beats[i][1])/(s-beats[i][0]))
const slopes=beats.map((_,i)=>i===0||i===rates.length?0:2/(1/rates[i]+1/rates[i-1]))
export const length=beats.at(-1)[0]+lensSeconds
export function tourAt(seconds){
 if(seconds<=0)return 0
 if(seconds>=length)return 1.9
 // Ease just the camera through the shoulder of the zoom. The stellar
 // field uses real elapsed time. Resume the previous speed before unfolding.
 seconds-=lensSeconds*ramp(seconds,22.74,23.84+lensSeconds)
 const j=beats.findIndex(b=>seconds<b[0]),i=j-1
 const [start,a]=beats[i],[end,b]=beats[j]
 const span=end-start,u=(seconds-start)/span
 return mix(a,b,u*u*(3-2*u))+span*u*(1-u)*((1-u)*slopes[i]-u*slopes[j])
}
export function timeAt(p){
 if(p<=0)return 0
 if(p>=1.9)return length
 let a=0,b=length
 for(let i=0;i<23;i++){
   const t=(a+b)*.5
   if(tourAt(t)<p)a=t
   else b=t
 }
 return (a+b)*.5
}
export function approach(p){
 const traveled=clamp((p-.388)/.268)
 return {traveled,eta:24*(1-traveled)}
}
// Stop on a legible value, including when a visitor parks a scroll at a
// digit change. The direction is inferred from the numbers, not the clock.
export function countdown(eta,prior){
 const value=Math.ceil(eta)
 if(value===prior)return null
 return {from:Math.abs(value-prior)===1?prior:value,to:value}
}
export const sweep=(p,dx)=>clamp(p-.253*dx/1.8,1.653,1.817)
