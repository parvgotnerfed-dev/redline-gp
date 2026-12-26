import {width as screenW,height as screenH} from './display.js?v=8'
import {clamp,blastAge,covered} from './sim.js?v=13'

// A tile of coherent turbulence shared by every exhaust plume. Sampling the
// tile at rising offsets transports hot gas and soot at different speeds.
let seed=71
function random(){seed=Math.imul(48271,seed)>>>0;return seed/4294967296}
const particles=Array.from({length:76},()=>({
 x:random()*2-1,y:random(),z:random()*2-1,phase:random(),size:.6+random()*.8
}))
const tile=new Float32Array(256*256)
function sample(x,y){
 const ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy
 const a=(iy&255)*256,b=((iy+1)&255)*256,l=ix&255,r=(ix+1)&255
 return (tile[a+l]*(1-u)+tile[a+r]*u)*(1-v)+(tile[b+l]*(1-u)+tile[b+r]*u)*v
}
for(let cell=32;cell>=1;cell/=2){
 const count=256/cell,noise=Float32Array.from({length:count*count},()=>random()*2-1)
 const weight=.52*(cell/32)**.62
 for(let y=0;y<256;y++){
  const a=Math.floor(y/cell)*count,b=(a+count)%noise.length
  let v=(y%cell)/cell;v*=v*(3-2*v)
  for(let x=0;x<256;x++){
   const l=Math.floor(x/cell),r=(l+1)%count
   let u=(x%cell)/cell;u*=u*(3-2*u)
   tile[y*256+x]+=weight*((1-v)*(noise[a+l]*(1-u)+noise[a+r]*u)+v*(noise[b+l]*(1-u)+noise[b+r]*u))
  }
 }
}
const sat=x=>Math.min(1,Math.max(0,x))
const palette=['#471507','#912507','#f34608','#ff830e','#ffbe37','#ffeb95','#fff9de'].map(s=>[1,3,5].map(k=>parseInt(s.slice(k,k+2),16)))
// Small animated fields are reused across cars and cameras. Their cost is
// independent of screen resolution and they are only updated while visible.
function field(kind,width,height){
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height),data=image.data
 const soot=kind==='soot',blast=kind==='blast'
 let frame=-1
 return time=>{
  const tick=Math.floor(time*24)
  if(tick===frame)return canvas
  frame=tick
  const drift=tick*(soot?1.35:blast?3.1:5.7)
  for(let j=0,n=0;j<height;j++){
   const h=1-j/height,dy=h*(soot?148:blast?118:88)-drift
   for(let i=0;i<width;i++,n+=4){
    const x=2*i/width-1,dx=x*(blast?81:63)
    const swirl=sample(dx*.81+78,dy*.65+drift*.27)
    const grain=sample(dx*1.9+swirl*24,dy*1.73+19)
    const eddy=sample(dx+swirl*30+grain*8,dy+swirl*23)+.34*grain
    const centre=x+swirl*(.16+.43*h)+grain*.07
    const fade=sat((1-Math.abs(x))*8)*sat(h*17)*sat((1-h)*7)
    if(soot){
     const d=sat(1.06-Math.abs(centre)/(.18+.68*h)+eddy*.95)
     const grey=42+34*eddy+18*swirl
     data[n]=grey;data[n+1]=grey*.97;data[n+2]=grey*.96
     data[n+3]=255*fade*d*sat(1.27-1.32*h)
    }else{
     const heat=blast
      ? 1.06-1.2*(centre*centre+(h-.43)**2*3.6)+eddy*.96
      : 1.18-1.52*h-Math.abs(centre)*1.74+eddy*.94
     const v=sat(heat)*5.99,m=v|0,f=v-m
     for(let c=0;c<3;c++)data[n+c]=palette[m][c]*(1-f)+palette[m+1][c]*f
     data[n+3]=255*fade*sat(heat*5)
    }
   }
  }
  ctx.putImageData(image,0,0)
  return canvas
 }
}
const flame=field('flame',72,112),smoke=field('soot',80,112),flash=field('blast',112,96)
function plume(g,img,x,y,w,h,opacity,lean=0){
 if(opacity<=0||w<=0||h<=0)return
 g.save();g.translate(x,y);g.transform(1,0,lean,1,0,0);g.globalAlpha=sat(opacity)
 g.drawImage(img,-w/2,-h,w,h);g.restore()
}
function draw(g,p,t,x,y,k,pilot){
 const age=blastAge(p,t),burst=age<2.45,level=p.damage/100
 if(p.done||(!burst&&(p.dnf||pilot||p.hit<=0&&level<.5)))return
 g.save();g.translate(x,y);g.scale(k,k)
 const wind=p.v/94,lean=clamp(p.vx*.029,-.33,.33)+.08*Math.sin(t*3)
 if(burst){
  const spread=1-Math.exp(-age*7),lift=age*.86
  plume(g,smoke(t),0,.58-lift*.63,5.6*spread,4.7*spread+lift,sat(age*5)*sat(2.45-age),.14)
  plume(g,flash(t),0,.87-lift*.5,4.5*spread,3.2*spread+lift,sat(1.3-age*1.57))
  plume(g,flame(t),0,.36,2.64,2.73*spread,sat(2.05-age),-.08)
 }else if(level>=.5){
  const severity=(level-.5)*2
  plume(g,smoke(t),0,.1,1.68+severity,2.34+severity-1.35*wind,.33+.57*severity,lean)
  if(level>=.76){
   // The exhaust flame shortens under airflow and flickers on the throttle.
   const strength=.52+(level-.76)*1.8+.09*Math.sin(t*27)
   plume(g,flame(t),0,.24+.18*wind,1.27*strength,strength*(2.14-.88*wind),.98,lean*.56)
  }
 }
 // Ballistic fragments use a depth term so near pieces separate from the plume.
 let life=burst?age:.78-p.hit
 if(life>=0&&life<(burst?1.88:.47)){
  let n=burst?76:14
  for(let i=0;i<n;i++){
   let a=particles[i],u=life-a.phase*.045
   if(u<0)continue
   let depth=1/(1-.22*a.z*u),vx=a.x*(burst?6.3:3.3),vy=(burst?3.1:1.2)+(burst?5.8:1.7)*a.y
   let dx=vx*u*depth,dy=(4.905*u*u-vy*u)*depth+.28
   if(dy>.72)continue
   g.globalAlpha=clamp(1-u/(burst?1.88:.47),0,1)
   if(burst&&i%5===0){
    g.save();g.translate(dx,dy);g.rotate(u*13*a.x)
    g.fillStyle=i%2?'#171821':'#503131'
    g.beginPath();g.moveTo(-.08,-.045);g.lineTo(.14*a.size,-.02);g.lineTo(.06,.04);g.lineTo(-.12,.025);g.fill();g.restore()
   }else{
    g.lineWidth=.009*a.size;g.strokeStyle=i%3?'#ff9a33':'#ffebaa'
    g.beginPath();g.moveTo(dx,dy);g.lineTo(dx-.041*vx,dy+.041*(vy-9.81*u));g.stroke()
   }
  }
 }
 g.restore()
}
// Follow distance travelled, not just elapsed time. Drops move away from
// the vanishing point as the driver accelerates. Batch strokes by depth.
const drops=Array.from({length:360},()=>[random(),random(),random(),random()])
function downpour(g,w,h,p,t,reduced){
 if(covered(p.s))return
 const f=sat(p.v/94),travel=p.s/34
 for(let layer=0;layer<3;layer++){
  const depth=.42+.31*layer
  g.beginPath()
  for(let i=layer;i<(reduced?90:drops.length);i+=3){
   const [u,v,z,r]=drops[i]
   const phase=travel*(.66+z*.6)+z
   const scale=.64+(phase-Math.floor(phase))*.91
   const fall=v+t*depth*(1+r*.7)
   const x=w*(.5+(u-.5)*1.6*scale),y=h*(.40+(fall-Math.floor(fall)-.38)*1.54*scale)
   const length=depth*(.65+r*.7)*(reduced?.45:1)
   const dx=((x-w*.5)*f*.022-h*.005-p.vx*.18)*length
   const dy=(h*.023+(y-h*.4)*f*.039)*length
   g.moveTo(x,y);g.lineTo(x+dx,y+dy)
  }
  g.lineWidth=.56+.30*layer;g.strokeStyle=['#d9edff31','#def3ff47','#e3f6ff65'][layer];g.stroke()
 }
}
const mist=document.createElement('canvas')
mist.width=128;mist.height=80
{
 const c=mist.getContext('2d')
 c.scale(1,.625)
 const f=c.createRadialGradient(64,64,2,64,64,64)
 f.addColorStop(0,'#d8efff9c');f.addColorStop(.52,'#cedfed56');f.addColorStop(1,'#cfdeef00')
 c.fillStyle=f;c.fillRect(0,0,128,128)
}
function spray(g,p,t,x,y,k){
 if(p.v<7||p.done||p.dnf)return
 const speed=sat((p.v-7)/67),width=1.7+speed*.9
 g.save()
 g.globalAlpha=(covered(p.s)?.17:.69)*speed
 for(let side of [-1,1]){
  const drift=Math.sin(t*13+side*2)*.08
  g.drawImage(mist,x+k*(side*(1.15+speed*.3)+drift-width/2),y-k*.55,k*width,k*1.8)
  g.fillStyle='#f0faff84'
  for(let i=0;i<18;i++){
   const a=particles[i],age=(t*3+a.phase)%1
   const dx=side*(.83+age*(.35+a.y*.84))-age*p.vx*.04
   const dy=.57+age*(.7+a.z)-age*(1-age)*a.size*1.38
   g.fillRect(x+k*dx,y+k*dy,Math.max(1,k*.018),Math.max(1,k*.033))
  }
 }
 g.restore()
}
export class Effects{
 constructor(canvas){this.el=canvas;this.g=canvas.getContext('2d');this.dirty=false}
 begin(r,scale=1){
  const active=r.wet||r.cars.some(p=>p.hit>0||p.damage>=50&&!p.dnf||blastAge(p,r.time)<2.45)
  if(!active&&!this.dirty)return false
  const g=this.g,c=this.el,ratio=Math.min(r.wet?1:1.25,devicePixelRatio)*scale
  const w=Math.round(screenW*ratio),h=Math.round(screenH*ratio)
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,screenW,screenH)
  this.dirty=active;return active
 }
 viewport(r,side,anchors,focus,reduced){
  const g=this.g,w=screenW/(side===null?1:2)
  g.save();g.translate(w*(side||0),0);g.beginPath();g.rect(0,0,w,screenH);g.clip()
  for(let {p,x,y,k,pilot} of anchors)if(k>1&&x>=-w*.5&&x<w*1.5){
   if(r.wet&&!pilot)spray(g,p,r.time,x,y,k)
   draw(g,p,r.time,x,y,k,pilot)
  }
  if(r.wet)downpour(g,w,screenH,focus,r.time,reduced)
  g.restore()
 }
}
