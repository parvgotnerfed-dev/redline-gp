// Use the same logical viewport for rendering, HUD layout and pointer input.
export const mobile=matchMedia('(pointer:coarse)').matches||navigator.userAgentData?.mobile===true||
 (navigator.maxTouchPoints>0&&matchMedia('(any-pointer:coarse)').matches&&Math.min(screen.width,screen.height)<1024)
export let width,height,rotated
export function layout(){
 const vv=window.visualViewport
 const fit=mobile&&vv&&vv.scale===1&&document.activeElement?.tagName!=='INPUT'
 const w=Math.round(fit?vv.width:innerWidth),h=Math.round(fit?vv.height:innerHeight)
 if(!w||!h)return false
 const turn=mobile&&h>w
 const nextW=turn?h:w,nextH=turn?w:h
 if(width===nextW&&height===nextH&&rotated===turn)return false
 width=nextW;height=nextH;rotated=turn
 const body=document.body
 body.style.width=width+'px'
 body.style.height=height+'px'
 body.style.setProperty('--viewport-width',w+'px')
 body.classList.toggle('rotated',rotated)
 return true
}
layout()

export const fullscreen=()=>!!(document.fullscreenElement||document.webkitFullscreenElement||
 document.webkitIsFullScreen||navigator.standalone||matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches)

// Invoke synchronously from the player's own tap, including on guest devices.
// Older WebKit methods can return void and report success via fullscreenchange.
export async function immersive(){
 if(!mobile||fullscreen())return
 const root=document.documentElement
 const webkit=root.webkitRequestFullscreen||root.webkitRequestFullScreen
 if(root.requestFullscreen&&document.fullscreenEnabled!==false){
  try{
   await root.requestFullscreen({navigationUI:'hide'})
   return
  }catch{
   try{await root.requestFullscreen();return}catch{}
  }
 }
 try{await webkit?.call(root)}catch{}
}
export function lockLandscape(){
 if(mobile&&fullscreen()){
  try{screen.orientation?.lock?.('landscape')?.catch(()=>{})}catch{}
 }
}
