import test from 'node:test'
import {pack,unpack,Playback,Poses} from './playback.js'
import assert from 'node:assert/strict'
import {L,STEP,point,driver,move,ranking,obstacles,tick,TOP,levels,opponents,selectCircuit,circuits} from './sim.js'
import {Wheel} from './wheel.js'
import {Throttle} from './throttle.js'

test('track closes and lateral offsets stay perpendicular',()=>{
 assert.deepEqual(point(0),point(L))
 for(let i=0;i<L;i+=7){
  let a=point(i),b=point(i,6)
  assert.ok(Math.abs(Math.hypot(b.z-a.z,b.x-a.x)-6)<1e-6)
 }
})
test('line crossings interpolate between simulation steps',()=>{
 let p=driver('a','A',0,0)
 Object.assign(p,{v:60,s:L-.23,line:0})
 move(p,{turn:0},STEP,85,1)
 assert.ok(p.done>85.003&&p.done<85.005)
 assert.equal(p.laps[0],p.done)
})
test('impacts cost speed, a clear pass costs nothing',()=>{
 for(let o of obstacles)for(let side of [1,-1]){
  let p=driver(0,'P',0,0)
  Object.assign(p,{s:o.s-3.3,x:o.side*side*5,v:80})
  move(p,{gas:true,turn:0},STEP,10,3)
  assert.equal(p.crashes,side===1?1:0)
  assert.ok(side===1?p.v<21:p.v>79)
 }
})
test('all paints have identical performance',()=>{
 let cars=Array.from({length:12},(_,i)=>driver(i,'P',i,0))
 for(let i=0;i<4000;i++)for(let p of cars)move(p,{gas:true,turn:Math.sin(i*.002)},STEP,i*STEP,3)
 assert.equal(new Set(cars.map(p=>p.s)).size,1)
})
test('gentle bends need more steering without changing the AI racing line',()=>{
 const speed=78
 for(const sign of [-1,1]){
  let s=0
  while(s<L){
   const load=sign*point(s).curve*speed**2
   if(load>5&&load<15)break
   s++
  }
  assert.ok(s<L)
  const load=point(s).curve*speed**2
  for(const [bot,unassisted] of [[0,.60],[1,.48]]){
   const p={...driver('car','Car',0,0,bot),s,x:0,v:speed}
   move(p,{turn:0},STEP,0,1)
   assert.ok(Math.abs(p.vx+load*unassisted*STEP)<1e-8)
  }
 }
})
test('unsteered throttle loses a Grand Prix',()=>{
 let cars=[driver('user','A',0,0),driver(1,'Rival',1,1,.73)]
 let r={time:0,laps:3,cars}
 while(!cars[1].done&&r.time<440)tick(r,{user:{gas:true,turn:0}})
 console.log('Flat out',cars[0].s,'m, impacts',cars[0].crashes,'Rival',cars[1].done)
 assert.ok(cars[0].crashes>3&&cars[1].done)
 assert.equal(ranking(r)[0],cars[1])
})
for(let pace of [.73,.87,.98])test('full grid at pace '+pace,()=>{
 let cars=Array.from({length:8},(_,i)=>driver(i,'AI',i,i,pace-.029*i)),r={time:0,laps:3,cars}
 while(r.time<500&&cars.some(p=>!p.done))tick(r,{})
 console.log(cars.map(a=>[+a.done.toFixed(3),a.crashes]))
 for(let p of cars){assert.ok(p.done);assert.equal(p.laps.length,3);assert.ok(p.v<=TOP)}
})
function strike(p,v,now=1){
 const o=obstacles[0]
 Object.assign(p,{s:o.s-3.201,x:o.side*5,v,vx:0,hit:0})
 move(p,{turn:0,gas:true},STEP,now,3)
}
test('low speed contact costs no condition and the hit cooldown prevents double damage',()=>{
 let p=driver('a','A',0,0)
 strike(p,15);assert.equal(p.damage,0)
 strike(p,TOP);assert.equal(p.damage,22)
 p.x=-6;p.v=90
 move(p,{turn:0,gas:true},STEP,1.01,3)
 assert.equal(p.damage,22)
})
test('a survivable first hit leaves power intact, critical damage gradually slows the car',()=>{
 let speeds=[0,22,50,78,98].map(damage=>{
  const p=driver('a','A',0,0)
  Object.assign(p,{damage,v:94,x:0})
  move(p,{turn:0,gas:true},STEP,1,3)
  return p.v
 })
 assert.deepEqual(speeds.slice(0,3),[94,94,94])
 assert.ok(speeds[2]>speeds[3]&&speeds[3]>speeds[4]&&speeds[4]>86)
})
test('five flat-out barrier hits retire one driver and leave the other free to finish',()=>{
 let a=driver('a','A',0,0),b=driver('b','B',2,1)
 for(let i=0;i<4;i++){strike(a,TOP,2*i);assert.equal(a.dnf,false)}
 strike(a,TOP,8)
 assert.equal(a.damage,100);assert.equal(a.wreck,8);assert.equal(a.dnf,true)
 let s=a.s,r={cars:[a,b],laps:1,time:9}
 Object.assign(b,{s:L-.3,line:0,v:75})
 tick(r,{a:{gas:true,turn:0}})
 assert.equal(a.s,s);assert.equal(a.v,0);assert.ok(b.done)
 assert.equal(ranking(r)[0].id,'b')
})
test('crossing the line gives ten points of repair only between laps',()=>{
 for(let laps of [1,3,5,8]){
  let p=driver('a','A',0,0)
  Object.assign(p,{damage:86,v:60,s:L-.24,line:0})
  move(p,{turn:0},STEP,99,laps)
  assert.equal(p.damage,laps>1?76:86)
  assert.equal(!!p.done,laps===1)
 }
})
test('a car hit from behind takes no damage',()=>{
 let a=driver('a','A',0,0),b=driver('b','B',2,1)
 Object.assign(a,{s:20,x:0,v:80});Object.assign(b,{s:25,x:0,v:14})
 tick({cars:[a,b],time:2,laps:1},{})
 assert.ok(a.damage>0);assert.equal(b.damage,0)
})

