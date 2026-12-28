// Match the two endpoints of the journey to the flight display's 960 × 640
// drawing coordinates. No device geometry is involved at either endpoint.
export const surfaces=['#080a0c','#ffffff']
export function arrangement(w,h,phone,final=false){
 const short=!phone&&h<540
 const width=phone?Math.min(w,h*.744):short?Math.min(w*.54,h*.952):Math.min(w*.497,h*.866)
 const scale=width/960
 const x=w*(phone?.5:short?.714:.728)
 const y=h*(phone?(final?.596:.548):.452)
 const left=x-width/2,top=y-width/3
 return {x,y,width,left,top,scale,hubX:left+718*scale,hubY:top+270*scale}
}
