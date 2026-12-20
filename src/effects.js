import {clamp,blastAge} from './sim.js?v=5'

// Reusable soft particle stamps. Both camera renderers supply the projected
// engine position and pixels per metre for each car in their own viewport.
function stamp(stops){
 let image=document.createElement('canvas');image.width=image.height=96
 let ctx=image.getContext('2d'),r=ctx.createRadialGradient(48,48,0,48,48,48)
 for(let [f,c] of stops)r.addColorStop(f,c)
 ctx.fillStyle=r;ctx.fillRect(0,0,96,96)
 return image
}
const fire=stamp([[0,'#ffffdf'],[.22,'#ffeb74'],[.43,'#ff8c0bf4'],[.72,'#f42a0099'],[1,'#dd200000']])
const smoke=stamp([[0,'#21202afc'],[.5,'#292735d8'],[.81,'#4944546b'],[1,'#82776e00']])
const glow=stamp([[0,'#ffa222ee'],[.4,'#f44700a1'],[1,'#fa360000']])
let seed=71
function random(){seed=Math.imul(48271,seed)>>>0;return seed/4294967296}
const particles=Array.from({length:90},()=>({
 x:random()*2-1,y:random(),z:random()*2-1,phase:random(),size:.6+random()*.8
}))
function blob(g,img,x,y,size,opacity,stretch=1){
 if(size<=0||opacity<=0)return
 g.globalAlpha=Math.min(1,opacity)
 g.drawImage(img,x-size,y-size*stretch,2*size,2*size*stretch)
}
function draw(g,p,t,x,y,k,pilot){
 let age=blastAge(p,t),burst=age<2.45,level=p.damage/100,hot=level>=.76
 if(p.done||(!burst&&p.dnf)||(!burst&&p.hit<=0&&level<.5))return
 if(pilot&&!burst)return
 g.save();g.translate(x,y);g.scale(k,k)
 // Hot exhaust wakes stream downwind and buoyant smoke curls above the engine.
 if(level>=.5){
  let density=burst?1:.18+1.5*(level-.5)
  for(let i=0;i<20;i++){
   let a=particles[i],f=(t*(.64+a.y*.35)+a.phase)%1
   let drag=p.v*.012
   let dx=a.x*(.16+.75*f)+.14*Math.sin(5*t+f*4)*f
   let dy=-f*(burst?3.8:1.65)+drag*f*.86
   blob(g,smoke,dx,dy,(.2+f*.94)*a.size,density*(1-f)*.67)
  }
 }
 if(hot){
  let intensity=burst?1.35:.44+(level-.76)*1.75
  blob(g,glow,0,.06,1.28*intensity,.52)
  for(let i=0;i<21;i++){
   let a=particles[i],f=(t*(2.2+a.y*1.9)+a.phase)%1
   let dx=a.x*(.28+.14*f)+.095*Math.sin(13*t+f*5)
   let dy=.21-f*intensity*(.74+.65*a.y)+.004*p.v*f
   blob(g,fire,dx,dy,(.08+.19*(1-f))*a.size*intensity,.96*(1-f*f),1.7)
  }
 }
 if(burst){
  // Fast pressure front, then expanding fire pockets and rising soot.
  let wave=1-Math.exp(-6*age)
  if(age<.55){
   g.globalAlpha=(1-age/.55)**2;g.strokeStyle='#ffe59b';g.lineWidth=.09
   g.beginPath();g.ellipse(0,.56,4.2*wave,.88*wave,0,0,Math.PI*2);g.stroke()
   blob(g,glow,0,0,4.8*wave,1-age/.55)
  }
  for(let i=0;i<34;i++){
   let a=particles[i],f=Math.max(0,age-.12*a.phase),spread=1-Math.exp(-f*5)
   let dx=a.x*spread*1.9,dy=.23-spread*a.y*1.68-f*(.35+.48*a.y)
   let size=a.size*spread
   blob(g,smoke,dx,dy,size*(.84+.55*f),Math.min(f*3,1)*(1-f/2.6))
   blob(g,fire,dx,dy,size*(1.25-.52*f),1-f/(.77+.44*a.phase))
  }
  g.globalCompositeOperation='lighter'
  blob(g,fire,0,-.15,1.95*wave,1-age*1.78)
  g.globalCompositeOperation='source-over'
 }
 // Ballistic fragments use a depth term so near pieces separate from the plume.
 let life=burst?age:.78-p.hit
 if(life>=0&&life<(burst?1.88:.47)){
  let n=burst?90:18
  for(let i=0;i<n;i++){
   let a=particles[i],u=life-a.phase*.045
   if(u<0)continue
   let depth=1/(1-.22*a.z*u),vx=a.x*(burst?6.3:3.3),vy=(burst?3.1:1.2)+(burst?5.8:1.7)*a.y
   let dx=vx*u*depth,dy=(4.905*u*u-vy*u)*depth+.28
   if(dy>.72)continue
   g.globalAlpha=clamp(1-u/(burst?1.88:.47),0,1)
   if(burst&&i%5===0){
    g.save();g.translate(dx,dy);g.rotate(u*13*a.x)
    g.fillStyle=i%2?'#171821':'#893224';g.fillRect(-.105,-.048,.24*a.size,.1);g.restore()
   }else{
    g.lineWidth=.015*a.size;g.strokeStyle=i%3?'#ffd067':'#fff7c1'
    g.beginPath();g.moveTo(dx,dy);g.lineTo(dx-.041*vx,dy+.041*(vy-9.81*u));g.stroke()
   }
  }
 }
 g.restore()
}
export class Effects{
 constructor(canvas){this.el=canvas;this.g=canvas.getContext('2d');this.dirty=false}
 begin(r){
  const active=r.cars.some(p=>p.hit>0||p.damage>=50&&!p.dnf||blastAge(p,r.time)<2.45)
  if(!active&&!this.dirty)return false
  const g=this.g,c=this.el,ratio=Math.min(1.5,devicePixelRatio)
  const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,innerWidth,innerHeight)
  this.dirty=active;return active
 }
 viewport(r,side,anchors){
  const g=this.g,w=innerWidth/(side===null?1:2)
  g.save();g.translate(w*(side||0),0);g.beginPath();g.rect(0,0,w,innerHeight);g.clip()
  for(let {p,x,y,k,pilot} of anchors)if(k>1&&x>=-w*.5&&x<w*1.5)draw(g,p,r.time,x,y,k,pilot)
  g.restore()
 }
}
