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
  Kruger:['KRIG','KRUG','Kruger Intergalactic'],MISC:['Musashi Industrial and Starflight Concern','Musashi Industrial & Starflight Concern'],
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
  'Bengal Carrier':['Bengal'],'Scorpius Wikelo Sneak Special':['Scorpius Wikelo','RSI_Scorpius_Stealth'],
  'Starlancer MAX':['Starlancer Max'],'Fury':['Fury Base'],'MPUV Cargo':['MPUV 1C'],'MPUV Personnel':['MPUV 1P','ARGO_MPUV_Transport'],
  'P-52 Merlin':['Merlin','P52'],'P-72 Archimedes':['Archimedes','P72'],
  'Guardian QI':['Guardian Quantum Interdiction'],'L-21 Wolf':['L21'],'L-22 Alpha Wolf':['L22'],
  'Ares Star Fighter Ion':['Ares Ion','Starfighter Ion'],'Ares Star Fighter Inferno':['Ares Inferno','Starfighter Inferno'],
  'Mauler':['Mauler Destroyer'],
  'F7C Hornet Wildfire Mk I':['F7C Hornet Wildfire','F7C Wildfire','Hornet F7C Wildfire Mk I'],
  'F7C-M Super Hornet Heartseeker Mk I':['F7C-M Super Hornet Heartseeker','F7C-M Heartseeker','Super Hornet Heartseeker'],
  'F8A Lightning':['ANVL_Lightning_F8'],'F8C Lightning':['ANVL_Lightning_F8C_Plat'],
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
 const keyOf=input=>canonical(input).replace(/^vehicle/,'')
   .replace(/mark(i{1,2}|iv|v|[1245])(?=[a-z]|$)/g,'mk$1')
   .replace(/mk([1245])(?=[a-z]|$)/g,(_,n)=>'mk'+({1:'i',2:'ii',4:'iv',5:'v'}[n]));
 function register(label,ship){
   const k=keyOf(label);add(k,ship);
   if(ship.maker==='Mirai')add('misc'+k,ship);
   for(const [p,manufacturer] of makers)if(ship.maker===manufacturer)add(p+k,ship)
 }
 const hulls=new Map(FleetData.ships.map(ship=>[ship.model,ship]));
 for(const original of FleetData.ships){
   // Preserve the catalogue identity, with the standard Scorpius geometry in both views.
   const ship=original.model==='Scorpius Wikelo Sneak Special'
     ?{...hulls.get('Scorpius'),model:original.model}:original;
   const n=ship.model,list=[n,...(aliases[n]||[])];
   if(ship.classId)add(keyOf(ship.classId),ship);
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
   for(const label of list)register(label,ship)
 }
 // Exact game titles and class IDs only. The display copy shares geometry,
 // never replaces telemetry or promotes PYAM rewards to Executive editions.
 const editions=[
   ["A2 Hercules Starlifter","A2 Hercules Starlifter Wikelo War Special","CRUS_Starlifter_A2_Collector_Military"],
   ["Apollo Triage","Apollo Triage Wikelo Sneak Special","RSI_Apollo_Triage_Collector_Stealth"],
   ["Ares Star Fighter Inferno","Ares Star Fighter Inferno Wikelo War Special","CRUS_Starfighter_Inferno_Collector_Military"],
   ["Ares Star Fighter Ion","Ares Star Fighter Ion Wikelo Sneak Special","CRUS_Starfighter_Ion_Collector_Stealth"],
   ["Asgard","Asgard Wikelo War Special","ANVL_Asgard_Collector_Military"],
   ["C1 Spirit","C1 Spirit Wikelo Special","CRUS_Spirit_C1_Civilian"],
   ["Caterpillar","Caterpillar Pirate","DRAK_Caterpillar_Pirate"],
   ["Clipper","Clipper Wikelo War Special","DRAK_Clipper_Collector_Military"],
   ["Constellation Mk IV Taurus","Constellation Mk IV Taurus Wikelo War Special","RSI_Constellation_Taurus_GS_Military"],
   ["Corsair","Corsair PYAM Exec","DRAK_Corsair_Exec_Military","DRAK_Corsair_Exec_StealthIndustrial"],
   ["Cutlass Black","Cutlass Black PYAM Exec","DRAK_Cutlass_Black_Exec_Military","DRAK_Cutlass_Black_Exec_Stealth"],
   ["F7A Hornet Mk II","Hornet F7A Mk II PYAM Exec","ANVL_Hornet_F7A_Mk2_Exec_Military","ANVL_Hornet_F7A_Mk2_Exec_Stealth"],
   ["F7C-M Super Hornet Mk II","F7 Hornet Mk Wikelo","ANVL_Hornet_F7_Mk2_Collector_Mod"],
   ["F7C-M Super Hornet Mk II","F7C-M Hornet Heartseeker Mk II","ANVL_Hornet_F7CM_Mk2_Heartseeker"],
   ["F8C Lightning","F8C Lightning PYAM Exec","ANVL_Lightning_F8C_Exec_Military","ANVL_Lightning_F8C_Exec_Stealth"],
   ["F8C Lightning","F8C Lightning Wikelo Sneak Special","ANVL_Lightning_F8C_Collector_Stealth"],
   ["F8C Lightning","F8C Lightning Wikelo War Special","ANVL_Lightning_F8C_Collector_Military"],
   ["Fortune","Fortune Teach's Special","MISC_Fortune_Teach"],
   ["Fortune","Fortune Wikelo Special","MISC_Fortune_Collector_Industrial"],
   ["Gladius","Gladius Dunlevy","AEGS_Gladius_Dunlevy"],
   ["Golem","Golem Alliance","DRAK_Golem_BTALA"],
   ["Golem","Golem Teach's Special","DRAK_Golem_Teach"],
   ["Golem","Golem Wikelo Work Special","DRAK_Golem_Collector_Indust"],
   ["Guardian","Guardian Wikelo War Special","MRAI_Guardian_Military"],
   ["Guardian MX","Guardian MX Wikelo War Special","MRAI_Guardian_MX_Collector_Military"],
   ["Guardian QI","Guardian QI Wikelo Special","MRAI_Guardian_QI_Collector_Indust"],
   ["Idris-P","Idris-P Wikelo War Special","AEGS_Idris_P_Collector_Military"],
   ["Intrepid","Intrepid Wikelo Work Special","CRUS_Intrepid_Collector_Indust"],
   ["Ironclad","Ironclad Wikelo Work Special","DRAK_Ironclad_Collector_Industrial"],
   ["Ironclad Assault","Ironclad Assault Wikelo War Special","DRAK_Ironclad_Assault_Collector_Military"],
   ["L-21 Wolf","L-21 Wolf Wikelo Sneak Special","KRIG_L21_Wolf_Collector_Stealth"],
   ["L-21 Wolf","L-21 Wolf Wikelo War Special","KRIG_L21_Wolf_Collector_Military"],
   ["L-22 Alpha Wolf","L-22 Alpha Wolf Wikelo War Special","KRIG_L22_AlphaWolf_Collector_Military"],
   ["M80","M80 Wikelo Sneak Special","ORIG_m80_Collector_Stealth"],
   ["MOLE","MOLE Alliance","ARGO_MOLE_BTALA"],
   ["MOLE","MOLE Teach's Special","ARGO_MOLE_Teach"],
   ["Meteor","Meteor PYAM Exec","RSI_Meteor_Collector_Military"],
   ["Meteor","Meteor Wikelo Sneak Special","RSI_Meteor_Collector_Stealth"],
   ["Mustang Alpha","Mustang CitizenCon 2948 Edition","CNOU_Mustang_Alpha_CitizenCon2018"],
   ["Nomad","Nomad Teach's Special","CNOU_Nomad_Teach"],
   ["P-72 Archimedes","P-72 Archimedes Emerald","KRIG_P72_Archimedes_Emerald"],
   ["Pitbull","Pitbull Wikelo Sneak Special","DRAK_Pitbull_Collector_Stealth"],
   ["Polaris","Polaris Wikelo Special","RSI_Polaris_Collector_Military"],
   ["Prospector","Prospector Alliance","MISC_Prospector_BTALA"],
   ["Prospector","Prospector Wikelo Work Special","MISC_Prospector_Collector_Indust"],
   ["Prowler Utility","Prowler Utility Wikelo Work Special","ESPR_Prowler_Utility_Collector_Indust"],
   ["RAFT","RAFT Wikelo Work Special","ARGO_RAFT_Collector_Indust"],
   ["Reclaimer","Reclaimer Teach's Special","AEGS_Reclaimer_Teach"],
   ["Sabre Firebird","Sabre Firebird Wikelo War Special","AEGS_Sabre_Firebird_Collector_Milt"],
   ["Sabre Peregrine","Sabre Peregrine Wikelo Speedy Special","AEGS_Sabre_Peregrine_Collector_Competition"],
   ["Starfarer","Starfarer Teach's Special","MISC_Starfarer_Teach"],
   ["Starlancer MAX","Starlancer MAX Wikelo Work Special","MISC_Starlancer_Max_Collector_Indust"],
   ["Starlancer TAC","Starlancer TAC Wikelo War Special","MISC_Starlancer_TAC_Collector_Military"],
   ["Starlite","Starlite Wikelo Work Special","MISC_Starlite_Collector_Industrial"],
   ["Syulen","Syulen PYAM Exec","GAMA_Syulen_Exec_Military","GAMA_Syulen_Exec_Stealth"],
   ["Terrapin Medic","Terrapin Medic Wikelo Savior Special","ANVL_Terrapin_Medic_Collector_Medic"],
   ["Tiburon","Tiburon Wikelo War Special","AEGS_Tiburon_Collector_Military"],
   ["Valkyrie","Valkyrie Liberator","ANVL_Valkyrie_CitizenCon"],
   ["Vulture","Vulture Teach's Special","DRAK_Vulture_Teach"],
   ["Zeus Mk II CL","Zeus Mk II CL Wikelo Work Special","RSI_Zeus_CL_Collector_Indust"],
   ["Zeus Mk II ES","Zeus Mk II ES Wikelo Work Special","RSI_Zeus_ES_Collector_Indust"]
 ];
 for(const [model,displayName,...codes] of editions){
   const entry={...hulls.get(model),displayName};
   register(displayName,entry);
   for(const code of codes)add(keyOf(code),entry)
 }
 // Other observed spellings. Preserve an explicit longer title when the
 // class identifies the same edition (e.g. Liberator Edition).
 function titleAlias(model,displayName,labels=[]){
   const entry={...hulls.get(model),displayName};
   for(const title of [displayName,...labels])register(title,entry)
 }
 titleAlias('MPUV','MPUV Tractor',['ARGO_MPUV_Tractor']);
 titleAlias('F7C-M Super Hornet Heartseeker Mk I','F7C-M Hornet Heartseeker Mk I',
   ['F7CM Heartseeker Mk I','F7CM Mk I Heartseeker','F7CM Hornet Mk I Heartseeker']);
 titleAlias('F7C-M Super Hornet Mk II','F7C-M Super Hornet Heartseeker Mk II',
   ['F7CM Heartseeker Mk II','F7CM Mk II Heartseeker']);
 titleAlias('Valkyrie','Valkyrie Liberator Edition',['ANVL_Valkyrie_Liberator']);
 titleAlias('Caterpillar','Caterpillar Pirate Edition');
 titleAlias('Mustang Alpha','Mustang Alpha Vindicator');
 function lookup(m){
   if(!m)return null;
   const maker=makers.get(canonical(m.manufacturer));
   function resolve(input){
    if(!input)return null;
    const k=keyOf(input);
    if(maker==='Esperia'&&(k==='vnclscythe'||k==='scythe'||k==='vanduulscythe'||k==='esperiascythe'))
      return hulls.get('Scythe');
    const r=names.get(k);
    if(!r)return null;
    if(!maker||r.maker===maker||maker==='MISC'&&r.maker==='Mirai')return r;
    // Three Esperia reproductions retain the Vanduul class prefix.
    if(maker==='Vanduul'&&r.maker==='Esperia'&&r.classId&&canonical(r.classId)===k)return r;
    return null
   }
   // ARGO_MPUV is Cargo as a class ID, but "Argo MPUV" is also a
   // legitimate manufacturer-prefixed display name for the tractor.
   const byClass=resolve(keyOf(m.code)==='argompuv'?'MPUV Cargo':m.code);
   const named=resolve(m.name);
   if(byClass&&named?.model===byClass.model&&named.displayName){
     if(!byClass.displayName||named.displayName.startsWith(byClass.displayName+' '))return named
   }
   if(byClass?.base||byClass?.displayName)return byClass;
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
