import {width as screenW,height as screenH} from './display.js?v=8'
// When WebGL2 is unavailable, rasterise the same car meshes into reusable CPU buffers.
// The circuit still uses metre-based perspective projection and the full simulation.
import * as T from './vendor.js'
import {car,paints,vec} from './car.js?v=9'
import {circuit,blastAge,L,point,obstacles,clamp,diff} from './sim.js?v=13'
const PI=Math.PI,canvas=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c}
const textures=new WeakMap()
export function paintCar(id,angle,rear=false,scale=1,rim=0){
 const c=canvas(Math.round((rear?500:1500)*scale),Math.round((rear?378:720)*scale)),g=c.getContext('2d')
 const W=c.width,H=c.height,image=g.createImageData(W,H),pixels=image.data,zbuf=new Float32Array(W*H).fill(Infinity)
 const cam=new T.PerspectiveCamera(rear?25:25,W/H,.05,80)
 let d=rear?8.9:7.64
 cam.position.set(-Math.sin(angle)*d,rear?3.43:2.09,-Math.cos(angle)*d)
 cam.lookAt(0,rear?.4:.52,-.19);cam.updateMatrixWorld()
 const model=car(id,!rear,rim);model.updateMatrixWorld(true)
 const proj=cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse)
 let view=cam.position.clone().normalize(),sun=vec(-.6,.76,-.39).normalize(),edge=vec(.5,.75,.58).normalize()
 model.traverse(o=>{
  if(!o.isMesh)return
  let {position:pos,normal,uv}=o.geometry.attributes,idx=o.geometry.index?.array,mat=o.material
  let normalMatrix=o.matrixWorld.clone().invert().transpose(),v=vec(),n=vec(),color=mat.color.clone().convertLinearToSRGB()
  let tex=mat.map?.image,src=tex&&textures.get(tex)
  if(tex&&!src){src=tex.getContext('2d').getImageData(0,0,tex.width,tex.height).data;textures.set(tex,src)}
  let N=pos.count,arr=new Float32Array(N*9),m=proj.clone().multiply(o.matrixWorld)
  for(let i=0;i<N;i++){
   let j=i*9
   v.fromBufferAttribute(pos,i).applyMatrix4(m)
   arr[j]=(1+v.x)*W*.5;arr[j+1]=(1-v.y)*H*.5;arr[j+2]=v.z
   n.fromBufferAttribute(normal,i).transformDirection(normalMatrix)
   let facing=Math.max(0,n.dot(view)),light=.52+.48*Math.max(0,n.dot(sun))+.28*Math.max(0,n.dot(edge))
   let ry=2*facing*n.y-view.y,rx=2*facing*n.x-view.x
   let shine=(.18+.91*(1-facing)**3)*(.22+Math.max(0,ry)*.8)
   shine+=Math.exp(-((ry-.52)**2)*160)*(.76+.2*rx)+Math.exp(-((ry-.82)**2)*125)*.75+.18*Math.exp(-((ry+.1)**2)*500)
   let glint=shine*(1-(mat.roughness??1))**2*255
   if(mat.isMeshBasicMaterial)light=1
   arr[j+3]=255*color.r*light+glint;arr[j+4]=255*color.g*light+glint;arr[j+5]=255*color.b*light+glint*1.12
   if(tex){arr[j+6]=uv.getX(i);arr[j+7]=1-uv.getY(i)}
  }
  const count=idx?idx.length:N
  for(let i=0;i<count;i+=3){
   let a=(idx?idx[i]:i)*9,b=(idx?idx[i+1]:i+1)*9,k=(idx?idx[i+2]:i+2)*9
   let x0=arr[a],y0=arr[a+1],x1=arr[b],y1=arr[b+1],x2=arr[k],y2=arr[k+1]
   let ux=x1-x0,uy=y1-y0,vx=x2-x0,vy=y2-y0,det=ux*vy-uy*vx
   if(det>=-.00001)continue
   let minY=Math.max(0,Math.floor(Math.min(y0,y1,y2))),maxY=Math.min(H-1,Math.ceil(Math.max(y0,y1,y2)))
   let minX=Math.max(0,Math.floor(Math.min(x0,x1,x2))),maxX=Math.min(W-1,Math.ceil(Math.max(x0,x1,x2)))
   for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
    let u=((x-x0)*vy-(y-y0)*vx)/det,w=((y-y0)*ux-(x-x0)*uy)/det,t=1-u-w
    if(t<-.00002||u<-.00002||w<-.00002)continue
    let j=y*W+x,z=arr[a+2]*t+arr[b+2]*u+arr[k+2]*w
    if(z>=zbuf[j])continue
    let q=0
    if(tex){
     let tx=(arr[a+6]*t+arr[b+6]*u+arr[k+6]*w)*(tex.width-1),ty=(arr[a+7]*t+arr[b+7]*u+arr[k+7]*w)*(tex.height-1)
     q=((ty|0)*tex.width+(tx|0))*4
     if(src[q+3]<96)continue
    }
    zbuf[j]=z
    for(let l=0;l<3;l++)pixels[j*4+l]=(arr[a+3+l]*t+arr[b+3+l]*u+arr[k+3+l]*w)*(tex?src[q+l]/255:1)
    pixels[j*4+3]=255
   }
  }
 })
 g.putImageData(image,0,0);return c
}
const cars=new Map()
let wreck
function scorchedSprite(){
 if(!wreck){
  const src=sprite(0)
  wreck=canvas(src.width,src.height)
  const g=wreck.getContext('2d')
  g.drawImage(src,0,0)
  g.globalCompositeOperation='source-atop';g.fillStyle='#1b1819cd';g.fillRect(0,0,src.width,src.height)
 }
 return wreck
}
function sprite(id,rim=0){
 const key=id+'-'+rim
 if(!cars.has(key))cars.set(key,paintCar(id,PI,true,1,rim))
 return cars.get(key)
}
function ellipse(g,x,y,rx,ry,color){
 g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*PI);g.fill()
}
function glow(color){
 const c=canvas(96,96),g=c.getContext('2d'),f=g.createRadialGradient(48,48,0,48,48,48)
 f.addColorStop(0,'#fff');f.addColorStop(.13,color+'ec');f.addColorStop(.4,color+'44');f.addColorStop(1,color+'00')
 g.fillStyle=f;g.fillRect(0,0,96,96);return c
}
export class Soft{
 halo=glow('#88bcff')
 tail=glow('#ff0b00')
 constructor(el){this.el=el;this.ctx=el.getContext('2d');this.drag=0;this.resize()}
 resize(scale=this.scale??1){this.scale=scale;let f=scale*Math.min(1.5,devicePixelRatio,Math.sqrt(1750000/(screenW*screenH)));this.el.width=screenW*f;this.el.height=screenH*f;this.key=null}
 preview(id,mode,t,rim){
  let angle=1.04+Math.round(this.drag*50)/50,key=[id,mode,angle,rim].join()
  if(this.key===key)return
  this.key=key
  let W=this.el.width,H=this.el.height,narrow=W/H<.93,garage=mode==='garage',g=this.ctx
  let w=Math.min(W*(narrow?1.01:garage?.82:.708),H*(garage?1.29:1.57)),h=w*.48
  let x=W*(narrow||garage?.5:.659),y=H*(narrow?(garage?.425:.342):garage?.46:.503)
  let img=paintCar(id,angle,false,this.drag?.7:1,rim)
  g.clearRect(0,0,W,H)
  let base=y+h*.241
  g.save();g.translate(x,2*base);g.scale(1,-1);g.globalAlpha=.115
  g.drawImage(img,-w/2,y-h/2,w,h);g.restore()
  g.save();g.translate(x,y+.153*h);g.rotate(-Math.sin(angle*2)*.065);g.scale(1,.185)
  let grad=g.createRadialGradient(0,0,0,0,0,w*.49)
  grad.addColorStop(0,'#01040b');grad.addColorStop(.58,'#01030aef');grad.addColorStop(1,'#04051000')
  ellipse(g,0,0,w*.5,w*.5,grad);g.restore()
  g.drawImage(img,x-w/2,y-h/2,w,h)
 }
 start(cars,image,driverID,split,night=false,wet=false){this.wet=wet;this.night=night;this.rim=image;this.key=null;for(let p of cars)sprite(p.paint,p.rim)}
 render(r,id,pilot,t,shake,side=null,surge=0){
  if(side!==null){
   const w=this.el.width/2,h=this.el.height
   this.ctx.save();this.ctx.translate(side*w,0);this.ctx.beginPath();this.ctx.rect(0,0,w,h);this.ctx.clip()
  }
  let W=this.el.width/(side===null?1:2),H=this.el.height,g=this.ctx,p=r.cars.find(a=>a.id===id)
  let distance=pilot?.3:7.8,cam=point(p.s-distance,p.x),look=point(p.s+14,p.x+p.vx*.08)
  let yaw=Math.atan2(look.x-cam.x,cam.z-look.z),cs=Math.cos(yaw),sn=Math.sin(yaw)
  let base=H*(pilot?.46:.382)+H*shake*.014*Math.sin(t*60),height=pilot?1.18:3.29
  let focal=Math.min(H*.91,W*.84)*(1.05-p.v*.00135-surge*.028)
  let horizon=base+cam.grade*focal
  const project=(s,x=0,h=0)=>{
   let a=point(s,x),dx=a.x-cam.x,dz=a.z-cam.z,d=dx*sn-dz*cs
   let scale=focal/Math.max(.25,d)
   return {x:W*.5+(dx*cs+dz*sn)*scale,y:horizon+(cam.y+height-h-a.y)*scale,k:scale,d}
  }
  const poly=(color,...pts)=>{
   g.beginPath();g.fillStyle=color
   for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1])
   g.closePath();g.fill()
  }
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  const night=this.night,wet=this.wet,salt=circuit.region==='salt'
  const gradient=g.createLinearGradient(0,0,0,horizon*1.17)
  if(wet){
   gradient.addColorStop(0,'#223553');gradient.addColorStop(.63,'#657d91');gradient.addColorStop(.89,'#bdcdd7')
   rect(0,0,W,H,gradient)
  }else if(night){
   gradient.addColorStop(0,'#030922');gradient.addColorStop(.60,'#1b3266');gradient.addColorStop(.87,'#806597');gradient.addColorStop(1,'#161e40')
   rect(0,0,W,H,gradient)
   const wrap=x=>(x%W+W)%W
   for(let i=1;i<=90;i++)rect(wrap(W*(Math.sin(i*91.71)*31.81-yaw/(2*PI))),horizon*(i*.618%1)*.72,1.2,1.2,'#dceaffbf')
   const moon=wrap(W*(.68-yaw/(2*PI))),alt=horizon-H*.207
   g.drawImage(this.halo,moon-H*.17,alt-H*.17,H*.34,H*.34)
   ellipse(g,moon,alt,H*.033,H*.033,'#eff9ff')
  }else{
  gradient.addColorStop(0,'#226db9');gradient.addColorStop(.55,'#83d5ff');gradient.addColorStop(.86,'#ffe6b8');gradient.addColorStop(1,'#ff9978')
  rect(0,0,W,H,gradient);ellipse(g,W*.71,horizon-H*.086,H*.054,H*.054,'#fffbd5')
  }
  for(let i=0;i<2;i++){
   let x0=W*(yaw/6.28)-W*.5
   for(let j=-38;j<=38;j++){
    let x=j*W/34-x0%W,h=H*(.05+.05*Math.sin(j*1.6+i)**2+.04*Math.sin(j*.52))
    poly(night?(i?'#101936':'#263565'):i?'#6e7990':'#918aa0',x-W*.135,horizon,x,horizon-h+i*.04*H,x+W*.126,horizon)
   }
  }
  rect(0,horizon-3,W,H,night?'#101934':circuit.relief>2?'#71687a':'#397890')
  this.anchors=[]
  const rivals=r.cars.filter(a=>a!==p&&(!a.dnf||blastAge(a,r.time)<2.45)&&!a.done).map(a=>({a,d:diff(a.s,p.s)+distance})).filter(a=>a.d>1.7&&a.d<330)
  const vehicle=(a,x,y,w)=>{
   const factor=screenH/H
   this.anchors.push({p:a,x:x*factor,y:(y-w*.195)*factor,k:w*.21*factor,pilot:false})
   const burnt=a.wreck!=null&&blastAge(a,r.time)>.23
   if(burnt&&blastAge(a,r.time)>=2.45)return
   ellipse(g,x,y-w*.032,w*.29,w*.059,'#0b0b18b0')
   g.drawImage(burnt?scorchedSprite():sprite(a.paint,a.rim),x-w*.5,y-w*.68,w,w*.756)
   if((night||wet)&&!burnt)g.drawImage(this.tail,x-w*.12,y-w*.225,w*.24,w*.24)
  }
  for(let i=88;i>=-1;i--){
   let start=p.s-distance+1.25,offset=4-((start%4+4)%4),d=i*4+1.25+offset,s=start+i*4+offset,b=s+4
   let a=project(s),v=project(b)
   if(i===-1){s=start;d=1.25;a=project(s)}
   if(a.d<.1||v.d<.1||a.y<v.y-2)continue
   let j=Math.floor(s/4),q=((s%L)+L)%L
   let band=(from,to,c)=>{
    let l=project(s,from),m=project(s,to),n=project(b,to),o=project(b,from)
    poly(c,l.x,l.y+1,m.x,m.y+1,n.x,n.y,o.x,o.y)
   }
   for(let side of [-1,1])band(11*side,43*side,night?'#112844':salt?'#dfd4c0':wet?'#25453e':j%2?'#6e984e':'#719d53')
   band(-11.3,11.3,night?'#184666':'#118f9f');band(-9.1,9.1,j%2?'#e42c35':'#f9f3e7');band(-8.2,8.2,'#f3f3ef');band(-8,8,wet?'#506276':night?['#515f7c','#3d4b67','#2d3950','#3d4b67'][(j%4+4)%4]:j%2?'#535563':'#50525f')
   if(wet)for(let sign of [-1,1])band(sign*5.7,sign*7,j%3?'#d3ecff23':'#cbeeff42')
   if(q<4){for(let u=-8;u<8;u++)band(u,u+1,u%2?'#f9f9f9':'#191d24')}
   if(q>35)for(let u of [-3.4,2.8])band(u,u+.63,'#0000000c')
   for(let side of [-1,1]){
    let l=project(s,11*side),m=project(b,11*side),k=l.k,xx=l.x,yy=l.y
    if(j%4===0&&i>=0){
     let u=project(s,side*(17+4*Math.cos(j*35))),x=u.x,y=u.y
     if(q<220||q>L-242||q>3650&&q<4200){
      let h=(6+7*Math.sin(j*9)**2)*k
      rect(x-7*k,y-h,k*14,h,night?'#172444':'#69768c');rect(x-6*k,y-h,k*13,h*.79,'#243753')
      for(let f=0;f<6;f++)rect(x-6*k,y-h*(1-f*.13),k*13,k*.47,night?(f%3?'#697eed':'#ffcf89'):'#abbfce')
     }else if(salt){
      if(j%24===0)rect(x-k,y-7*k,1.1*k,7*k,'#ed6f2b')
     }else{
      rect(x-.2*k,y-3*k,.4*k,3*k,'#57312e')
      poly(night?'#0b1724':'#165649',x-3*k,y-k,x,y-12*k,x+3*k,y-k)
      poly(night?'#152844':'#26745f',x-2.4*k,y-4*k,x,y-12*k,x+.32*k,y-5*k)
     }
     rect(xx-k*.07,yy-6*k,.14*k,k*6,'#283951');rect(xx-k*.77,yy-6*k,1.54*k,k*.25,'#fdedc8')
     if(night||wet)g.drawImage(this.halo,xx-4*k,yy-10*k,8*k,8*k)
    }
    poly(j%4<2?(night?'#ad1c39':'#e31d39'):'#182747',xx,yy+1,m.x,m.y+1,m.x,m.y-1.18*m.k,xx,yy-1.18*k)
    poly('#eff9ff',xx,yy-k,m.x,m.y-m.k,m.x,m.y-1.16*m.k,xx,yy-1.16*k)
   }
   if((Math.floor(q/487)!==Math.floor((q+4)/487)&&q<L-10)||q<4){
    rect(a.x-11*a.k,a.y-7.8*a.k,22*a.k,2.55*a.k,'#101c32')
    rect(a.x-11*a.k,a.y-5.3*a.k,22*a.k,.19*a.k,'#ff2333')
    g.fillStyle='white';g.font='italic bold '+(a.k*1.72)+'px Arial';g.textAlign='center';g.fillText(Math.floor((q+4)/487)%2?circuit.name.toUpperCase():'/// REDLINE GP',a.x,a.y-5.88*a.k)
   }
   for(let o of obstacles)if(diff(o.s,s)>=0&&diff(o.s,s)<4){
    let z=project(o.s,o.side*7)
    for(let h=0;h<6;h++)rect(z.x+(h-3)*1.22*z.k,z.y-1.42*z.k,1.23*z.k,1.42*z.k,h%2?'#ff3523':'#fff')
    rect(z.x-3*z.k,z.y-2.8*z.k,6*z.k,1.4*z.k,'#ffcd00');g.fillStyle='#111';g.font='bold '+(1.38*z.k)+'px Arial';g.textAlign='center';g.fillText(o.side>0?'❮ ❮ ❮':'❯ ❯ ❯',z.x,z.y-1.56*z.k)
   }
   for(let {a:other,d:dist} of rivals)if(dist>=d&&dist<d+4){
    let z=project(other.s,other.x);vehicle(other,z.x,z.y,Math.min(z.k*4.3,W*.7))
   }
  }
  if(!pilot){
   let w=Math.min(H*.57,W*.77)*(1-surge*.024)
   vehicle(p,W*.5,H*.846,w)
  }else cockpit(g,W,H,p,this.rim)
  if(side!==null)g.restore()
 }
}
function cockpit(g,w,h,p,rim){
 const col=paints[p.paint][2],x=w*.5,y=h*.85,s=Math.min(w/870,h/440)
 g.save();g.translate(x,y);g.scale(s,s)
 for(let side of [-1,1]){
  g.save();g.scale(side,1)
  g.fillStyle='#0c0e15';g.beginPath();g.roundRect(145,-110,86,168,24);g.fill()
  g.strokeStyle='#242837';g.lineWidth=9
  for(let v of [-75,-12]){g.beginPath();g.moveTo(36,0);g.lineTo(165,v);g.stroke()}
  g.fillStyle=col;g.beginPath();g.moveTo(0,-98);g.lineTo(26,-98);g.lineTo(119,5);g.lineTo(530,66);g.lineTo(555,150);g.lineTo(0,144);g.fill()
  g.lineWidth=15;g.strokeStyle='#10111b';g.beginPath();g.moveTo(0,-116);g.quadraticCurveTo(186,-117,318,100);g.stroke()
  g.restore()
 }
 g.fillStyle='#10121a';g.fillRect(-6,-116,12,96)
 g.rotate(p.steer*.33)
 if(rim?.naturalWidth){g.drawImage(rim,-102,-91,204,204);g.restore();return}
 g.fillStyle='#0c0f19';g.beginPath();g.roundRect(-105,-54,210,152,41);g.fill()
 for(let i=-5;i<=5;i++)ellipse(g,i*10,-39,3.4,3.4,i>3?'#fc2955':'#44ffb8')
 for(let i of [-1,1])for(let j=0;j<3;j++)ellipse(g,75*i,-24+j*20,6,6,['#21a7ef','#f75b46','#f8ce45'][j])
 g.restore()
}
