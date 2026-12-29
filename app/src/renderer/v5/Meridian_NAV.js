// MERIDIAN 1.6.1-dev | Master modes | NAV
'use strict';
var MeridianMasterModes = globalThis.MeridianMasterModes || (() => {
  const HOLD = 1.68;           // includes entry and return
  const VERIFY = .100;         // seconds, minimum two distinct accepted frames
  const CX = 718, CY = 270;
  const nameOf = s => s?.v?.model?.flight?.masterMode;
  const validMode = n => n === 'NAV' || n === 'SCM';
  const timeline = (e, delay=0) =>
    smo(e, delay, .49+delay) * (1-smo(e, 1.15+delay, HOLD-.06+delay));
  // Host integration: V5's raw alarms list also carries persistent minor faults such as
  // WPN/RADR MINOR_ON. Our director exposes arrivalBlocked only for genuine safety threats;
  // minor faults stay visible in the status area but must not suppress the mode change UI.
  const clearFlight = s => !s.brief?.risk && !s.brief?.life && !s.overlay && !s.extra?.layer && !s.v.notice && !s.v.arrivalBlocked &&
    !s.v.stale && !s.v.contact && !s.boost?.held &&
    !s.v.model?.flags?.landed && !s.v.model?.context?.menuOpen;

  const canPaint = s => clearFlight(s) && !s.extra?.ann?.major && !(s.boost?.fan > .025);
  const shieldOnly = a => a?.major && a.keys?.length===1 && a.keys[0]==='SHLD';
  // A brief shield start, boost tail or alignment exit can occupy the confirmed edge.
  // Wait at most 1.2 seconds. Never hide another warning or replay after a hazard.
  const canWait = h => {
    const s=h.current, a=s.extra?.ann;
    return clearFlight(s) && !s.v.proxBand && s.key==='flight' && s.v.dial==='compass' &&
      (h.p>=1 || h.old?.key==='align') && (!a?.major || shieldOnly(a));
  };

  // One observation per distinct model that survived V5's AutoDirector.
  // The renderer can sample the same model many times between packets.
  class Tracker {
    constructor(){ this.reset() }
    reset(){
      this.since = null; this.lastFrame = -Infinity; this.seq = null; this.frame = null;
      this.mode = this.candidate = this.event = this.pending = null; this.lock = -Infinity;
    }
    sample(h,t){
      const s=h.current, v=s.v, m=v.model, to=nameOf(s);
      if(v.home!=='pilot' || v.stale || !m || !validMode(to)){
        if(this.frame) this.reset();
        return null;
      }
      if(this.since!==v.since || t<this.lastFrame || t-this.lastFrame>=.5) this.reset();
      this.since=v.since;
      const seq=m.frameSeq ?? m.timestamp;
      if(seq!=null ? (seq!==this.seq) : (m!==this.frame)){
        this.lastFrame=t; this.frame=m; this.seq=seq;
        if(to===this.mode) this.candidate=null;
        else if(this.candidate!==to){
          this.candidate=to; this.edge=t;
        } else if(t-this.edge >= VERIFY-1e-6){
          const from=this.mode;
          this.mode=to; this.candidate=null;
          this.pending=this.event=null;
          // Set the baseline on spawn, seat change and reconnect, including after a jump.
          if(from && t>=this.lock && s.key==='flight' && h.p>=1 && v.dial==='compass' && canPaint(s)){
            this.event={from,to,start:t};
            this.lock=t+HOLD+.27;
          }else if(from==='NAV' && to==='SCM' && canWait(h)){
            this.pending={from,to,until:t+1.2,after:Math.max(t,this.lock)};
          }
        }
      }
      const p=this.pending;
      if(p){
        if(t>p.until || to!==p.to || !canWait(h))this.pending=null;
        else if(t>=p.after && h.p>=1 && canPaint(s)){
          this.event={from:p.from,to:p.to,start:t,deferred:true};
          this.pending=null;this.lock=t+HOLD+.27;
        }
      }
      const ev=this.event;
      if(!ev) return null;
      // The stock alignment dial can arrive 300 ms after a NAV edge. It owns
      // its original deadline, title and footer; yield the centre within that same transition.
      const link=h.old?.key==='flight' && h.p<1 && (s.key==='landing' || (s.key==='align' && ev.to==='NAV'));
      if((t-ev.start>=HOLD && !link) || !canPaint(s) ||
         !(link || (s.key==='flight' && v.dial==='compass' && h.p>=1))){
        if(ev.to==='SCM' && to===ev.to && !ev.deferred && t-ev.start<.32 &&
           shieldOnly(s.extra?.ann) && canWait(h))
          this.pending={from:ev.from,to,after:t,until:ev.start+1.2};
        this.event=null; return null;
      }
      // A single contradictory packet must not punch a one-frame hole in the animation.
      if(to!==ev.to && t-this.edge>.19){this.event=null;return null}
      return {ev,link,e:Math.max(0,t-ev.start)};
    }
  }

  // These three strokes share the weight, cap height and square terminals of the V5 speed numerals.
  const navGlyphs=[
    'M 0 100 V 0 H 1.5 L 67 100 H 68.5 V 0',
    'M 0 100 L 34 0 H 36 L 70 100 M 11.8 65.3 H 58.2',
    'M 0 0 L 34 100 H 36 L 70 0'
  ];
  function lettering(paths, xs, e, direction, baseline){
    // Roll each letter through a fixed window. The reveal reverses on the return.
    for(let i=0;i<3;i++){
      const delay=(direction>0?i:2-i)*.035;
      const enter=smo(e,.088+delay,.480+delay);
      const exit=smo(e,1.118+delay,1.417+delay);
      const f=enter*(1-exit);
      if(f<.001) continue;
      const y=231+direction*((1-enter)*133-exit*124);
      clip(32,107,490,min(228,max(0,baseline-122)),()=>isolate(soft(f,.02,.69),()=>{
        ctx.translate(xs[i],y);
        ctx.scale(1.49,1.43*(.63+.37*f));
        ctx.translate(0,-50); ctx.lineJoin='round'; ctx.lineCap='butt';
        ctx.lineWidth=8.96;ctx.strokeStyle=INK;ctx.stroke(paths[i]);
      }));
    }
  }
  // Heading and velocity leave their original axes and settle on the same lower datum.
  function numerals(s,t,e){
    const m=s.v.model, speed=numeric(m.flight.speedMps);
    const k=smo(e,0,.395)*(1-smo(e,1.257,1.67));
    const b=1-soft(k,.001,.42);
    if(b>0)clip(26,336,510,110,()=>isolate(b,()=>{
      ctx.translate(0,29*(1-b));reserve(t,s);
    }));
    const originalH=min(155,37300/max(1,numw(speed,100,9.5)));
    const h=mix(originalH,min(43,16300/max(1,numw(speed,100,9.5))),k);
    const sy=mix(154,367,k),x=mix(44,48,k);
    const width=nums(speed,x,sy,h,INK,'left',mix(8.65,10.2,k),9.5);
    type('m/s',x+width+mix(22,11,k),sy+h-1,mix(49,30,k),METAL,'left',mix(-.7,-.3,k),400,'M');
    const q=smo(e,.228,.509)*(1-smo(e,1.189,1.414));
    isolate(q,()=>{
      ctx.translate(20*(1-q),0);
      const y=387;
      ln(285,y+20*q,299,y-20*q,HAIR,3.2);
      nums(headingText(m.flight.heading),504,367,43,INK,'right',10.2,8.1);
    });
    return sy;
  }
  function caption(s,ev,e,linkPhase=null){
    const k=soft(e,.0,.24)*(1-soft(e,1.395,1.66));
    if(k<=0 || (linkPhase!=null && linkPhase>=.35))return;
    const switching=s.v.model.flags?.spooled===false;
    // Leave the real IFCS state intact beneath the short mode change.
    clip(431,29,496,55,()=>{
      rect(431,29,496,55,BG);
      const out=linkPhase==null?0:soft(linkPhase,0,.35);
      if(!out) isolate(1-k,()=>type(content(s,0).status,910,69-29*k,25,INK,'right',2.5,600,'B',453));
      ctx.translate(0,-30*out);ctx.globalAlpha*=1-out;
      isolate(k,()=>{
        const y=69+24*(1-k);
        type(ev.from,753,y,25,METAL,'right',2.5,600,'B',236);
        const x=774+49*smo(e,.07,.424);
        // A moving gap in the arrow means spooled=false, not a percentage.
        const sweep=!quiet&&switching ? frac(e*1.61)*1.55-.28 : -1;
        ln(774,y-8,x,y-8,SIGNAL,2.4);
        if(switching && !quiet)clip(774,y-12,x-774,8,()=>rect(774+49*sweep-4,y-11,8,6,BG));
        ln(x-8,y-16,x,y-8,SIGNAL,2.4);ln(x-8,y,x,y-8,SIGNAL,2.4);
        type(ev.to,910,y,25,SIGNAL,'right',2.5,600,'B');
      });
    });
  }

  // The incoming V5 indexed bearings are continuous with the new instrument.
  // The master-mode drawing is independent of ship orientation at full travel.
  function interpolateLine(a,b,k){
    if(k<=.0001)return a;
    if(k>=.9999)return b;
    const alpha=mix(a.opacity,b.opacity,k);
    if(alpha<.001)return {...b,opacity:0};
    // Fully hidden destination curves do not need the cost of a full ellipse.
    const points=b.opacity<.001?a.n:max(a.n,b.n);
    return stroke(u=>{
      const A=a.point(u),B=b.opacity<.001?[CX,CY]:b.point(u);
      return [mix(A[0],B[0],k),mix(A[1],B[1],k)];
    },color(a.tint,b.tint,k),mix(a.width,b.width,k),alpha,points);
  }
  function dial(s,e,style,t,link){
    const v=timeline(e,.04), f=1-soft(v,0,.46);
    if(f>0) isolate(f*(1-soft(link,.21,.55)),()=>compassFace(s));
    const landing=link>0 && s.key==='landing';
    const fold=landing?smo(link,.128,.705):0;
    const horizon=landing?deckY(s,0):0;
    const grow=landing?smo(link,.5,.952):0;
    const heading=s.v.model.flight.heading;
    const offset=finite(heading)?round(heading*COUNT/360):0;
    for(let i=0;i<COUNT;i++){
      const j=mod(i+offset,COUNT);
      const a=bearingStroke(s,j);
      const phase=i/COUNT;
      const z=style.delay(phase);
      const k=smo(e,.005+.102*z,.487+.094*z)*(1-smo(e,1.143+.09*(1-z),1.59+.09*(1-z)));
      const line=k<.0001?a:interpolateLine(a,style.stroke(i,phase,e,k),k);
      if(landing){
        // The sight pitches forward into the horizontal plane of the native runway.
        if(fold<1)paintLine(stroke(u=>{
          const [x,y]=line.point(u);
          return [mix(CX,701,fold)+(x-CX)*(1+.245*fold),
                  mix(CY,horizon,fold)+(y-CY)*(1-fold)**1.55];
        },color(line.tint,METAL,fold),line.width*(1-.60*fold),line.opacity*(1-soft(fold,.57,1)),line.n));
        if(grow>0){
          const b=form(s,t,i);
          if(b.opacity>0)paintLine(stroke(u=>{
            const [x,y]=b.point(u);
            return [701+(x-701)*(.79+.21*grow),mix(horizon,y,grow)];
          },b.tint,b.width,b.opacity*soft(grow,0,.52),b.n));
        }
      }else if(link>0){
        // The NAV marks fan out into the native calibration ellipses.
        const settle=smo(link,.16+.105*phase,.858+.105*phase);
        paintLine(interpolateLine(line,form(s,t,i),settle));
      }else paintLine(line);
    }
    isolate(1-smo(link,.21,.59),()=>style.hub(e,v));
    if(link>0){
      isolate(smo(link,.47,.945),()=>{
        if(s.key==='landing'){
          jet(s,t,null,1);
          label(gearLabel(s.v.model.context.gear),701,158,SIGNAL,'center',25,2.4);
        }
        ornament(s,t);
      });
    }
  }
  // Single moving mask: the mode title and the destination never occupy the same row.
  function centre(h,t,e,style,link){
    const s=h.current, phase=link?h.p:0;
    rect(21,89,921,360,BG);
    const roll=smo(phase,.228,.94);
    const panel=()=>{
      const baseline=numerals(s,t,e);
      lettering(style.paths,style.xs,e,style.direction,baseline);
    };
    if(!link)panel();
    else{
      const y=97,height=351, boundary=y+height*(1-roll);
      if(roll<1)clip(21,y,518,boundary-y,()=>isolate(1-soft(roll,.016,.81),()=>{
        ctx.translate(0,-height*roll*.71);
        ctx.translate(0,268);ctx.scale(1-.046*roll,1-.53*roll);ctx.translate(0,-268);
        panel();
      }));
      if(roll>0)clip(21,boundary,518,height*roll,()=>isolate(soft(roll,.185,.97),()=>{
        ctx.translate(0,height*(1-roll)*.79);
        ctx.translate(0,268);ctx.scale(1-.046*(1-roll),1-.47*(1-roll));ctx.translate(0,-268);
        primary(s,content(s,t),t,0);
      }));
    }
    dial(s,e,style,t,phase);
    if(link && roll>0 && roll<1){
      // Feather both edges of the rolling number window without fading the baseline.
      const extent=45;
      const top=gradient(0,96,0,96+extent,[0,BG],[1,BG+'00']);
      const bottom=gradient(0,448-extent,0,448,[0,BG+'00'],[1,BG]);
      isolate(soft(roll,0,.31)*(1-soft(roll,.77,1)),()=>{
        rect(27,96,495,extent,top);rect(27,448-extent,495,extent,bottom);
      });
    }
  }
  const navigation={
    paths:navGlyphs.map(d=>new Path2D(d)),xs:[57,195,330],direction:1,
    delay:p=>(1+cos(TAU*p))*.5,
    stroke(i,p,e,k){
      const theta=TAU*p;
      const main=i%8===0;
      const spread=smo(e,.141,.633)*(1-smo(e,1.024,1.48));
      const phase=TAU*(p*4-.48*e);
      const flare=.5+.5*cos(phase);
      const far=161+7*flare;
      const near=far-14-(.47+.53*spread)*((main?55:i%2===0?38:26)+(main?5:16)*flare);
      const twist=.11+.29*spread;
      const drift=.267*(1-smo(e,.09,.72))-.136*smo(e,.72,1.51);
      const a=theta+drift;
      const tint=main?INK:color(themeColor('#58666E','#949BA3'),INK,(i%2===0?.24:.055)+.46*flare);
      return stroke(u=>{
        const r=mix(far,near,u);
        const bend=(far-r)/74;
        return mp(CX,CY,a+twist*bend*(.6+.4*bend),r);
      },tint,main?3.05:i%2===0?2.04:1.54,1,10);
    },
    hub(e,v){
      const q=smo(e,.164,.553)*(1-smo(e,1.138,1.458));
      if(q<=0)return;
      isolate(q,()=>{
        ctx.translate(CX,CY+38*(1-q)+6-12*smo(e,.25,1.34));
        ctx.scale(.63+.37*q,.74+.26*q);
        const g=1.8;
        // Split navigation needle. A fixed upright symbol is not a simulated bearing.
        for(const side of [-1,1]){
          ctx.save();ctx.scale(side,1);
          patch([[g,-75],[56,58],[g,30]],side<0?SIGNAL:themeColor('#FF9565','#D45420'));
          ctx.restore();
        }
        const a=soft(e,.32,.64)*(1-soft(e,1.035,1.33));
        isolate(a,()=>{
          const h=22*smo(e,.3,1.23);
          ln(-33,79-h*.48,0,63-h*.48,SIGNAL,3);
          ln(0,63-h*.48,33,79-h*.48,SIGNAL,3);
        });
      });
    }
  };
  const tracker=new Tracker();
  let installed=false;
  function install(combat){
    if(installed)return;
    if(typeof stage!=='function'||typeof bearingStroke!=='function'||COUNT!==96){
      console.warn('MERIDIAN master modes require the V5 display and 96 bearing strokes.');return;
    }
    const nativeStage=stage;
    stage=function signalMasterStage(h,t,forced){
      const q=forced===undefined?tracker.sample(h,t):forced;
      nativeStage(h,t,q);
      if(!q)return;
      const {ev,e,link}=q, s=h.current;
      const style=ev.to==='NAV'?navigation:combat;
      if(quiet){
        // No movement, no flashing and no dial takeover when reduced motion is enabled.
        if(!link) caption(s,ev,.61);
        return;
      }
      caption(link?h.old:s,ev,e,link?h.p:null);
      isolate(1,()=>centre(h,t,e,style,link));
    };
    installed=true;
  }
  return Object.freeze({install,Tracker,debug:()=>({installed,mode:tracker.mode,candidate:tracker.candidate,event:tracker.event&&{from:tracker.event.from,to:tracker.event.to,start:tracker.event.start},since:tracker.since,lastFrame:tracker.lastFrame,lock:tracker.lock})});
})();
