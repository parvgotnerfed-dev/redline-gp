// Distances are metres along an arc-length resampled closed centreline.
// Positive lateral offsets and curvature are to the driver's right.
export const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)), STEP=1/120, TOP=94, WIDTH=8
export const circuits=[
 {name:'Porto Azzurro',style:'Classic',relief:1,accent:'#004abb',controls:[[0,0],[0,-240],[20,-380],[165,-485],[370,-470],[580,-590],[810,-760],[1000,-760],[1060,-640],[990,-540],[770,-485],[705,-375],[820,-275],[1150,-270],[1400,-220],[1530,-55],[1420,65],[1110,110],[970,205],[940,415],[830,590],[610,670],[465,610],[420,485],[500,330],[490,250],[385,220],[245,350],[105,370],[0,240]]},
 {name:'Costa Veloce',style:'High speed',relief:.42,accent:'#007875',
  controls:[[0,0],[0,-320],[25,-620],[175,-750],[510,-755],[930,-755],[1310,-735],[1490,-575],[1460,-380],[1240,-285],[1010,-235],[930,-80],[1030,60],[1410,170],[1540,360],[1410,570],[1060,620],[760,525],[540,375],[360,425],[190,540],[35,475],[0,270]],
  barriers:[[385,1],[1190,-1],[1540,1],[2320,-1],[3170,1],[3930,-1],[4550,1],[5230,-1]]},
 {name:'Monte Falco',style:'Hill climb',relief:2.1,accent:'#7e429d',
  controls:[[0,0],[0,-235],[90,-410],[330,-555],[480,-765],[665,-825],[770,-715],[675,-575],[420,-430],[370,-300],[500,-220],[795,-315],[1040,-520],[1200,-545],[1290,-410],[1195,-255],[960,-115],[975,35],[1190,155],[1220,295],[1090,395],[880,350],[700,210],[560,230],[500,385],[380,575],[170,605],[20,460],[0,230]],
  barriers:[[250,-1],[855,1],[1480,-1],[2270,1],[3010,-1],[3790,1],[4390,-1],[4980,1],[5680,-1]]},
 {name:'Vela Marina',style:'Technical',relief:.7,accent:'#bc392a',
  controls:[[0,0],[0,-270],[70,-460],[255,-490],[430,-345],[590,-385],[705,-630],[875,-725],[1110,-685],[1170,-550],[1075,-440],[910,-390],[865,-240],[985,-140],[1280,-95],[1425,55],[1400,260],[1260,325],[1100,195],[930,175],[815,325],[865,535],[780,660],[605,665],[510,540],[530,310],[645,105],[565,-20],[395,0],[310,165],[305,445],[165,515],[25,425],[0,235]],
  barriers:[[195,1],[790,-1],[1245,1],[2130,-1],[2810,1],[3480,-1],[4190,1],[4890,-1],[5620,1],[6250,-1]]},
 {name:'Konkan Ridge',style:'Mountain',relief:2.65,accent:'#21806a',region:'ridge',
  controls:[[0,0],[0,-295],[95,-520],[320,-630],[480,-840],[700,-910],[840,-775],[805,-595],[580,-485],[480,-300],[575,-170],[770,-240],[1020,-455],[1280,-505],[1420,-340],[1360,-150],[1110,-20],[1020,105],[1085,265],[1300,440],[1290,595],[1150,690],[960,635],[790,400],[605,265],[465,375],[480,620],[325,760],[135,710],[5,530],[0,280]],
  barriers:[[300,1],[1060,-1],[1600,1],[2320,-1],[2990,1],[3600,-1],[4350,1],[5010,-1],[5720,1],[6450,-1]]},
 {name:'Kutch Run',style:'Flat out',relief:.23,accent:'#c46325',region:'salt',
  controls:[[0,0],[0,-395],[0,-865],[95,-1110],[320,-1185],[560,-1080],[770,-875],[960,-820],[1400,-820],[1690,-760],[1770,-595],[1650,-420],[1300,-245],[1180,-65],[1270,100],[1470,245],[1450,410],[1280,510],[1080,415],[870,225],[685,235],[465,445],[295,590],[100,550],[0,350]],
  barriers:[[445,-1],[930,1],[1790,-1],[2320,1],[3060,-1],[3740,1],[4540,-1],[5320,1],[6030,-1]]}
]
export let circuit,L,track,obstacles,corners
let blockedExit,racingLine
const plans=new Map()
const at=s=>track[(s%L+L)%L]
export function point(s,x=0){
 let i=Math.floor(s),a=at(i),b=at(i+1),f=s-i
 return {x:a.x+(b.x-a.x)*f-a.dz*x,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f+a.dx*x,dx:a.dx,dz:a.dz,grade:a.grade,curve:a.curve}
}
export const diff=(a,b)=>((a-b)%L+1.5*L)%L-L/2
export const grip=v=>Math.min(56,20+.0042*v*v),limit=k=>Math.min(TOP,Math.sqrt(20/Math.max(.00001,Math.abs(k)-.0042)),Math.sqrt(56/Math.max(.00001,Math.abs(k))))
// With standing water the tyre cannot use all of its dry downforce grip.
// Solve v² |curvature| = available lateral acceleration for the wet apex.
const wetGrip=v=>Math.min(39,15+.0027*v*v)
export const wetLimit=k=>Math.min(TOP,Math.sqrt(15/Math.max(.00001,Math.abs(k)-.0027)),Math.sqrt(39/Math.max(.00001,Math.abs(k))))
export const covered=s=>{const m=(s%L+L)%L;return m>=2340&&m<2872}
export function selectCircuit(id){
 const next=circuits[id]||circuits[0]
 if(circuit===next)return
 circuit=next
 plans.clear()
 const controls=circuit.controls
 const P=i=>controls[(i+controls.length)%controls.length],raw=[]
 let distance=0
 for(let i=0;i<=controls.length*120;i++){
  let k=Math.floor(i/120),t=i/120-k
  const [x,z]=[0,1].map(j=>{
   let [a,b,c,d]=[-1,0,1,2].map(m=>P(k+m)[j])
   return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)))
  })
  let o=raw.at(-1)
  if(o) distance+=Math.hypot(x-o.x,z-o.z)
  raw.push({x,z,distance})
 }
 L=Math.round(distance),track=[]
 for(let s=0,k=1;s<L;s++){
  let d=s*distance/L
  while(raw[k].distance<d)k++
  let a=raw[k-1],b=raw[k],f=(d-a.distance)/(b.distance-a.distance),w=Math.PI*2*s/L
  track.push({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,y:circuit.relief*(6*Math.sin(w*3)+3*Math.sin(w*5+.4)+2*Math.sin(w*2))})
 }
 for(let i=0;i<L;i++){
  let a=at(i-5),b=at(i+5),p=at(i),len=Math.hypot(b.x-a.x,b.z-a.z)
  p.dx=(b.x-a.x)/len;p.dz=(b.z-a.z)/len;p.grade=(b.y-a.y)/len
 }
 for(let i=0;i<L;i++){
  let a=at(i-9),b=at(i+9)
  at(i).curve=(a.dx*b.dz-b.dx*a.dz)/18
 }
 obstacles=(circuit.barriers||[[217,-1],[865,1],[1530,-1],[2130,1],[2770,-1],[3360,1],[4140,-1],[4730,1],[5120,-1]]).filter(([s])=>s<L-180).map(([s,side])=>({s,side}))
 corners=[]
 for(let i=0;i<L;i++){
  let k=Math.abs(at(i).curve)
  if(k<.0045||[-20,-5,5,20].some(j=>Math.abs(at(i+j).curve)>k))continue
  let c={s:i,side:Math.sign(at(i).curve),speed:limit(k),wetSpeed:wetLimit(k)}
  if(corners.length&&i-corners.at(-1).s<85){if(c.speed<corners.at(-1).speed)corners.pop();else continue}
  corners.push(c)
 }
 blockedExit=track.map((p,s)=>Math.abs(p.curve)>.013&&obstacles.some(o=>{
  const d=diff(o.s,s)
  return d>=-12&&d<45&&o.side*p.curve<0
 }))
 racingLine=track.map((_,i)=>{
  const k=at(i+33).curve+at(i+65).curve+at(i+97).curve
  return clamp(k*150,-4.15,4.15)
 })
}
selectCircuit(0)
export function ahead(s,wet=false){
 let v=TOP,d=0,side=0
 for(let j=0;j<(wet?340:240);j+=6){
  let p=at(Math.round(s+j)),target=wet?wetLimit(p.curve):limit(p.curve),safe=Math.sqrt(target**2+(wet?33:55)*Math.max(0,j-14))
  if(safe<v){v=safe;d=j;side=Math.sign(p.curve)}
 }
 return {v,d,side}
}
export const driver=(id,name,paint,slot,bot=0)=>({id,name,paint,bot,s:-8-Math.floor(slot/2)*8,x:slot%2?2.55:-2.55,v:0,vx:0,steer:0,hit:0,crashes:0,damage:0,impact:0,wreck:null,done:0,laps:[],line:null,off:false,dnf:false})
// Target lap seconds followed by calibrated corner factors for a standing
// start and a flying lap. Only the factors affect the controls. The clock,
// grip, speed cap, collisions and timing lines are shared with the player.
export const levels=[
 {name:'Easy',targets:[80,83,86,89,92,95,98],
  launch:[1.001,.941,.889,.843,.805,.77,.737],
  flying:[.95,.901,.858,.82,.786,.755,.726]},
 {name:'Medium',targets:[75,76,77,78,79,80,81],
  launch:[1.18,1.14,1.097,1.056,1.025,.999,.978],
  flying:[1.074,1.041,1.01,.986,.968,.95,.933]},
 {name:'Hard',targets:[70,73,75,77,79,81,83],
  launch:[1.59,1.322,1.195,1.11,1.04,.977,.935],
  flying:[1.305,1.144,1.074,1.01,.968,.933,.901]}
]
const names=['Verstappen','Hamilton','Leclerc','Norris','Piastri','Alonso','Russell','Sainz','Gasly','Albon','Bottas','Pérez','Hülkenberg','Tsunoda','Ocon','Antonelli']
function shuffle(items,random){
 const pool=items.slice()
 for(let i=pool.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1))
  ;[pool[i],pool[j]]=[pool[j],pool[i]]
 }
 return pool
}
export function opponents(player,level,paintCount,random=Math.random){
 const grid=shuffle(names.filter(n=>n.toLowerCase()!==player.name.toLowerCase()),random)
 // Front runners qualify in the first two rows. Shuffle each group
 // separately to prevent the fastest cars getting boxed in at launch.
 const field=levels[level]
 const slots=[...shuffle([0,1,2],random),...shuffle([3,4,5,6],random)]
 if(level===2&&slots[2]===0)[slots[1],slots[2]]=[slots[2],slots[1]]
 return slots.map((rank,i)=>{
  const form=(Math.floor(random()*5)-2)*.003
  const rival=driver('bot'+i,grid[i],(player.paint+i+1)%paintCount,i+1,field.launch[rank]+form)
  rival.rolling=field.flying[rank]+form
  return rival
 })
}
function plan(pace,wet){
 // Work backward from each apex using v² = u² + 2as. A second lap
 // propagates the braking envelope through the start/finish seam.
 const speeds=new Float32Array(L)
 const braking=wet?12.5:pace>1.1?31:26
 let v=TOP
 for(let i=2*L-1;i>=0;i--){
  const s=i%L
  // With a barrier on the exit of a tight bend there is no room to
  // run wide. Sacrifice some apex speed to keep the exit clear.
  const safePace=blockedExit[s]?Math.min(pace,1.26):pace
  const apex=wet?wetLimit(track[s].curve)*clamp(.96+(safePace-1)*.54,.78,blockedExit[s]?1:1.09):limit(track[s].curve)*safePace
  v=Math.min(TOP,apex,Math.sqrt(v*v+2*braking))
  speeds[s]=v
 }
 plans.set(wet?-pace:pace,speeds)
 return speeds
}
export function ai(p,all,t,wet=false){
 const pace=p.laps.length&&p.rolling?p.rolling:p.bot,s=Math.round(p.s),index=(s%L+L)%L
 const speeds=plans.get(wet?-pace:pace)||plan(pace,wet)
 let target=speeds[(index+(wet?14:6))%L]
 let aim=racingLine[index]+.55*Math.sin(t*.57+pace*96)
 let barrier=0
 for(let o of obstacles){
  let d=diff(o.s,p.s)
  if(d<168&&d>-15){
   barrier=o.side
   aim+=(-barrier*2.7-aim)*clamp((168-d)/90,0,1)
  }
 }
 // Look further ahead when catching a slower car. Avoid crossing in
 // front of it until the rear axle has cleared its nose.
 let nearest=Infinity,pass=aim
 for(let b of all){
  if(b===p||b.done||b.dnf)continue
  const d=diff(b.s,p.s),closing=Math.max(0,p.v-b.v),gap=p.x-b.x
  if(t>.35&&d>0&&d<11&&b.v<2&&Math.abs(gap)<2.2){
   // Leave the grid around a stalled car, away from the adjacent row.
   pass=b.x+(Math.abs(gap)>.4?Math.sign(gap):b.x<0?-1:1)*3.6
   target=Math.min(target,5)
   break
  }
  if(d<-5||d>32+closing*1.45||Math.abs(d)>=nearest)continue
  if(Math.abs(b.x-aim)<2.5||gap*(aim-b.x)<0||Math.abs(gap)<2.1&&d>0&&closing>1){
   let side=Math.abs(gap)>.7?Math.sign(gap):b.x>0?-1:1
   if(Math.abs(b.x+side*3)>6.7||barrier*(b.x+side*3)>1.4)side=-side
   pass=b.x+side*3.4
   nearest=Math.abs(d)
  }
  if(d>3.6&&d<10+closing*.22&&Math.abs(gap)<2.15&&closing>1)target=Math.min(target,Math.max(2,b.v*.98))
 }
 aim=pass
 // Run two lanes through the first gate while the field is bunched up.
 if(p.s<238&&p.v>9&&all.every(b=>b===p||b.dnf||b.v>=p.v-6||diff(b.s,p.s)<0))aim=p.x<0?-1.45:2.5
 if(barrier&&aim*barrier>1.5)aim=1.5*barrier
 let k=at(Math.round(p.s+3+p.v*.11)).curve,force=k*p.v*p.v
 let a=clamp((clamp(aim,-6.5,6.5)-p.x)*5.6-p.vx*3.2,-18,18)
 return {gas:p.v<target+.1,brake:p.v>target+1,turn:clamp((a+force*.48)/(wet?wetGrip(p.v):grip(p.v)),-1,1)}
}
// A glancing hit uses closing speed. Bodywork absorbs knocks below 65 km/h.
// Full-speed barriers take 22 points, walls 18. No speed penalty in the first half.
function crash(p,scale,time,closing=p.v){
 if(p.hit>0||p.dnf)return
 const power=clamp((closing-18)/(TOP-18),0,1)
 const cost=scale===.25?22:scale===.35?18:scale===.55?14:3
 p.impact=Math.round(cost*power**1.18)
 p.damage=Math.min(100,p.damage+p.impact)
 p.v*=scale;p.hit=.78;p.crashes++
 if(p.slip)p.slip*=scale
 if(p.damage===100){
  p.dnf=true;p.wreck=time;p.v=p.vx=p.steer=0;p.off=false
 }
}
export const blastAge=(p,time)=>p.wreck==null?Infinity:Math.max(0,time-p.wreck)
export const damageDrag=p=>clamp((p.damage-50)/50,0,1)
export function move(p,input,dt,time,laps,wet=false){
 if(p.done||p.dnf){p.hit=Math.max(0,p.hit-dt);return}
 const k=at(Math.round(p.s)).curve,old=p.s
 p.hit=Math.max(0,p.hit-dt)
 let {turn,gas,brake}=input
 p.steer+=(turn-p.steer)*(1-Math.exp(-dt*11))
 let v=p.v,load=k*v*v,max=wet?wetGrip(v):grip(v)
 // Ask human drivers to steer through sweepers. Keep the original
 // support near the grip limit and the AI's calibrated feed-forward.
 const assist=p.bot ? .52 : .40+.12*clamp((Math.abs(load)/max-.5)*2,0,1)
 let correction=clamp(load*assist,-max*.55,max*.55)
 let force=clamp(p.steer*max+correction,-max,max)
 let damping=2.85+Math.max(0,1-v/20)*6
 let decel=36
 if(wet){
  // Hydraulic pressure rises over a short squeeze. Releasing the pedal
  // unloads it faster, so brief taps can stay below the lock threshold.
  const pressure=brake?1:0
  p.pressure=(p.pressure||0)+(pressure-(p.pressure||0))*(1-Math.exp(-dt*(brake?9:21)))
  const speed=clamp((v-12)/58,0,1),kerb=clamp((Math.abs(p.x)-7.75)*3,0,1)
  const drainage=covered(p.s)?1.1:1
  max*=drainage*(1-.21*kerb)
  // Longitudinal and lateral forces share the tyre contact patch. Heavy
  // braking on a loaded wheel makes it lock earlier than in a straight.
  const demand=p.pressure*(.72+.39*speed+.15*kerb)/drainage
  const lateral=clamp(Math.abs(force)/max,0,1)
  const excess=Math.hypot(demand,lateral)-.98
  const target=clamp(excess*5,0,1)*p.pressure*speed
  const slip=p.slip||0
  p.slip=slip+(target-slip)*(1-Math.exp(-dt*(target>slip?12:5.5)))
  const used=Math.min(.93,demand)
  const reserve=Math.sqrt(1-used*used)*(1-.55*p.slip)
  const capacity=max*reserve
  force=clamp(force*(1-.56*p.slip),-capacity,capacity)
  damping*=.91-.66*p.slip
  // A sliding tyre is less effective than one just below lock-up.
  const traction=Math.min(28,15+.00165*v*v)*drainage*(1-.21*kerb)
  decel=traction*used*(1-.24*p.slip)+v*v*.00038
 }
 let sliding=Math.max(0,Math.abs(load)-max)
 p.vx+=dt*(force-load-p.vx*damping)
 p.vx=clamp(p.vx,-.48*v,.48*v)
 p.x+=dt*p.vx
 p.off=Math.abs(p.x)>WIDTH
 let acc=brake?-decel:gas?14.5-10.5*(v/TOP)**1.65:-3.2-v*.033
 if(wet){
  if(gas&&!brake)acc*=.88
  // Extra rolling resistance from water and the road gradient.
  acc-=.00013*v*v+9.81*at(Math.round(p.s)).grade
 }
 let wear=damageDrag(p)
 if(gas&&!brake)acc*=1-.16*wear
 if(p.off)acc-=9+v*.32
 p.v=clamp(v+(acc-.2*sliding-2.6*p.steer**2)*dt,0,TOP*(1-.08*wear))
 if(p.off&&p.v<8&&gas&&!brake)p.v=Math.min(8,v+5*dt)
 if(Math.abs(p.x)>10.15){
  p.x=Math.sign(p.x)*10.1;p.vx=-Math.sign(p.x)*Math.min(9,2+Math.abs(p.vx)*.47)
  crash(p,.35,time)
  if(p.dnf)return
 }
 p.s+=dt*Math.sqrt(Math.max(0,p.v*p.v-p.vx*p.vx))/clamp(1-k*p.x,.88,1.13)
 for(let o of obstacles){
  if(Math.abs(diff(o.s,p.s))<3.2&&p.x*o.side>2.65){
   crash(p,.25,time);if(p.dnf)return
   p.x=o.side*2.56;p.vx=-o.side*3.5
  }
 }
 let line=(p.laps.length+(p.line===null?0:1))*L
 if(old<line&&p.s>=line){
  let tick=time+dt*(line-old)/(p.s-old)
  if(p.line!==null){
   p.laps.push(tick-p.line)
   if(p.laps.length<laps)p.damage=Math.max(0,p.damage-10)
  }
  p.line=tick
  if(p.laps.length===laps){p.done=tick;p.s=line;p.v=0}
 }
}
export function tick(r,inputs,dt=STEP){
 let cars=r.cars
 for(let p of cars)move(p,p.bot?ai(p,cars,r.time,r.wet):inputs[p.id]||{turn:0},dt,r.time,r.laps,r.wet)
 for(let a of cars)for(let b of cars){
  if(a===b||a.done||b.done||a.dnf||b.dnf)continue
  let gap=diff(b.s,a.s)
  if(gap<0||gap>4.95||Math.abs(b.x-a.x)>2.04)continue
  if(gap>3.6){
   if(a.v-b.v>4)crash(a,.55,r.time,a.v-b.v)
   if(a.dnf)continue
   // At walking pace a turned front tyre can slide clear of a stopped
   // rear wing. Without this both speeds lock to zero indefinitely.
   if(a.v>0&&a.v<3&&b.v<1&&Math.abs(a.steer)>.2)a.x+=a.steer*dt*1.8
   a.v=Math.min(a.v,b.v*.97)
   a.s-=Math.min(.22,4.95-gap)
  }else if(gap>0||a.id<b.id){
   let sign=Math.sign(a.x-b.x)||1
   let closing=(b.vx-a.vx)*sign
   if(closing>5){
    crash(a,.79,r.time,closing*2);crash(b,.79,r.time,closing*2)
    if(a.dnf||b.dnf)continue
   }
   let push=(2.05-Math.abs(a.x-b.x))*.5*sign
   a.x+=push;b.x-=push;a.vx=sign*1.5;b.vx=-a.vx
  }
 }
 r.time+=dt
}
export const ranking=r=>[...r.cars].sort((a,b)=>Number(a.dnf)-Number(b.dnf)||((a.done||Infinity)-(b.done||Infinity))||b.s-a.s)
