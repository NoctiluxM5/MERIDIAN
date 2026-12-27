'use strict';
// Same 66 × 100 display outlines as the clock. No dashboard, scene or telemetry
// code runs on the pairing page. Keep the final positions fixed for all digits.
const pairingFigures=(()=>{
 const geometry=[
'M33 4 C14 4 5.2 16.2 5.2 36.6 L5.2 63.4 C5.2 83.8 14 96 33 96 C52 96 60.8 83.8 60.8 63.4 L60.8 36.6 C60.8 16.2 52 4 33 4 Z',
'M10 22 L37 5.6 L39.6 5.6 L39.6 99',
'M5.8 29.8 C6.9 13.7 18 4 34 4 C50.8 4 60 13.7 60 27 C60 38.1 54.6 45.5 42.2 56.4 L6.6 90 L6.6 94.8 L63 94.8',
'M6 5 L57.5 5 L57.5 8.3 L29 42 L29 43.9 L34.9 43.9 C52.4 43.9 61.2 53.2 61.2 69.3 C61.2 85.5 50.5 96 32.5 96 C15.4 96 5.8 87.3 4 72.2',
'M48 99 L48 5 L42.5 5 L3.9 65.6 L3.9 70.5 L66 70.5',
'M59 5.2 L11.7 5.2 L8.7 51.8 L10.6 51.8 C15.8 44.8 23.2 40.1 34.8 40.1 C51.9 40.1 61.4 51.1 61.4 67.1 C61.4 85 50.3 96 32.4 96 C16.9 96 6.4 87.9 4.7 73.6',
'M58.4 25.5 C56.1 11.2 47.9 4 33.7 4 C14.3 4 5.1 17.6 5.1 44.6 L5.1 61.6 C5.1 84.4 15.3 96 33.1 96 C50.8 96 61.2 84.2 61.2 66.6 C61.2 50.2 51.1 39.1 34.4 39.1 C17.2 39.1 5.6 51.1 5.6 66.6',
'M3 5.3 L60 5.3 L60 9 L18 99',
'M33 47.1 C17 47.1 8.4 38.9 8.4 25.8 C8.4 12.8 17.7 4 33 4 C48.3 4 57.6 12.8 57.6 25.8 C57.6 38.9 49 47.1 33 47.1 C15.2 47.1 4.9 56.7 4.9 71.4 C4.9 86 15.7 96 33 96 C50.3 96 61.1 86 61.1 71.4 C61.1 56.7 50.8 47.1 33 47.1 Z',
'M7.6 74.5 C9.9 88.8 18.1 96 32.3 96 C51.7 96 60.9 82.4 60.9 55.4 L60.9 38.4 C60.9 15.6 50.7 4 32.9 4 C15.2 4 4.8 15.8 4.8 33.4 C4.8 49.8 14.9 60.9 31.6 60.9 C48.8 60.9 60.4 48.9 60.4 33.4'
];
 const ns='http://www.w3.org/2000/svg';
 return (row,s,reduce=false)=>{
  if(!row.children.length)for(let j=0;j<6;j++){
   const cell=document.createElement('span'),svg=document.createElementNS(ns,'svg');
   svg.setAttribute('viewBox','-3 -3 72 106');
   svg.append(document.createElementNS(ns,'path'));cell.append(svg);row.append(cell)
  }
  Array.from(row.children).forEach((cell,j)=>{
   const svg=cell.firstChild,path=svg.firstChild;
   const d=geometry[+s[j]]||'';
   if(path.getAttribute('d')!==d){
    path.setAttribute('d',d);
    if(!reduce&&d&&svg.animate){
     svg.getAnimations?.().forEach(a=>a.cancel());
     svg.animate([{transform:'translateY(90%)',opacity:.2},{transform:'translateY(0)',opacity:1}],
      {duration:row.id==='figures'?340:155,delay:row.id==='figures'?j*24:0,easing:'cubic-bezier(.18,.84,.21,1)',fill:'backwards'})
    }
   }
   cell.classList.toggle('filled',!!d);
   cell.classList.toggle('next',j===s.length)
  })
 }
})();
