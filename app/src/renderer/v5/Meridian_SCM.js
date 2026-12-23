// MERIDIAN 1.5.0 LIVE | Master modes | SCM
'use strict';
(() => {
  if(typeof MeridianMasterModes==='undefined'){
    console.warn('Load Meridian_NAV.js immediately before Meridian_SCM.js in the V5 renderer.');return;
  }
  const x=718,y=270;
  const glyphs=[
    'M 62 23 C 61 7 49 0 32 0 C 13 0 2 10 2 25 C 2 40 13 45 33 49 C 54 53 64 59 64 75 C 64 91 51 100 32 100 C 14 100 1 92 0 75',
    'M 65 30 C 63 11 52 0 33 0 C 11 0 0 13 0 38 L 0 62 C 0 87 11 100 33 100 C 52 100 63 89 65 70',
    'M 0 100 V 0 H 2 L 40 75 L 78 0 H 80 V 100'
  ];
  const combat={
    paths:glyphs.map(d=>new Path2D(d)),xs:[56,189,323],direction:-1,
    delay:p=>.5-.5*cos(TAU*p*4),
    stroke(i,p,e,k){
      const quadrant=floor(i/24), slot=i%24;
      const index=slot<12?11-slot:slot-12,side=slot<12?-1:1;
      const n=index/11;
      const close=smo(e,.10+.11*n,.68+.10*n);
      const tail=1-smo(e,1.006,1.57);
      const focus=close*tail;
      const r=95+n*68+(1-focus)*(21-15*n);
      const angle=quadrant*PI/2+PI/4;
      const twist=-.27*(1-close)+.12*(1-tail);
      const zone=.19+.49*n+.034*focus;
      const edge=bell(e-.46-.023*(11-index),.080);
      const tint=index===0?SIGNAL:index===11?INK:color(color(themeColor('#4E5A62','#9FA6AE'),themeColor('#CAD1D3','#2C333B'),1-n),SIGNAL,.74*edge);
      const a=angle+twist*(1.4-n);

      return stroke(u=>{
        const z=a+side*zone*(1-u*(.3+.7*k));
        return mp(x,y,z,r+(1-k)*6*(1-u));
      },tint,index===11?3.4:index===0?3.3:1.8+.68*edge,index===0||index===11?1:.86,13)
    },
    hub(e,v){
      const h=smo(e,.138,.543)*(1-smo(e,1.146,1.49));
      if(h<=0)return;
      const clamp=smo(e,.215,.728)*(1-smo(e,.995,1.424));
      const size=46-27*clamp;
      isolate(h,()=>{
        ctx.translate(x,y);
        for(let j=0;j<4;j++){
          ctx.rotate(PI/2);
          const r=78-19*clamp;
          ln(0,-r,0,-(r+47),INK,3.1);
          ln(0,-r-55,0,-r-79,SIGNAL,3.1);
          const edge=32+42*(1-clamp);
          const corner=22-5*clamp;
          ctx.beginPath();ctx.moveTo(edge-corner,-edge);ctx.lineTo(edge,-edge);ctx.lineTo(edge,-edge+corner);
          ctx.lineWidth=4.2;ctx.strokeStyle=SIGNAL;ctx.lineJoin='miter';ctx.lineCap='butt';ctx.stroke();
        }
        isolate(.7*(1-clamp),()=>arc(0,0,size,0,TAU,METAL,2.1));
        dot(0,0,5.5+2*clamp,SIGNAL);
      });
    }
  };
  MeridianMasterModes.install(combat);
})();
