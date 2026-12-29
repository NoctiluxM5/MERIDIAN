'use strict';
// Read the optional, editable VerseTime observation files. The UI consumes only
// the name of a recognized place and, where known, a clock. No raw rows.
const fs=require('node:fs'),path=require('node:path');
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'');
const cities={lorville:'LORVILLE',area18:'AREA18',newbabbage:'NEW BABBAGE',orison:'ORISON'};
const aliases={'洛维尔':'lorville','罗维尔':'lorville','洛尔维尔':'lorville','奥里森':'orison','奥丽森':'orison','奥瑞森':'orison','新巴贝奇':'newbabbage','18区':'area18','赫斯顿':'hurston','微科星':'microtech','微科':'microtech','十字军':'crusader','弧光星':'arccorp','弧光公司':'arccorp'};
// A landing zone can be identified independently of solar ephemerides.
// Compare complete, normalized hierarchy keys, never a route, mission or substring.
// Starmap location ID: https://api.star-citizen.wiki/locations/levski
const levskiKeys=new Set(['levski','列夫斯基','莱夫斯基','勒夫斯基','利夫斯基','莱芙斯基',
 'nyxlevski','delamarlevski','nyxdelamarlevski','landingzonelevski','levskilandingzone',
 'nyxlandingzonelevski','nyxdelamarlandingzonelevski','delamarlandingzonelevski','lzlevski',
 '468d4102a21047b58bc3084f791a173c']);
const systemNames={stanton:'STANTON',斯坦顿:'STANTON',史坦顿:'STANTON',pyro:'PYRO',派罗:'PYRO',炽焰:'PYRO',派洛:'PYRO',nyx:'NYX',尼克斯:'NYX',castra:'CASTRA',terra:'TERRA',magnus:'MAGNUS'};
const key=v=>{const n=norm(v);return Object.hasOwn(aliases,n)?aliases[n]:n};
const names=rec=>[rec?.id,rec?.displayName,typeof rec==='string'?rec:null].filter(Boolean).map(key);
const bodies=new Map(),stops=new Map(),rad=Math.PI/180;
const cycle=v=>v-Math.floor(v);
const file=n=>fs.readFileSync(path.resolve(__dirname,'../../data/sky/'+n+'.csv'),'utf8').trim().split(/\r?\n/).slice(1).map(row=>row.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(s=>s.replace(/^"|"$/g,'')));
function index(){
 const src=file('bodies'),loc=file('locations');
 for(const b of src){
   if(!(Number(b[13])>0)||!(Number(b[12])>0))continue;
   const star=src.find(r=>r[0]===b[4]);if(!star)continue;
   const [x,y,z]=[5,6,7].map(i=>Number(star[i])-Number(b[i]));
   // Rotate the stellar direction into the body's spin frame.
   const [qw,i,j,k]=b.slice(8,12).map(Number);
   const tx=2*(j*z-k*y),ty=2*(k*x-i*z),tz=2*(i*y-j*x);
   const u=x+qw*tx+j*tz-k*ty,v=y+qw*ty+k*tx-i*tz,w=z+qw*tz+i*ty-j*tx;
   const origin=.75+Number(b[14])/360-Math.atan2(v,u)/(2*Math.PI);
   const dec=Math.atan2(w,Math.hypot(u,v)),disk=Math.asin(Math.min(1,+star[12]/Math.hypot(u,v,w)));
   if(![origin,dec,disk].every(Number.isFinite))continue;
   bodies.set(key(b[0]),{name:b[0].toUpperCase(),system:star[0].toUpperCase(),radius:+b[12],period:Number(b[13])*3600000,origin,dec,disk});
 }
 for(const row of loc){
   const b=bodies.get(key(row[2]));if(!b||/station|orbital|gateway|lagrange|commarray|asteroid|jump point/i.test(row[1]))continue;
   const [x,y,z]=row.slice(4,7).map(Number),r=Math.hypot(x,y,z);
   if(!(r>.94*b.radius&&r<1.10*b.radius))continue;
   const lon=Math.atan2(y,x)/(2*Math.PI);
   const dip=Math.acos(Math.min(1,b.radius/r)),horizon=-Math.tan(b.dec)*z/Math.hypot(x,y);
   const half=horizon<=-1?720:horizon>=1?0:Math.min(720,(Math.acos(horizon)+dip+b.disk)*720/Math.PI);
   const id=key(row[0]);if(!Number.isFinite(half))continue;
   const where={site:row[0].toUpperCase(),city:cities[id],b,lon,half};
   const a=stops.get(id)||[];a.push(where);stops.set(id,a);
 }
}
try{index()}catch{bodies.clear();stops.clear()}
// Nyx I is not in the VerseTime CSVs. Angles here are in the system frame,
// not the CSV correction convention. See data/sky/README.md for calibration.
const nyxI={name:'NYX I',system:'NYX',period:8928000,
 origin:.5+117.37874734/360-Math.atan2(3794425469.167467,-6469339219.762925)/(2*Math.PI)};
