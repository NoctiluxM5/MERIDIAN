'use strict';
const HorizonStatus=(()=>{
const {V,smooth,slide,path}=hzPaint;
// The small UI and instrument share a single vector system. The emblem develops
// from fragments of a moving rule, then the mechanism seats in the closed pose.
function glyph(x,y,scale,e,T,p,source){
 if(p===0)return;
 const motor=smo(T,.77,1.49),engage=e.on?motor:1-motor,hit=bell(T-1.44,.114),resonance=bell(T-1.81,.146);
 const list=[];
 function section(P,col,w,o=1){
    list.push({P,col,w,o})
 }
 function stroke2(a,b,col,w,o){section([a,b],col,w,o)}
 const warm=color(SIGNAL,themeColor('#FFC68B','#CC5518'),hit*.83);
 const white=color(INK,themeColor('#FFFFFF','#161C23'),hit);
 if(!e.lock){
    const link=20+4*engage;
    // Nose and wing spars stay level while the outer ducts swivel.
    for(let s of [-1,1]){
       section([[s*11,-3],[s*20,-8],[s*30,-8]],METAL,3.5);
       section([[s*10,5],[s*22,4],[s*30,4]],themeColor('#7D878A','#747B83'),2.7);
    }
    section([[-14,1],[-7,-10],[7,-10],[14,1],[10,8],[-10,8],[-14,1]],white,3.4);
    stroke2([-5.2,-1.4],[5.2,-1.4],METAL,2.4);
    for(let side of [-1,1]){
       const a=side*(-1)*(1-engage)*PI*.47+side*.044*hit;
       const xx=side*38,yy=-3+hit*1.5;
       const at=(u,v)=>rotPt(xx,yy,u,v,a);
       section([at(-8,16),at(-10,-8),at(-6,-15),at(6,-15),at(10,-8),at(8,16),at(-8,16)],white,3.7);
       stroke2(at(-7,9),at(7,9),themeColor('#687278','#888F97'),2.4);
       stroke2(at(-8,17),at(8,17),warm,3.9);
       const plume=e.on?soft(T,1.17,1.46):1-soft(T,.63,.87);
       for(let j=-1;j<=1;j++){
          let ph=(T-1.3)*2.35+(j+1)*.12;
          let len=(j?11:19)+3.2*sin(T*13+j)+hit*5+resonance*7;
          const start=23+2.4*cos(ph*TAU);
          stroke2(at(j*5,start),at(j*4.4,start+len*plume),j?SIGNAL:color('#FFA375',INK,.48+.48*cos(T*7)),j?2.35:3.4,plume);
       }
    }
    // Two lift chevrons, one deliberate confirmation.
    const y=-21-6*engage-2*hit;
    for(let k=0;k<2;k++){
      const k0=e.on?cl((T-.89-k*.14)/.32):1-soft(T,.59,.88);
      const z=y-11*k-2.7*bell(T-1.53-.22*k,.17);
      section([[-11.5,z+7.4],[0,z-.6],[11.5,z+7.4]],k?warm:color('#A23F20',SIGNAL,hit),3.65,k0);
    }
 }else{
    // A shackle descends into the door after the leaves meet.
    const seat=e.on?smo(T,1.04,1.42):1-smo(T,.63,1.18);
    const l=1-seat;
    const roof=-16-13*l+1.75*hit;
    let shackle=[[-16,1],[-16,roof]];
    for(let i=1;i<=24;i++){
      const a=PI+PI*i/24;
      shackle.push([16*cos(a),roof+16*sin(a)])
    }
    shackle.push([16,-2-14*l]);
    section(shackle,white,4.9);
    const half=29+4*hit;
    const pitch=1.2*hit;
    section([[-half,-4+pitch],[-half,28+pitch],[-23,34+pitch],[23,34+pitch],[half,28+pitch],[half,-4+pitch],[-half,-4+pitch],[-half,+2+pitch]],white,4.35);
    const close=e.on?smo(T,.61,1.24):1-smo(T,1.03,1.42);
    for(let s of [-1,1]){
       let dx=s*(39+13*(1-close));
       section([[dx,28*close],[dx,-24*close],[dx-s*8*close,-32*close]],color(themeColor('#777F84','#7B828A'),warm,close),3.05,.75+.25*hit);
       stroke2([dx+s*6,14],[dx+s*6,-11],color(themeColor('#4E5558','#A4ABB3'),SIGNAL,.38+.34*hit),2.55);
    }
    let teeth=[];for(let j=0;j<=24;j++)teeth.push([4.25*cos(j*TAU/24),11+4.25*sin(j*TAU/24)]);
    section(teeth,warm,4.4,soft(T,1.04,1.41));
    stroke2([0,14],[0,24],warm,5.1,soft(T,1.18,1.51));
 }
 for(let [j,b] of list.entries()){
    const {P,w,col,o}=b;
    if(o<=0)continue;
    const n=list.length;
    const k=smo(p,.175*j/n,.82+.18*j/n);
    if(k===0)continue;
    const a=source?490+414*(j/n):x-114+228*(j/n),width=(source?414:228)/n;
    const base=source?465.72:y;
    const bend=(source?18:7)*sin(k*PI)*cos(j*.46);
    const points=P.map(([u,v],i)=>[mix(a+(i/(P.length-1))*width,x+u*scale,k),mix(base,y+v*scale,k)+bend]);
    isolate(o*soft(k,0,.23),()=>path(points,color(SIGNAL,col,soft(k,.2,1)),mix(1.48,w*scale,k)));
 }
 if(e.lock&&p>.99){
    const st=soft(T,1.07,1.42);isolate(st,()=>dot(x,y+11*scale,4.9*scale,warm));
 }
}
function caption(e,X,Y,px,w,k,center=false){
 const align=center?'center':'left';
 const track=px*.027;
 const width=metricWidth(e.state,px,track,'B',600)-track;
 let x=center?X-width/2:X;
 for(let j=0;j<e.state.length;j++){
    const u=.26*j/(e.state.length-1),f=soft(k,u,.74+u);
    const s=e.state[j],adv=metricWidth(s,px,0,'B',600);
    slide(s,x,Y,px,0,600,INK,f,'left',adv+6);
    x+=adv+track
 }
}
function compact(f,z,e,T,span,grid){
 const q=V(f,T,span),p=q(0,.92,.13);
 if(!p)return;
 rect(481,478,468,135,BG);
 // Roll the two starboard stations out of view. Leave altitude and shield live.
 if(!grid)for(let j=2;j<4;j++){
    const d=.063*(j-2),r=q(d,d+.43,.03),x=j===2?481:698;
    clip(x,483,j===2?217:236,119,()=>isolate(1-r,()=>{
       ctx.translate(0,102*r);
       footSlot(f.l,j,z.t,0);
    }));
 }
 const ext=q(.02,.51,.0),lift=q(.21,.91,.07);
 const wave=bell(T-1.41,.29);
 const end=496+414*ext;
 if(ext>0){
    ln(496,465.74,end,465.74,color(themeColor('#583024','#E8C0AD'),SIGNAL,.36+.48*wave),1.75);
    const lead=bell(T-.226,.16)+bell(T-span+.227,.16);
    ln(max(496,end-67*lead),465.72,end,465.72,SIGNAL,2.78);
 }
 clip(470,455,460,161,()=>glyph(555,546,1.02,e,T,lift,true));
 const c=q(.32,.86,.14);
 slide(e.subject,645,520,24.3,2.87,600,SIGNAL,c,'left',245);
 caption(e,642,585,e.state.length>7?47.5:57.5,271,q(.38,1.03,.16));
}
return (ev,time,f,z,grid)=>{
 const lock=ev.control==='lock';
 const local=quiet?1.92:3.24*cl((time*1000-ev.start)/(ev.end-ev.start));
 const e={lock,on:ev.on,subject:lock?'DOORS':'VTOL',state:lock?(ev.on?'LOCKED':'UNLOCKED'):(ev.on?'ENGAGED':'OFF')};
 compact(f,z,e,local,3.24,grid);
}
})();
