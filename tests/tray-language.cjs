'use strict';
// Exercise the shipped menu template and handlers without starting Windows,
// touching a real profile, or opening a telemetry connection.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');
const main=path.join(process.env.MERIDIAN_TEST_APP||path.resolve(__dirname,'../app'),'src/main.cjs');
const fromApp=createRequire(main);
const source=fs.readFileSync(main,'utf8');
function launch(config,argv=[]){
 let disk=config,menu,tooltip,writes=0;
 const noop=()=>{};
 const trayStub={setContextMenu:v=>menu=v,setToolTip:v=>tooltip=v};
 const fakeFs={
   mkdirSync:noop,
   readFileSync:file=>{assert.equal(path.basename(file),'display.json');return disk},
   writeFileSync:(file,data)=>{assert.equal(path.basename(file),'display.json');disk=data;writes++}
 };
 const electron={
   app:{setName:noop,setAppUserModelId:noop,setPath:noop,getPath:()=>'/mock',requestSingleInstanceLock:()=>false,quit:noop},
   screen:{getPrimaryDisplay:()=>({id:1}),getAllDisplays:()=>[{id:1},{id:2,bounds:{width:960,height:640},label:'Monitor B'}]},
   Menu:{buildFromTemplate:entries=>entries}
 };
 const ctx=vm.createContext({trayStub,__dirname:path.dirname(main),process:{argv},
   require:id=>{
     if(id==='electron')return electron;
     if(id==='node:fs')return fakeFs;
     if(id==='./profile.cjs')return {profileLocation:p=>p};
     if(id==='./hardware.cjs')return {};
     return fromApp(id)
   }});
 const run=code=>vm.runInContext(code,ctx);
 run(source);run('tray=trayStub;updateTray()');
 const item=(label,items=menu)=>{const entry=items.find(e=>e.label===label);assert.ok(entry,label);return entry};
 const languages=()=>item('Language / 语言').submenu;
 const choose=label=>item(label,languages()).click();
 const checked=()=>Array.from(languages().filter(e=>e.checked),e=>e.label);
 return {item,choose,checked,run,languages,get menu(){return menu},get tooltip(){return tooltip},get disk(){return disk},get writes(){return writes}}
}
test('Tray | fresh, legacy and invalid preferences start in English with both language choices',()=>{
 for(const cfg of [undefined,'{}','{bad','null','{"trayLanguage":"unknown"}','{"desktop":false}']){
   const a=launch(cfg);
   assert.deepEqual(a.checked(),['English']);assert.equal(a.item('Desktop display').type,'checkbox');
   assert.deepEqual(Array.from(a.languages(),e=>[e.label,e.type]),[['English','radio'],['简体中文','radio']]);
   a.choose('English');assert.equal(a.writes,0)
 }
});
test('Tray | switch immediately, reload, retain other settings and switch back without restarting output',()=>{
 const old={target:'2',steady:true,desktop:false,mobile:true,adapter:'Ethernet',other:27};
 const a=launch(JSON.stringify(old),['--desktop-only']);
 a.run("win={isDestroyed:()=>false};linkKind='connected';scene='flight';const original=win;updateTray()");
 const hint=a.tooltip;
 a.choose('简体中文');assert.deepEqual(a.checked(),['简体中文']);
 assert.equal(a.run('win===original&&localVisible()&&!mobile'),true);
 assert.equal(a.item('桌面副屏').checked,true);assert.equal(a.item('手机与平板').checked,false);
 assert.equal(a.item('显示位置').submenu[2].label,'显示器 1    960 × 640    Monitor B');
 assert.equal(a.item('警示灯常亮').checked,true);
 assert.match(a.menu[0].label,/实时监控/);a.item('遥测已连接');
 assert.equal(a.tooltip,hint);assert.match(a.tooltip,/LIVE.*Telemetry connected/);
 assert.deepEqual(JSON.parse(a.disk),{...old,trayLanguage:'zh-CN'});
 const b=launch(a.disk);assert.deepEqual(b.checked(),['简体中文']);
 assert.equal(b.item('桌面副屏').checked,false);assert.equal(b.item('手机与平板').checked,true);
 assert.match(b.tooltip,/PAUSED.*Waiting for a device/);
 b.item('警示灯常亮').click();assert.equal(JSON.parse(b.disk).trayLanguage,'zh-CN');
 assert.equal(JSON.parse(b.disk).steady,false);b.choose('English');
 assert.deepEqual(launch(b.disk).checked(),['English']);assert.equal(b.item('Steady warning lights').checked,false)
});
test('Tray | dynamic statuses, nested controls and all ship names survive a round trip',()=>{
 const a=launch('{}',['--demo']);
 a.run("review={command:op=>globalThis.action=op};bridge={active:true};linkKind='demo';lastSample={cpuSensorOk:true};updateTray()");
 const names=tree=>Array.from(tree.submenu.at(-1).submenu,m=>[m.label,Array.from(m.submenu,s=>s.label)]);
 const roster=names(a.item('Boarding controls')),labels=Array.from(a.menu,m=>m.label);
 a.choose('简体中文');
 assert.deepEqual(names(a.item('登舰演示控制')),roster);
 assert.equal(typeof a.item('返回实时监控').click,'function');
 assert.equal(a.item('设置遥测口令…').enabled,false);
 a.item('登舰演示控制').submenu[1].click();assert.equal(a.run('action'),'prev');
 assert.equal(a.item('重新连接').enabled,false);a.item('手机与平板 · 已连接');a.item('管理移动设备…');
 a.item(process.platform==='linux'?'CPU 传感器 · 部分读数可用':'CPU 传感器桥接 · 部分读数可用');a.item('离线演示');
 assert.match(a.tooltip,/DEMO.*Offline demo/);
 a.choose('English');assert.deepEqual(Array.from(a.menu,m=>m.label),labels)
});
test('Theme | desktop preference is local, live, bilingual and persists without changing temporary output flags',()=>{
 for(const cfg of ['{}','null','{bad','{"desktopTheme":"auto"}','{"desktopTheme":true}']){
  const a=launch(cfg);
  const choices=a.item('Desktop theme').submenu;
  assert.deepEqual(Array.from(choices,item=>[item.label,item.checked]),[['Dark',true],['Horizon Light',false]]);
  choices[0].click();assert.equal(a.writes,0)
 }
 const old={desktop:false,mobile:true,steady:true,target:'2',adapter:'test',custom:7};
 const a=launch(JSON.stringify(old),['--desktop-only']);
 a.run(`loaded=true;globalThis.channel=[];globalThis.phone=[];
  win={isDestroyed:()=>false,setBackgroundColor:v=>globalThis.color=v,
     webContents:{isDestroyed:()=>false,send:(k,v)=>channel.push([k,v])}};
  const same=win;bridge={active:true,send:(k,v)=>phone.push(k)};scene='flight';updateTray()`);
 a.item('Desktop theme').submenu[1].click();
 assert.equal(a.run('same===win&&scene==="flight"&&localVisible()'),true);
 assert.equal(a.run('color'),'#EFF1F5');
 assert.equal(a.run("channel[0][0]==='control'&&channel[0][1].theme==='light'&&channel[0][1].steady&&channel[0][1].visible"),true);
 assert.equal(a.run('phone.length'),0);
 assert.deepEqual(JSON.parse(a.disk),{...old,desktopTheme:'light'});
 const restored=launch(a.disk);assert.equal(restored.item('Desktop theme').submenu[1].checked,true);
 a.choose('简体中文');assert.equal(a.item('桌面主题').submenu[1].checked,true);
 a.item('桌面主题').submenu[0].click();
 assert.equal(a.run('channel.at(-1)[1].theme'),'dark');assert.equal(a.run('color'),'#090B0D');
 assert.equal(a.run('phone.length'),0);
 assert.deepEqual(JSON.parse(a.disk),{...old,trayLanguage:'zh-CN',desktopTheme:'dark'})
});
