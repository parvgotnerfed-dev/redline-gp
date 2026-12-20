// Brief drivetrain response when getting back on power after real braking.
// This is a local cue only. It never changes traction, speed or race timing.
export class Throttle{
 constructor(){this.reset()}
 reset(){this.braking=0;this.gap=1;this.age=1;this.strength=0;this.value=0}
 update(dt,p,input){
  if(!p||p.dnf||p.done||p.hit>0||dt>.32){this.reset();return 0}
  if(input.brake){
   if(this.gap>0)this.braking=0
   this.braking+=dt
   this.gap=0;this.strength=0
  }else{
   this.gap+=dt
   if(input.gas&&this.braking>=.12&&this.gap<.45&&p.v<90){
    this.strength=Math.min(1,this.braking*3.6)*(1-this.gap*.9)*Math.min(1,(94-p.v)/25)
    this.age=0
   }
   if(input.gas||this.gap>=.45)this.braking=0
   if(!input.gas)this.strength*=Math.exp(-dt*10)
  }
  this.age+=dt
  const t=Math.min(1,this.age/.85)
  this.value=this.strength*6.75*t*(1-t)**2
  return this.value
 }
}