function wheelFixture(){
 const el={
  classList:{add(){},remove(){}},firstElementChild:{style:{}},
  getBoundingClientRect:()=>({left:10,top:20,width:200}),setPointerCapture(){}
 }
 const wheel=new Wheel(el)
 const send=(type,x,y,pointerId=1)=>el['onpointer'+type]({pointerId,button:0,clientX:110+x,clientY:120+y,preventDefault(){}})
 return {el,wheel,send}
}
test('rim follows partial turns across the angle seam and releases on cancellation',()=>{
 const {wheel,send}=wheelFixture()
 send('down',-90,0)
 send('move',-63,-63)
 assert.ok(wheel.turn>.45&&wheel.turn<.51)
 send('move',0,-90)
 assert.equal(wheel.turn,1)
 send('move',-90,0)
 send('move',0,90)
 assert.equal(wheel.turn,-1)
 send('cancel')
 assert.equal(wheel.turn,0)
})
test('hub drag ignores the pedal pointer and resets on release or lost capture',()=>{
 const {wheel,send,el}=wheelFixture()
 send('down',0,0)
 send('down',60,0,2)
 send('move',50,0)
 send('up',0,0,2)
 assert.ok(wheel.turn>.45&&wheel.turn<.51)
 send('up',50,0)
 assert.equal(wheel.turn,0)
 send('down',0,0)
 send('move',-140,0)
 assert.equal(wheel.turn,-1)
 el.onlostpointercapture({pointerId:1})
 assert.equal(wheel.turn,0)
})

test('rapid reapplication of power after braking gives a short, bounded cue',()=>{
 const t=new Throttle(),p={v:39},brake={brake:true},gas={gas:true}
 assert.equal(t.update(.2,p,gas),0)
 t.update(.2,p,brake)
 const rise=t.update(.08,p,gas),peak=t.update(.19,p,gas)
 assert.ok(rise>0&&peak>rise&&peak<=1)
 assert.ok(t.update(.2,p,gas)<peak)
 t.update(.2,p,gas)
 assert.equal(t.update(.2,p,gas),0)
 assert.deepEqual(p,{v:39})
})
test('coasting, a brake tap, and impacts suppress the throttle cue',()=>{
 const t=new Throttle(),p={v:55},brake={brake:true},gas={gas:true}
 t.update(.05,p,brake)
 assert.equal(t.update(.1,p,gas),0)
 t.update(.2,p,brake)
 t.update(.25,p,{})
 t.update(.25,p,{})
 assert.equal(t.update(.1,p,gas),0)
 t.update(.2,p,brake)
 assert.equal(t.update(.1,{...p,hit:.2},gas),0)
})

