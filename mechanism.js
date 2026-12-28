// A projected, reversible drawing, using the same paths as the flight computer.
// Inputs are in HUD units. No raster tiles, crops, snapshots or particle videos.
import {clamp,mix,ramp,windowAt} from './motion.js'
import {arrangement} from './arrangement.js'
import {horizon} from './limb.js'
import {beamFlight,emit,flightLens,rimTransfer,rimPhase} from './ignition.js'
const {sin,cos,PI,hypot,abs,round,max,min}=Math, tau=PI*2, rad=PI/180
const point=(a,r,z)=>[sin(a)*r,-cos(a)*r,z]
const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const flight=(p,start,dur)=>ramp(p,start,start+dur)
const fade=v=>clamp(v)
export function createMechanism(canvas){
 const g=canvas.getContext('2d')
 function show(state,camera){
   const {p,w,h,phone,t,quiet,x,y,focus}=state
   const lens=state.lens||flightLens(state)
   const align=ramp(p,.192,.283),rim=ramp(p,.239,rimTransfer)
   const guide=rimPhase(state)
   const cockpit=1-ramp(p,.283,.311)
   const dialFade=1-ramp(p,.267,.295)
   const {cx,cy,radius,hud=arrangement(w,h,phone)}=camera
   canvas.hidden=false
   canvas.classList.toggle("streaming",p>.26)
   const k=min(devicePixelRatio,2.25,Math.sqrt(3000000/(w*h)))
   if(canvas.width!==round(w*k)||canvas.height!==round(h*k)){
     canvas.width=round(w*k);canvas.height=round(h*k)
   }
   g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,w,h)
   // The unframed header and four metrics use the actual HUD layer. Its
   // stock timeline staggers the labels, values and units independently.
   const peel=ramp(p,.001,.041)
   if(peel<1){
     g.save()
     g.translate(hud.left,hud.top);g.scale(hud.scale,hud.scale)
     MeridianDemo.draw(g,{time:t,layer:2,peel,compact:phone||hud.width<510})
     g.restore()
   }
   const zoom=ramp(p,.016,.164)
   // Short landscape viewports need extra clearance beneath Download.
   const clearance=phone?0:(1-ramp(h,416,700))*windowAt(p,.017,.052,.07,.133)
   const entryScale=radius/159*(1-.13*clearance)
   const X=(1-align)*rad*((phone?55:7)+(quiet?0:3*sin(.55*t))+(y-.5)*-9)
   const Y=(1-align)*rad*((phone?6:51)+(quiet?0:4*sin(.41*t))+(x-.5)*(phone?6:14))
   const Z=(1-align)*rad*((phone?-6:-9)+(p-.176)*(phone?-40:-70))
   const sX=sin(X),sY=sin(Y),sZ=sin(Z),cX=cos(X),cY=cos(Y),cZ=cos(Z)
   const stock=phone?min(w/669,h/1100):min(w/1050,h/940)
   const unit=mix(stock,lens.radius/158,ramp(p,.238,.307))
   const lift=(phone?300:360)*(1-align)
   const pivotX=lens.cx-unit*(phone?0:29)*(1-align),pivotY=lens.cy+unit*(phone?26:28)*(1-align)
   function project([a,b,c]){
     const A=[cx-w*.053*clearance+a*entryScale,cy+h*.021*clearance+b*entryScale,entryScale]
     if(zoom===0)return A
     if(align===1)return [pivotX+a*unit,pivotY+b*unit,unit]
     const v=b*cX-c*sX,z=b*sX+c*cX,u=a*cY+z*sY
     const q=unit/(1-(z*cY-a*sY)/1630)
     return [mix(A[0],pivotX+(u*cZ-v*sZ)*q,zoom),mix(A[1],pivotY+(u*sZ+v*cZ)*q,zoom),mix(A[2],q,zoom)]
   }
   const plane=(x,y)=>[x-718,y-270,0]
   function path(points,ink,width,alpha=1,close=false,fill=false){
     if(alpha<=.001)return
     g.globalAlpha=fade(alpha);g.beginPath()
     for(const pt of points)g.lineTo(pt[0],pt[1])
     if(close)g.closePath()
     if(fill){g.fillStyle=ink;g.fill()}
     else {g.lineWidth=max(.42,width);g.lineJoin='round';g.lineCap='butt';g.strokeStyle=ink;g.stroke()}
   }
   function beam(a,b,col,size,alpha=1){
     const A=project(a),B=project(b)
     path([A,B],col,size*(A[2]+B[2])*.5,alpha)
   }
   function arc(r,z,ink,weight,alpha,a=0,b=tau){
     if(alpha<.001)return
     const pts=[],n=Math.ceil((b-a)*26)
     for(let i=0;i<=n;i++)pts.push(project(point(mix(a,b,i/n),r,z)))
     path(pts,ink,weight*pts[0][2],alpha)
   }
   function light(pt,r,alpha=1,rgb='255,85,21'){
     if(alpha<=.002)return
     const [u,v,q]=project(pt),rr=max(1,r*q)
     const grad=g.createRadialGradient(u,v,0,u,v,rr)
     for(const [off,a] of [[0,1],[.08,.68],[.26,.28],[.55,.08],[1,0]])grad.addColorStop(off,'rgba('+rgb+','+a+')')
     g.fillStyle=grad;g.globalAlpha=fade(alpha);g.fillRect(u-rr,v-rr,rr*2,rr*2)
   }
   // Render the actual project glyphs in their own local tangent planes.
   function inkAt(pt,a,fn,face=0,turn=0){
     if(a<=.001)return
     const [u,v,q]=project(pt),i=project([pt[0]+1,pt[1],pt[2]]),j=project([pt[0],pt[1]+1,pt[2]])
     g.save();g.globalAlpha=fade(a)
     g.transform(mix(i[0]-u,q,face),mix(i[1]-v,0,face),mix(j[0]-u,0,face),mix(j[1]-v,q,face),u,v)
     if(turn)g.rotate(turn)
     fn();g.restore()
   }
   function draw({heading,velocity,dig,type,label,signal,ink,headingText,numw,adv,color,strokeAt}){
     const theta=heading*rad,drift=quiet?0:sin(t*.42)
     const orbit=ramp(p,.07,.17)
     const detail=windowAt(p,.107,.168,.242,.296)
     const rear=-lift*orbit,front=lift*orbit
     const {scale,left:ox,top:oy}=hud
     if(p<.067){
       // Unwrite each original speed path in place. No raster copy, and no
       // change to the live simulation clock or the glyphs' native advances.
       const speed=String(round(velocity(t)))
       g.save();g.translate(ox,oy);g.scale(scale,scale)
       let next=44
       for(let i=0;i<speed.length;i++){
         const a=ramp(p,.004+i*.005,.046+i*.005)
         if(a<1){
           g.save();g.globalAlpha=1-a*a
           if(a>0)g.setLineDash([420*(1-a),510])
           dig(speed[i],next-a*(52-i*7),154-a*(97+i*16),155,ink,8.65-5.2*a)
           g.restore()
         }
         next+=(adv(speed[i])+9.5)*1.55
       }
       const u=ramp(p,.007,.042)
       g.globalAlpha=1-u
       type('m/s',44+numw(speed,155,9.5)+22-u*20,308-u*75,49,'#BAC1C4','left',-.7,500,'M')
       g.restore()
     }
     if(p<.303){
       const dissolve=1-ramp(p,.245,.303)
       const spread=ramp(p,.009,.062)
       const wind=ramp(p,.029,.154)
       // Bend the horizon around the back of the dial, keeping the arclength
       // of every adjacent pair continuous. Release the velocity trace from it.
       const curl=(f,R,span,tilt,delta,z)=>{
         const t=(f-.5)*span*wind
         const u=t+tilt*wind
         // Gather both ends before curling, including on ultrawide displays.
         const reach=mix(w,min(w,h*.92),ramp(wind,0,min(.36,.79*h/w)))
         const length=mix(reach,unit*R*span,wind)
         const rho=length/Math.max(1e-5,span*wind)
         const ox=wind<1e-5?(f-.5)*w:rho*sin(t)
         const oy=wind<1e-5?0:rho*(1-cos(t))
         const top=project(point(tilt,R,z))
         const dx=cos(tilt*wind)*ox-sin(tilt*wind)*oy
         const dy=sin(tilt*wind)*ox+cos(tilt*wind)*oy
         const cx=mix(w*.5,top[0],wind)-(phone?0:min(.177*w,.302*h))*windowAt(wind,.075,.51,.565,.92)
         const liftOff=phone?.048:.093+.07*ramp(w/h,2.2,3.5)
         const cy=mix(horizon(f,h,phone),top[1],wind)-h*liftOff*windowAt(p,.031,.071,.09,.136)
         const bend=[cx+dx-sin(u)*delta*unit,cy+dy+cos(u)*delta*unit,unit]
         const arc=project(point((f-.5)*span+tilt,R-delta,z))
         return blend(bend,arc,ramp(wind,.34,1))
       }
       const rule=[]
       for(let i=0;i<=120;i++){
         const f=i/120
         rule.push(blend([ox+(50+f*860)*scale,oy+465.75*scale,scale],
           curl(f,157,tau,0,0,rear-8),spread))
       }
       path(rule,color('#34393d',color('#ff7937','#9ca7ab',wind),spread),
         mix(scale*1.5,unit*1.18,spread),(1-.35*spread)*dissolve)
       if(orbit>0){
         light([-60,40,rear-50],475,orbit*.12*dissolve)
         light([52,-62,front],354,orbit*.10*dissolve,'134,172,218')
         arc(226,rear,'#acbec8',.9,.4*detail)
         arc(229,rear,'#ff612d',1.65,detail,.11+drift*.25,1.93+drift*.25)
         arc(146,rear,'#ff612d',1.12,detail*.9,2.9+drift*.18,5.6+drift*.18)
         // Axial registration lines connect the exploded stations.
         g.setLineDash([2.5*unit,6*unit])
         for(let i=0;i<8;i++){
           const a=i*PI/4-theta
           beam(point(a,156,rear),point(a,156,front),'#ccd6dc',.86,.48*detail)
         }
         g.setLineDash([])
       }
       // The flight computer's 10 s speed history drives all 51 ordinates.
       const chart=(f,offset=0)=>{
         const wave=(842-velocity(t+10*(f-1)))*4.35
         const height=wave*(1-.17*wind)*dissolve
         const out=offset===2?37:height+(offset===1?6:0)
         const depth=out-37*(1-wind)
         const source=[ox+(50+445*f)*scale,oy+(offset===2?423:378+wave+(offset===1?8:0))*scale,scale]
         return blend(source,curl(f,191,tau-.72,.22+.22*drift,depth,rear),spread)
       }
       const graph=[]
       for(let j=0;j<51;j++){
         const f=j/51
         const shade=color('#3D474D','#67767A',ramp(f,.12,1))
         path([chart(f,1),chart(f,2)],color(shade,j%5?'#ff672f':'#fff5e3',spread),
           mix(scale*1.76,unit*(1.55+wind*1.8),spread),dissolve*(1-.08*spread))
       }
       for(let i=0;i<=102;i++)graph.push(chart(i/102))
       const gradient=g.createLinearGradient(graph[0][0],graph[0][1],graph[102][0],graph[102][1])
       for(const [stop,start,col] of [[0,'#34393d','#8c4129'],[.38,'#bac1c4','#ffdfb3'],[.69,ink,signal],[.955,signal,'#ba4722'],[1,signal,'#b74420']]){
         gradient.addColorStop(stop,color(start,color(col,'#ff7b3b',wind),spread))
       }
       path(graph,gradient,mix(scale*3.33,unit*(1.3+2.03*wind),spread),dissolve)
       const [u,v]=chart(1)
       g.globalAlpha=dissolve;g.fillStyle=signal;g.beginPath();g.arc(u,v,6.3*mix(scale,unit*wind,spread),0,tau);g.fill()
     }
     // The thin dial face, its index letters, pointer, and four numeral paths.
     const hub=0,spin=orbit*((min(p,.286)-.18)*3.5+.085*drift)*(1-ramp(p,.243,.321))
     arc(158,hub,color('#34393F','#B1BABE',orbit),1.26,cockpit)
     arc(162,hub,signal,2.8,detail,-.96+spin,.13+spin)
     arc(133,hub,'#99aab0',.75,.32*detail)
     const pointer=flight(p,.016,.071)
     const tip=[0,-162-18*pointer,hub+pointer*(front+6)]
     light(tip,37,.73*pointer*dialFade)
     path([[-10,-14],[10,-14],[0,0]].map(([x,y])=>project([x,tip[1]+y,tip[2]])),signal,1,dialFade,true,true)
     // Each graduation follows its own arc in XYZ, then accelerates on the same
     // radial as the tunnel. Both endpoints stay attached to the original ID.
     const strokes=[]
     for(let i=0;i<96;i++){
       const src=strokeAt(i),a=tau*i/96-theta
       const phase=Math.acos(clamp(cos(a),-1,1))/PI
       const major=i%8===0,half=i%4===0
       const delay=phase*.092+(i%2)*.0018
       const v=flight(p,.021+delay,.057)
       const lane=beamFlight(i,p)
       const air=sin(v*PI),side=sin(a)
       const bearing=mix(a,tau*i/96-287*rad,ramp(p,.231,.31))
       const angle=bearing+spin+air*(.25+.07*side)+lane.fan
       const z0=0
       const z=z0+v*(lift+(major?12:half?6:0))*(.28+.72*orbit)+air*(45+23*cos(3*a))
       const length=major?26:half?16:8
       const r=159+v*(major?75:half?66:57)+air*(41+19*cos(a*4))
       const handle=project(point(angle,r,z))
       const hit=(1-align)*zoom*focus*clamp(1-hypot(handle[0]-x*w,handle[1]-y*h)/max(74,106*unit))**2
       const R=r+hit*18,Z=z+hit*(phone?35:56)
       const depth=v*(major?13:half?8:5)*(1-lane.fire)
       const A=point(angle,R+lane.head,Z),B=point(angle,R-length*(1+1.08*v)+lane.tail,Z)
       const base=point(a,159,z0)
       // An unreleased blade uses the exact stock endpoints.
       if(v===0){
         const from=src.point(0),to=src.point(1)
         beam(plane(...from),plane(...to),src.tint,src.width)
         continue
       }
       const gleam=fade(air**3+hit*1.8)
       const C=color(src.tint,major?ink:half?'#EEF3F4':'#a9b5bf',v)
       const metal=color(C,signal,fade(gleam+v*(major&&i%24===0?1:.94*Math.exp(-phase*phase*150))))
       const col=color(metal,lane.orange?'#ff7338':major?'#fff7e6':'#deebff',lane.fire)
       const thick=mix(src.width*(1+.96*v+hit*.6),(major?3.3:half?2.4:1.56)*lane.gain,lane.fire)
       if(air>.005){
         beam(base,blend(base,B,.94),'#ff6934',.98,.42*air**2)
         beam(blend(base,B,.65),B,'#ff8857',1.44,.66*air**2)
       }
       if(p<rimTransfer){
         const at=mix(a,guide+tau*i/96,rim)
         const unitRatio=158/187
         const inner=mix(major?145:153,194*unitRatio,rim),outer=mix(159,(major?209:200)*unitRatio,rim)
         beam(point(at,outer,z0),point(at,inner,z0),color('#dce3e7',major?'#ffffff':'#bbc1c5',rim),
           mix(major?2:1.22,(major?3:2)*unitRatio,rim),v*mix(.66,major?1:2/3,rim))
       }
       if(lane.free===1 && lane.tail*unit>hypot(w,h))continue
       strokes.push({A,B,angle,depth,col,thick,gleam,order:handle[2],major,lane})
     }
     if(detail>.001){
       arc(165,front,'#a6baca',.8,detail*.46)
       arc(241,front,'#c4ced6',.95,detail*.5,.2+spin,4.96+spin)
       arc(245,front,signal,2.5,detail,5.27+spin,6.02+spin)
     }
     strokes.sort((a,b)=>a.order-b.order)
     for(const {A,B,angle,depth,col,thick,gleam,major,lane} of strokes){
       const dx=cos(angle)*thick*.5,dy=sin(angle)*thick*.5
       const edge=(P,s,d)=>project([P[0]+s*dx,P[1]+s*dy,P[2]-d])
       const taper=1-lane.fire*.68
       const a=edge(A,1,0),b=edge(B,taper,0),c=edge(B,-taper,0),d=edge(A,-1,0)
       if(depth>.25){
         const e=edge(A,1,depth),f=edge(B,1,depth),h=edge(B,-1,depth),j=edge(A,-1,depth)
         path([e,f,h,j],color('#22262c',col,.3),1,1,true,true)
         for(const [poly,n] of [[[e,f,b,a],.38],[[d,c,h,j],.21],[[d,j,e,a],.58],[[b,f,h,c],.28]])
           path(poly,color('#242830',col,n),1,1,true,true)
       }
       if(gleam>.05)light(A,major?41:23,.58*gleam)
       const beamInk=lane.fire?emit(g,project(A),project(B),col,lane,major,unit):col
       path([a,b,c,d],beamInk,1,1,true,true)
       if(depth>2&&major)path([a,d],'#fff6e7',max(.7,unit),.81)
     }
     // Preserve the legibility of the moving compass. A travelling tick
     // passes behind the glyphs, including in a paused or reversed transition.
     if(p>=.326){g.globalAlpha=1;return}
     const guard=windowAt(p,.054,.078,.26,.289)
     if(guard>.001){
       const [u,v,q]=project([0,0,hub]);g.save()
       g.translate(u,v);g.scale(q,q*.76)
       const lens=g.createRadialGradient(0,0,59,0,0,108)
       lens.addColorStop(0,'#080a0c');lens.addColorStop(.37,'#080a0cf7');lens.addColorStop(1,'#080a0c00')
       g.globalAlpha=guard;g.fillStyle=lens;g.fillRect(-112,-112,224,224);g.restore()
     }
     const letters='NESW'
     for(let j=0;j<4;j++){
       const e=flight(p,.057+.012*j,.055)
       const a=j*PI/2-theta+spin*.75
       const pt=point(a,110+e*3,hub+e*5)
       light(pt,28,guard,'4,5,9')
       inkAt(pt,1-ramp(p,.241+j*.005,.271+j*.005),()=>label(letters[j],0,8,ink,'center',24,.3),.65*e)
     }
     // Roll the two readouts on one arc. At any scroll position the
     // digits are complete, with room for the destination and ETA labels.
     const turn=lens.roll*PI/2,remaining=cos(turn)
     if(lens.roll>0){
       g.save()
       g.translate(lens.cx,lens.cy-56*lens.size*sin(turn))
       g.scale(remaining,remaining)
       g.translate(-lens.cx,-lens.cy)
     }
     const text=headingText(heading)
     let left=4-numw(text,52,8.1)/2
     for(let i=0;i<text.length;i++){
       const fly=flight(p,.078+.009*min(i,2),.061)
       const m=adv(text[i])*.26
       const pt=[(left+m)*(1+fly*(phone?.04:.45)),-sin(fly*PI)*(17+6*min(i,2)),hub+sin(PI*fly)*(17+4*min(i,2))]
       inkAt(pt,remaining,()=>dig(text[i],-m+fly*m*.14,-26+4*fly,52-8*fly,ink,10),.68*fly)
       left+=(adv(text[i])+8.1)*.52
     }
     if(lens.roll>0)g.restore()
     if(guard>.001)g.setLineDash([])
     g.globalAlpha=1
   }
   MeridianDemo.draw(g,{time:t,parts:draw})
 }
 return show
}
