'use strict';
// The two Executive Editions use the same visit timer and interruption rules
// as normal boarding. Only the active illustration is rasterised. All visual
// coordinates are relative to the current display, never a recorded HUD.
const ExecutiveBoarding=(()=>{
const s=smo,M=Meridian;
// Retain the original art direction, masks and timing in all five editions.
// Align the ink height rather than treating CSS font size as capital height.
function modelTitle(text,x,y,cap,width,ink,align,gap,stroke){
 if(P.light&&HorizonFace(text,x,y,cap,width,ink,align,gap,stroke))return;
 type(text,x,y,cap/.70,ink,align,-.025*cap/.70,500,'B',width)
}
const shapes=[],cache=new Map();
let g=ctx,P,j,t,ratio,lastKey;
const track=(x,a,b,q=3)=>{let t=norm(x,a,b);return 1-(1-t)**q*(1+q*t)}
const span=(t,a,b,c,d)=>s(t,a,b)*(1-s(t,c,d))
const title=['600i','F8C'],maker=['ORIGIN JUMPWORKS','ANVIL AEROSPACE'],short=['ORIGIN','ANVIL'],variant='EXECUTIVE EDITION',greet='WELCOME ABOARD'
const day={light:true,bg:'#EFF1F5',ink:'#161C23',inkB:'#333C47',secondary:'#485460',line:'#BCC5CD',field:'#DDE2E9',soft:'#E6EAF0',accent:'#E95420',txt:'#CC4113',foil:'#B09975',fine:'#A5B1BE',ice:'#CAD2DC'}
const night={light:false,bg:'#090B0D',ink:'#F5F4EF',inkB:'#D1D5D7',secondary:'#BAC1C4',line:'#34393D',field:'#1A1E22',soft:'#111519',accent:'#FF612D',txt:'#FF6C39',foil:'#C9AE83',fine:'#424A51',ice:'#282F35'}
function group(op,fn){if(op<.00001)return;g.save();g.globalAlpha*=cl(op);fn();g.restore()}
function local(x,y,k,rot,fn){g.save();g.translate(x,y);if(k!==1)g.scale(k,k);if(rot)g.rotate(rot);fn();g.restore()}
function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function line(x,y,u,v,c,w=1){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineCap='butt';g.lineWidth=w;g.stroke()}
const strings=new Map
function vec(d){if(typeof d!=='string')return d;if(!strings.has(d))strings.set(d,new Path2D(d));return strings.get(d)}
function path(d,c,pen,w=1){const p=vec(d);if(c){g.fillStyle=c;g.fill(p,'evenodd')}if(pen){g.lineWidth=w;g.strokeStyle=pen;g.lineJoin='round';g.stroke(p)}}
function mask(d,fn){g.save();g.clip(vec(d),'evenodd');fn();g.restore()}
function bound(x,y,w,h,fn){g.save();g.beginPath();g.rect(x,y,w,h);g.clip();fn();g.restore()}

function quad(points,c,fn){
 g.beginPath();g.moveTo(...points[0])
 for(let i=1;i<points.length;i++)g.lineTo(...points[i])
 g.closePath()
 if(c){g.fillStyle=c;g.fill()}
 if(fn){g.save();g.clip();fn();g.restore()}
}
function stripe(l,r,m,c,fn){if(l<r)quad([[l+m*321,-1],[r+m*321,-1],[r-m*321,641],[l-m*321,641]],c,fn)}
const metrics=new Map
function label(str,x,y,size,ink,spacing=2,align='left',face='B, sans-serif'){
 const spec=(P.light?'500 ':'600 ')+size+'px '+face
 g.font=spec;g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle=ink
 const key=str+'|'+spec
 if(!metrics.has(key))metrics.set(key,Array.from(str).map(ch=>g.measureText(ch).width))
 const adv=metrics.get(key),width=adv.reduce((a,b)=>a+b)+(str.length-1)*spacing
 x-=width*(align==='center'?.5:align==='right'?1:0)
 let i=0
 for(const ch of str){if(ch!==' ')g.fillText(ch,x,y);x+=adv[i++]+spacing}
 return width
}
function appear(x,y,w,h,n,q,f,sign=1,amt=.81){
 const alpha=soft(n,.01,.64)*(1-soft(q,.36,.98))
 if(alpha<=0)return
 bound(x,y,w,h,()=>group(alpha,()=>{g.translate(0,h*((1-n)-q)*sign*amt);f()}))
}
function small(str,x,y,size,col,gap,align,a,b,c=.77,d=.9,face='B, sans-serif'){
 const n=s(t,a,b),q=s(t,c,d)
 appear(0,y-size*1.04,960,size*1.3,n,q,()=>label(str,x,y,size,col,gap,align,face))
}
function number(x,y,h,w,align,spacing,weight,ins=.09,end=.296,leave=.758,gone=.911,col=P.ink){
 const p=s(t,ins,end),q=s(t,leave,gone)
 appear(0,y-h*1.09,960,1.19*h,p,q,()=>{
  modelTitle(title[j],x,y,h,w,col,align,spacing+6*(1-p),weight)
 },1,.67)
}

// Keep aspect ratio for hulls and letters. Only the scenic planes follow
// the changing height of a rotated phone or split display.
function fixed(x,y,size,fn){
 g.save();g.translate(x,y);g.scale(size,size/ratio);g.translate(-x,-y);fn();g.restore()
}
function cover(alpha,y=0,h=640){group(alpha,()=>box(-1,y,962,h,P.bg))}
function brand(op,letters=1){
 const scale=cl(ratio,.85,1.56)
 fixed(49,60,scale,()=>{
   group(op,()=>M.emblem(g,66,60,18,P.accent))
   group(soft(letters,.07,.66)*op,()=>M.word(g,175,60,14.1,P.ink,letters,2.2))
 })
}
function header(){
 const a=span(t,.005,.122,.873,.993),n=span(t,.096,.206,.812,.909)
 brand(a,n)
 fixed(910,60,cl(ratio,.82,1.36),()=>small(greet,910,68,24.3,P.txt,3.2,'right',.068,.209,.807,.949))
}
// Reuse just one scene's shadows and masked plan view. The lower-resolution
// penumbrae sit behind the sharp vector edges and are independent of screen DPI.
function sprite(id,x,y,w,h,fn,px=.75){
 if(!cache.has(id)){
   const saved=g,canvas=document.createElement('canvas')
   canvas.width=Math.ceil(w*px);canvas.height=Math.ceil(h*px)
   try{
    g=canvas.getContext('2d');g.scale(px,px);fn();cache.set(id,canvas)
   }finally{g=saved}
 }
 g.drawImage(cache.get(id),x,y,w,h)
}
function slash(x,y,h,col,w=2.1){line(x-h*.31,y+h*.5,x+h*.31,y-h*.5,col,w)}
function side(x,y,w,fn){local(x,y,w/464,0,()=>{g.translate(-255.5,-255.5);fn(shapes[j][1])})}
function mirror(fn){fn();group(1,()=>{g.translate(511,0);g.scale(-1,1);fn()})}
const pod='M21 247 Q104 214 341 218 L475 237 C355 229 265 227 164 240 Q62 250 19 271 Z'
const chine='M24 265 C132 249 218 278 297 267 C344 261 374 243 468 244 C386 245 345 265 298 273 C232 283 139 254 24 267Z'
const canopy='M22 258 Q93 229 236 232 Q184 234 148 238 L98 249 L52 254 L33 267 Z'
const strake='M13 280 L155 247 L181 233 L302 236 L207 240 L182 258 L54 280Z'
const wing='M21 285 L189 259 L264 270 L351 250 L459 244 L351 255 L264 275 L189 261Z'
function faceSide(x,y,w,progress=1,c=P.ink,other=P.inkB,trim=P.foil,detail=true){
 side(x,y,w,shape=>{
  path(shape,c)
  if(!detail)return
  mask(shape,()=>{
    if(j){
     path('M20 282L163 218L284 193L471 243L351 250L264 270L191 258Z',other)
     path(strake,c)
     path('M72 261L138 230L163 231L140 235L121 247Z',P.bg)
     path('M319 271L430 218L426 244L452 244L379 256Z',c)
     path('M391 273L428 263L457 325Z',other)
    }else{
     path(pod,other);path(canopy,c)
     path('M52 255Q88 241 167 237L106 245L89 251Z',P.bg)
     path('M27 265Q195 275 256 285Q333 284 464 239L507 317H22Z',other)
     path('M24 268Q191 278 239 285L331 293L466 259L499 317H25Z',c)
    }
    if(progress>0){
     const f=mix(12,505,cl(progress))
     bound(0,0,f,512,()=>{
      path(j?wing:chine,trim)
      if(j){path('M207 251L210 246L247 250Z',P.bg)}
      else{path('M228 263Q233 240 288 238Q246 244 242 263Z',other)}
     })
    }
  })
 })
}
function blades(x,y,w,k,ink=P.ink){
 if(k<.002)return
 const s=w/464
 for(const [v,dx,i] of j?[[-6,34,0],[-11,38,1],[.2,45,2]]:[[5,52,0],[10,69,1],[13,78,2]]){
  const len=k*[243,158,80][i],b=x+w*.5-s*dx,dy=y+v*s
  group(k*.74,()=>quad([[b,dy-1.2],[b+len,dy],[b,dy+1.2]],i===0?P.accent:ink))
 }
}

function caption(y=546){
 const n=s(t,.172,.324),q=s(t,.745,.863),p=n*(1-q)
 const l=j?388.72:393.94
 group(p,()=>slash(l,y,24*p,P.accent,2.5))
 small(short[j],l-26,y+8.2,23.5,P.ink,3.2,'right',.175,.321,.729,.861)
 small(variant,l+28,y+8.2,23.5,P.secondary,3.05,'left',.19,.345,.734,.874)
}
// A. The landing bar spreads from its existing position, then the hull clears it.
function horizon(){
 const a=s(t,0,.221),z=s(t,.803,1),p=a*(1-z),b=s(t,.032,.178),c=s(t,.827,.976),e=b*(1-c)
 const y=296+96*e
 const front=494*(1-a)+937*z,back=908+a*60+8*z
 cover(span(t,0,.126,.888,1),0,459)
 cover(span(t,.021,.166,.858,.997),459,181)
 bound(0,98,960,542,()=>{
  if(t<.36||t>.72)group(1-span(t,.17,.34,.75,.922),()=>line(front,y,back,y,P.accent,2.65))
  group(e,()=>{
   const glideA=s(t,.23,.83)
   const l=968*soft(p,0,.95)
   bound(0,0,l,640,()=>{
    g.translate(0,y)
    path('M-20 1 H980V41 Q550 2 -20 1Z',P.field)
    path('M-20 1H980 V14 Q550 1 0 1Z',P.ice)
    line(0,0,960,0,P.fine,1.05); line(17+20*glideA,0,65+20*glideA,0,P.accent,2.2)
   })
  })
 })
 header()
 const v=track(t,.029,j?.313:.351,j?3.11:3),out=1-track(1-t,.032,.247,3.3)
 const glide=s(t,.21,.815)
 const w=(ratio<=1?min(1,ratio*1.17):min(1.10,ratio))*(j?677:761)*(1+.019*(glide-.45)),x=480+16*(.5-glide)+(537+w*.5)*(1-v)-(577+w*.5)*out
 const yy=y+(j?-9:0)-out*13+(1-v)*4
 if(t>.019&&t<.976){
  fixed(x,yy,1,()=>{
   const push=cl(4*v*(1-v)+4*out*(1-out))
   blades(x,yy,w,push)
   if(e>.001)group(e,()=>side(x,yy,w,h=>path(h,null,P.bg,7)))
   faceSide(x,yy,w,s(t,.19,.526))
  })
 }
 fixed(480,249,min(ratio,1.67),()=>number(480,249,121,460,'center',14.3,5.4,.114,.28,.753,.86))
 fixed(480,550,cl(ratio,.77,1.42),()=>caption(550))
}

// B · Section. The plan and every backing sheet enter on parallel paths.
const r=.386,divider=465
function hatch(x,from,to,c,w){line(x-r*(from-320),from,x-r*(to-320),to,c,w)}
// The paint stays in the ship's own frame. Panel boundaries meet at real
// features on the two supplied plan views rather than at a screen-space seam.
function drawingTop(){
 const foil=P.light?'#B89F73':'#B79B6A'
 const soft=P.light?'#343E49':'#D4D9DB'
 const heel=P.light?'#252E38':'#E4E7E5'
 const glass=P.light?'#0B1015':'#A0ABB3'
 const d=shapes[j][0]
 path(d,P.ink)
 mask(d,()=>{
  mirror(()=>{
   if(!j){
    path('M249 29Q214 55 190 178Q174 246 129 294L119 333L190 462L224 462L204 383C173 246 204 86 249 29Z',soft)
    path('M121 279L172 252Q170 311 208 443L215 462L183 455L154 355Z',heel)
    path('M128 298L163 275L184 370L157 343Z',P.ink)
    path('M139 288L159 276L165 317L154 309Z',soft)
    // Slender swept chine, wider over the nacelles.
    path('M231 53C199 130 183 251 201 334Q210 378 229 408C201 377 183 325 184 243Q186 147 231 53Z',foil)
    path('M241 52Q203 163 219 311L223 334Q182 244 241 52Z',heel)
    path('M173 339L204 448L195 436Z',foil)
    path('M211 301C215 359 230 380 255.6 382V463L225 439Z',heel)
    path('M223 352Q233 377 255.6 377V369Q237 369 223 352Z',soft)
   }else{
    path('M10 342L147 204L228 167L182 222L118 264L88 305Z',soft)
    path('M32 389L171 267L186 272L171 348L124 355L104 319Z',heel)
    path('M87 366L126 438L208 442L229 474L106 462Z',soft)
    path('M167 187L187 134L209 56L221 42L204 160L188 200Z',soft)
    path('M182 181L190 154L207 120L197 186Z',heel)
    path('M215 108L176 299L210 426L223 383L199 308L210 264L226 165Z',soft)
    path('M231 127L214 282L215 314L203 298Z',heel)
    path('M178 314L162 412L195 413L201 368Z',P.ink)
    path('M168 346L156 383L164 389L176 347Z',soft)
    path('M37 347L124 265L193 217L217 132L201 226L128 274Z',foil)
    path('M37 358L128 281L147 269L91 318Z',soft)
    path('M194 297L222 372L235 465L222 441L215 377Z',foil)
    path('M242 108L216 202L220 277L228 245Z',heel)
   }
  })
  if(!j){
   path('M254 44Q239 52 225 114Q255 89 286 114Q272 52 257 44Z',soft)
   path('M245 58Q255.5 42 266 58L274 85Q255.5 76 237 85Z',glass)
   path('M221 123Q255.5 97 290 123L284 102Q255.5 82 227 102Z',heel)
   path('M228 187Q255.5 165 283 187L290 293C290 353 221 353 221 293Z',soft)
   path('M229 191Q255.5 172 282 191L286 282C286 335 225 335 225 282Z',P.ink)
   path('M235 214Q255.5 198 276 214L278 273C278 308 233 308 233 273Z',heel)
   path('M232 270Q255.5 291 279 270C277 301 234 301 232 270Z',soft)
   path('M233 300C239 326 272 326 278 300C270 318 241 318 233 300Z',foil)
  }else{
   path('M249 56L262 56L269 127L256 184L242 127Z',soft)
   path('M251 72L260 72L260 141L256 153L251 141Z',P.ink)
   path('M256 194L285 279L279 301L255 324L232 301L226 279Z',soft)
   path('M255.5 217L276 277L272 291L255.5 304L239 291L235 277Z',P.ink)
   path('M255.5 233L270 277L255.5 292L241 277Z',glass)
   path('M235 318L255.5 332L276 318L255.5 340Z',heel)
  }
 })
}
function shipB(x,y,h,slope){
 local(x,y,h/448,Math.atan(slope),()=>{
   sprite('top-'+j+'-'+P.light,-290,-290,580,580,()=>{
    g.translate(290,290)
    group(.64,()=>{
     g.translate(-255.5+7,-255.5+9)
     g.shadowBlur=21;g.shadowColor=P.light?'#25324568':'#000000bd'
     g.shadowOffsetY=7;g.fillStyle=P.light?'#24344417':'#01020252';g.fill(shapes[j][0],'evenodd')
    })
    g.translate(-255.5,-255.5)
    drawingTop()
   },2)
 })
}
// The x coordinate is u - slope * (y-320). Any object travelling at fixed u
// is parallel to the nose of the ship for the full entry and departure.
function runway(d,y,wide,len,c){
 const ax=d-r*(y-320),b=y+len,dx=wide*r
 quad([[ax,y],[ax+wide, y+dx],[ax+wide-len*r,b+dx],[ax-len*r,b]],c)
}
function pass(start,end,exit,finish,lead=655,lag=790,q=3.1){
 const a=track(t,start,end,q),b=1-track(1-t,1-finish,1-exit,q)
 return lead*(1-a)-lag*b
}
function horizontal(y,h,a,b,c,d,w,fn){
 const entry=track(t,a,b,3.27),leaving=1-track(1-t,1-d,1-c,2.63)
 const z=entry*(1-leaving)*span(t,.096,.131,.849,.893)
 if(z<.0001)return
 const x=(entry-1)*w-w*.72*leaving
 bound(44,y,423,h,()=>group(soft(z,.044,.65),()=>{g.translate(x,0);if(ratio>1.45)fn();else fixed(52,y+h/2,cl(ratio*1.28,.72,1),fn)}))
}
function section(){
 const D=divider
 // Handoff from the two parked columns. Motion begins on the landing line.
 const left=span(t,.001,.096,.893,.997)
 const right=span(t,.099,.207,.778,.932)
 stripe(-300,D+.9,r,null,()=>{
   cover(left)
   brand(left,span(t,.067,.142,.854,.92))
 })
 stripe(D,1336,r,null,()=>{
  cover(right)
  // Nested sheets, their leading edges and the engraved track all go up-right.
  const u=pass(.006,.254,.777,.988,944,1030,2.44)
  const v=pass(.033,.292,.759,.969,880,1120,2.62)
  const w=pass(.063,.314,.731,.961,815,1085,2.64)
  const drift=17*s(t,.157,.845)
  runway(D-2,-280+u-drift,711,1100,P.soft)
  runway(533,-190+v-drift*1.25,431,1030,P.field)
  runway(601,-102+w-drift*1.63,211,891,P.ice)
  runway(604,-105+w-drift*1.62,204,892,P.field)
  runway(807,-113+w-drift*1.85,78,905,P.soft)
  const fine=pass(.078,.343,.697,.939,811,988,2.51)-drift*2.2
  hatch(557,-60+fine,761+fine,P.fine,1)
  hatch(818,-108+fine,748+fine,P.fine,1)
  hatch(557,516+fine,579+fine,P.accent,2.7)
  hatch(818,30+fine,124+fine,P.accent,2.5)
  const h=j?381:516
  const travel=pass(.081,j?.387:.427,.684,.94,568,612,j?3.2:3.05)
  const glide=8-16*s(t,.193,.89)
  const cy=(j?304:316)+travel+glide
  const cx=(j?710:712)-r*(cy-320)
  fixed(cx,cy,min(1,ratio),()=>shipB(cx,cy,h,r/ratio))
 })
 const back=span(t,.02,.175,.832,.995)
 group(back,()=>hatch(D,640,0,P.line,1.1))
 const shift=pass(.003,.246,.724,.982,822,808,2.64)
 hatch(D,487+shift,605+shift,P.accent,2.7)
 // Entire text blocks enter from the left. Their baseline never changes.
 horizontal(163,52,.086,.323,.747,.897,182,()=>label(maker[j],53,204,20.5,P.secondary,3.1))
 horizontal(214,154,.051,.292,.765,.917,242,()=>modelTitle(title[j],54,351,108,363,P.ink,'left',12,5.72))
 horizontal(375,52,.116,.355,.718,.873,213,()=>label(variant,54,406,23,P.ink,3.23))
 horizontal(527,53,.14,.366,.702,.846,225,()=>{
   line(51,553,99,553,P.accent,3.4);label(greet,116,561,21.4,P.ink,3.4)
 })
}

// On tall displays let the diagonal cross *below* the model name. The ship
// travels in physical screen space so its nose follows the rail after rotation.
function portraitSection(){
 const h=640*ratio,m=960/(.54*h),edge=398,unit=Math.hypot(1,m)
 const at=(u,y)=>[edge+u*unit-m*(y-h/2),y]
 const sheet=(u,v,y,col)=>quad([at(u,y),at(v,y),at(v,h*2),at(u,h*2)],col)
 cover(span(t,0,.125,.879,1))
 header()
 g.save();g.scale(1,1/ratio)
 const drift=s(t,.157,.845)*.027*h
 const travel=(a,b,c,d)=>pass(a,b,c,d,h*1.02,h*1.17,2.65)-drift
 const width=(548-edge+.172*h*m)/unit
 const lead=travel(.008,.254,.777,.988),mid=travel(.033,.292,.759,.969),base=travel(.063,.314,.731,.961)
 sheet(0,2*h,lead,P.soft)
 sheet(width*.26,width*1.82,mid,P.field)
 sheet(width*.60,width*1.54,base,P.ice)
 sheet(width*.617,width*1.54,base,P.field)
 sheet(width*1.37,width*1.68,base,P.soft)
 group(span(t,.02,.175,.832,.995),()=>line(...at(0,0),...at(0,h),P.line,1.8))
 const fine=travel(.078,.343,.697,.939)
 line(...at(0,.48*h+fine),...at(0,.58*h+fine),P.accent,4)
 line(...at(width*1.45,.63*h+fine),...at(width*1.45,.76*h+fine),P.accent,4)
 const cy=.672*h+pass(.081,j?.387:.427,.684,.94,.86*h,.91*h,j?3.2:3.05)+12-24*s(t,.193,.89)
 const size=min((j?1.65:2.43)*width,h*(j?.48:.62),j?735:908)
 shipB(...at(width,cy),size,m)
 g.restore()
 fixed(54,196,min(1.6,ratio*.80),()=>{
   horizontal(52,52,.086,.323,.747,.897,182,()=>label(maker[j],53,93,20.5,P.secondary,3.1))
   horizontal(103,154,.051,.292,.765,.917,242,()=>modelTitle(title[j],54,240,108,363,P.ink,'left',12,5.72))
   horizontal(264,52,.116,.355,.718,.873,213,()=>label(variant,54,295,23,P.ink,3.23))
 })
}

// One physical camera move shared by all three surface treatments.
// The distant edges travel less than the near edges. Yacht and fighter
// use distinct profiles, each traced by the same moving masks as the ink.
const simpleRidge=[
 'M-800 -65 C-450 -19 -170 -3 101 0 C472 4 634 -166 1057 -180 C1270 -187 1600 -164 1860 -127',
 'M-800 -47 L-243 -14 L116 1 L406 -25 L846 -157 L1124 -183 L1820 -107'
]
function sweepRidge(x,y,k,pen,w){
 g.save();g.translate(x,y);g.scale(1,k)
 path(simpleRidge[j],null,pen,w);g.restore()
}
function crest(x,y,k,col,op,blur,lip){
 // Narrow cached upper-edge penumbra. The fill that follows is fully opaque.
 const contour=vec(simpleRidge[j]+' L1860 1200H-800Z')
 if(op>0){
  sprite('shade'+[j,k,blur,op,P.light].join('-'),x-388,y-330,1812,424,()=>{
    g.translate(388,330);g.scale(1,k)
    g.shadowColor=(P.light?'rgba(39,57,80,':'rgba(0,0,0,')+op+')'
    g.shadowBlur=blur*.75;g.shadowOffsetY=-blur*.31
    path(contour,col)
    g.shadowColor='transparent'
  })
 }
 local(x,y,1,0,()=>{g.scale(1,k);path(contour,col)})
 if(lip>0)group(lip,()=>sweepRidge(x,y,k,P.light?'#FCFDFF':'#80909B',1.05))
}
function waves(ver){
 const shadow=ver===1,band=ver===2,hairline=ver===3
 const cols=P.light?
   (shadow?['#F3F5F8','#E7ECF3','#DBE3EC','#CFD9E5','#C1CFDB']:['#E4E9EF','#D7DFE8','#C9D3DE','#BBC7D3','#ABBACB']):
   (shadow?['#15191D','#1C2228','#252C33','#303840','#37414B']:['#111519','#1A2026','#222B33','#2C3640','#36404A'])
 const levels=[351,415,479,542,598]
 const frontX=[54,-6,5,33,83]
 const curve=[.97,1.04,.979,.896,j?.708:.797]
 const k=s(t,.168,.872)
 const depth=[8,17,26,34,38]
 const calm=span(t,.039,.2,.785,.962)
 for(let i=0;i<5;i++){
   const a=track(t,.018+i*.019,.296+.034*i,3.18),q=1-track(1-t,.026+.015*i,.232+.017*i,3.20)
   const shift=frontX[i]+(1-a)*(158+22*i)-q*(121+21*i)+(1-2*k)*depth[i]
   const y=levels[i]+(1-a)*(280+24*i)-q*((i===0&&band)?1:(26+8*i))
   const r=curve[i]
   const alpha=span(t,.019+.018*i,.128+.021*i,.795-.011*i,.963-.012*i)
   group(alpha,()=>{
    const strength=shadow?(P.light?.26:.87):(hairline?(P.light?.14:.49):0)
    if(i===0&&band){
      // One continuous sand-gold face between the two graphite strata.
      crest(shift+33,y-37,r+.129,P.light?'#BDA57A':'#B09770',0,0,0)
    }
    crest(shift+(band&&i===0?20:0),y-(band&&i===0?28:0),r,cols[i],strength,shadow?19:10,shadow?(P.light?.83:.24):hairline?.24:0)
    if(i===4&&hairline){
      sweepRidge(shift,y-6,r,P.light?'#A88A58':'#CCAE78',3.25)
      const travel=1-s(t,.198,.646)
      const start=1320*travel-245
      const lit=span(t,.214,.291,.526,.681)
      group(lit,()=>bound(start,128,143,512,()=>sweepRidge(shift,y-6,r,P.light?'#EDD6A8':'#F2DEBB',3.35)))
    }
    if(i===0&&!band){
      sweepRidge(shift,y+26,r,P.light?'#B8C1CC':'#37414B',1.24)
      if(shadow)bound(810-86*k,0,73,640,()=>sweepRidge(shift,y+26,r,P.accent,2.8))
    }
   })
 }
}
function layers(ver){
 cover(span(t,0,.143,.868,.998),0,455)
 cover(span(t,.026,.189,.839,.999),455,185)
 header()
 bound(0,105,960,535,()=>{
  waves(ver)
 })
 const fly=track(t,.044,j?.339:.377,j?3.43:3.29),leave=1-track(1-t,.038,.294,3.2)
 // A continuous forward drift keeps the arrival and departure tangent.
 const glide=s(t,.17,.878)
 const x=468+910*(1-fly)-897*leave-35*glide
 const w=(ratio<=1?min(1,ratio*1.12):min(1.087,ratio))*(j?697:788)*(1-.023*(1-glide))
 const y=417+42*(1-fly)-11*glide-22*leave
 const thrust=cl(4*fly*(1-fly)+4*leave*(1-leave))
 fixed(x,y,1,()=>{
 blades(x,y,w,thrust*.85)
 if(ver!==2)group(span(t,.073,.193,.806,.917),()=>{
  const size=w/464
  local(x+(ver===3?6:3),y+(ver===3?9:12),size,0,()=>{
   sprite('shadow-'+j+'-'+P.light+'-'+ver,-268,-103,536,206,()=>{
     g.translate(12.5,-152.5)
     g.shadowBlur=ver===3?14:18
     g.shadowOffsetY=7
     g.shadowColor=P.light?(ver===3?'#1f2c3e33':'#1f2c3e42'):'#0000008a'
     path(shapes[j][1],P.light?'#1a263109':'#02050726')
   },2.1)
  })
 })
 faceSide(x,y,w,s(t,.156,.435))
 })
 const z=min(ratio,1.30)
 fixed(54,240,z,()=>number(53,240,111,408,'left',14,5.8,.078,.263,.748,.862))
 fixed(55,293,cl(z,.77,1.39),()=>small(variant,55,293,22,P.secondary,4.15,'left',.15,.309,.736,.858))
 fixed(905,582,cl(z,.79,1.58),()=>small(maker[j],905,582,20,P.light?'#2A343E':'#EDF0F3',3.25,'right',.215,.368,.709,.826))
}

function paint(o,age,width,height){
 j=o.ship.maker==='Origin'?0:1
 t=age;ratio=height*1.5/width
 const key=j+o.style+DisplayTheme.light
 if(key!==lastKey){cache.clear();lastKey=key}
 P=DisplayTheme.light?day:night
 shapes[j]??=ExecutiveHulls[j].map(d=>new Path2D(d))
 g.save()
 try{
   g.scale(width/960,height/640);g.letterSpacing='0px'
   bound(0,0,960,640,()=>{
     if(o.style==='B'){if(ratio>1.45)portraitSection();else section()}
     else if(o.style[0]==='C')layers(Number(o.style[1]))
     else horizon()
   })
 }finally{g.restore()}
}
return Object.freeze({paint})
})()
