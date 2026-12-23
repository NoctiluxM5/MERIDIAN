'use strict';
// Outlined display lettering for Horizon Light. Units and telemetry stay tabular.
// Coordinates refer to the centre lines of a 100 unit cap.
const HorizonFace=(()=>{
// Both lowercase bowls touch their stem at y=64. Two half-ellipses
// fix the centre at (33,64) without an ambiguous near-closed arc.
const bowl='M2 64A31 35 0 0 1 64 64A31 35 0 0 1 2 64Z';
const alpha={
A:[106,'M0 102L52 1H54L106 102M19 67H87'],
B:[86,'M2 98V2H53Q80 2 80 25Q80 49 53 49H2M53 49C73 49 86 58 86 73Q86 98 55 98H2'],
C:[92,'M92 18A51 51 0 1 0 92 82'],
D:[95,'M2 98V2H42C74 2 95 21 95 50S74 98 42 98Z'],
E:[82,'M82 2H2V98H82M2 48H72'],
F:[81,'M2 102V2H81M2 48H73'],
G:[99,'M92 18A51 51 0 1 0 99 69V51H55'],
H:[84,'M2 -1V101M82 -1V101M2 50H82'],
I:[4,'M2 -1V101'],
J:[71,'M69 -1V66C69 90 55 101 34 101Q10 101 0 81'],
K:[88,'M2 -1V101M3 68L84 -1M37 39L89 101'],
L:[78,'M2 -1V98H78'],
M:[109,'M2 102V1H4L54.5 67L105 1H107V102'],
N:[89,'M2 102V1H3L86 99H87V-2'],
O:[100,'M50 0A50 50 0 1 1 49.99 0Z'],
P:[85,'M2 102V2H52C72 2 85 12 85 30S72 58 52 58H2'],
Q:[102,'M50 0A50 50 0 1 1 49.99 0ZM66 71L101 103'],
R:[87,'M2 102V2H52C72 2 85 12 85 30S72 58 52 58H2M48 58L88 101'],
S:[85,'M80 15C73 6 59 0 41 0C20 0 5 10 5 25C5 41 20 46 43 49C69 52 83 59 83 75C83 90 68 100 44 100C25 100 10 93 0 81'],
T:[92,'M0 2H92M46 2V102'],
U:[91,'M2 -1V58C2 85 18 100 45.5 100S89 85 89 58V-1'],
V:[105,'M0 -1L52 100H53L105 -1'],
W:[143,'M0 -1L35 100H36L71 0H72L107 100H108L143 -1'],
X:[96,'M0 -1L96 101M96 -1L0 101'],
Y:[99,'M0 -1L49.5 56L99 -1M49.5 56V102'],
Z:[82,'M1 2H80V3L2 97V98H82'],
'0':[78,'M39 0C15 0 1 21 1 50S15 100 39 100S77 79 77 50S63 0 39 0Z'],
'4':[79,'M61 101V0H59L0 70V72H79'],
'1':[34,'M0 18L31 1H32V101'],
'2':[77,'M1 27C4 8 20 0 39 0C61 0 75 11 75 28C75 42 65 51 47 63L1 96V98H78'],
'3':[78,'M1 2H71V4L38 44H47C64 44 77 54 77 71C77 90 61 100 38 100C17 100 4 92 0 77'],
'5':[76,'M74 2H8L4 48C11 44 21 40 37 40C61 40 75 51 75 70C75 89 60 100 38 100C19 100 5 92 1 78'],
'6':[75,'M71 19C65 6 54 0 39 0C14 0 0 20 1 58C2 88 16 100 39 100C61 100 75 87 75 68C75 49 60 38 39 38C20 38 7 47 2 63'],
'7':[74,'M0 2H74V4L20 101'],
'9':[75,'M4 81C10 94 21 100 36 100C61 100 75 80 74 42C73 12 59 0 36 0C14 0 0 13 0 32C0 51 15 62 36 62C55 62 68 53 73 37'],
'.':[8,'M4 91V101'],
'/':[56,'M0 107L56 -7'],
"'":[10,'M6 -2L1 22'],
'8':[78,'M39 46C18 46 6 37 6 23C6 9 20 0 39 0S72 9 72 23C72 37 60 46 39 46C16 46 1 56 1 72C1 89 17 100 39 100S77 89 77 72C77 56 62 46 39 46Z'],
'Ā':[106,'M0 102L52 1H54L106 102M19 67H87M31 -14H75'],
'a':[66,'M64 29V101'+bowl],
'c':[62,'M60 40C43 18 1 29 1 64C1 99 43 113 61 88'],
'p':[66,'M2 29V118'+bowl],
'r':[44,'M2 29V101M2 57Q10 27 44 30'],
'i':[5,'M2 29V101'],
'-':[47,'M0 56H47'],
' ':[28,'']
}
for(const a of Object.values(alpha))a[1]=new Path2D(a[1])
function text(s,x,y,cap,maxw,ink,align='left',gap=23,thick=8,progress=1){
 if(!s||typeof s!=='string')return false
 const glyphs=[...s].map(ch=>alpha[ch]);if(glyphs.some(b=>!b))return false
 let tot=glyphs.reduce((a,b)=>a+b[0]+gap,0)-gap
 let h=min(cap,maxw*100/tot),scale=h*.01,at=0
 // Long callsigns fall back to the condensed system face instead of vanishing.
 if(h<min(cap*.47,31))return false
 ctx.save();ctx.translate(x-(align==='center'?.5:align==='right'?1:0)*tot*scale,y-h)
 ctx.scale(scale,scale);ctx.strokeStyle=ink;ctx.lineJoin='miter';ctx.lineCap='butt';ctx.lineWidth=thick
 glyphs.forEach(([adv,p],i)=>{
   let u=progress===1?1:soft(progress,.14*i/glyphs.length,.82+.18*i/glyphs.length)
   ctx.save();ctx.translate(at,98*(1-u));ctx.globalAlpha*=u;ctx.stroke(p)
   if(s[i]==='i')dot(2,2,thick*.84,ink)
   ctx.restore();at+=adv+gap
 })
 ctx.restore();return true
}
return text
})()
function paperTitle(age,scene){
 if(scene!=='clock'||age>1.62||quiet)return;
 const out=smo(age,1.014,1.538),k=smo(age,.018,.55);
 isolate(1-smo(age,1.24,1.604),()=>rect(0,0,W,H,BG))
 isolate(1-smo(age,1.00,1.31),()=>{
  Meridian.word(ctx,357,169,25,INK,soft(age,.015,.65),1.2)
  HorizonFace('HORIZON',480,364,92,690,INK,'center',26+5*(1-soft(age,.10,.84)),8.35,soft(age,.11,.68))
  const on=smo(age,.38,.81);isolate(on,()=>{
   ln(153,465,153+on*55,465,SIGNAL,3.9)
   type('1.5.0',231,477,34,INK,'left',4.3,500)
   type(showcase?'DEMO':'LIVE',337,477,34,SIGNAL,'left',4.4,600)
  })
 })
 isolate(1-smo(age,1.43,1.605),()=>rect(88,24,362,75,BG))
 rect(44,42,44,36,BG)
 Meridian.emblem(ctx,mix(181,66,out),mix(169,60,out),mix(33,18,out),SIGNAL,k,0,9.1+2*out)
}
