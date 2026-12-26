import {width as screenW,height as screenH} from './display.js?v=8'
import * as T from './vendor.js'
import {circuit,blastAge,point,L,track,obstacles,corners,clamp,diff} from './sim.js?v=13'
import {mesh,flat,steel,vec,box,car,tex,shadow,studio,paints} from './car.js?v=9'

const pi=Math.PI,TAU=pi*2
const environment=studio()
function lights(scene,night=false){
 scene.environment=environment
 if(night){
  scene.environmentIntensity=.56
  scene.add(new T.HemisphereLight(0xcbdcff,0x434a74,1.02))
  const key=new T.DirectionalLight(0xf3f7ff,2.35),rim=new T.DirectionalLight(0x779bff,2.1)
  key.position.set(-4,11,2);rim.position.set(5,3,-8);scene.add(key,rim)
  return
 }
 scene.add(new T.HemisphereLight(0xe6efff,0xa19aad,1.24))
 let key=new T.DirectionalLight(0xfff0dd,2.65);key.position.set(-7,11,-6);scene.add(key)
 let rim=new T.DirectionalLight(0xb2ceff,2.3);rim.position.set(4,4,3);scene.add(rim)
}
function place(o,s,x,h=0,angle=0){
 let p=point(s,x);o.position.set(p.x,p.y+h,p.z)
 o.rotation.set(Math.atan(p.grade),Math.atan2(-p.dx,-p.dz)-angle,0,'YXZ')
 return p
}
// Every car uses the same unit shadow. Scale the instance so new grids
// and garage previews never allocate another GPU buffer for it.
const groundShadow=new T.PlaneGeometry(1,1)
function drop(g,w,d,y=.014){
 const o=mesh(g,groundShadow,shadow,0,y,0)
 o.scale.set(w,d,1);o.rotation.x=-pi/2
}
// Beyond the close racing pack a car is only a few dozen pixels wide.
// Batch its silhouette and livery into one mesh per paint, shared across races.
const distantCars=new Map(),distantMaterial=new T.MeshLambertMaterial({vertexColors:true})
function distantCar(id){
 if(!distantCars.has(id)){
  const [,,body,accent,trim]=paints[id],parts=[],tyre='#151622'
  function part(geo,color,x,y,z){
   const c=new T.Color(color),colors=[]
   for(let i=0;i<geo.attributes.position.count;i++)colors.push(c.r,c.g,c.b)
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   parts.push(geo.translate(x,y,z))
  }
  function block(color,x,y,z,w,h,d){part(new T.BoxGeometry(w,h,d),color,x,y,z)}
  block(body,0,.32,.1,.63,.46,4.6)
  block(body,0,.35,.3,1.64,.42,2.27)
  block(trim,0,.15,1.96,1.42,.26,.73)
  block(body,0,.74,.96,.51,.68,1.18)
  block(accent,0,.87,0,.36,.3,.35)
  block(body,0,.16,-2.56,2.1,.19,.53)
  block(trim,0,.93,2.36,1.84,.34,.18)
  block(accent,0,1.1,2.36,1.86,.035,.22)
  block('#ff1e0a',0,.34,2.36,.13,.15,.03)
  for(let side of [-1,1]){
   block(body,side*.91,.83,2.27,.06,.6,.59)
   for(let z of [-1.81,1.785]){
    const w=z>0?.46:.36
    part(new T.CylinderGeometry(.39,.39,w,12).rotateZ(pi/2),tyre,side*(1.09-w/2),.39,z)
   }
  }
  distantCars.set(id,T.mergeGeometries(parts))
 }
 return new T.Mesh(distantCars.get(id),distantMaterial)
}
// Replace materials on the race instance only. The cached livery stays intact.
const charred=steel('#292628',.14,.84)
function scorch(root){
 if(root.userData.burnt)return
 root.userData.burnt=true
 root.traverse(o=>{
  if(!o.isMesh||o.material===shadow)return
  if(o.material.transparent)o.visible=false
  else o.material=charred
 })
}
// A shared material per wheel avoids decoding or uploading it every frame.
const wheelMaterials=new WeakMap(),wheelFace=new T.PlaneGeometry(.385,.385)
function fitWheel(group,image){
 if(!wheelMaterials.has(image)){
  const map=new T.CanvasTexture(image)
  map.colorSpace=T.SRGBColorSpace
  if(!image.complete)image.addEventListener('load',()=>map.needsUpdate=true,{once:true})
  wheelMaterials.set(image,flat('white',{map,alphaTest:.45}))
 }
 group.clear()
 mesh(group,wheelFace,wheelMaterials.get(image),0,0,.034).rotation.x=-.34
}
// Shared halos keep the lighting cost independent of the number of light
// sources. The light banks and their falloff are drawn into a single texture.
function bloom(g,x,y,r,color){
 const grad=g.createRadialGradient(x,y,0,x,y,r)
 for(const [u,a] of [[0,'ff'],[.09,'a0'],[.25,'48'],[.55,'17'],[1,'00']])grad.addColorStop(u,color+a)
 g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r)
}
const glowOptions={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
let rearLight
function addRearLight(root){
 if(!rearLight)rearLight=flat('white',{...glowOptions,map:tex(128,128,g=>{
  bloom(g,64,64,64,'#ff1604')
  g.fillStyle='#ff4734';g.fillRect(57,56,14,16)
  g.fillStyle='#fff8db'
  for(let x=59;x<71;x+=4)for(let y=58;y<72;y+=4)g.fillRect(x,y,2,2)
 })})
 const light=mesh(root,groundShadow,rearLight,0,.34,2.395)
 light.scale.set(1.46,1.46,1)
}
let reflection
function wetReflection(root){
 if(!reflection)reflection=flat('white',{...glowOptions,map:tex(64,128,g=>{
  for(let y=0;y<128;y++){
   const a=y/128
   g.fillStyle='rgba(255,38,14,'+((1-a)*(.37+.29*Math.cos(y*5)))+')'
   g.fillRect(21-6*a+3*Math.sin(y*9),y,22+12*a,1)
  }
 })})
 const patch=mesh(root,groundShadow,reflection,0,.026,3.13)
 patch.scale.set(.97,1.85,1);patch.rotation.x=-pi/2
}
export class View{
 constructor(el){
  this.gl=new T.WebGLRenderer({canvas:el,alpha:true,antialias:true,powerPreference:'high-performance'})
  this.cam=new T.PerspectiveCamera(39,1,.045,1500)
  this.scene=new T.Scene();lights(this.scene)
  this.menu=new T.Group();this.scene.add(this.menu)
  this.drag=0;this.id=-1;this.dpr=Math.min(devicePixelRatio,1.65)
  this.resize()
 }
 resize(scale=this.scale??1){
  this.scale=scale
  let a=screenW/screenH
  this.gl.setScissorTest(false);this.cam.aspect=a
  const ratio=Math.min(this.dpr,Math.sqrt(2350000/(screenW*screenH)))
  this.gl.setDrawingBufferSize(screenW,screenH,ratio*scale)
  this.cam.updateProjectionMatrix()
 }
 preview(id,mode,t,rim){
  if(this.id!==id||this.rimID!==rim){
   this.rimID=rim
   this.menu.clear();let a=car(id,true,rim),b=car(id,true,rim)
   b.scale.y=-1
   let mats=new Map()
   b.traverse(c=>{if(c.isMesh){let m=c.material;if(!mats.has(m)){let k=m.clone();k.transparent=true;k.opacity=.095;k.depthWrite=false;mats.set(m,k)}c.material=mats.get(m)}})
   this.menu.add(a,b);drop(this.menu,3.65,7.4)
   this.id=id
  }
  let c=this.cam,a=c.aspect,narrow=a<.93,garage=mode==='garage'
  let theta=1.02+.065*Math.sin(t*.31)+this.drag,wide=garage?.82:.704
  let distance=Math.max(8.2,6.95/((narrow?.94:wide)*a*.54))
  if(garage&&!narrow)distance=Math.max(distance,9.7)
  c.fov=30;c.position.set(-Math.sin(theta)*distance,.49+distance*(.184+.022*Math.sin(t*.23)),-Math.cos(theta)*distance)
  c.lookAt(0,.52,-.24)
  c.setViewOffset(screenW,screenH,screenW*(narrow||garage?0:-.153),screenH*(narrow?(garage?.056:.145):(garage?.032:-.012)),screenW,screenH)
  this.gl.render(this.scene,c)
 }
 start(cars,image,driverID,split,night=false,wet=false){
  const previous=this.cars||[]
  previous.forEach(({root})=>root.removeFromParent())
  if(this.course!==circuit||this.night!==night||this.wet!==wet){
   // Cars and the shared environment stay alive across circuit changes.
   const resources=new Set()
   this.world?.traverse(o=>{
    if(o.isInstancedMesh)resources.add(o)
    if(o.geometry)resources.add(o.geometry)
    if(o.material)resources.add(o.material)
    if(o.material?.map)resources.add(o.material.map)
   })
   resources.forEach(item=>item.dispose())
   this.world=createWorld(night,wet)
   this.wet=wet
   this.night=night
   this.course=circuit
  }
  this.cars=cars.map((p,i)=>{
   // Reuse clean cars on a rematch. Scorch changes materials and hides
   // meshes, so a burnt car needs a clean instance from the livery cache.
   const detail=split||p.id===driverID,old=previous[i]
   if(old&&old.night===night&&old.wet===wet&&!old.root.userData.burnt&&old.detail===detail&&old.paint===p.paint&&old.rim===p.rim&&old.image===image){
    this.world.add(old.root)
    return old
   }
   // Rivals retain their liveries and wheel designs, with fewer tyre
   // and body segments. Keep full detail for both split-screen drivers.
   const root=new T.Group(),near=car(p.paint,detail,p.rim),far=distantCar(p.paint)
   near.traverse(o=>{
    if(o.isMesh){o.updateMatrix();o.matrixAutoUpdate=false}
   })
   if(image)fitWheel(near.getObjectByName("steering"),image)
   if(night||wet)addRearLight(root)
   if(wet)wetReflection(root)
   root.add(near,far);drop(root,3.72,7.45,.03);this.world.add(root)
   return {root,near,far,night,wet,detail,paint:p.paint,rim:p.rim,image,helmet:near.getObjectByName('pilot'),steering:near.getObjectByName('steering')}
  })
  this.cam.clearViewOffset()
 }
 render(r,id,pilot,t,shake,side=null,surge=0){
  let half=side!==null
  this.gl.setScissorTest(half)
  let w=screenW/(half?2:1)
  this.gl.setViewport((side||0)*w,0,w,screenH)
  if(half)this.gl.setScissor(side*w,0,w,screenH)
  this.cam.aspect=w/screenH
  let p=r.cars.find(a=>a.id===id),s=p.s,x=p.x,angle=Math.atan2(p.vx,Math.max(p.v,19)),c=this.cam
  let f=p.v/94,k=point(s).curve
  this.cars.forEach(({root,near,far,helmet,steering},i)=>{
   let a=r.cars[i],d=diff(a.s,s),own=a===p
   root.visible=a.wreck!=null
    ? blastAge(a,r.time)<2.45&&(own||d>-4&&d<125)
    : own||(!a.dnf&&!a.done&&d>-10&&d<400)
   if(!root.visible)return
   const slip=a.slip||0
   // Under lock the velocity vector can carry the car wider than its nose.
   const heading=Math.atan2(a.vx,Math.max(a.v,19))*(1-slip*.75)+slip*a.steer*.082
   place(root,a.s,a.x,.024,heading)
   if(this.wet)root.rotateX(-.018*(a.pressure||0)*Math.min(1,a.v/15))
   const burnt=a.wreck!=null&&blastAge(a,r.time)>.23
   if(burnt)scorch(root)
   far.visible=d>46;near.visible=!far.visible
   if(far.visible)return
   helmet.visible=!burnt&&!(pilot&&own)
   steering.visible=!!(pilot&&own)
   steering.rotation.z=-a.steer*.41
   near.userData.wheels.forEach(w=>{if(w.name==='front')w.rotation.y=-a.steer*.238;w.children[0].rotation.x=-a.s/.39})
  })
  let range=pilot?.10:7.8+f*.82+(p.wreck!=null?2.3*Math.min(1,blastAge(p,r.time)*1.45):0)
  let cam=point(s-range,x-angle*range*.43),aim=point(s+(pilot?17:16),x+angle*(pilot?8:3))
  let j=shake*.15+(p.off?.036:0)+f*.005
  c.position.set(cam.x,cam.y+(pilot?1.028:3.12+f*.25)+j*Math.sin(t*170),cam.z)
  c.fov=(pilot?74:56)+f*9+surge*(pilot?1.1:1.8)+Math.max(0,1.44-c.aspect)*19
  c.lookAt(aim.x,aim.y+(pilot?-1.18:-.54),aim.z)
  c.rotateZ(clamp(k*p.v*p.v*.00084,-.044,.044)+j*Math.sin(t*82)*.3)
  c.updateProjectionMatrix()
  this.world.userData.sky.position.copy(c.position)
  this.gl.render(this.world,c)
  this.anchors=[]
  for(let a of r.cars){
   let d=diff(a.s,p.s)
   if(a!==p&&(d<0||d>140))continue
   if(!a.hit&&a.damage<50&&!(this.wet&&a.v>6))continue
   const e=point(a.s-1.78,a.x),pos=vec(e.x,e.y+.61,e.z).applyMatrix4(c.matrixWorldInverse)
   if(pos.z>-.8)continue
   const k=screenH*c.projectionMatrix.elements[5]/(-2*pos.z)
   pos.applyMatrix4(c.projectionMatrix)
   this.anchors.push({p:a,x:(1+pos.x)*w/2,y:(1-pos.y)*screenH/2,k,pilot:pilot&&p===a})
  }
 }
}
function nightSky(g,w,h,random){
 const sky=g.createLinearGradient(0,0,0,h)
 for(const [v,c] of [[0,'#010414'],[.33,'#040b23'],[.414,'#101f50'],[.465,'#374586'],[.496,'#9972a1'],[.52,'#263155'],[1,'#080d21']])sky.addColorStop(v,c)
 g.fillStyle=sky;g.fillRect(0,0,w,h)
 for(let i=0;i<2400;i++){
  const x=random()*w,y=random()*h*.46,r=.32+random()**5*1.35
  g.fillStyle='rgba(205,227,255,'+(.25+random()*.71)+')'
  g.fillRect(x,y,r,r)
 }
 // The sphere wraps twice as many radians horizontally as vertically.
 g.save();g.translate(w*.704,h*.423);g.scale(1.54,1)
 bloom(g,0,0,89,'#91bdff')
 g.beginPath();g.arc(0,0,12,0,TAU);g.clip()
 g.fillStyle='#f6fbff';g.fillRect(-13,-13,26,26)
 for(let i=0;i<34;i++){
  g.fillStyle='#708acb20';g.beginPath();g.arc(random()*24-12,random()*24-12,random()*3,0,TAU);g.fill()
 }
 g.restore()
 for(let i=0;i<3;i++){
  g.beginPath();g.moveTo(0,h)
  for(let x=0;x<=w;x+=4)g.lineTo(x,493+i*10+10*Math.sin(x*TAU*9/w+i*6.6)+12*Math.cos(x*TAU*15/w+i)+6*Math.sin(x*TAU*24/w)+random()*4)
  g.lineTo(w,h);g.fillStyle=['#303962','#1d294e','#0d1734'][i];g.fill()
 }
}
function stormSky(g,w,h,random){
 const f=g.createLinearGradient(0,0,0,h*.55)
 f.addColorStop(0,'#121e30');f.addColorStop(.68,'#354963')
 f.addColorStop(.84,'#778fa4');f.addColorStop(.91,'#bfcdd0');f.addColorStop(1,'#718695')
 g.fillStyle=f;g.fillRect(0,0,w,h)
 // Tile five octaves of cloud cover across the panorama.
 for(let i=0;i<5;i++){
  const c=document.createElement('canvas')
  c.width=22<<i;c.height=6<<i
  const a=c.getContext('2d')
  for(let j=0;j<c.width;j++)for(let k=0;k<c.height;k++){
   a.fillStyle=random()<.55?'#172b44':'#dde8ec';a.fillRect(j,k,1,1)
  }
  g.globalAlpha=.21/(1+i*.72);g.drawImage(c,0,235,w,262)
 }
 g.globalAlpha=1
 for(let i=0;i<3;i++){
  g.beginPath();g.moveTo(0,h)
  for(let x=0;x<=w;x+=4)g.lineTo(x,490+i*13+12*Math.sin(x*TAU*11/w+i*5)+7*Math.cos(x*TAU*23/w+i)+random()*4)
  g.lineTo(w,h);g.fillStyle=['#899ba9','#718793','#576f80'][i];g.fill()
 }
}
function createWorld(night,wet){
 const salt=circuit.region==='salt',ridge=circuit.region==='ridge'
 let world=new T.Scene()
 lights(world,night);if(wet){
  world.environmentIntensity=.63
  world.children[0].color.set(0xd0e4ff)
  world.children[1].intensity=1.2
  world.children[2].intensity=1.6
 }
 world.fog=wet?new T.FogExp2(0x8ca3b3,.0064):night?new T.FogExp2(0x212f59,.0039):new T.FogExp2(0xffe0c1,.00278)
 let seed=9,random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 let skyMap=tex(3072,1024,(g,w,h)=>{
  if(wet)return stormSky(g,w,h,random)
  if(night)return nightSky(g,w,h,random)
  let f=g.createLinearGradient(0,0,0,h)
  for(let [n,c] of [[0,'#183783'],[.29,'#287bc8'],[.408,'#83c9f6'],[.464,'#ffe0b9'],[.5,'#ffa884'],[1,'#edb980']])f.addColorStop(n,c)
  g.fillStyle=f;g.fillRect(0,0,w,h)
  for(let i=0;i<440;i++){
   g.fillStyle='rgba(255,245,232,'+random()*.17+')';g.beginPath();g.ellipse(random()*w,365+random()*114,5+random()*125,1+random()*4,0,0,TAU);g.fill()
  }
  let sun=g.createRadialGradient(850,463,0,850,463,166)
  ;[[0,'#fff'],[.1,'#fffee6'],[.11,'#ffe7adcd'],[.46,'#ffbe6b42'],[1,'#ffaa5500']].forEach(([a,c])=>sun.addColorStop(a,c))
  g.fillStyle=sun;g.fillRect(0,0,w,h)
  for(let i=0;i<3;i++){
   g.beginPath();g.moveTo(0,h)
   for(let x=0;x<=w;x+=4)g.lineTo(x,492+i*14+18*Math.sin(x*TAU*9/w+i*6.6)+17*Math.cos(x*TAU*15/w+i)+8*Math.sin(x*TAU*24/w)+random()*6)
   g.lineTo(w,h);g.fillStyle=['#be9fa1','#90849a','#515d7a'][i];g.fill()
  }
 })
 let sky=mesh(world,new T.SphereGeometry(1140,64,32),flat('white',{map:skyMap,side:T.BackSide,fog:false,depthWrite:false}));sky.renderOrder=-2;world.userData.sky=sky
 // Monte Falco's valley opens onto the mountain panorama. Only coastal
 // circuits need a water plane beneath their embankments.
 if(circuit.relief<=2){
  const floor=Math.min(-16,...track.map(p=>p.y-6))
  const water=mesh(world,new T.PlaneGeometry(6000,6000),flat(night?'#101f40':salt?'#dfd3be':'#397f94'),700,floor,0)
  water.rotation.x=-pi/2
 }
 let asphalt=tex(1024,1024,(g,w,h)=>{
  let a=g.createImageData(w,h)
  // Bake two banks of light per interval into the tarmac. Follow the
  // track UVs so the pools stay fixed under the lamps through every turn.
  const wash=new Float32Array(h)
  if(night)for(let j=0;j<h;j++)wash[j]=Math.cos(Math.PI*j/h)**4
  for(let i=0;i<a.data.length;i+=4){
   let x=i/4%w/1024,c=74+random()*31-13*(Math.exp(-((x-.42)**2)*186)+Math.exp(-((x-.58)**2)*186))
   if(wet){
    const row=i/4/w|0
    const smear=Math.sin(row*.039+3*Math.sin(row*.012))*.5+Math.sin(40*x+row*.029)*.5
    const reflected=Math.exp(-((Math.abs(x-.5)-.278+smear*.009)**2)*2300)
    const grey=.58*c+9+smear*6+reflected*(22+random()*36)+random()*10
    a.data[i]=grey*.83;a.data[i+1]=grey;a.data[i+2]=grey*1.11;a.data[i+3]=255
   }else if(night){
    const pool=wash[(i/4/w)|0],edge=Math.abs(x-.5)*2
    const grey=(c-58)*.71+21+pool*(28+25*edge)
    a.data[i]=grey*.82;a.data[i+1]=grey*.98+3;a.data[i+2]=grey*1.14+10;a.data[i+3]=255
   }else a.data.set([c-7,c-5,c,255],i)
  }g.putImageData(a,0,0)
  for(let j=0;j<110;j++){g.fillStyle='#0f0b2414';g.fillRect(random()*1024,random()*1024,random()*7,random()*163)}
 })
 function repeat(m){m.wrapS=m.wrapT=T.RepeatWrapping;return m}
 let curb=repeat(tex(32,128,(g,w,h)=>{g.fillStyle='#faf7e9';g.fillRect(0,0,w,h);g.fillStyle='#ee162c';g.fillRect(0,0,w,h/2)}))
 function tape(a,b,h1,h2,m,period=16){
  let pos=[],uv=[],idx=[]
  for(let s=0,i=0;;s=Math.min(s+4,L),i+=2){
   for(let [x,h,u] of [[a,h1,0],[b,h2,1]]){
    let p=point(s,x);pos.push(p.x,p.y+h,p.z);uv.push(u,s/period)
   }
   if(i>0)idx.push(i-2,i-1,i,i,i-1,i+1)
   if(s===L)break
  }
  let geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx)
  if(m.isMeshStandardMaterial)geo.computeVertexNormals()
  m.side=T.DoubleSide;mesh(world,geo,m)
 }
 const pavement=wet?steel('#c2d2de',.12,.33):flat('white')
 pavement.map=repeat(asphalt)
 if(wet)pavement.envMapIntensity=.48
 tape(-11.5,11.5,0,0,pavement,night?48:22)
 let wall=repeat(tex(1024,100,(g,w,h)=>{
  g.fillStyle='#172338';g.fillRect(0,0,w,h)
  g.fillStyle=night?'#a81b36':'#fa2038';g.fillRect(0,0,520,h)
  if(night){g.fillStyle='#a4e3ff';g.fillRect(0,0,w,5)}
  g.fillStyle='white';g.font='italic 900 66px Arial';g.textAlign='center';g.fillText('REDLINE',250,75);g.fillText('///  VELOCE',760,75)
 }))
 let fence=repeat(tex(128,128,(g,w,h)=>{
  g.strokeStyle='#303d57ac';g.lineWidth=2
  for(let i=-128;i<256;i+=16){g.beginPath();g.moveTo(i,0);g.lineTo(i+128,128);g.moveTo(i,0);g.lineTo(i-128,128);g.stroke()}
  g.fillStyle='#18243a';g.fillRect(0,0,5,128);g.fillRect(0,0,128,3)
 }))
 for(let s of [-1,1]){
  tape(7.86*s,8.08*s,.022,.022,flat('white'));tape(8.08*s,9.05*s,.046,.064,flat('white',{map:curb}),5.8)
  tape(9.05*s,11.3*s,.017,.017,flat(night?'#12516c':'#1f9caa'))
  tape(11.25*s,11.25*s,0,1.05,flat('white',{map:wall}),19)
  tape(11.25*s,11.25*s,1.05,3.68,flat('white',{map:fence,transparent:true,depthWrite:false}),5)
  tape(11.25*s,14*s,1.05,1.05,flat(night?'#45608f':'#abb0b4'))
  tape(11.3*s,47*s,-.1,-1.7,flat(night?'#10273a':salt?'#ddd4bb':ridge?'#275741':'#6c945b'))
  tape(47*s,55*s,-1.7,-23,flat(night?'#121d33':'#486263'))
 }
 // Trackside props grouped into instanced batches by material and track section.
 let solid=new T.MeshLambertMaterial(),groups=new Map(),cube=new T.BoxGeometry(),obj=new T.Object3D()
 const inst=(s,x,y,w,h,d,color,geo=cube,tilt=0)=>{
  let mat=typeof color==='string'?solid:color
  let key=mat.id+'-'+geo.id+'-'+Math.floor(s/740)
  if(!groups.has(key))groups.set(key,{geo,mat,list:[]})
  place(obj,s,x,y);obj.rotateZ(tilt);obj.scale.set(w,h,d);obj.updateMatrix();groups.get(key).list.push({matrix:obj.matrix.clone(),color})
 }
 function label(str,bg,fg,w=1024){
  return flat('white',{map:tex(w,128,(g,w,h)=>{
   g.fillStyle=bg;g.fillRect(0,0,w,h);g.font='italic 1000 97px Arial';g.fillStyle=fg;g.textAlign='center';g.fillText(str,w/2,100,w*.94)
  })})
 }
 let gantry=label('///  REDLINE   GP','#121826','white'),sign=label(circuit.name.toUpperCase(),circuit.accent,'white'),check=flat('white',{map:tex(1024,64,g=>{for(let j=0;j<2;j++)for(let i=0;i<32;i++){g.fillStyle=(j+i)%2?'white':'#191919';g.fillRect(i*32,j*32,32,32)}})})
 inst(0,0,.027,16,.018,1,check)
 for(let i=0;i<12;i++)for(let a of [-1,1]){
  inst(-5-i*8,a*2.55,.025,2.9,.027,.13,'#ffffff')
  for(let q of [-1,1])inst(-5.55-i*8,a*2.55+1.39*q,.025,.12,.027,1.2,'#ffffff')
 }
 for(let i=0;i<L;i+=487){
  if(L-i<120)break
  for(let a of [-1,1])inst(i,10.8*a,3.3,.48,6.6,.75,'#202839')
  inst(i,0,6.75,22.4,2.6,1.06,i%2?sign:gantry);inst(i,0,5.42,22.4,.15,1.25,'#ff3141')
 }
 let trees=new T.CylinderGeometry(.05,1,1,8),lamp=flat(night?'#edfbff':'#fff5db')
 const panel=(night||wet)&&flat('white',{...glowOptions,map:tex(256,192,g=>{
  bloom(g,128,96,96,'#8cc2ff')
  g.save();g.translate(128,96);g.scale(1,.18);bloom(g,0,0,128,'#9fcfff');g.restore()
  g.fillStyle='white'
  for(let x=105;x<151;x+=8)for(let y=88;y<104;y+=6)g.fillRect(x,y,7,5)
 })})
 const halo=(night||wet)&&new T.PlaneGeometry(1,1)
 for(let i=0;i<L;i+=12)for(let a of [-1,1]){
  let x=17+random()*22,h=4+random()*9
  if(!salt&&i>264&&i<L-185&&(i<2340||i>2870)){
   if(ridge)h*=1.72
   inst(i,a*x,h*.37-1,h*.26,h,h*.26,random()>.5?'#10453f':'#27604d',trees)
   inst(i,a*x,h*.19-.5,.52,h*.5,.52,'#513735')
  }
  if(salt&&i%96===0){
   // Amber distance fins break up the long salt-pan straight.
   inst(i,15*a,3,.8,7,1.4,'#e65c1a',cube,-a*.19)
   inst(i,15.6*a,6.1,.85,.46,1.44,lamp,cube,-a*.19)
  }
  if(ridge&&i%240===0&&i>320&&(i<2260||i>2900)){
   inst(i,13*a,7,1.05,16,1.3,'#b74821',cube,.13*a)
   inst(i,9*a,12,1.05,9,1.3,'#e36529',cube,-.83*a)
   if(a===1)inst(i,0,14.9,14,1.15,1.3,'#e36529')
  }
  if((night||wet)&&i%48===0&&(i<2340||i>2870)){
   inst(i,12*a,5.4,.2,10.8,.2,'#354363')
   inst(i,10.7*a,10.7,2.8,.17,.2,'#53637a')
   inst(i,9.45*a,10.5,2.7,.99,.2,'#323957')
   inst(i-.24,9.45*a,10.5,14,10.5,1,panel,halo)
  }else if(!night&&!wet&&i%72===0){
   inst(i,12*a,5,.17,10,.17,'#384058')
   inst(i,11*a,10,2.35,.175,.19,'#384058')
   inst(i,10*a,9.94,.66,.24,1.9,lamp)
  }
 }
 const shade=flat('#00082a',{transparent:true,opacity:.28})
 for(let i=2340;i<2870;i+=28){
  for(let a of [-1,1])inst(i,a*11.2,4,.53,8,1,'#44405d')
  inst(i,0,8,23,.65,28.2,'#374461')
  for(let a of [-1,1])inst(i,a*7,7.59,.33,.09,26,lamp)
  inst(i,0,.032,22,.006,25,shade)
 }
 let tower=tex(128,256,(g,w,h)=>{
  if(night){
   g.fillStyle='#0c1329';g.fillRect(0,0,w,h)
   for(let j=3;j<h;j+=10){
    const color=random()<.55?'#ffd590':'#a9d8ff'
    for(let i=2;i<w;i+=8){
     g.fillStyle=random()<.35?color:'#213058';g.globalAlpha=.4+random()*.6;g.fillRect(i,j,5,5)
    }
   }
   g.globalAlpha=1;g.fillStyle='#689bff';g.fillRect(0,0,w,2)
   return
  }
  g.fillStyle='#54637c';g.fillRect(0,0,w,h)
  for(let i=0;i<w;i+=16)for(let j=0;j<h;j+=13){g.fillStyle=random()<.15?'#ffdda3':'#31425b';g.fillRect(i,j,13,10)}
 })
 let building=flat('white',{map:tower})
 for(let i=0;i<L;i+=35){
  if(salt||circuit.relief>2||i>850&&i<1650||i>2960&&i<3700||i>4900&&i<5450)continue
  let side=i<550||i>4360?-1:1,h=15+random()*67
  inst(i,side*(65+random()*44),h*.5-17,21+random()*21,h,26,building)
 }
 const crowd=flat(night?'#8284a9':'white',{map:tex(512,128,(g,w,h)=>{
  g.fillStyle='#243247';g.fillRect(0,0,w,h)
  for(let i=0;i<w;i+=6)for(let j=0;j<h;j+=9){g.fillStyle=['#fb2833','#e5c399','#edf1ff','#6472be','#123568','#313241'][Math.floor(random()*6)];g.fillRect(i,j,5,7)}
 })})
 for(let start of [-149,3680,4380])for(let i=0;i<10;i++){
  let s=start+i*31
  inst(s,-20,4,9,10,31,crowd);inst(s,-21,11,15,.42,31,'#cbd7df',cube,-.142)
  inst(s,-25,5,.58,13,.58,'#585669');inst(s,-14,10,1,.26,30,'#ec1a30')
  if(night){inst(s,-14,10.8,.4,.17,31,lamp);inst(s,14.9,7,.27,.18,31,lamp)}
  inst(s,21,3,12,8,31,building);inst(s,20,7.15,15,.48,31,'#eff5f8')
 }
 const markers=[150,100,50].map(n=>label(n+'','#fff','#141822',222))
 for(let c of corners.filter(c=>(wet?c.wetSpeed:c.speed)<71))for(let i=0;i<3;i++){
  let at=c.s-(wet?247:187)+50*i
  inst(at,-c.side*10.53,2.27,1.78,1.2,.12,markers[i])
 }
 for(let {s,side} of obstacles){
  let mat=label(side>0?'❮ ❮ ❮':'❯ ❯ ❯','#ffbc00','#151319',512)
  for(let i=0;i<6;i++)inst(s,side*(4.23+i*1.26),.65,1.246,1.32,1.54,i%2?'#f7350c':'#fef5e3')
  inst(s,side*6.44,1.96,5.48,1.23,.24,mat)
  for(let i=0;i<6;i++){
   inst(s-4-i*3,side*(4.36+i*1.18),.38,.29,.76,.29,'#ff3c04',trees)
   inst(s-4-i*3,side*(4.36+i*1.18),.42,.26,.12,.26,'#ffffff')
  }
 }
 for(let {geo,mat,list} of groups.values()){
  let o=new T.InstancedMesh(geo,mat,list.length)
  list.forEach(({matrix,color},i)=>{
   o.setMatrixAt(i,matrix)
   if(mat===solid)o.setColorAt(i,new T.Color(color))
  })
  world.add(o)
 }
 for(const o of world.children){
  if(o===sky||!o.isMesh)continue
  o.updateMatrix();o.matrixAutoUpdate=false
 }
 return world
}
