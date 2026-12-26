import {clamp,move,point,STEP} from './sim.js?v=13'

// The starting grid already carries names, IDs and liveries. Keep lap history
// in each update so skipping a congested frame cannot lose a lap or a crash.
const fields=['s','x','v','vx','steer','hit','crashes','damage','impact','wreck','done','laps','line','off','dnf']
export function pack(r){
 const packet={type:'frame',round:r.round,time:r.time,cars:r.cars.map(p=>fields.map(k=>p[k]))}
 // Leave dry frames unchanged. Older clients can ignore this extra tuple.
 if(r.wet)packet.tyres=r.cars.map(p=>[p.pressure||0,p.slip||0])
 return packet
}
export function unpack(m,grid){
 if(m.round!==grid.round||!Number.isFinite(m.time)||!Array.isArray(m.cars)||m.cars.length!==grid.cars.length)return
 const cars=[]
 for(let i=0;i<m.cars.length;i++){
  const row=m.cars[i],p={...grid.cars[i]}
  if(!Array.isArray(row)||row.length!==fields.length)return
  fields.forEach((k,j)=>p[k]=row[j])
  if(!Array.isArray(p.laps)||![p.s,p.x,p.v,p.vx,p.steer,p.hit].every(Number.isFinite))return
  if(grid.wet){
   const tyres=m.tyres?.[i]
   if(!Array.isArray(tyres)||tyres.length!==2||!tyres.every(n=>Number.isFinite(n)&&n>=0&&n<=1))return
   p.pressure=tyres[0];p.slip=tyres[1]
  }
  cars.push(p)
 }
 return {...grid,time:m.time,cars}
}

const mix=(a,b,t)=>a+(b-a)*t
const motion=['s','x','v','vx','steer']
function sample(a,b,t,lead){
 const p={...a}
 if(a.done||a.dnf)return p
 if(b){
  // Discrete events belong to the tick that confirmed them.
  for(const k of motion)p[k]=mix(a[k],b[k],t)
 }else if(lead>0){
  // Same along-track speed as the simulation, including corner radius.
  const k=point(a.s).curve
  p.s+=lead*Math.sqrt(Math.max(0,a.v*a.v-a.vx*a.vx))/clamp(1-k*a.x,.88,1.13)
  p.x=clamp(a.x+a.vx*lead,-10.15,10.15)
 }
 return p
}

// Use the same time for every driver's progress, including the camera car.
// Predict only the local controls and ease them back to the host's path.
// Never run predicted lap, contact or retirement events on the displayed car.
function predict(p,prev,input,dt,time,laps,wet){
 if(dt<=0||dt>.1||p.done||p.dnf||p.crashes!==prev.crashes||p.hit>0||Math.abs(p.s-prev.s)>13)return
 const q={...prev,laps:prev.laps.slice()}
 for(let left=dt;left>0;left-=STEP)move(q,input,Math.min(left,STEP),time-left,laps,wet)
 if(q.crashes!==p.crashes||q.done||q.dnf)return
 const keep=Math.exp(-dt*10)
 p.x+=clamp(q.x-p.x,-.95,.95)*keep
 p.vx=mix(p.vx,q.vx,keep)
 p.v=mix(p.v,q.v,keep)
 p.steer=mix(p.steer,q.steer,keep)
 if(wet){
  p.pressure=mix(p.pressure,q.pressure,keep)
  p.slip=mix(p.slip,q.slip,keep)
 }
}

// Use host simulation timestamps, never arrival spacing, to interpolate.
// The fastest recent delivery anchors the clock. Slew gently as latency
// changes, coast for at most 100 ms on a gap, then wait for fresh data.
const DELAY=.055,MAX_LEAD=.10
export class Playback{
 constructor(grid,now){
  this.grid=grid
  this.queue=[grid]
  this.offset=grid.time-now/1000
  this.last=now
  this.delay=DELAY;this.jitter=0;this.lastOffset=this.offset
  this.started=false
  this.current=grid
 }
 push(frame,now){
  if(frame.round!==this.grid.round||!Number.isFinite(frame.time)||frame.time<=this.queue.at(-1).time)return false
  const offset=frame.time-now/1000
  const variation=Math.min(.14,Math.abs(offset-this.lastOffset));this.lastOffset=offset
  this.jitter+=.12*(variation-this.jitter)
  const desired=clamp(DELAY+2*this.jitter,DELAY,.135)
  this.delay+=(desired-this.delay)*(desired>this.delay?.22:.025)
  // A suspended host can lose simulation time. Re-anchor instead of
  // spending several seconds stuck at the extrapolation limit.
  if(this.offset-offset>.25)this.offset=offset
  else this.offset=Math.max(offset,this.offset-Math.max(0,now-this.last)*.000015)
  this.last=now
  this.queue.push(frame)
  if(this.queue.length>24)this.queue.shift()
  return true
 }
 read(now,dt,id,input){
  const q=this.queue,prev=this.current,last=q.at(-1)
  const target=now/1000+this.offset-this.delay
  if(!this.started&&target<prev.time)return prev
  this.started=true
  const delta=target-(prev.time+dt)
  let time=prev.time+dt+clamp(delta*dt*4,-dt*.15,dt*.05)
  if(delta>.55||dt>.25)time=target
  time=clamp(time,Math.max(q[0].time,prev.time),last.time+MAX_LEAD)
  while(q.length>1&&q[1].time<=time)q.shift()
  const [a,b]=q,t=b?(time-a.time)/(b.time-a.time):0
  const cars=a.cars.map((car,i)=>{
   const p=sample(car,b?.cars[i],t,time-a.time)
   const old=prev.cars[i]
   // Ease corrections after coasting across a gap, without reversing travel.
   if(!p.done&&!p.dnf&&p.crashes===old.crashes&&time>0&&dt<.1){
    // Predicted throttle and steering are only for local feedback. Using
    // those velocities for distance would move the camera relative to a
    // rival travelling at exactly the same speed on the host.
    const motion=this.localMotion?.id===p.id?this.localMotion:old
    const expected=sample(motion,null,0,time-prev.time)
    if(Math.abs(p.s-expected.s)<4){
     p.s=Math.max(old.s,mix(expected.s,p.s,1-Math.exp(-dt*22)))
     if(p.id!==id&&Math.abs(p.x-expected.x)<1.5)p.x=mix(expected.x,p.x,1-Math.exp(-dt*25))
    }
   }
   if(p.id===id){
    this.localMotion=Object.assign(this.localMotion||{},p)
    if(time>0)predict(p,old,input,time-prev.time,time,a.laps,a.wet)
   }
   return p
  })
  return this.current={...a,time,cars}
 }
}

// Render between fixed physics ticks even at 90/144 Hz or uneven frame rates.
// Keep these poses separate from the state used for scoring and network sends.
export class Poses{
 constructor(r){
  this.before=r.cars.map(p=>({...p}))
  this.frame={...r,cars:r.cars.map(p=>({...p}))}
 }
 capture(r){
  r.cars.forEach((p,i)=>{
   const start=this.before[i]
   for(const k of motion)start[k]=p[k]
  })
 }
 render(r,bank){
  this.frame.time=r.time
  r.cars.forEach((p,i)=>{
   const out=Object.assign(this.frame.cars[i],p)
   if(!p.done&&!p.dnf)for(const k of motion)out[k]=mix(this.before[i][k],p[k],bank/STEP)
  })
  return this.frame
 }
}