function seededGrid(seed,level=2,playerPace=1.18){
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const p=driver('you','Verstappen',11,0,playerPace)
 return {cars:[p,...opponents(p,level,12,random)],time:0,laps:1}
}
test('driver names are unique and grid positions do not determine race pace',()=>{
 const leaders=new Set(),slots=new Set()
 for(let i=0;i<32;i++){
  const {cars}=seededGrid(i)
  assert.equal(new Set(cars.map(p=>p.name)).size,8)
  const best=cars.slice(1).sort((a,b)=>b.bot-a.bot)[0]
  leaders.add(best.name);slots.add(best.id)
 }
 assert.ok(leaders.size>3&&slots.size>1)
})
for(const [level,{name,targets}] of levels.entries()){
 test(name+' has seven rivals with distinct pace targets on both standing and flying laps',()=>{
  const means=[Array(7).fill(0),Array(7).fill(0)]
  const trials=4
  for(let i=0;i<trials;i++){
   const r=seededGrid(i,level)
   r.laps=2
   assert.equal(r.cars.length,8)
   while(r.time<230&&r.cars.some(a=>!a.done))tick(r,{})
   const bots=r.cars.slice(1)
   assert.ok(bots.every(p=>p.done&&p.laps.length===2))
   means.forEach((row,lap)=>{
    const laps=bots.map(a=>a.laps[lap]).sort((a,b)=>a-b)
    laps.forEach((t,j)=>row[j]+=t/trials)
   })
  }
  for(const row of means){
   console.log(name,row.map(t=>+t.toFixed(2)))
   row.forEach((t,j)=>assert.ok(Math.abs(t-targets[j])<1.6,name+' P'+(j+1)+' averaged '+t))
  }
 })
}
test('all seven rivals get past a stationary grid car at each difficulty',()=>{
 for(let level=0;level<3;level++){
  const r=seededGrid(430,level,0)
  while(r.time<125&&r.cars.slice(1).some(a=>!a.done))tick(r,{})
  assert.ok(r.cars.slice(1).every(p=>p.done))
  assert.equal(r.cars[0].s,-8)
 }
})

function fieldAt(time){
 const cars=['host','guest'].map((id,i)=>({
  ...driver(id,id,i,i),s:80*time+8*i,x:0,v:80,rim:i
 }))
 return {time,round:1,laps:3,cars,hold:1}
}
test('compact snapshots round-trip all driving fields and reject unrelated grids',()=>{
 const grid=fieldAt(0),r=fieldAt(4)
 Object.assign(r.cars[1],{line:1,laps:[2],off:true,hit:.4,crashes:3,impact:12,damage:100,dnf:true,wreck:3,v:0})
 const packet=JSON.parse(JSON.stringify(pack(r)))
 assert.deepEqual(unpack(packet,grid),r)
 assert.equal(unpack({...packet,round:2},grid),undefined)
 assert.equal(unpack({...packet,cars:[]},grid),undefined)
 assert.equal(unpack({...packet,cars:[[],[]]},grid),undefined)
 assert.ok(JSON.stringify(packet).length<JSON.stringify(r).length*.6)
})
test('bursts, skipped updates and variable refresh do not make matched cars oscillate',()=>{
 for(const fps of [30,60,90,144]){
  const stream=new Playback(fieldAt(0),0)
  let last=0,n=1
  for(let i=1;i<fps*8;i++){
   const now=1000*i/fps
   while(n*1000/30+[25,80,10,35,15,60,20][n%7]<=now){
    if(n%11!==0)stream.push(fieldAt(n/30),now)
    n++
   }
   const frame=stream.read(now,1/fps,'guest',{turn:0,gas:true})
   assert.ok(frame.time>=last)
   assert.ok(Math.abs(frame.cars[1].s-frame.cars[0].s-8)<1e-8)
   assert.ok(frame.time-last<=1.051/fps)
   last=frame.time
  }
  assert.ok(last>7.8)
 }
})
test('interpolated steering, bounded coasting, stale packets and rematches',()=>{
 const grid=fieldAt(0),stream=new Playback(grid,0),next=fieldAt(.1)
 next.cars[0].x=1
 assert.ok(stream.push(next,100))
 assert.equal(stream.push(fieldAt(.08),150),false)
 assert.equal(stream.push({...fieldAt(.2),round:2},150),false)
 const first=stream.read(65,.065,'guest',{turn:1,gas:true})
 assert.ok(first.cars[0].x>0&&first.cars[0].x<1)
 assert.ok(first.cars[1].steer>0)
 assert.deepEqual(grid,fieldAt(0))
 const gap=stream.read(1200,1.135,'guest',{turn:0})
 assert.equal(gap.time,.2)
 assert.equal(stream.read(1300,.1,'guest',{turn:0}).cars[0].s,gap.cars[0].s)
 stream.push(fieldAt(1.4),1400)
 assert.ok(stream.read(1400,.1,'guest',{turn:0}).time>1.2)
})
test('crashes, results and lap times change only when confirmed by the host',()=>{
 const grid=fieldAt(0),stream=new Playback(grid,0),end=fieldAt(.1)
 Object.assign(end.cars[0],{done:.09,v:0,laps:[.09]})
 Object.assign(end.cars[1],{dnf:true,wreck:.09,damage:100,crashes:1,v:0})
 stream.push(end,100)
 const before=stream.read(50,.05,'guest',{turn:1})
 assert.ok(!before.cars[1].dnf&&!before.cars[0].done)
 const after=stream.read(175,.125,'guest',{turn:1})
 assert.deepEqual(after.cars,end.cars)
})
test('rendering partway through a tick leaves host physics untouched',()=>{
 const r=fieldAt(0),poses=new Poses(r)
 poses.capture(r)
 tick(r,{})
 const copy=structuredClone(r)
 const middle=poses.render(r,STEP*.5)
 assert.equal(middle.cars[0].s,r.cars[0].s*.5)
 assert.deepEqual(r,copy)
})

