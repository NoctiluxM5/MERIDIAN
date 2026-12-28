// One time-reversible bundle of 96 polylines. No raster texture is ever scaled.
// Each ray runs from left to right in all three projections, including the
// terminal MERIDIAN performance trace. Distances are in CSS pixels.
window.strands=(()=>{
 const {PI,sin,cos,sqrt,exp,min,max,round,floor}=Math, tau=PI*2
 const clamp=x=>min(1,max(0,x)),lerp=(a,b,k)=>a+(b-a)*k
 const ease=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
 const N=96,A=36,B=72
 const tones=[[255,101,45],[255,137,75],[255,179,112],[255,218,178],[255,240,214],[212,227,239],[188,206,217],[218,230,234]]
 const mixColor=(a,b,k)=>a.map((n,i)=>round(lerp(n,b[i],k)))
 const stringColor=rgb=>'rgb('+rgb.join(',')+')'
 const random=i=>{const f=sin(i*91.367+463.8)*34567.349;return f-floor(f)}
 const rows=Array.from({length:N},(_,i)=>{
   const tier=i<A?0:i<B?1:2
   const v=tier===0?(A-1-i)/(A-1):tier===1?(i-A)/(B-A-1):(i-B)/(N-B-1)
   const k=v*.204+v*v*.796,seed=random(i),flick=random(i+73),p0=random(i+38)*tau
   const col=i===A||i===A-1||i===B||i===B-1?0:[1,1,2,3,4,5,6,7][floor(seed*8)]
   return {tier,k,seed,flick,p0,col}
 })
 const geom=new Map()
 function prepare(J){
  let a=geom.get(J);if(a)return a
  const V=()=>new Float32Array(J+1)
  a={C:V(),S:V(),X:V(),Y:V(),PX:V(),PY:V(),H:V()}
  for(let j=0;j<=J;j++){const u=j*PI/J;a.C[j]=-cos(u);a.S[j]=sin(u)}
  geom.set(J,a)
  return a
 }
 function optics(t,s,v,zoom,ph,x0,y0){
  const turn=(-.218+.02*sin(t*.33)+.153*x0)*s*(1-v)*(1-.42*zoom)
  const span=ph?3.52:4.27
  const tilt=.111+.016*sin(t*.39)+.058*y0+.058*zoom
  return {turn,span,tilt}
 }
 function strands(c,w,h,t,swirl,unfold,collapse,cx,cy,r,ui={}){
  if(collapse>=1)return
  const s=clamp(swirl),v=clamp(unfold),q=clamp(collapse),m=min(w,h),ph=ui.phone??(w<h*1.08),x0=(ui.x??.5)-.5,y0=(ui.y??.5)-.5
  // Rush in on the front edge; at maximum magnification the foreground
  // strands have crossed the whole aperture. Keep stroke weights independent of radius.
  const zoom=clamp(ui.zoom||0),near=zoom*(1-ease(.18,.96,v))
  const S=ph?clamp(m/550):clamp(m/1000),J=ph?192:(w>1600?320:254)
  const axis=ph?3.8:3.29
  const scale=exp(Math.log(axis)*zoom)
  cx-=r*(scale-1)*.24
  cy-=r*(scale-1)*.095
  r*=scale
  const {C,S:sn,X,Y,PX,PY,H}=prepare(J)
  const {turn,tilt,span}=optics(t,s,v,zoom,ph,x0,y0),ct=cos(turn),st=sin(turn)
  const shine=ease(.31,.93,s)*(1-ease(.65,1,zoom))*(1-ease(0,.115,v))
  const rayX=.351*sin(.61*t-1.1)+.18*x0+.086*zoom
  const rayY=.287+.036*cos(.38*t)+.068*y0
  const growth=ease(.0,.77,s),opacity=c.globalAlpha*(1-ease(.878,1,q))
  // As the camera skims the disc, its apparent horizon grows beyond both
  // sides of the viewport. Resample that visible arc at screen resolution.
  const skim=zoom*ease(.001,.6,v),wide=1+skim*1.92
  const opening=1-ease(.03,.41,v)
  const wave=v>.00001,project=s>0&&v<.99999,eta=t
  const pick=.565+.093*sin(eta*.63)+.07*x0
  const luma=1-.66*ease(.52,.99,q),speed=.41*sin(eta*.37)+x0*.7
  if(q>0)for(let j=0;j<=J;j++){
   let u=j/J
   const p=ui.path?ui.path(u,0):[cx+r*2.7*(u-.5),cy+r*.11*sin(u*27+eta)]
   PX[j]=p[0];PY[j]=p[1]
  }
  c.save()
  c.lineCap='round';c.lineJoin='round'
  if(opening>.0001){
   c.globalAlpha=opacity*.997*opening;c.fillStyle='#020305'
   c.beginPath();c.ellipse(cx,cy,r*wide,r,0,0,tau);c.fill()
  }
  if(!s&&!v){
    c.globalAlpha=opacity;c.lineWidth=1;c.strokeStyle='#ff6b31'
    c.beginPath();c.arc(cx,cy,r,0,tau);c.stroke();c.restore();return
  }
  // The far side is displaced around the core at both optical parities.
  // The unoccluded foreground remains a family of shallow projected ellipses.
  const wire=.671+.346*S+.25*near,white='#fff3dd'
  const palette=tones.map(rgb=>mixColor(mixColor(tones[0],rgb,ease(0,.32,s)),[199,213,221],ease(.13,.82,v)))
  H.fill(1e8)
  const cutoff=h*(1-ease(.21,.895,v))*(.77+2.4*near)
  
  const rim=opening*(.85+.15*growth)*(1-ease(.04,.45,v))
  if(rim>.0001){
   c.save();c.translate(cx,cy)
   for(let i=0;i<5;i++){
    c.globalAlpha=opacity*rim*(i===0?.95:.49*ease(.003,.207,s)/(i+.32))
    c.strokeStyle=i===0?'#ff8653':'#d7dfe6';c.lineWidth=wire*(i===0?1.27:.85)
    const R=r*(1+.009*i+.003*i*i)
    c.beginPath();c.ellipse(0,0,R*wide,R,0,0,tau);c.stroke()
    if(!i&&near>0){
     c.globalAlpha=opacity*rim*near*.13;c.strokeStyle='#ff6930';c.lineWidth=wire*3.5;c.stroke()
     c.globalAlpha*=.45;c.lineWidth=wire*7;c.stroke()
    }
   }
   c.restore()
  }
  const sweep=ease(.115,.93,v),morph=lerp(v,sweep,.45)
  const waveScale=ph?.302:.402
  const step=1/J,plain=v>=.99999
  const sky=.084*sin(eta*.18)+.23*x0
  for(let i=N-1;i>=0;i--){
    const {tier,k,seed,flick,p0,col}=rows[i]
    const far=tier===0,front=tier===1,bottom=tier===2
    const z=i/(N-1)
    const r0=1.10+(span-1.10)*k
    const a=lerp(1,r0,s),b=lerp(1,r0*tilt,s)
    const resample=min(1,w*.665/(a*r*wide))
    const lens=(bottom?.933+.32*k:.973+1.27*k)*s
    const parity=far?-1:1
    const id=(p0+eta*(.25+.48/(1+.3*r0*r0))),deform=1+.003*s*sin(id)
    const local=clamp(morph+(z-.5)*morph*(1-morph)*.23),q0=1-(1-q)*(1-q*q),align=clamp(q0+.38*(z-.5)*q0*(1-q0))
    const hot=exp(-((z-pick)*(z-pick))*5460)
    const bend=.9+z*.28
    const yy=h*((ph?.5:.466)+z*(ph?.334:.346))
    const pulse=.5+.5*cos(p0+t*.51)
    const weight=(1-.82*k)*(bottom?.55:1)*(.635+.34*pulse)*(.84+.16*flick)
    const baseAlpha=((.041+.54*ease(.0,.35,s))*weight+growth*weight*.68)*(1+.46*near)
    const bodyAlpha=lerp(baseAlpha,(.22+.54*z+.09*cos(16*z+t*.41))*luma,v)
    const alpha=clamp(bodyAlpha+.55*hot*v*luma)
    const signal=hot*v
    const ink=stringColor(signal>.004?mixColor(palette[col],tones[0],ease(.005,.41,signal)):palette[col])
    const xw=1.59-.53*z
    const drift=.82*sin(z*3+eta*.53)+speed
    const z1=z-.552,z2=z-.678,z3=z-.263
    const V1=.657*exp(-z1*z1*18),V2=.36*exp(-z2*z2*21),V3=.222*exp(-z3*z3*58)
    let lastAbove=false,prevDiff=0
    const slope=h*waveScale*bend
    c.beginPath()
    for(let j=0;j<=J;j++){
      const f=j*step,U=2*f-1
      let xx=0,yy0=0
      if(!plain){
        const ca=lerp(C[j],U*resample,skim),sa=skim?sqrt(max(0,1-ca*ca)):sn[j]
        const xx0=a*ca,B0=b*sa
        const g=front?1:.5+sqrt(.25+lens*sa*sa*sa/(xx0*xx0+B0*B0+.000001))
        const B1=B0*g*parity*deform,A1=xx0*g
        xx=cx+r*wide*(A1*ct-B1*st)
        yy0=cy+r*(B1*ct+A1*st)
      }
      if(wave){
        const d=U*xw
        const l=d*4.22+drift+sky*(z-.5)
        const d1=l-1.41,d2=l+2.13,d3=l+1.12
        const peak=V1*exp(-d1*d1*.97)+V2*exp(-d2*d2*1.56)+V3*exp(-d3*d3*3.8)
        const hum=.133+.068*sin(3*l+z*12+eta*1.24)+.047*cos(6.4*l-z*15+eta)+.093*sin(1.49*l+z*26-eta*1.58)*sin(3.8*l+z*8+eta)
        const dx=U*.512
        const xt=w*(.5+dx),low=h*(ph?.335:.268),curve=yy+h*.068*dx-slope*(hum*.82+peak)
        const rise=curve-low
        const yt=low+.5*(rise+sqrt(rise*rise+h*h*.00055))
        xx=lerp(xx,xt,local);yy0=lerp(yy0,yt,local)
        if(q){xx=lerp(xx,PX[j],align);yy0=lerp(yy0,PY[j],align)}
      }
      X[j]=xx;Y[j]=yy0
      if(v<.17){c.lineTo(xx,yy0);continue}
      // Front-to-back visibility using a sampled horizon. No full-screen
      // polygon fill, hidden-area overdraw or canvas readback per strand.
      let diff=yy0-H[j]-cutoff
      if(yy0<H[j])H[j]=yy0
      const above=diff<=0
      if(j&&above!==lastAbove){
        const weight=prevDiff/(prevDiff-diff)
        const ax=lerp(X[j-1],xx,weight),ay=lerp(Y[j-1],yy0,weight)
        if(above)c.moveTo(ax,ay);else c.lineTo(ax,ay)
      }
      if(above)c.lineTo(xx,yy0)
      lastAbove=above;prevDiff=diff
    }
    c.lineWidth=wire*(.92+.23*seed)+.65*hot*v
    c.globalAlpha=opacity*alpha;c.strokeStyle=ink;c.stroke()
    // The two images of an extended source illuminate the sampled strokes
    // themselves, picking up the tilt, the asymmetry and the opening motion.
    if(shine>0&&!front&&k>.52){
      const outer=far?k:1-(1-k)*1.1
      const lane=far?.942:.911
      const core=exp(-(((outer-lane)/.075)**2))
      const fill=exp(-(((outer-lane)/.20)**2))
      const strength=shine*(far?1:.87)*(.78*core+.33*fill)
      const aim=(far?1:-1)*Math.atan2(rayX*b,rayY*a)
      const index=(.5+aim/PI)*J,j=floor(index)
      const sx=lerp(X[j],X[j+1],index-j),sy=lerp(Y[j],Y[j+1],index-j)
      const reach=r*(.56+.27/(1+rayX*rayX*9))*(far?1:.88)
      if(strength>.01&&sx>-reach&&sx<w+reach&&sy>-reach&&sy<h+reach){
        const ray=c.createRadialGradient(sx,sy,0,sx,sy,reach)
        const tint=far?'#e2efff':'#ffd5b6'
        ray.addColorStop(0,'#fff8eb');ray.addColorStop(.21,tint+'e0')
        ray.addColorStop(.58,tint+'68');ray.addColorStop(1,tint+'00')
        c.globalAlpha=opacity*clamp(strength);c.strokeStyle=ray
        c.lineWidth=wire*(1+.41*core);c.stroke()
      }
    }
    if(project&&v<.77){
      // Drifting highlights have inverse speed with radius, as on a real disk.
      const end=(.5+(.47-near*.205)*cos(id))*J,length=(.018+.1*flick)*J
      const start=max(0,end-length),lo=floor(start),hi=floor(end)
      const x1=lerp(X[lo],X[lo+1],start-lo),y1=lerp(Y[lo],Y[lo+1],start-lo)
      const x2=lerp(X[hi],X[hi+1],end-hi),y2=lerp(Y[hi],Y[hi+1],end-hi)
      if(min(x1,x2)>w+60||max(x1,x2)<-60||min(y1,y2)>h+60||max(y1,y2)<-60)continue
      const glow=opacity*weight*growth*(1-ease(.1,.77,v))
      c.beginPath()
      c.moveTo(x1,y1)
      for(let j=lo+1;j<=hi;j++)c.lineTo(X[j],Y[j])
      c.lineTo(x2,y2)
      const spark=flick>.29?near:0
      c.strokeStyle=seed>.48?white:'#ff8543';c.lineWidth=wire+.23
      c.globalAlpha=glow*(.98-.85*spark);c.stroke()
      if(spark>0){
       // A narrow caustic arrives along the very same filament.
       const sheen=c.createLinearGradient(x1,y1,x2,y2)
       const tint=col<3?'#ff802f':'#ffe6bc'
       sheen.addColorStop(0,tint+'00')
       sheen.addColorStop(.58,tint+'82')
       sheen.addColorStop(.79,'#fff8e9')
       sheen.addColorStop(1,tint+'00')
       c.strokeStyle=sheen
       c.globalAlpha=glow*near*.22;c.lineWidth=wire*7.5;c.stroke()
       c.globalAlpha=glow*near*.36;c.lineWidth=wire*3.6;c.stroke()
       c.globalAlpha=glow*near;c.lineWidth=wire*(1.15+.84*near);c.stroke()
      }
    }
  }
  c.restore()
 }
 strands.optics=optics
 return strands
})()
