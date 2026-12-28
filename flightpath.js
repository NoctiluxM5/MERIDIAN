// One reversible timeline for the wheel, touch, chapter jumps and playback.
import {clamp,mix} from './motion.js'
export const stops=[0,.182,.528,.834,1]
export const position=p=>p<.347?p*.485/.347:.485+(p-.347)*.515/.653
export const timeline=p=>p<.485?p*.347/.485:.347+(p-.485)*.653/.515

// A monotone cubic travel curve. The slope is shared on both sides of each
// beat so the viewpoint coasts through the hand-offs between renderers.
const beats=[
 [0,0],[1.35,.016],[3.8,.085],[7.1,.179],[8.5,.212],[10.8,.307],
 [12.4,.388],[16.4,.541],[18.6,.606],[23.1,.656],[24,.664],
 [25.2,.7],[27.3,.763],[29.8,.83],[31.2,.849],[33.3,.915],[35.5,1]
]
const rates=beats.slice(1).map(([s,v],i)=>(v-beats[i][1])/(s-beats[i][0]))
const slopes=beats.map((_,i)=>i===0||i===rates.length?0:2/(1/rates[i]+1/rates[i-1]))
export const length=beats.at(-1)[0]
export function tourAt(seconds){
 if(seconds<=0)return 0
 if(seconds>=length)return 1
 const j=beats.findIndex(b=>seconds<b[0]),i=j-1
 const [start,a]=beats[i],[end,b]=beats[j]
 const span=end-start,u=(seconds-start)/span
 return mix(a,b,u*u*(3-2*u))+span*u*(1-u)*((1-u)*slopes[i]-u*slopes[j])
}
export function timeAt(p){
 if(p<=0)return 0
 if(p>=1)return length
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
export const sweep=(p,dx)=>clamp(p-.253*dx/1.8,.753,.917)