for(const id of ['nyxi','nyx1','nyx01','尼克斯1','尼克斯i','尼克斯一号星',
 '2a8a3554b2f2489da50c5adff46cbf1b'])bodies.set(id,nyxI);
// Keep this index separate. A name alone must never imply a Nyx I position.
const nyxSites=new Map();
try{
 for(const [name,longitude] of require('../../data/sky/nyx-i.json')){
   const id=key(name);
   if(!id||!Number.isFinite(longitude)||Math.abs(longitude)>180)continue;
   nyxSites.set(id,nyxSites.has(id)?null:{site:name.toUpperCase(),b:nyxI,lon:longitude/360,half:360})
 }
}catch{nyxSites.clear()} // An absent site supplement still permits REF.
// Only match within an identified body. Keep opaque record keys intact:
// e.g. the same Nyx prefab prefix can describe dozens of different settlements.
Object.assign(aliases,{
 '斯坦顿一号星':'hurston','赫斯顿星':'hurston','十字军星':'crusader','弧光':'arccorp',
 '尼克斯一':'nyxi','尼克斯1号星':'nyxi','派罗一号星':'pyroi','派罗一':'pyroi','派罗i':'pyroi','派罗1':'pyroi',
 '派罗四号星':'pyroiv','派罗四':'pyroiv','派罗iv':'pyroiv','派罗4':'pyroiv',
 '布鲁姆':'bloom','繁花星':'bloom','莫诺克斯':'monox','终点星':'terminus','特米纳斯':'terminus',
 '伊格尼斯':'ignis','阿迪尔':'adir','法伊罗':'fairo','瓦特拉':'vatra',
 '塞林':'cellin','戴玛':'daymar','戴马尔':'daymar','耶拉':'yela','莉里亚':'lyria','瓦拉':'wala',
 '阿伯丁':'aberdeen','伊塔':'ita','玛格达':'magda','艾瑞尔':'arial','卡利俄佩':'calliope',
 '克利奥':'clio','欧忒耳佩':'euterpe'
});
const siteIndex=new Map();
// A route may point to another moon. Only a globally unique surface key can
// supply its solar time. Keep these lookups separate from actor locations.
const targets={ids:new Map(),labels:new Map()};
const opaque=x=>String(x||'').normalize('NFKC').toLowerCase().trim();
try{
 for(const [,planet,name,ids,other,zh] of require('../../data/sky/site-aliases.json')){
   const b=bodies.get(key(planet));if(!b)continue;
   const hits=b===nyxI?[nyxSites.get(key(name))]:(stops.get(key(name))||[]).filter(p=>p.b===b);
   if(hits.length!==1||!hits[0])continue;
   if(!siteIndex.has(b))siteIndex.set(b,{ids:new Map(),labels:new Map()});
   const {ids:codes,labels}=siteIndex.get(b);
   const add=(m,k)=>m.set(k,m.has(k)&&m.get(k)!==hits[0]?null:hits[0]);
   for(const id of ids){
     add(codes,opaque(id));add(targets.ids,opaque(id))
   }
   for(const label of [name,...other,...zh]){
     add(labels,key(label));add(targets.labels,key(label))
   }
 }
}catch{siteIndex.clear();targets.ids.clear();targets.labels.clear()}
function localized(index,rec){
 const {ids,labels}=index;
 const code=ids.get(opaque(rec?.id??rec));
 if(code)return code;
 const results=new Set();
 for(const raw of [rec?.id,rec?.displayName,typeof rec==='string'?rec:null]){
   if(!raw)continue;
   const str=String(raw).normalize('NFKC').trim();
   const hit=labels.get(key(str))||ids.get(opaque(str));
   if(hit){results.add(hit);continue}
   // Accept bilingual packs only at complete boundaries, never free text.
   if(!/[\u3400-\u9fff]/.test(str)||!/[a-z]/i.test(str))continue;
   const pair=str.match(/^(.+?)\s*[([【](.+)[)\]】]$/)||
     str.match(/^(.+?)\s*(?:\/|\|| - )\s*(.+)$/)||
     str.match(/^([\u3400-\u9fff]+)\s+([a-z0-9].*)$/i)||
     str.match(/^([a-z0-9].*?)\s+([\u3400-\u9fff]+)$/i);
   if(pair)for(const part of pair.slice(1)){
     const p=labels.get(key(part));if(p)results.add(p);
   }
 }
 return results.size>1?null:results.values().next().value
}
function surfaceTarget(rec){
 if(!rec)return;
 let site;
 for(const part of [rec.id,rec.displayName]){
   if(!part)continue;
   const k=key(part);
   if(bodies.has(k)||levskiKeys.has(k)||Object.hasOwn(systemNames,k))return;
   const hit=localized(targets,part);
   if(hit===null||hit&&site&&site!==hit)return;
   if(hit)site=hit
 }
 return site
}
// A more specific, unrecognized leaf might be an orbital station. Do not
// overwrite it with a nearby ground site just because both share a parent.
function bodyOnly(rows,site){
 return Array.isArray(rows)&&names(rows.at(-1)).some(k=>bodies.get(k)===site.b)
}
function navigation(rows,now=Date.now()){
 if(!Array.isArray(rows)||!rows.length)return;
 const tiers=rows.slice(0,12).map(names);
 const system=tiers[0].map(s=>systemNames[s.replace(/^starsystem|^system|starsystem$|system$|星系$/g,'')]).find(v=>typeof v==='string');
 let body,site;
 for(const tier of tiers){
   for(const k of tier){
     const b=bodies.get(k);
     if(b&&(!system||b.system===system))body=b;
     const matches=(stops.get(k)||[]).filter(x=>body?x.b===body:!system||x.b.system===system);
     if(matches.length===1&&(!site||matches[0].city))site=matches[0];
   }
 }
 if(site&&body&&site.b!==body)site=null;
 if(body===nyxI){
   // A port or asteroid is never a reference to its neighbouring planet.
   if(tiers.some(t=>t.some(k=>levskiKeys.has(k)||k==='delamar')))return {system};
 }
 const idx=siteIndex.get(body);
 if(idx){
   for(const row of rows.slice(0,12)){
     const match=localized(idx,row);
     if(match!==undefined)site=match;
   }
 }else if(body===nyxI){
   for(const tier of tiers){
     const found=tier.map(k=>nyxSites.get(k)).filter(Boolean);
     if(found.length)site=found.every(p=>p===found[0])?found[0]:null
   }
 }
 // Nyx can report the port directly, with or without the Delamar tier.
 // A bare asteroid/parent or a conflicting system is not an arrival.
 if((!system||system==='NYX')&&(!body||body.name==='DELAMAR')&&!site&&tiers.some(t=>t.some(k=>levskiKeys.has(k)))){
   return {system,body:'DELAMAR',site:'LEVSKI',city:'LEVSKI'}
 }
 const b=site?.b||body;if(!b)return system?{system}:undefined;
 // A missing clock must not erase the real place used by the flight director.
 if(!Number.isFinite(now))return site?
   {system,body:b.name,site:site.site,city:site.city,reference:false}:
   {system,body:b.name,site:b.name,reference:true};
 return solarTime(site,now,b,system)
}
function solarTime(site,now,b=site.b,system){
 const minute=Math.floor(1440*cycle((now-Date.UTC(2020,0,1))/b.period+b.origin+(site?.lon||0)));
 const data={system,body:b.name,minute,reference:!site};
 if(!site)return {...data,site:b.name,phase:'REF TIME'};
 const rise=Math.round(720-site.half),set=1440-rise;
 const phase=rise===0?'DAY':rise===720?'NIGHT':Math.abs(minute-rise)<=12?'SUNRISE':Math.abs(minute-set)<=12?'SUNSET':minute<rise||minute>set?'NIGHT':Math.abs(minute-720)<10?'NOON':minute<720?'MORNING':'AFTERNOON';
 return {...data,city:site.city,site:site.site,phase,rise,set}
}
// Normalize the display name and stable ID of a quantum target together.
// This only identifies the selected route. Never promote it into actor.nav.
const isLevskiTarget=destination=>!!destination&&names(destination).some(k=>levskiKeys.has(k));
module.exports={navigation,isLevskiTarget,surfaceTarget,solarTime,bodyOnly};
