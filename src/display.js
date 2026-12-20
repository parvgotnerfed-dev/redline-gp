// Use the same logical viewport for rendering, HUD layout and pointer input.
export const mobile=matchMedia('(pointer:coarse)').matches||navigator.userAgentData?.mobile===true
export let width,height,rotated
export function layout(){
 rotated=mobile&&innerHeight>innerWidth
 width=rotated?innerHeight:innerWidth
 height=rotated?innerWidth:innerHeight
 const body=document.body
 body.style.width=width+'px'
 body.style.height=height+'px'
 body.classList.toggle('rotated',rotated)
}
layout()

// Fullscreen must be requested directly from a user gesture. If the browser
// declines either request, the rotated viewport still supports two thumbs.
export async function immersive(){
 if(!mobile)return
 const root=document.documentElement
 try{
  if(!document.fullscreenElement&&!document.webkitFullscreenElement){
   if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'})
   else root.webkitRequestFullscreen?.()
  }
 }catch{}
 try{await screen.orientation?.lock?.('landscape')}catch{}
}
