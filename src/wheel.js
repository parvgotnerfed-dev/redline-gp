// Turn relative to the contact point so grabbing anywhere on the rim is neutral.
const lock=Math.PI/2
export class Wheel{
 constructor(el,rotated=()=>false){
  this.el=el
  this.reset()
  el.onpointerdown=e=>{
   if(this.id!==null||e.button!==0)return
   e.preventDefault()
   el.setPointerCapture(e.pointerId)
   this.id=e.pointerId
   const rect=el.getBoundingClientRect()
   this.radius=rect.width/2
   this.cx=rect.left+this.radius
   this.cy=rect.top+this.radius
   this.x=e.clientX-this.cx
   this.y=e.clientY-this.cy
   // A drag starting on the hub works like a horizontal slider.
   this.rotated=rotated()
   this.slide=Math.hypot(this.x,this.y)<this.radius*.48
   el.classList.add('held')
  }
  el.onpointermove=e=>{
   if(e.pointerId!==this.id)return
   const x=e.clientX-this.cx,y=e.clientY-this.cy
   let delta
   if(this.slide)delta=(this.rotated?y-this.y:x-this.x)/this.radius*lock
   else{
    // Signed shortest arc, including across the -pi / pi boundary.
    const nearHub=Math.min(Math.hypot(x,y),Math.hypot(this.x,this.y))<this.radius*.25
    delta=nearHub?0:Math.atan2(this.x*y-this.y*x,this.x*x+this.y*y)
   }
   this.x=x;this.y=y
   this.angle=Math.max(-lock,Math.min(lock,this.angle+delta))
   el.firstElementChild.style.transform='rotate('+this.angle+'rad)'
  }
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
   if(e.pointerId===this.id)this.reset()
  }
 }
 get turn(){
  // Ignore two degrees of thumb jitter around centre.
  return Math.sign(this.angle)*Math.max(0,(Math.abs(this.angle)/lock*90-2)/88)
 }
 reset(){
  this.id=null;this.angle=0
  this.el.classList.remove('held')
  this.el.firstElementChild.style.transform='rotate(0rad)'
 }
}