test('wet braking lengthens the stop without adding random sideways motion',()=>{
 try{
  selectCircuit(5)
  function stop(wet,v){
   const car={...driver('car','Car',0,0),x:0,s:80,v}
   let peak=0
   for(let i=0;car.v>0&&i*STEP<10;i++){
    move(car,{brake:true,turn:0},STEP,i*STEP,1,wet)
    peak=Math.max(peak,car.slip||0)
   }
   assert.equal(car.v,0)
   assert.equal(car.x,0)
   return {distance:car.s-80,peak}
  }
  const dry=stop(false,83),wet=stop(true,83)
  assert.ok(wet.distance>dry.distance*1.5)
  assert.ok(wet.peak>.4)
  assert.equal(stop(true,40).peak,0)
 }finally{selectCircuit(0)}
})

test('locking a loaded tyre reduces steering authority until brake release',()=>{
 try{
  selectCircuit(5)
  const tap={...driver('car','Car',0,0),s:80,x:0,v:83,vx:6},hold={...tap}
  for(let i=0;i<72;i++){
   move(tap,{brake:i<10,turn:-.75},STEP,i*STEP,1,true)
   move(hold,{brake:true,turn:-.75},STEP,i*STEP,1,true)
  }
  assert.ok(tap.slip<.05&&hold.slip>.8)
  assert.ok(hold.x>tap.x+.8)
  for(let i=72;i<144;i++)move(hold,{turn:0},STEP,i*STEP,1,true)
  assert.ok(hold.slip<.05&&hold.pressure<.01)
 }finally{selectCircuit(0)}
})

test('Monsoon snapshots preserve tyre state and reject invalid pressure or slip',()=>{
 const grid={...fieldAt(0),wet:true},r={...fieldAt(4),wet:true}
 r.cars.forEach((p,i)=>Object.assign(p,{pressure:.6*i,slip:.2*i}))
 const packet=pack(r)
 assert.deepEqual(unpack(packet,grid),r)
 for(const bad of [undefined,[],[[0,0],[0,-.1]],[[1.1,1],[0,0]],[[0,NaN],[1,0]]])
  assert.equal(unpack({...packet,tyres:bad},grid),undefined)
 assert.ok(!('tyres' in pack(fieldAt(4))))
})

test('Konkan Ridge and Kutch Run close cleanly and support dry and wet laps',()=>{
 try{
  for(const [id,name,length] of [[4,'Konkan Ridge',7146],[5,'Kutch Run',6740]]){
   selectCircuit(id)
   assert.equal(circuits[id].name,name)
   assert.equal(L,length)
   assert.deepEqual(point(0),point(L))
   assert.ok(obstacles.length>=9&&obstacles.every(o=>o.s>0&&o.s<L))
   for(const wet of [false,true]){
    const p=driver('bot','Racer',0,0,1.59),r={time:0,cars:[p],laps:1,wet}
    while(!p.done&&!p.dnf&&r.time<160)tick(r,{})
    assert.ok(p.done>0&&!p.dnf)
    if(wet)assert.equal(p.crashes,0)
   }
  }
 }finally{selectCircuit(0)}
})
