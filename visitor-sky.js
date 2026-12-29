import {clamp,mix,ramp} from './motion.js'
import {arrangement} from './arrangement.js'

const ceiling=100000
const handoff=.273

// Angular positions are fixed for a given viewport. Adding people reveals
// the next sample, never a different random sky.
const $=id=>document.getElementById(id),TAU=2*Math.PI
const {min,max,exp,pow,floor,sqrt,sin,abs,round,hypot}=Math
function randomStream(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
const tints=['#d6e3ff','#c1ddff','#fffff4','#ffd6b3','#ffeee2']
function fit(c,w,h,k){
  c.width=round(w*k);c.height=round(h*k)
  const g=c.getContext('2d')
  g.setTransform(c.width/w,0,0,c.height/h,0,0)
  return g
}
function glow(g,x,y,r,col,a){
  const grad=g.createRadialGradient(x,y,0,x,y,r)
  grad.addColorStop(0,col);grad.addColorStop(.12,col+'91')
  grad.addColorStop(.4,col+'3b');grad.addColorStop(1,col+'00')
  g.globalAlpha=clamp(a);g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r)
}
function dot(g,x,y,r,ink,a){
  g.globalAlpha=clamp(a);g.fillStyle=ink
  g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
}
// Sample a faint, elongated dust lane with domain-warped value noise. The
// display itself and the mission title always sit in negative space.
function* milky(g,w,h,mask,belt){
  const rnd=randomStream(0x2a96),v=Float32Array.from({length:16384},rnd)
  const soft=f=>f*f*(3-2*f)
  function noise(x,y){
    let X=floor(x),Y=floor(y),u=soft(x-X),b=soft(y-Y)
    const l=X&127,r=(X+1)&127,a=(Y&127)<<7,c=((Y+1)&127)<<7
    return mix(mix(v[a+l],v[a+r],u),mix(v[c+l],v[c+r],u),b)
  }
  const W=round(w),H=round(h)
  const img=g.createImageData(W,H),pixels=img.data
  for(let y=0;y<H*.84;y++){
    let t=y/H
    for(let x=0;x<W;x++){
      const q=x/W,protect=mask(q,t)
      if(protect<.001)continue
      const u=x/H*3.3,v=t*3.3,warp=noise(u+15,v+22)-.5
      const d=t-belt(q)+.148*warp+.068*(noise(u*3,v*3)-.5)
      if(abs(d)>.48)continue
      const a=noise(u*1.8+warp,v*1.8+warp),b=noise(u*6,v*6),c=noise(u*18,v*18),f=noise(u*55,v*55)
      const value=a*.36+b*.24+c*.16+f*.11+noise(u*138,v*138)*.08+rnd()*.05
      const light=(.65*exp(-d*d*27)+.78*exp(-d*d*164))*(.035+pow(max(0,value-.13),2.66)*3.2)
      const scatter=1-.76*exp(-pow(d+.039*(b-.5),2)*1200)
      const haze=(light*scatter*protect)*(1-ramp(t,.56,.82)),i=(y*W+x)*4
      pixels[i]=min(255,126+68*warp+40*a)
      pixels[i+1]=min(255,163+26*warp+20*a)
      pixels[i+2]=min(255,225-50*warp)
      pixels[i+3]=min(47,round(63*haze+.45*rnd()))
    }
    yield
  }
  g.putImageData(img,0,0)
}
function makeSky(w,h,phone,starLayer,mist,birth){
  const hud=arrangement(w,h,phone)
  const k=min(2.5,devicePixelRatio,sqrt(3100000/(w*h)))
  const g=fit(starLayer,w,h,k),b=fit(birth,w,h,k)
  const ratio=w*h/1100000
  const unit=clamp(pow(ratio,.2),.83,1.5)
  // A density ceiling depends on available sky, irrespective of the count.
  const limit=Math.round(clamp(710*pow(ratio,.8),125,1550))
  const rng=randomStream(0x715ae),list=[],sky=[],dim=[]
  // Ignore the intro's animated translation when the viewport rotates.
  const title=$('intro'),left=title.offsetLeft,top=title.offsetTop-title.offsetHeight/2
  const rect={left,top,right:left+title.offsetWidth,bottom:top+title.offsetHeight}
  const region=(x,y,l,t,r,b,d)=>ramp(hypot(max(0,l-x,x-r),max(0,t-y,y-b)),0,d)
  const margin=min(w,h)*.093
  const leftEdge=$('brand').getBoundingClientRect().right+9
  const rightEdge=$('links').getBoundingClientRect().left-9
  const topEdge=$('brand').getBoundingClientRect().bottom-2
  const mask=(u,v)=>{
    const x=u*w,y=v*h
    const head=region(x,y,rect.left,rect.top-6,rect.right,rect.bottom+3,margin)
    const panel=region(x,y,hud.left+hud.width*.035,hud.top+hud.width*.025,hud.left+hud.width*.967,hud.top+hud.width*.625,margin*.93)
    const logo=region(x,y,0,0,leftEdge,topEdge,margin*.59)
    const lab=region(x,y,rightEdge,0,w,topEdge,margin*.59)
    return head*panel*logo*lab*(1-ramp(v,phone?.69:.635,phone?.796:.785))
  }
  const belt=u=>phone?.102+.283*u-.083*sin(3.8*u):.537-.485*u-.105*sin(3.15*u)
  const mistMask=(u,v)=>{
    // A broad falloff for the dust rather than a cutout matching the lettering.
    const ellipse=(a,b,c,d)=>1-.89*exp(-((a-u)**2/(c*c)+(b-v)**2/(d*d)))
    const title=phone?ellipse(.5,.235,.45,.087):ellipse(.249,.448,.26,.138)
    const panel=phone?ellipse(.5,.539,.7,.17):ellipse(.728,.437,.33,.202)
    return title*panel*ellipse(.061,.068,.15,.072)*ellipse(.949,.068,.19,.076)
  }
  const skyScale=min(1,1040/w,790/h)
  const m=fit(mist,w,h,skyScale)
  // Generate the faint texture in small idle slices. Keep the critical
  // opening frame, navigation and quantum renderer off this path.
  let texture,task,opacity='0',ready=false,disposed=false
  function prepare(){
    if(disposed)return
    try{
      const start=performance.now()
      do{
        if(texture.next().done){
          ready=true
          mist.style.visibility='visible'
          mist.style.opacity=opacity
          return
        }
      }while(performance.now()-start<2.2)
      task=setTimeout(prepare,12)
    }catch{mist.style.visibility='hidden'}
  }
  mist.style.transition='none'
  mist.style.opacity='0'
  mist.style.visibility='hidden'
  function dispose(){disposed=true;clearTimeout(task)}
  // Very faint, fixed background dust is separate from the visitor samples.
  for(let i=0;i<limit*1.28;i++){
    const u=rng(),v=rng()*.81,weight=mask(u,v)
    if(weight<.01)continue
    dim.push({x:u*w,y:v*h,r:(.22+.36*rng())*unit,a:(.08+.22*rng())*weight})
  }
  for(let i=0;i<limit*8;i++){
    const u=rng(),v=belt(u)+(rng()+rng()+rng()-1.5)*.157
    if(v<0||v>.78)continue
    const weight=mask(u,v)*(.5+.5*rng())
    if(weight>.02)sky.push({x:u*w,y:v*h,r:(.17+.42*rng())*unit,a:(.06+.36*rng()**2)*weight})
  }
  // Keep the bright samples away from the HUD. A small spatial index
  // avoids coincident bright stars without imposing a regular grid.
  const cell=12*unit,cols=Math.ceil(w/cell)+2,bins=new Map()
  function isFree(x,y,r){
    const key=(1+floor(y/cell))*cols+(1+floor(x/cell))
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const stars=bins.get(key+i+j*cols)
      if(stars)for(const p of stars)if((p.x-x)**2+(p.y-y)**2<(p.r+r)**2)return false
    }
    if(!bins.has(key))bins.set(key,[])
    bins.get(key).push({x,y,r})
    return true
  }
  for(let i=0;i<limit*33&&list.length<limit;i++){
    const j=list.length,u=rng(),v=rng()<.34&&j>10?belt(u)+(rng()+rng()-1)*.276:rng()*.79
    if(v<.007||v>.79)continue
    const x=u*w,y=v*h,alpha=mask(u,v)
    if(alpha<(j<20?.75:.2))continue
    const z=j<10?.77+.21*rng():rng()**(j<85?1.05:2.55)
    const r=unit*(.4+z*.74)
    if(!isFree(x,y,unit*(j<12?9:1.45+z*3.15)))continue
    const tint=tints[rng()<.17?3+floor(rng()*2):floor(rng()*3)]
    list.push({x,y,r,tint,z,a:alpha*(.32+.57*z),phase:TAU*rng(),freq:.38+.4*rng(),flicker:z>.72})
  }
  const deck=phone?[[.7,.35],[.31,.118],[.27,.36],[.61,.072],[.51,.366],[.11,.132],[.83,.108],[.17,.713]]:
     [[.372,.237],[.606,.152],[.151,.276],[.267,.636],[.786,.156],[.436,.658],[.269,.173],[.499,.216],[.892,.186],[.112,.61]]
  const spots=[]
  for(const [u,v] of deck){
    let best=null,D=Infinity
    for(let i=0;i<900;i++){
      const a=i?u+(rng()-.5)*.35:u,c=i?v+(rng()-.5)*.31:v
      if(a<.055||c<.062||a>.945||c>.742||mask(a,c)<.92)continue
      const x=w*a,y=h*c
      if(spots.some(p=>hypot(p.x-x,p.y-y)<unit*49))continue
      let score=hypot(x-w*u,y-h*v)
      if(score>=D)continue
      const key=(1+floor(y/cell))*cols+1+floor(x/cell)
      let d=7*unit
      for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++){
        const points=bins.get(key+row*cols+col)
        if(points)for(const s of points)d=min(d,hypot(s.x-x,s.y-y))
      }
      score+=28*max(0,7*unit-d)
      if(score<D){D=score;best={x,y}}
      if(D<4)break
    }
    if(best)spots.push(best)
  }
  // Reserve existing pinpoints for glints. This never increases the
  // visible sample count, including after the 100K luminance ceiling.
  for(let i=0;i<min(spots.length,list.length);i++)Object.assign(list[i],spots[i])
  const cap=list.length
  // At small totals the mapping is literal. Then progressively assign
  // visitors to the unresolved dust lane. The limit holds at any magnitude.
  function visible(count){
    const knee=min(100,cap*.34)
    if(count<=knee)return count
    return knee+(cap-knee)*(1-pow(count/knee,-.258))
  }
  function fixed(g,s,amount,t){
    const a=clamp(s.a*amount*(s.flicker?(.958+.071*sin(s.freq*t+s.phase)):1))
    if(a<.008)return
    if(s.z>.77)glow(g,s.x,s.y,(4+2*s.z)*unit,s.tint,a*.145)
    dot(g,s.x,s.y,s.r,s.tint,a)
  }
  // A light pulse condenses once, then becomes an ordinary stellar point.
  function signal(p,t,weight){
    const {x,y}=p, rise=ramp(t,0,.48),hot=rise*(1-ramp(t,.48,1.75))
    const fire=ramp(t,.17,.53)*Math.exp(-max(0,t-.53)*2.84)
    const glowTime=ramp(t,0,.52)*exp(-max(0,t-.52)*1.91)
    const size=unit*(phone?.86:1)
    if(t<3){
      b.globalCompositeOperation='lighter'
      glow(b,x,y,(28+14*rise)*size,'#ff692c',.33*glowTime*weight)
      glow(b,x,y,(6+8*rise)*size,'#ff914c',.69*glowTime*weight)
      glow(b,x,y,(3+3*rise)*size,'#ffcd8d',.8*hot*weight)
      b.save()
      b.translate(x,y)
      const ray=(length,thickness,alpha,ink)=>{
        const grad=b.createLinearGradient(-length,0,length,0)
        grad.addColorStop(0,ink+'00');grad.addColorStop(.42,ink+'8f');grad.addColorStop(.5,ink)
        grad.addColorStop(.58,ink+'8f');grad.addColorStop(1,ink+'00')
        b.globalAlpha=clamp(alpha*weight);b.fillStyle=grad;b.beginPath()
        b.moveTo(-length,0);b.quadraticCurveTo(-2,0,0,-thickness);b.quadraticCurveTo(2,0,length,0)
        b.quadraticCurveTo(2,0,0,thickness);b.quadraticCurveTo(-2,0,-length,0);b.fill()
      }
      ray((6+45*sqrt(fire))*size,1.65*size,.88*hot,'#ffb164')
      b.rotate(Math.PI/2);ray((4+11*sqrt(fire))*size,1.22*size,.8*hot,'#ffddaa')
      b.restore()
      b.globalCompositeOperation='source-over'
    }
    const opacity=weight*(.74+.26*fire)
    glow(b,x,y,5*size,'#ffc189',.22*opacity)
    dot(b,x,y,(1.04+1.31*fire)*size,t<1.44?'#fff9e5':'#ffe3c6',opacity)
  }
  // Only repaint the stationary field when the count changes. Twinkling
  // points and the single hot star live on the separate arrival surface.
  let total=-1,bright=[],last=-10,lit=false
  function paint(count,t,quiet,burst,age,p){
    const n=visible(count)
    if(count!==total){
      total=count
      bright=[]
      const fog=ramp(Math.log10(1+count),1.4,6.68)
      if(!texture&&fog>.01){
        texture=milky(m,mist.width,mist.height,mistMask,belt)
        task=setTimeout(prepare,24)
      }
      g.clearRect(0,0,w,h)
      mist.style.transition=quiet?'none':'opacity .65s ease'
      opacity=(.045+.694*fog).toFixed(3)
      if(ready)mist.style.opacity=opacity
      for(const s of dim)dot(g,s.x,s.y,s.r,'#e0eaff',s.a)
      if(fog>.01)for(const s of sky)dot(g,s.x,s.y,s.r,'#d4e1fa',s.a*fog)
      for(let i=0;i<min(cap,Math.ceil(n));i++){
        const s=list[i],weight=min(1,n-i)
        if(s.flicker||i<spots.length)bright.push({s,weight})
        else fixed(g,s,weight,t)
      }
      g.globalAlpha=1
      last=-10
    }
    const eligible=min(spots.length,floor(n))
    const active=quiet||!eligible||burst<0||age<0||age>=3?-1:burst%eligible
    if(active<0&&!lit&&abs(t-last)<.13)return
    last=t
    lit=active>=0
    b.clearRect(0,0,w,h)
    for(let i=0;i<bright.length;i++){
      const {s,weight}=bright[i]
      if(i===active){
        const flare=ramp(age,0,.31)*(1-ramp(age,1.7,3))*(1-ramp(p,.015,.098))
        fixed(b,s,(1-flare)*weight,t)
        signal(s,age,flare)
      }else fixed(b,s,weight,t)
    }
    b.globalAlpha=1
  }
  return {paint,dispose}
}

