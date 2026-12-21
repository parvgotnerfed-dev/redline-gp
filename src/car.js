import {rims,rimID,wheelFace} from './rims.js?v=9'
import * as T from './vendor.js'
export const paints=[
 ['Veloce','07','#f41424','#fffff5','#4a0011',0],
 ['Glacier','23','#e7f4ff','#04ddff','#0746b8',0],
 ['Voltage','88','#6222ff','#abff13','#211050',120],
 ['Solaris','16','#ff7206','#00efff','#00365a',220],
 ['Sakura','32','#ff297e','#ffeac3','#621b63',350],
 ['Laguna','44','#00cabc','#fff489','#073451',500],
 ['Aurum','01','#f4b63e','#ffec9c','#191921',750],
 ['Eclipse','99','#232333','#a47aff','#090912',1000],
 ['Daybreak','12','#ffd537','#132450','#09204c',90],
 ['Ultraviolet','65','#c2a4ff','#ff408b','#30136e',180],
 ['Tidal','28','#0254c2','#19ffbd','#002457',310],
 ['Obsidian','56','#15161f','#f54154','#fde3a4',680]
]
export const vec=(...args)=>new T.Vector3(...args)
export function tex(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 let m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m
}
export function studio(){
 let m=tex(1024,512,(g,w,h)=>{
  let grad=g.createLinearGradient(0,0,0,h)
  for(let [n,c] of [[0,'#a5b6cf'],[.23,'#414961'],[.42,'#171924'],[.51,'#353944'],[.53,'#090a12'],[1,'#454550']])grad.addColorStop(n,c)
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  for(let [x,y,a,b,c] of [[0,80,1024,38,'#fff'],[40,148,410,14,'#fff'],[500,140,420,20,'#effaff'],[130,194,122,30,'#ffefeb'],[460,222,280,6,'#fff'],[900,210,68,64,'#ff493e'],[0,282,1024,5,'#989fb0']]){
   g.fillStyle=c;g.fillRect(x,y,a,b)
  }
 })
 m.mapping=T.EquirectangularReflectionMapping;return m
}
export function mesh(group,geo,mat,x=0,y=0,z=0){
 let m=new T.Mesh(geo,mat);m.position.set(x,y,z);group.add(m);return m
}
export const flat=(color,opt={})=>new T.MeshBasicMaterial({color,...opt})
export const steel=(color,metalness=.38,roughness=.29)=>new T.MeshStandardMaterial({color,metalness,roughness})
const basicGeo=new T.BoxGeometry()
export function box(g,m,x,y,z,w,h,d){
 let o=mesh(g,basicGeo,m,x,y,z);o.scale.set(w,h,d);return o
}
export function tube(g,m,pts,r){
 return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>vec(...p))),pts.length*3,r,8,false),m)
}
// Smooth cross sections from nose to tail. Superellipse profiles flatten the undertray.
function loft(g,m,rows,e=.73){
 let pos=[],idx=[],n=28
 const pow=t=>Math.sign(t)*Math.pow(Math.abs(t),e)
 rows.forEach(([z,w,h,y,x=0],i)=>{
  for(let j=0;j<n;j++){
   let a=j/n*2*Math.PI
   pos.push(x+w*pow(Math.cos(a)),y+h*pow(Math.sin(a)),z)
   let b=i*n+j,c=i*n+(j+1)%n
   if(i)idx.push(b-n,c-n,b,c-n,c,b)
  }
 })
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals()
 return mesh(g,geo,m)
}
const carbon=steel('#131520',.42,.33),black=steel('#060810',.16,.56),alloy=steel('#565967',.88,.23),rubber=steel('#171820',.08,.63),visor=steel('#1d4365',.87,.12)
// Swap just the rotating surfaces, keeping the chassis and tyre geometry
// shared across liveries. The shoulder band is visible from the rear camera.
const finishes=new Map()
function wheelFinish(id){
 id=rimID(id)
 if(!finishes.has(id)){
  const map=new T.CanvasTexture(wheelFace(id))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const side=new T.MeshStandardMaterial({map,roughness:.48,metalness:.12})
  const band=flat(id?rims[id][2]:'#11131c')
  finishes.set(id,{side,band})
 }
 return finishes.get(id)
}
export const shadow=flat('white',{map:tex(128,128,g=>{let f=g.createRadialGradient(64,64,18,64,64,64);f.addColorStop(0,'#01010af5');f.addColorStop(.6,'#03040acc');f.addColorStop(1,'#06061000');g.fillStyle=f;g.fillRect(0,0,128,128)}),transparent:true,depthWrite:false})
const cache=new Map()
function decal(mat,text,w,h,x,y,z,ry=0,rx=0,size=120){
 let map=tex(1024,256,(g,W,H)=>{
  g.font='italic 1000 '+size+'px Arial, sans-serif';g.textBaseline='middle';g.textAlign='center'
  g.fillStyle=mat;g.fillText(text,W*.5,H*.52,990)
 })
 return [map,w,h,x,y,z,ry,rx]
}
function decalMesh(g,[map,w,h,x,y,z,ry,rx]){
 let m=mesh(g,new T.PlaneGeometry(w,h),flat('white',{map,transparent:true,depthWrite:false}),x,y,z)
 m.rotation.order='YXZ';m.rotation.set(rx,ry,0,'YXZ');return m
}
function wheel(g,s,z,back,detail){
 let w=back?.46:.36,r=back?.395:.38,axle=new T.Group();axle.position.set(s*(1.09-w/2),r,z);g.add(axle)
 axle.name=back?'rear':'front'
 let wh=new T.Group();axle.add(wh);wh.name='tyre'
 let profile=[[.235,-w/2],[r-.051,-w/2],[r-.022,-w/2+.007],[r-.004,-w/2+.026],[r,-w/2+.05],[r,w/2-.05],[r-.004,w/2-.026],[r-.022,w/2-.007],[r-.051,w/2],[.235,w/2]].map(a=>new T.Vector2(...a))
 mesh(wh,new T.LatheGeometry(profile,detail?64:24),rubber).rotation.z=Math.PI/2
 const rotor=(m,rad,d,x)=>{let o=mesh(wh,new T.CylinderGeometry(rad,rad,d,detail?48:20),m,x*s);o.rotation.z=Math.PI/2;return o}
 rotor(black,.27,w-.03,0)
 const face=mesh(wh,new T.CircleGeometry(r-.023,detail?64:28),wheelFinish(0).side,s*(w*.5+.004))
 face.rotation.y=s*Math.PI/2;face.name='rim'
 const band=mesh(wh,new T.CylinderGeometry(r+.0008,r+.0008,.014,detail?64:24,1,true),wheelFinish(0).band,s*(w*.5-.063))
 band.rotation.z=Math.PI/2;band.name='shoulder'
 if(detail){
  rotor(alloy,.031,.015,w*.5+.009)
  rotor(black,.016,.021,w*.5+.013)
  for(let f of [-.27,.27])mesh(wh,new T.TorusGeometry(r-.002,.003,5,56),black,w*f).rotation.y=Math.PI/2
 }
}
function bake(g){
 // Batch opaque rigid components by material. Wheels still rotate independently.
 const groups=new Map()
 for(let c of [...g.children]){
  if(!c.isMesh||c.material.transparent)continue
  if(!groups.has(c.material))groups.set(c.material,[])
  groups.get(c.material).push(c)
 }
 for(let [mat,items] of groups){
  if(items.length<2)continue
  const gs=items.map(o=>{o.updateMatrix();let a=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();a.deleteAttribute('uv');return a.applyMatrix4(o.matrix)})
  if(mat.map)continue
  items.forEach(o=>g.remove(o));mesh(g,T.mergeGeometries(gs),mat)
 }
}
function makeCar(i,detail){
 const [name,num,col,accent,trim]=paints[i],body=steel(col,i===6?.62:.35,.18),stripe=steel(accent,.24,.18),dark=steel(trim,.41,.24)
 const g=new T.Group(),oval=(m,x,y,z,w,h,d)=>{let o=mesh(g,new T.SphereGeometry(1,detail?32:14,detail?18:10),m,x,y,z);o.scale.set(w,h,d);return o}
 let floor=mesh(g,new T.RoundedBoxGeometry(1.86,.085,2.94,2,.042),carbon,0,.12,.26)
 loft(g,body,[[-2.96,.04,.015,.22],[-2.92,.13,.068,.233],[-2.64,.146,.083,.265],[-2.13,.17,.096,.356],[-1.52,.222,.146,.462],[-.94,.302,.245,.463],[-.5,.37,.254,.454],[.52,.422,.26,.46],[1.55,.27,.18,.38],[2.23,.151,.14,.326],[2.25,.001,.01,.33]])
 loft(g,dark,[[-2.92,.045,.004,.299],[-2.6,.053,.005,.357],[-2,.071,.006,.5],[-1.46,.094,.008,.626],[-.92,.118,.006,.716],[-.54,.115,.005,.712]])
 loft(g,body,[[.21,.17,.25,.67],[.37,.3,.4,.758],[.55,.31,.438,.77],[.88,.268,.409,.73],[1.4,.18,.31,.61],[2.04,.076,.19,.48],[2.23,.023,.107,.38]])
 loft(g,dark,[[.28,.04,.03,1.033],[.45,.175,.083,1.121],[.66,.166,.078,1.115],[1.22,.085,.06,.955],[1.97,.028,.073,.627]])
 oval(black,0,1.058,.321,.152,.099,.073)
 oval(black,0,.687,-.096,.298,.095,.485)
 let head=new T.Group();g.add(head);head.name='pilot'
 const helm=(m,y,w,h,d,z)=>{let o=mesh(head,new T.SphereGeometry(1,28,16),m,0,y,z);o.scale.set(w,h,d)}
 helm(stripe,.848,.162,.182,.178,.038);helm(dark,.892,.165,.124,.181,.027);helm(visor,.879,.166,.069,.163,-.015)
 helm(body,.985,.114,.053,.134,.04)
 tube(g,carbon,[[-.31,.759,.25],[-.313,.904,-.071],[-.24,.949,-.37],[0,.945,-.54],[.24,.949,-.37],[.313,.904,-.071],[.31,.759,.25]],.027)
 tube(g,carbon,[[0,.687,-.63],[0,.795,-.62],[0,.947,-.528]],.022)
 for(let s of [-1,1]){
  loft(g,body,[[-.96,.01,.01,.47,s*.45],[-.875,.257,.103,.46,s*.535],[-.76,.311,.172,.457,s*.55],[-.58,.32,.198,.453,s*.56],[.06,.329,.193,.426,s*.55],[.51,.296,.161,.37,s*.531],[1.09,.219,.12,.314,s*.436],[1.63,.126,.071,.262,s*.333],[1.73,.02,.01,.251,s*.26]],.52)
  oval(black,.568*s,.475,-.862,.25,.087,.074)
  tube(g,dark,[[.86*s,.39,-.731],[.885*s,.31,-.3],[.855*s,.272,.16],[.755*s,.235,.61],[.486*s,.214,1.3]],.039)
  tube(g,stripe,[[.835*s,.52,-.761],[.871*s,.5,-.44],[.868*s,.432,.17],[.779*s,.374,.62],[.604*s,.328,1.042]],.014)
  box(g,body,.93*s,.188,.12,.04,.095,2.32)
  wheel(g,s,-1.81,false,detail);wheel(g,s,1.785,true,detail)
  for(let z of [-1.81,1.785]){
   for(let h of [.226,.493])for(let f of [-1,1])tube(g,carbon,[[s*.14,h,z+.43*f],[s*.757,.37+(h-.35)*.65,z]],.024)
   tube(g,alloy,[[s*.18,.58,z+.1],[s*.8,.265,z]],.023)
  }
  for(let j=0;j<4;j++){
   let m=box(g,[carbon,body,carbon,body][j],s*.578,.098+j*.054,-2.765+j*.095,1.048,.037,.188)
   m.rotation.x=-.147;m.rotation.y=-s*.13
  }
  box(g,dark,1.077*s,.184,-2.591,.032,.278,.588).rotation.x=-.105
  box(g,stripe,1.096*s,.28,-2.609,.009,.026,.446).rotation.x=-.105
  box(g,body,.923*s,.825,2.277,.055,.594,.58).rotation.x=-.14
  box(g,carbon,.925*s,.598,2.325,.059,.153,.516)
  box(g,carbon,.2*s,.65,2.195,.052,.687,.143).rotation.x=.26
  tube(g,carbon,[[.29*s,.6,-.49],[.49*s,.73,-.643],[.655*s,.75,-.651]],.015)
  mesh(g,new T.RoundedBoxGeometry(.223,.085,.12,2,.037),body,s*.621,.767,-.65)
  box(g,alloy,.621*s,.767,-.59,.17,.052,.011)
  decalMesh(g,decal(accent,name.toUpperCase(),.84,.185,.904*s,.397,-.24,s*Math.PI/2,0,200)).rotation.x=s*.025
  decalMesh(g,decal(accent,num,.46,.255,.957*s,.9,2.27,s*Math.PI/2,0,228))
 }
 box(g,carbon,0,.76,2.31,1.86,.102,.467).rotation.x=-.23
 box(g,dark,0,.933,2.384,1.84,.244,.123).rotation.x=-.32
 box(g,body,0,1.073,2.424,1.88,.072,.206)
 box(g,stripe,0,1.108,2.445,1.87,.009,.144)
 decalMesh(g,decal(accent,'R E D L I N E',1.623,.233,0,.935,2.46,0,-.32,211))
 decalMesh(g,decal(accent,num,.527,.444,0,.649,-1.366,Math.PI,-Math.PI/2+.185,245))
 box(g,carbon,0,.196,2.013,1.384,.144,.683)
 for(let k=-4;k<=4;k++)box(g,black,k*.155,.15,2.257,.02,.192,.36).rotation.x=-.24
 box(g,flat('#ff1e0a'),0,.338,2.36,.126,.151,.033).name='tail'
 mesh(g,new T.CylinderGeometry(.084,.087,.368,16),alloy,0,.502,2.183).rotation.x=Math.PI/2
 mesh(g,new T.CylinderGeometry(.072,.072,.025,16),black,0,.502,2.369).rotation.x=Math.PI/2
 let wheelGroup=new T.Group();g.add(wheelGroup);wheelGroup.name='steering'
 mesh(wheelGroup,new T.RoundedBoxGeometry(.368,.187,.063,3,.027),black,0,0,0)
 wheelGroup.position.set(0,.785,-.355)
 box(wheelGroup,visor,0,0,.032,.194,.097,.009)
 for(let s of [-1,1]){
  box(wheelGroup,carbon,s*.165,0,0,.044,.232,.076)
  for(let j=0;j<3;j++)box(wheelGroup,flat(['#ff3211','#55dffe','#fee242'][j]),s*.126,.04-j*.043,.032,.021,.021,.017)
 }
 for(let j=-5;j<=5;j++)box(wheelGroup,flat(j<2?'#10f899':'#f40323'),j*.016,.071,.036,.011,.01,.009)
 bake(g);for(let a of g.children)if(a.isGroup)for(let w of a.children)if(w.isGroup)bake(w)
 return g
}
export function car(i,detail=true,rim=0){
 let key=i+'-'+detail
 if(!cache.has(key))cache.set(key,makeCar(i,detail))
 const g=cache.get(key).clone()
 g.userData.wheels=g.children.filter(a=>a.name==='rear'||a.name==='front')
 const finish=wheelFinish(rim)
 for(const axle of g.userData.wheels){
  axle.getObjectByName('rim').material=finish.side
  axle.getObjectByName('shoulder').material=finish.band
 }
 return g
}
