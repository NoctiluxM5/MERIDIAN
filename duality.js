import {arrangement,surfaces} from './arrangement.js'
// The two native canvases share a clock. Only the glass between them refracts.
import {clamp,mix,ramp} from './motion.js'
const VS='attribute vec2 vertex;void main(){gl_Position=vec4(vertex,0.,1.);}'
const FS=`
precision highp float;
uniform vec2 res;
uniform sampler2D night,day;
uniform vec2 center,touch;
uniform float width,clock,level,focus,bulge;
float sq(float a){return a*a;}
float field(vec2 uv){
 float w=res.x/res.y;
 float t=clock*.48;
 float a=uv.y;
 float u=1.4-1.8*level+.13*(.5-a)
       +.085*sin(a*5.8+t)+.035*sin(a*11.-t*.73)+.016*sin(a*17.+t*1.2);
 vec2 v=(uv-touch)*vec2(w,1.);
 float dist=(uv.x-u)*w;
 float pull=(touch.x-u)*w;
 dist-=focus*pull*exp(-sq(v.y/.19)-sq(pull/.34))*.82;
 float drop=bulge-length(v);
 float glue=max(.078-abs(dist-drop),0.);
 return max(dist,drop)+glue*glue/.312;
}
// Both live renders have an opaque, uniform perimeter. Extend that colour
// across the entire viewport, refracting only at the moving liquid boundary.
vec3 scene(vec2 uv,float sun){
 vec2 point=clamp((uv-center)*res/width*vec2(1.,1.5)+.5,0.,1.);
 return mix(texture2D(night,point).rgb,texture2D(day,point).rgb,sun);
}
void main(){
 vec2 uv=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res;
 if(level<=0.||level>=1.){gl_FragColor=vec4(scene(uv,level),1.);return;}
 float d=field(uv);
 float s=smoothstep(-1./res.y,1./res.y,d);
 float a=abs(d);
 vec3 rgb;
 if(a>.09){
   rgb=scene(uv,s);
 }else{
   vec2 dv=2./res;
   vec2 n=normalize(vec2(field(uv+vec2(dv.x,0.))-field(uv-vec2(dv.x,0.)),field(uv+vec2(0.,dv.y))-field(uv-vec2(0.,dv.y)))+vec2(.000001));
   vec2 ray=n*vec2(res.y/res.x,1.);
   float edge=exp(-a*76.);
   float lens=exp(-a*145.);
   float curvature=(.038*edge+.065*lens)*sign(d);
   vec2 u=uv+ray*curvature;
   rgb=scene(u,s);
   rgb.r=scene(u+ray*.009*edge,s).r;
   rgb.b=scene(u-ray*.009*edge,s).b;
   float key=dot(n,vec2(.56,-.83));
   float band=exp(-sq((d-.009)/.004))*.53;
   rgb*=1.-edge*.53-band*.45;
   rgb+=vec3(.85,.94,1.)*(edge*.24+band*.48+sq(key)*edge*.64);
   rgb+=vec3(1.,.31,.065)*(.68*exp(-abs(d+.003)*355.)+edge*.21);
   rgb+=vec3(1.)*(.3+.7*abs(key))*exp(-a*640.);
 }
 gl_FragColor=vec4(rgb,1.);
}`
function shader(canvas){
 const gl=canvas.getContext('webgl',{alpha:false,depth:false,antialias:false,preserveDrawingBuffer:false})
 if(!gl)return null
 const pr=gl.createProgram()
 for(const [kind,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){
  const sh=gl.createShader(kind)
  gl.shaderSource(sh,src);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(pr,sh)
 }
 gl.linkProgram(pr)
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr))
 gl.useProgram(pr)
 const attrs=gl.getAttribLocation(pr,'vertex')
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(attrs);gl.vertexAttribPointer(attrs,2,gl.FLOAT,false,0,0)
 const u=Object.fromEntries('res night day center touch width clock level focus bulge'.split(' ').map(k=>[k,gl.getUniformLocation(pr,k)]))
 for(let i=0;i<2;i++){
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  for(const [par,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_MIN_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,par,v)
  gl.uniform1i(i?u.day:u.night,i)
 }
 return ({W,H,x,y,t,level,focus,bulge,cx,cy,w},faces,updated)=>{
  gl.viewport(0,0,W,H)
  gl.uniform2f(u.res,W,H);gl.uniform2f(u.touch,x,y);gl.uniform2f(u.center,cx,cy)
  gl.uniform1f(u.clock,t);gl.uniform1f(u.level,level);gl.uniform1f(u.focus,focus);gl.uniform1f(u.bulge,bulge);gl.uniform1f(u.width,w)
  if(updated)faces.forEach((face,i)=>{
    if(!(updated&(1<<i)))return
    gl.activeTexture(gl.TEXTURE0+i)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,face.canvas)
  })
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
// Canvas-only browsers still get a live, deformable reveal.
function flat(canvas){
 const g=canvas.getContext('2d')
 return ({W,H,x,y,t,level,focus,bulge,cx,cy,w},faces)=>{
  const h=w/1.5
  g.imageSmoothingQuality=w<faces[0].canvas.width*.79?'high':'low'
  function paint(light,shift=0){
    g.fillStyle=surfaces[+light];g.fillRect(0,0,W,H)
    g.drawImage(faces[+light].canvas,cx*W-w/2+shift,cy*H-h/2,w,h)
  }
  if(level<=.09||level>=.91){paint(level>.5);return}
  // Canvas fallback. Use the actual moving edge for both the reveal and
  // two narrow refracted samples, without a screen-shaped clipping path.
  const xs=[],segments=160,r=Math.max(0,bulge)*H
  let joined=false,visible=false
  for(let i=-5;i<=segments+5;i++){
   const a=i/segments
   let e=1.4-1.8*level+.13*(.5-a)+.085*Math.sin(a*5.8+t*.48)+.035*Math.sin(a*11-t*.35)+.016*Math.sin(a*17+t*.576)
   e+=focus*(x-e)*Math.exp(-(((a-y)/.19)**2)-(((x-e)*W/H/.34)**2))*.82
   const dy=(a-y)*H,reach=r>Math.abs(dy)?Math.sqrt(r*r-dy*dy):0
   if(reach&&x*W-reach<e*W)visible=true
   if(reach&&x*W+reach>=e*W)joined=true
   xs.push([e*W,a*H,reach])
  }
  function edge(offset=0){
    const path=new Path2D()
    path.moveTo(W+2*H,-H)
    for(const [u,v,reach] of xs){
      const pos=joined&&reach>0?Math.min(u,x*W-reach):u
      path.lineTo(pos+offset,v)
    }
    path.lineTo(W+2*H,2*H);path.closePath()
    if(visible&&!joined){
      const rad=Math.max(0,r-offset)
      path.moveTo(x*W+rad,y*H);path.arc(x*W,y*H,rad,0,Math.PI*2,true)
    }
    return path
  }
  const line=edge(),band=.012*H
  paint(false)
  g.save();g.clip(line);paint(true);g.restore()
  if(w>.4*W||w>.57*H){
    const dark=edge(-band),bright=edge(band)
    dark.addPath(line);bright.addPath(line)
    g.save();g.clip(dark,'evenodd');paint(false,band*1.8);g.restore()
    g.save();g.clip(bright,'evenodd');paint(true,-band*1.8);g.restore()
  }
  const glint=g.createLinearGradient(0,0,0,H)
  for(let i=0;i<=16;i++){
    const at=i*10+5
    const slope=(xs[at+2][0]-xs[at-2][0])*40/H
    const shine=(.56+.83*slope)**2/(1+slope*slope)
    glint.addColorStop(i/16,'rgba(225,243,255,'+(.12+.75*shine)+')')
  }
  g.lineJoin='round'
  for(const [c,d] of [['#92a0ad22',.035],['#555e6999',.018],[glint,.014],['#25283288',.009],['#ff9861cc',.005],['#fff',.002]]){
   g.strokeStyle=c;g.lineWidth=Math.max(1,d*H);g.stroke(line)
  }
 }
}
export function liquid(el){
 let paint,faces,last=-1,oldW=0,oldCompact,previousMask=0,priorBuild=-1,priorPeel=-1
 function fallback(){
   const prev=el;el=prev.cloneNode();prev.replaceWith(el);paint=flat(el)
 }
 function init(){
   const size=el.clientWidth<550||el.clientHeight<540?1:1.5
   faces=[0,1].map(()=>{
    const c=document.createElement('canvas');c.width=960*size;c.height=640*size
    const g=c.getContext('2d',{alpha:false});g.scale(size,size);return g
   })
   try{paint=shader(el)||flat(el)}catch(error){console.warn(error);fallback()}
   el.addEventListener('webglcontextlost',fallback,{once:true})
 }
 return function({p,w:sw,h:sh,t,x,y,focus,phone,quiet,clock}){
   if(p<=.643){el.style.visibility='hidden';previousMask=0;return}
   if(!paint)init()
   const show=ramp(p,.677,.694),zoom=ramp(p,.693,.758),end=ramp(p,.894,.99)
   const level=clamp((p-.708)/.253)
   const ratio=Math.min(devicePixelRatio,1.75,Math.sqrt(2150000/(sw*sh)))
   const W=Math.round(sw*ratio),H=Math.round(sh*ratio)
   if(el.width!==W||el.height!==H){el.width=W;el.height=H}
   el.style.visibility='visible';el.style.opacity=show
   const target=arrangement(sw,sh,phone,true)
   const compact=phone||target.width<510
   const w=mix(Math.min(W*(phone?1:.955),H*1.15),target.width*ratio,end)
   const lens=Math.min(W/625,H/910)*187
   const scale=mix(lens*960/(159*w),1,zoom)
   // The previous aperture lands on the live compass, then pulls back
   // to the centered flight layout before settling beside the last title.
   const cx=mix(.5,target.x/sw,end)-(718-480)/960*w*scale/W*(1-zoom)
   const cy=mix(.5,target.y/sh,end)+(320-270)/960*w*scale/H*(1-zoom)
   const mask=ramp(p,.683,.704)
   el.style.webkitMaskImage=el.style.maskImage=p>.704?'none':'radial-gradient(circle at center,black '+(lens*mix(.75,1.09,mask)/ratio)+'px,rgba(0,0,0,'+mask+') '+(lens*mix(.92,1.31,mask)/ratio)+'px)'
   // Initialise both textures once. During a single-theme hold, draw
   // and upload only the visible side. On reentry sync both to one clock.
   const needed=level===0?1:level===1?2:3
   // Assemble a layer at a time after the camera has cleared its bounds.
   // Only the compass is visible through the original quantum aperture.
   const build=ramp(p,.738,.777)
   const peel=1-ramp(p,.741,.78)
   const first=last<0
   const refresh=first||priorBuild!==build||priorPeel!==peel||needed!==previousMask||clock-last>=1/30-.001||oldW!==W||oldCompact!==compact
   const updated=first?3:refresh?needed:0
   if(updated){
     faces.forEach((g,i)=>{
       if(updated&(1<<i))MeridianDemo.draw(g,{time:t,light:!!i,surface:surfaces[i],compact,build,peel})
     })
     last=clock;priorBuild=build;priorPeel=peel;oldW=W;oldCompact=compact;previousMask=needed
   }
   const pull=focus*ramp(level,0,.16)*(1-ramp(level,.84,1))
   const strength=pull*Math.sin(Math.PI*level)**2
   const bulge=mix(-.093,.115*Math.min(1,W/H),strength)
   paint({W,H,x,y,t,level,focus:pull,bulge,cx,cy,w:w*scale},faces,updated)
 }
}
