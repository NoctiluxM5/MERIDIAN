'use strict';
const hzPaint=(()=>{
 const smooth=(x,a,b,c,d)=>smo(x,a,b)*(1-smo(x,c,d));
 const pair=(u,v,progress)=>[mix(u[0],v[0],progress),mix(u[1],v[1],progress)];
 function V(f,t,L){return (a,b,r=.0)=>smooth(t,a,b,L-b+r,L-a+r)}
 function top(f,z,p,name,right='',shade=INK){
  if(p===0)return;
  rect(260,16,665,73,BG);
  const word=StudioParts.word;
  word(z.deep?'DEEP SPACE':'PLANETARY',name,277,69,p,'left',SIGNAL,SIGNAL,23.3,2.34,303,40);
  if(right)word(f.l.status,right,910,69,p,'right',INK,shade,min(25,336*25/max(1,metricWidth(right,25,2.5,'B',600))),2.5,345,44);
  else label(f.l.status,910,69,INK,'right',25,2.5);
 }
 function slide(str,x,y,size,track,weight,col,k,align='left',w=940,how=1){
   if(k<=.00001)return;
   let left=x-(align==='right'?w:align==='center'?w/2:0);
   clip(left-6,y-size*.96,w+12,size*1.12,()=>isolate(soft(k,.01,.76),()=>{
     type(str,x,y+size*.99*(1-k)*how,size,col,align,track,weight,'B',w)
   }));
 }
 function dashed(x0,y0,x1,y1,pieces,width,ink,gap=.6){
  for(let i=0;i<pieces;i++){const u=i/pieces,v=(i+1-gap)/pieces;ln(mix(x0,x1,u),mix(y0,y1,u),mix(x0,x1,v),mix(y0,y1,v),ink,width)}
 }
 function speed(f,flip,x,y,h,u=29,sep=13){
   const v=f.l.value;
   h=min(h,11800/numw(v,100,9));
   if(v==='--'){type('—',mix(44,x,flip),mix(270,y+h,flip),mix(101,h,flip),MID);return}
   const n=nums(v,mix(44,x,flip),mix(154,y,flip),mix(155,h,flip),INK,'left',mix(8.65,10.4,flip),mix(9.5,9,flip));
   type('m/s',mix(44,x,flip)+n+mix(22,sep,flip),mix(308,y+h-1,flip),mix(49,u,flip),METAL,'left',-.7,500,'B');
 }
 function pullBoost(f,z,p){
  if(p>=1)return;
  const k=soft(p,0,1);
  const {t}=z;
  clip(25,340,503,99,()=>isolate(1-k,()=>{ctx.translate(0,58*k);FlightUI.normalSpeed(f,z)}));
 }
 function path(points,ink,width=1.5){
    ctx.lineWidth=width;ctx.strokeStyle=ink;ctx.lineJoin='round';ctx.lineCap='butt';ctx.beginPath();
    for(let pt of points)ctx.lineTo(...pt);ctx.stroke()
 }
 function circle(x,y,r,rx,ry,first,last,ink,thick=1.5){
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,r,first,last);ctx.strokeStyle=ink;ctx.lineWidth=thick;ctx.stroke()
 }
 function dashesOn(p,track,step=.01,fill=.4,ink=MID,width=1.2){
   for(let i=0;i<p;i+=step) ln(...track(i),...track(min(p,i+step*fill)),ink,width);
 }
 return {smooth,pair,V,top,slide,dashed,speed,pullBoost,path,circle,dashesOn};
})();
