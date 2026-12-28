// MERIDIAN · seconds from a monotonic clock, e.g. performance.now() / 1000.
export const palette=Object.freeze({surface:'#090B0D',primary:'#F5F4EF',secondary:'#BAC1C4',
  muted:'#A0A8AE',rule:'#34393D',signal:'#FF612D',failure:'#FF533B'});
export const clamp=(a,lo=0,hi=1)=>Math.min(hi,Math.max(lo,a));
export const mix=(a,b,u)=>a+(b-a)*u;
export function smooth(u){u=clamp(u);return u*u*u*(10+u*(6*u-15))}
export const ramp=(time,start,end)=>end<=start?+(time>=end):smooth((time-start)/(end-start));
export const windowAt=(time,a,b,c,d)=>ramp(time,a,b)*(1-ramp(time,c,d));
// Reverse an animation from its displayed value. Do not restart on repeated samples.
export class Track {
  constructor(value=0){this.start=0;this.end=0;this.origin=value;this.target=value}
  read(t){return mix(this.origin,this.target,ramp(t,this.start,this.end))}
  to(t,value,seconds=.32,reduced=false){
    if(this.target===value&&!reduced)return;
    this.origin=this.read(t);this.start=t;this.target=value;
    this.end=t+(reduced?0:Math.max(0,seconds));
  }
}
// Keep the signal field mounted while active. Apply brightness only to its fill.
export function light(t,entered,period=.81,reduced=false,floor=.68){
  if(reduced||t<=entered||period<=0)return 1;
  const p=((t-entered)/period)%1;
  return 1-(1-clamp(floor))*windowAt(p,.235,.45,.735,.985);
}
// Origin at twelve o'clock. Retain index i to morph from curve to row.
export function tick(i,n,cx,cy,r,heading,progress,left,right,y){
  const a=2*Math.PI*i/n-heading*Math.PI/180;
  return [mix(cx+r*Math.sin(a),mix(left,right,i/Math.max(1,n-1)),progress),
          mix(cy-r*Math.cos(a),y,progress)];
}
