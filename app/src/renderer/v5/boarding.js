'use strict';
// Two real-time compositions. All lengths below share a 960-unit horizontal
// axis, even in portrait. The ship, labels and strokes are never stretched.
const Boarding=(()=>{
 let WHITE,PAPER;
 DisplayTheme.watch(()=>{
  WHITE=themeColor('#FFFFFF',INK);
  PAPER=themeColor('#FFFCF6','#DEE4EB');
 });
 const cache=new Map();
 let badge;
 const makerNames=new Map([['Aegis',['AEGIS','DYNAMICS']],['RSI',['ROBERTS','SPACE INDUSTRIES']]]);
 function layout(ship,style,height){
   const two=style==='02',h=height,short=min(1,h/640),extra=max(0,h-640);
   const key=ship.model+'/'+style+'/'+h+'/'+DisplayTheme.light;
   if(cache.has(key))return cache.get(key);
   const [,w0,h0]=ship.side;
   // Calibrate the fleet's existing size groups. For wide hulls leave enough
   // margin for the closest point of the dolly on both compositions.
   const stops=[[432,292],[487,384],[530,461],[566,520],[639,619],[752,755],[816,837],[856,889],[862,906],[903,929]];
   const i=max(1,stops.findIndex(a=>a[0]>=ship.span)),[a,A]=stops[i-1],[z,Z]=stops[i];
   const desired=ship.span>903?929:mix(A,Z,cl((ship.span-a)/(z-a)));
   const label=ship.maker==='Origin'?ship.model.replace(/ .+$/,s=>s.toUpperCase()):ship.model.toUpperCase();
   const track=two?-.029:-.025;
   ctx.save();ctx.font='500 100px B, sans-serif';ctx.letterSpacing='0px';
   const units=s=>ctx.measureText(s).width/100+track*(s.length-1);
   const limit=two?705:822;
   let lines=[label],sw=units(label);
   if(sw>6.95&&label.includes(' ')){
     const words=label.split(' ');
     for(let i=1;i<words.length;i++){
       const a=words.slice(0,i).join(' '),b=words.slice(i).join(' ');
       const span=max(units(a),units(b));
       if(span<sw){lines=[a,b];sw=span}
     }
   }
   ctx.restore();
   // Anchor each composition to the viewport. High fins can overlap
   // the lower strokes without pushing the title up or reducing its size.
   const baseline=(DisplayTheme.light?(two?220:279):(two?239:286))*short+.52*extra;
   const top=(two?39:96)*short+.25*extra;
   const em=.735+.82*(lines.length-1);
   const size=min(limit/sw,(baseline-top)/em,284*(1+.09*min(1,extra/550)));
   // Keep the top of the last line readable, even on tall or wide screens.
   // Move the ship first, limiting its size only if the footer would collide.
   const overlap=size*(lines.length>1?.235:.33);
   // Narrow light strokes disappear under fins. Reserve a clear strip below
   // the last line, including the descender of the Origin 315p.
   const clearance=24*short+(lines.at(-1).includes('p')?.12*size:0);
   // Long variant names use two lines. Clear the bottom row in both
   // compositions, including the 600i Executive's raised turret.
   const ceiling=baseline+((DisplayTheme.light||ship.base)?clearance:5*short-overlap);
   const floor=(two?467:500)*short+.75*extra;
   const width=min(desired,(two?.485:.49)*h*w0/h0,(floor-ceiling)*w0/h0);
   const heightShip=width*h0/w0;
   const y=min(floor-heightShip*.5,max(ceiling+heightShip*.5,(two?315:themeColor(359,377))*short+.52*extra));
   const metrics={two,h,short,extra,width,heightShip,y,lines,track,size,baseline};
   if(cache.size>=20)cache.delete(cache.keys().next().value);
   cache.set(key,metrics);return metrics
 }
 function track(u,q){return 1-(1-u)**q*(1+q*u)}
 function flight(t,b,ship){
   const {two,width,y,short}=b;
   const heavy=soft(width,813,913);
   const enter=track(norm(t,.32,1.61-.132*heavy),two?3.44:3.25),exit=1-track(1-norm(t,2.98+.16*heavy,3.96),3.08);
   const glide=soft(t,.73,3.5),zoom=1+(two?-.052:.088)*(1-enter)+(.033-.021*heavy)*(.5-glide)-.082*exit;
   const w=width/zoom,margin=soft(width,854,902),hold=two?474+6*margin:480;
   const x=hold+(27-22*margin)*(.5-glide)+(1005+w*.50-hold)*(1-enter)-(hold+110+w*.5)*exit;
   const cy=y+short*(15*(1-enter)+2*(glide-.5)-19*exit);
   const speed=cl(bell(t-.607,.258)+bell(t-3.73,.264));
   const scale=w/ship.side[1],nose=cy+ship.side[4]*scale;
   return {x,y:cy,a:x-w/2,b:x+w/2,w,scale,nose,speed}
 }
 function polygon(points,ink,fn){
   ctx.save();ctx.beginPath();ctx.moveTo(...points[0]);
   for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();
   if(ink){ctx.fillStyle=ink;ctx.fill()}
   if(fn){ctx.clip();fn()}
   ctx.restore()
 }
 function reveal(text,x,y,px,ink,align,spacing,k,leave=0,maxw=1290,weight=600){
   if(k<=0||leave>=1)return;
   clip(0,y-px*.9,960,px*1.15,()=>isolate(soft(k,0,.69)*(1-leave),()=>{
     type(text,x,y+((1-k)-leave)*px*.83,px,ink,align,spacing,weight,'B',maxw)
   }))
 }
 function title(b,t,ink){
   const {lines,size,track,baseline,two}=b;
   const drift=soft(t,.94,3.49),inset=(1-smo(t,.64,1.42))*26-smo(t,3.1,3.62)*29;
   const x=(two?50:484)+inset-8*drift;
   for(let i=0;i<lines.length;i++){
     const y=baseline-.82*size*(lines.length-1-i);
     ctx.save();if(two)ctx.transform(1,0,-.115,1,.115*y,0);
     const enter=smo(t,.614+.086*i,1.345+.086*i),leave=smo(t,3.096+.05*i,3.62+.04*i);
     const align=two?'left':'center';
     const lettered=DisplayTheme.light&&HorizonFace(lines[i],x+(two?9:0),y,size*(two?.649:.66),
       two?665:789,ink,align,two?15:20,7.4,enter*(1-leave));
     if(!lettered)reveal(lines[i],x,y,size,ink,align,size*track,enter,leave,two?714:838,500);
     ctx.restore()
   }
 }
 function maker(ship,x,y,k,ink,f){
   if(f<.001)return;
   isolate(soft(f,0,.75),()=>{
     ctx.translate(x+21*(1-f),y+10*(1-f));ctx.scale(k,k);
     const start=155-313*f;
     polygon([[start+23,-60],[169,-60],[169,60],[start-23,60]],null,()=>{
       if(ship.maker==='Origin'){
         badge??=new Path2D(FleetData.origin);
         ctx.scale(.189,.189);ctx.fillStyle=ink;ctx.fill(badge,'evenodd')
       }else if(makerNames.has(ship.maker)){
         const [name,division]=makerNames.get(ship.maker);
         type(name,0,7,57,ink,'center',7.4,600,'B',211);
         type(division,0,34,19,ink,'center',6.6,600,'B',211)
       }else if(ship.maker==='Consolidated Outland'){
         label('CONSOLIDATED',0,-6,ink,'center',23,2.6);
         label('OUTLAND',0,30,ink,'center',34,4.9)
       }else{
         const name=ship.maker.toUpperCase(),px=name.length<=4?65:name.length<=6?51:38;
         type(name,0,px*.35,px,ink,'center',name.length<=4?11:4,600,'B',238)
       }
     })
   })
 }
 function hull(ship,p,t,b,ink,bg){
   const [id,,,ports]=ship.side,shape=Fleet.shape(id);
   const k=b.short;
   ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.scale,p.scale);
   isolate(span(t,.68,1,3.27,3.56),()=>{
    ctx.strokeStyle=bg;ctx.lineJoin='round';ctx.lineWidth=14*max(.61,k)/p.scale;ctx.stroke(shape)
   });
   ctx.restore();
   // Time-sampled wake. Each nozzle tapers along its own previous trajectory.
   // Momentum lingers after braking, then nearly vanishes while the name holds.
   const thrust=cl(.92*p.speed+.31*bell(t-1.02,.306)+.09*bell(t-2.69,.69));
   const tail=flight(t-.109,b,ship),far=flight(t-.238,b,ship);
   const length=22+min(535,max(0,far.x-p.x)*.56)+thrust*(52+74*soft(b.width,460,900));
   isolate(span(t,.35,.64,3.57,3.86)*(.17+.78*thrust),()=>{
     for(let i=0;i<ports.length;i++){
       const [dy,back]=ports[i],y=p.y+dy*p.scale,x=p.b-back*p.scale-1.2;
       const phase=i*2.399+t*3.84,L=length*(.68+.24*sample(i+94)+.079*sin(phase));
       const w=(i%3===0?1.04:.61)*(.72+.28*k)*(.8+1.23*thrust);
       const y1=tail.y+dy*tail.scale,y2=far.y+dy*far.scale;
       const flare=thrust*(dy*.026*p.scale+1.7*sin(phase));
       const wash=gradient(x,y,x+L,y,[0,ink+'EB'],[.21,ink+'A3'],[.63,ink+'32'],[1,ink+'00']);
       ctx.fillStyle=wash;ctx.beginPath();ctx.moveTo(x,y-w);
       ctx.bezierCurveTo(x+.19*L,y-w,x+.56*L,y1+flare*.33-w*.55,x+L,y2+flare);
       ctx.bezierCurveTo(x+.56*L,y1+flare*.33+w*.55,x+.19*L,y+w,x,y+w);
       ctx.closePath();ctx.fill();
     }
   });
   ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.scale,p.scale);
   ctx.fillStyle=ink;ctx.fill(shape,'evenodd');ctx.restore();
   isolate(soft(p.speed,.16,.89),()=>{
     const x=p.a-3,y=p.nose;
     const gleam=gradient(x-138,y,x,y,[0,ink+'00'],[1,ink]);
     rect(x-138,y-.9,138,1.8,gleam);dot(x,y,1.4,ink)
   })
 }
 function curtain(t,b,p,ship){
   const {h,short:k,extra}=b;
   const axis=mix(p.nose,p.y,soft(t,.703,1.226));
   const lead=p.a+1-754*smo(t,.701,1.075),cut=soft(t,3.388,4.139);
   if(t<.94)ln(1000-1040*track(norm(t,.224,.826),2.1),p.nose,975,p.nose,SIGNAL,2.8);
   if(t<=.32||t>4.15)return;
   for(const d of [-1,1]){
     const upper=d<0,far=upper?-8:h+8,edge=lead+(upper?305+61*(1-smo(t,.346,.862)):184);
     const mid=axis+(far-axis)*cut,lim=mid+d*sin(PI*cut)*67*k;
     const x=lead+cut*220;
     polygon([[x,mid-d*.65],[edge,far],[965,far],[965,lim-d*.65]],themeColor(SIGNAL,BG));
     if(lead>-470&&lead<1005&&cut<.02){
       for(const off of (upper?[-22,-37]:[-11,-19]))ln(lead+off,axis,edge+off,far,upper&&off===-22?WHITE:SIGNAL,off===-22?7:2.2)
     }
     if(cut>.001&&cut<.999){
       const shift=-d*(2+9*sin(PI*cut));
       isolate(sin(PI*cut)**.6,()=>ln(x,mid+shift,962,lim+shift,WHITE,2))
     }
   }
   const leave=smo(t,3.173,3.611),open=smo(t,.733,1.273);
   const ky=.32+.68*k,head=61*k+min(146,extra*.13);
   isolate(1-leave,()=>{
     ctx.translate(0,-24*leave);
     Meridian.emblem(ctx,77,head,26*ky,themeColor(WHITE,SIGNAL),open,0);
     Meridian.word(ctx,77+112*ky,head,14.4*ky,WHITE,open,1.3);
     reveal('WELCOME ABOARD',910,head+9*ky,26*ky,themeColor(WHITE,SIGNAL),'right',3.8*ky,smo(t,.692,1.16))
   });
   title(b,t,WHITE);hull(ship,p,t,b,WHITE,themeColor(SIGNAL,BG));
   const z=span(t,.84,1.443,3.085,3.638);
   const foot=547*k+.79*extra+cut*57,brand=k+min(.45,extra/1550);
   for(const d of [-1,1]){
     const from=480+d*145*brand;
     isolate(z,()=>ln(from,foot,mix(from,480+d*430,z),foot,themeColor(WHITE,HAIR),1.6))
   }
   maker(ship,480,foot,brand,WHITE,z)
 }
 function diagonal(t,b,p,ship){
   const {h,short:k,extra}=b;
   const slope=(.438+.105*(1-smo(t,.23,1.381))+.11*smo(t,3,4.247))*640/h;
   const a=smo(t,.221,1.042),off=smo(t,3.268,4.211);
   if(!a||off>=1)return;
   const left=mix(1240,-350,a),right=mix(1250,-331,off);
   const primary=left+33*(1-soft(t,.57,1.08))+8;
   const start=left+114*(1-soft(t,.66,1.01))+17;
   const split=1250-540*track(norm(t,.661,1.656),2.79)-35*soft(t,1.18,3.23)-1068*smo(t,2.962,3.94);
   const facet=(l,r,col,cb)=>{
     if(r-l<=.001)return;
     const u=h*.5*slope;
     polygon([[l+u,-1],[r+u,-1],[r-u,h+1],[l-u,h+1]],col,cb)
   };
   function content(ink,bg,positive){
     title(b,t,ink);
     const ky=k+min(.35,extra/1800),foot=529*k+.77*extra,head=69*k+min(144,extra*.12);
     maker(ship,784,foot,ky,ink,span(t,.982,1.513,3.077,3.601));
     Meridian.emblem(ctx,883,head,27.6*ky,ink,span(t,1.174,1.551,2.987,3.369),0);
     reveal('WELCOME',54,foot-15*ky,49*ky,ink,'left',4.95*ky,smo(t,.831,1.401),smo(t,3.126,3.63),322);
     reveal('ABOARD',54,foot+47*ky,49*ky,ink,'left',4.95*ky,smo(t,.913,1.484),smo(t,3.195,3.698),322);
     const glow=span(t,.88,1.36,3.09,3.56),from=73+278*min(ky,1.14);
     isolate(glow,()=>ln(from,foot,from+(479-from)*glow,foot,ink,1.75));
     isolate(span(t,.903,1.406,3.012,3.311),()=>facet(split+(positive?-12.8:11.34),split+(positive?-11.34:12.8),ink));
     hull(ship,p,t,b,ink,bg)
   }
   facet(left-12,left-9.8,SIGNAL);facet(left-2.7,left+4.7,SIGNAL);
   facet(primary,right,PAPER);
   facet(max(start,split-1),right,null,()=>content(SIGNAL,PAPER,false));
   const field=themeColor(SIGNAL,BG);
   facet(start,min(split,right),field,()=>content(WHITE,field,true));
   if(off>0){facet(right-2.4,right+2.9,SIGNAL);facet(right+11,right+13.3,PAPER)}
 }
 function paint(o,now,width,height){
   const age=(now*1000-o.start)/(o.end-o.start);
   if(age<0||age>=1)return;
   if(BoardingStyles.special(o.ship))return ExecutiveBoarding.paint(o,quiet?.5:age,width,height);
   const t=quiet?2.12:mix(.22,4.22,age);
   const b=layout(o.ship,o.style,height*960/width),p=flight(t,b,o.ship);
   ctx.save();ctx.scale(width/960,width/960);
   clip(0,0,960,b.h,()=>{if(b.two)diagonal(t,b,p,o.ship);else curtain(t,b,p,o.ship)});
   ctx.restore()
 }
 function settled(o,t){
   const age=(t*1000-o.start)/(o.end-o.start);
   return quiet||age>.23&&age<.751
 }
 return {paint,layout,flight,settled}
})();
