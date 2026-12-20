import test from 'node:test'
import assert from 'node:assert/strict'
import {L,STEP,point,driver,move,ranking,obstacles,tick,TOP,ai} from './sim.js'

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
 let cars=Array.from({length:8},(_,i)=>driver(i,'P',i,0))
 for(let i=0;i<4000;i++)for(let p of cars)move(p,{gas:true,turn:Math.sin(i*.002)},STEP,i*STEP,3)
 assert.equal(new Set(cars.map(p=>p.s)).size,1)
})
test('unsteered throttle loses a Grand Prix',()=>{
 let cars=[driver('user','A',0,0),driver(1,'Rival',1,1,.73)]
 let r={time:0,laps:3,cars}
 while(!cars[1].done&&r.time<440)tick(r,{user:{gas:true,turn:0}})
 console.log('Flat out',cars[0].s,'m, impacts',cars[0].crashes,'Rookie',cars[1].done)
 assert.ok(cars[0].crashes>3&&cars[1].done)
 assert.equal(ranking(r)[0],cars[1])
})
for(let pace of [.73,.87,.98])test('full grid at pace '+pace,()=>{
 let cars=Array.from({length:6},(_,i)=>driver(i,'AI',i,i,pace-.029*i)),r={time:0,laps:3,cars}
 while(r.time<500&&cars.some(p=>!p.done))tick(r,{})
 console.log(cars.map(a=>[+a.done.toFixed(3),a.crashes]))
 for(let p of cars){assert.ok(p.done);assert.equal(p.laps.length,3);assert.ok(p.v<=TOP)}
})
