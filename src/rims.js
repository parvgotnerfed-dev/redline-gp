// Name, spoke count, sidewall ink, alloy, price and spoke pattern.
export const rims=[
 ['Factory',12,'#ffe765','#9da5b7',0,'straight'],
 ['Scarlet',5,'#ff344c','#dce1ed',0,'fork'],
 ['Polar',6,'#49dbff','#ebf5ff',45,'sweep'],
 ['Bronze',8,'#ffbc68','#df9350',85,'web'],
 ['Violet',5,'#b095ff','#aa91ff',125,'sweep'],
 ['Circuit',10,'#beff32','#69778e',175,'fork'],
 ['Titanium',7,'#d6efff','#afbdd2',240,'web'],
 ['Bastion',3,'#ffd252','#ffd06b',320,'blade']
]
export const rimID=i=>Number.isInteger(i)&&rims[i]?i:0
const faces=new Map()
// The garage and the car share the same sidewall and rim artwork.
export function wheelFace(id){
 id=rimID(id)
 if(faces.has(id))return faces.get(id)
 const [name,count,ink,metal,,pattern]=rims[id]
 const c=document.createElement('canvas')
 c.width=c.height=512
 const g=c.getContext('2d'),tau=Math.PI*2
 g.translate(256,256)
 function circle(r,color,width=0){
  g.beginPath();g.arc(0,0,r,0,tau)
  if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
  else{g.fillStyle=color;g.fill()}
 }
 function radial(r0,r1,colors){
  const grad=g.createRadialGradient(0,0,r0,0,0,r1)
  colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color))
  return grad
 }
 function repeat(n,draw){
  g.save()
  for(let i=0;i<n;i++){draw(i);g.rotate(tau/n)}
  g.restore()
 }
 circle(256,radial(150,256,['#08090e','#353744','#161820','#2d303c','#07080b']))
 circle(239,ink,5);circle(247,'#53545e',1);circle(180,'#0e0f15',4)
 repeat(2,i=>{
  const label=i?name.toUpperCase():'REDLINE'
  g.save();g.rotate(-.09*(label.length-1))
  g.fillStyle=ink;g.font='italic 900 33px Arial, sans-serif';g.textAlign='center'
  for(const l of label){g.fillText(l,0,-193);g.rotate(.18)}
  g.restore()
  g.save();g.rotate(Math.PI/2)
  g.fillStyle=ink
  for(let j=-1;j<=1;j++){g.fillRect(-6,-226,12,27);g.rotate(.10)}
  g.restore()
 })
 circle(173,radial(156,173,['#11121b',metal,'#4c4f5e','#e6e7ec','#060910']))
 circle(155,'#060811');circle(150,ink,4)
 circle(130,radial(65,130,['#191d26','#585e68','#292f3b','#484e58','#141923']))
 repeat(36,()=>{
  for(const r of [102,117]){g.save();g.translate(0,r);circle(3.7,'#080c14');g.restore();g.rotate(.026)}
  g.rotate(-.052)
 })
 const lines={
  straight:'M-10 0 L-7 -152 H7 L10 0Z',
  fork:'M-14 0 L-13 -79 L-32 -151 H-19 L0 -103 L19 -151 H32 L13 -79 L14 0Z',
  web:'M-9 0 L-10 -73 L-44 -144 L-31 -150 L0 -98 L31 -150 L44 -144 L10 -73 L9 0Z',
  sweep:'M-24 0 Q-19 -112 60 -141 L87 -123 Q14 -86 16 0Z',
  blade:'M-34 0 Q-51 -80 -18 -153 Q34 -153 93 -117 L50 -103 L17 0Z'
 }
 const spoke=new Path2D(lines[pattern])
 const sheen=g.createLinearGradient(-18,0,23,0)
 ;['#282a35',metal,'#f7f8ff',metal,'#373947'].forEach((v,i)=>sheen.addColorStop(i/4,v))
 repeat(count,()=>{
  g.strokeStyle='#080b12';g.lineWidth=5;g.stroke(spoke)
  g.fillStyle=sheen;g.fill(spoke)
  g.strokeStyle=metal;g.lineWidth=1.5;g.stroke(spoke)
 })
 circle(53,radial(30,53,['#222635','#0e0f16',metal,'#12141b']))
 repeat(6,()=>{g.save();g.translate(0,-39);circle(4,'#080a0e');g.restore()})
 circle(30,'#080a0f');circle(24,ink,5);circle(15,metal);circle(10,'#10111a')
 faces.set(id,c)
 return c
}
