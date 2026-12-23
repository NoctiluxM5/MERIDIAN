'use strict';
// Per-ship data is immutable in the renderer. Only the active paths are rasterised.
const Fleet=(()=>{
 const names=new Map(),makers=new Map(),paths=new Map();
 const canonical=x=>String(x||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
 const labels={
  Aegis:['AEGS','Aegis Dynamics'],Anvil:['ANVL','Anvil Aerospace'],Aopoa:['AOPO','AOP','XNAA'],
  Argo:['ARGO Astronautics'],Banu:['BANU Souli'], 'Consolidated Outland':['CNOU','CO'],
  Crusader:['CRUS','Crusader Industries'],Drake:['DRAK','Drake Interplanetary'],
  Esperia:['ESPR'],Gatac:['GAMA','Gatac Manufacture'],"Grey's":['GREY','GLSN',"Grey's Market"],
  Kruger:['KRIG','KRUG','Kruger Intergalactic'],MISC:['Musashi Industrial and Starflight Concern'],
  Mirai:['MRAI','MIRAI'],Origin:['ORIG','Origin Jumpworks','Origin Jumpworks GmbH'],
  RSI:['Roberts Space Industries'],Vanduul:['VNCL','VNDU']
 };
 const aliases={
  'Idris-M':['Idris M Railgun','Idris M Frigate','Idris M Military'],'Idris-P':['Idris P Frigate'],
  'C8R Pisces Rescue':['C8R Pisces','Pisces C8R'],'C8 Pisces':['Pisces C8'],'C8X Pisces Expedition':['C8X Pisces','Pisces C8X'],
  'Avenger Stalker':['Avenger'],'85X Limited':['85X'],'M50 Interceptor':['M50'],'600i':['600i Explorer','600i Exploration'],
  'Mercury Star Runner':['Mercury','Mercury StarRunner','MSR'],'MOTH':['Moth'],'Cutlass Black':['Cutlass'],'Khartu-al':['Khartu Al','Xian Scout'],
  'Talon Shrike':['Talon Shrike Missile'],'Prospector':['Prospector Base'],'Reliant Kore':['Reliant'],
  'Gladiator':['T8C Gladiator'],'Guardian':['Guardian Base'],
  'Scorpius Antares':['Scorpius EMP'],'890 Jump':['890J'],'MOLE':['Mole Base'],
  'F7C-M Super Hornet Mk I':['Hornet F7CM','Super Hornet','F7CM Super Hornet'],
  'F7C-S Hornet Ghost Mk I':['Hornet F7CS','F7CS Ghost'],'F7C-R Hornet Tracker Mk I':['Hornet F7CR','F7CR Tracker'],
  'Bengal Carrier':['Bengal'],'Scorpius Wikelo Sneak Special':['Scorpius Wikelo'],
  'Starlancer MAX':['Starlancer Max'],'Fury':['Fury Base'],'MPUV Cargo':['MPUV 1C'],'MPUV Personnel':['MPUV 1P'],
  'P-52 Merlin':['Merlin','P52'],'P-72 Archimedes':['Archimedes','P72'],
  'Guardian QI':['Guardian Quantum Interdiction'],'L-21 Wolf':['L21'],'L-22 Alpha Wolf':['L22'],
  'Ares Star Fighter Ion':['Ares Ion','Starfighter Ion'],'Ares Star Fighter Inferno':['Ares Inferno','Starfighter Inferno'],
  'Mauler':['Mauler Destroyer'],
  'F7C Hornet Wildfire Mk I':['F7C Hornet Wildfire','F7C Wildfire','Hornet F7C Wildfire Mk I'],
  'F7C-M Super Hornet Heartseeker Mk I':['F7C-M Super Hornet Heartseeker','F7C-M Heartseeker','Super Hornet Heartseeker'],
  'F8C Lightning Executive Edition':['F8C Executive Edition','F8C Executive','Lightning F8C Executive Edition','F8C Lightning Exec'],
  '600i Executive-Edition':['600i Executive','600i Exec','600i Explorer Executive Edition'],
  'Gladius Pirate Edition':['Gladius Pirate']
 };
 for(const [maker,prefixes] of Object.entries(labels)){
   for(const p of [maker,...prefixes])makers.set(canonical(p),maker)
 }
 function add(key,rec){
   if(!key)return;
   if(!names.has(key))names.set(key,rec);
   else if(names.get(key)!==rec)names.set(key,null)
 }
 for(const ship of FleetData.ships){
   const n=ship.model,list=[n,...(aliases[n]||[])];
   if(ship.classId)add(canonical(ship.classId),ship);
   if(/^(Constellation|Zeus|Aurora) /.test(n))list.push(n.replace(/ Mk [IV]+/,''));
   if(/^(A2|C2|M2) Hercules/.test(n))list.push(n.slice(0,2),n.slice(0,-11),'Hercules '+n.slice(0,2));
   // Reserve short class names (e.g. F8C) for the standard hull.
   if(!ship.base&&/^F[78]/.test(n)){
     const mod=n.split(' ')[0],mk=n.endsWith('Mk II')?' Mk II':'';
     if(mod.startsWith('F8'))list.push('Lightning '+mod);
     if(mod.startsWith('F7'))list.push('Hornet '+mod+(mk||' Mk I'),mod+' Hornet'+(mk||' Mk I'));
     list.push(mod+mk,'Hornet '+mod+mk,mod+mk+' Hornet');
     if(!mk)list.push(n.replace(' Mk I',''),mod+' Mk I')
   }
   if(n.endsWith(' Spirit'))list.push('Spirit '+n.slice(0,2));
   for(const label of list){
     const k=canonical(label);add(k,ship);
     if(ship.maker==='Mirai')add('misc'+k,ship);
     for(const [p,manufacturer] of makers)if(ship.maker===manufacturer)add(p+k,ship)
   }
 }
 function lookup(m){
   if(!m)return null;
   const maker=makers.get(canonical(m.manufacturer));
   function resolve(input){
    if(!input)return null;
    const k=canonical(input).replace(/^vehicle/,'').replace(/mk([1245])(?=[a-z]|$)/g,(_,n)=>'mk'+({1:'i',2:'ii',4:'iv',5:'v'}[n]));
    const r=names.get(k);
    if(!r)return null;
    if(!maker||r.maker===maker||maker==='MISC'&&r.maker==='Mirai')return r;
    // Three Esperia reproductions retain the Vanduul class prefix.
    if(maker==='Vanduul'&&r.maker==='Esperia'&&r.classId&&canonical(r.classId)===k)return r;
    return null
   }
   const byClass=resolve(m.code);
   if(byClass?.base)return byClass;
   const named=resolve(m.name);
   // A variant name may refine its own base class, never an unrelated class.
   if(byClass&&named?.base===byClass.model)return named;
   return byClass||named
 }
 function shape(id){
   if(!paths.has(id)){
     if(paths.size>=12)paths.delete(paths.keys().next().value);
     paths.set(id,new Path2D(FleetData.paths[id]))
   }
   return paths.get(id)
 }
 function center(m,x,y,r,ink){
    const rec=lookup(m);
    if(!rec?.top)return false;
    const [id,rad]=rec.top,scale=r/rad;
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.fillStyle=ink;ctx.fill(shape(id),'evenodd');ctx.restore();
    return true
 }
 // One cached scan of the active hull gives the wave tips a real destination.
 // Each row holds the port / starboard edges in the local 332-unit view.
 let active,edges;
 function profile(plan){
   if(active===plan)return;
   const a=document.createElement('canvas');a.width=a.height=360;
   const g=a.getContext('2d',{willReadFrequently:true}),k=166/plan[1];
   g.translate(180,180);g.scale(k,k);g.fill(shape(plan[0]),'evenodd');
   const pixels=g.getImageData(0,0,360,360).data,rows=[];
   for(let y=0;y<360;y++){
     let left=360,right=-1;
     for(let x=0;x<360;x++)if(pixels[4*(y*360+x)+3]>20){left=Math.min(left,x);right=x}
     if(right>=left)rows.push([left-180,right-179,y-179.5])
   }
   edges=rows.length?rows:[[0,0,0]];active=plan
 }
 function point(plan,k,sign,f,x,y){
   profile(plan);
   const z=cl(f)*(edges.length-1),i=floor(z),j=min(i+1,edges.length-1),a=edges[i],b=edges[j];
   const index=sign>0?1:0;
   return [x+k*mix(a[index],b[index],z-i),y+(.53+.47*k)*mix(a[2],b[2],z-i)]
 }
 function wire(plan,x,y,r,opacity,sweep){
   if(opacity<=.0001)return;
   profile(plan);
   const path=shape(plan[0]),scale=r/plan[1];
   isolate(opacity,()=>{
     ctx.translate(x,y);ctx.scale(scale,scale);
     ctx.fillStyle=themeColor('#151B1F','#E6EBF0');ctx.fill(path,'evenodd');
     ctx.save();ctx.clip(path,'evenodd');ctx.scale(plan[1]/166,plan[1]/166);
     ctx.lineJoin='round';
     for(let i=0;i<24;i++){
       const k=.043+.957*(i+.5)/23.5,shine=bell(sweep-.09-k*.73,.126);
       ctx.lineWidth=1.05+.7*shine;ctx.strokeStyle=color(color(themeColor('#293035','#B4BFCB'),themeColor('#50606A','#667588'),k*k),INK,shine*.6);
       ctx.beginPath();
       for(let d=0;d<2;d++){
         ctx.moveTo(k*edges[0][d],edges[0][2]*(.53+.47*k));
         for(let n=1;n<edges.length;n+=2)ctx.lineTo(k*edges[n][d],edges[n][2]*(.53+.47*k))
       }
       ctx.stroke()
     }
     ctx.restore();
     ctx.lineWidth=2.3/scale;ctx.lineJoin='round';ctx.strokeStyle=INK;ctx.stroke(path)
   })
 }
 return {lookup,shape,center,point,wire}
})();