// Fade into the native sky while the instrument disassembles. By the time
// the new tunnel forms, the existing light field is fully in charge again.
export function createVisitorSky(dust){
  const layer=document.createElement('div')
  layer.id='visitor-sky'
  layer.style.cssText='position:absolute;inset:0;opacity:0;pointer-events:none'
  const planes=['field','nebula','arrival'].map(id=>{
    const c=document.createElement('canvas')
    c.id=id;c.style.cssText='position:absolute;inset:0;width:100%;height:100%'
    return c
  })
  layer.append(planes[1],planes[0],planes[2])
  dust.after(layer)
  let sky,W,H,first,seen=0,burst=-1,start=-10
  function paint(state,count,arrival){
    const {p,w,h,phone,clock,quiet}=state
    const incoming=arrival>seen
    if(incoming)seen=arrival
    if(p>=handoff||count===null){
      if(layer.style.opacity!=='0')layer.style.opacity='0'
      burst=-1;start=-10
      return 0
    }
    if(W!==w||H!==h){
      sky?.dispose()
      sky=makeSky(w,h,phone,...planes)
      W=w;H=h
    }
    const instant=quiet||state.dt===0
    if(first===undefined)first=instant?clock-1:clock
    if(incoming&&p<.05&&count>0&&!instant&&clock-start>1.85){
      // Consume rapid batches together. Never replay a signal missed
      // while the reader was at another scene.
      burst=count<=10?count-1:arrival-1
      start=max(clock,first+.6)
    }
    if(instant||p>=.098){burst=-1;start=-10}
    const amount=(instant?1:ramp(clock,first,first+.76))*(1-ramp(p,.015,handoff))
    layer.style.opacity=String(amount)
    layer.style.transform=dust.style.transform
    sky.paint(min(ceiling,count),instant?0:clock,instant,burst,clock-start,p)
    return amount
  }
  function dispose(){sky?.dispose();layer.remove()}
  return {paint,dispose}
}
