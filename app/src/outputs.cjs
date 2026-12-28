'use strict';
const keys=['auto','sc','system','pin','pure'];
const valid=k=>keys.includes(k);
function unpack(k){
 return {suite:k==='pure'?'system':k==='pin'?'auto':k,pin:k==='pure'||k==='pin'}
}
function key({suite,pin}){
 return pin&&suite!=='sc'?(suite==='system'?'pure':'pin'):suite
}
function flight(r){return r.suite!=='system'&&!r.pin}
function demand(local,remote,a,b){
 return {link:!!((local&&a.suite!=='system')||(remote&&b.suite!=='system')),
  full:!!((local&&flight(a))||(remote&&flight(b))),
  sensors:!!((local&&a.suite!=='sc')||(remote&&b.suite!=='sc'))}
}
module.exports={valid,key,unpack,flight,demand};
