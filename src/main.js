import {rims,rimID,wheelFace} from './rims.js?v=9'
import {skinSVG,skins,cockpitWheel} from './skins.js?v=8'
import {mobile,layout,rotated,immersive,fullscreen,lockLandscape} from './display.js?v=8'
import {Throttle} from './throttle.js?v=7'
import {Soft} from './soft.js?v=15'
import {View} from './world.js?v=17'
import {Wheel} from './wheel.js?v=7'
import {paints} from './car.js?v=9'
import {circuit,circuits,selectCircuit,levels,opponents,blastAge,driver,tick,clamp,L,track,point,diff,ranking,STEP,corners,obstacles,ahead} from './sim.js?v=13'
import {gridSignal,resultTap,victory,tone,engine,hit,unlock,explosion} from './audio.js?v=10'
import {Effects} from './effects.js?v=14'
import {Room,code} from './net.js?v=11'
import {Playback,Poses,pack,unpack} from './playback.js?v=6'
const $=id=>document.getElementById(id),ui=$('menu'),overlay=$('overlay'),hud=$('hud')
const icons={
 rain:'M5 14a4 4 0 0 1 .3-8A6.1 6.1 0 0 1 17 7a3.6 3.6 0 0 1 1.5 7M9 13l-2 5m7-5-3 8m7-4-1 3',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l1.6 1.6M18.4 18.4 20 20M4 20l1.6-1.6M18.4 5.6 20 4',
 moon:'M20.8 14.5A9.3 9.3 0 0 1 9.5 3.2a9.2 9.2 0 1 0 11.3 11.3Z',
 expand:'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5',
 wheel:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 10q10-3 20 0M3 12q7 0 7 10M21 12q-7 0-7 10M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
 arrows:'M8 6l-6 6 6 6M16 6l6 6-6 6',
 sound:'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 4q8 8 0 16',
 mute:'M11 4 5 9H2v6h3l6 5z M16 10l5 5m0-5-5 5',
 settings:'M9.4 3 10 1.9h4l.6 2.3 2.1 1.2 2.4-.6 2.1 3.6-1.8 1.7v3.7l1.8 1.7-2.1 3.6-2.4-.6-2.1 1.2L14 22h-4l-.6-2.3-2.1-1.2-2.4.6-2.1-3.6 1.8-1.7v-3.7L2.8 8.4l2.1-3.6 2.4.6 2.1-1.2z M15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0',
 flag:'M4 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0 M4 8q4-2 8 0t8 0M9 3v10m6-9v10',
 users:'M14 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a4 4 0 1 0-8 0 4 4 0 0 0 8 0 M16 4a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 5 5v2',
 garage:'M2 21V7l10-5 10 5v14M6 21V10h12v11M6 14h12m-12 4h12',
 right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',x:'M5 5l14 14M19 5 5 19',
 helmet:'M2 15C0 6 9 0 16 4q6 3 6 11v4H6l-4-4Zm19-5H10l3 5h8M9 11a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 edit:'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',
 pause:'M8 5v14M16 5v14',cam:'M2 7h5l2-3h6l2 3h5v13H2z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3',
 copy:'M9 9h12v12H9zM5 16H3V3h13v2',
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
const clean=s=>String(s??'').normalize().replace(/[^\p{L}\p{N} _.\-]/gu,'').trim().slice(0,14)||'Driver'
const format=t=>{let v=Math.max(0,Math.round(t*1000));return Math.floor(v/60000)+':'+String(Math.floor(v/1000)%60).padStart(2,'0')+'.'+String(v%1000).padStart(3,'0')}
let profile={name:'Driver',pts:0,paint:0,owned:[0,1],rim:0,rims:[0,1],skin:0,wheels:[0,1],cam:0,wheel:false,audio:true,haptic:true,weather:0,laps:3,difficulty:1,best:0}
try{Object.assign(profile,JSON.parse(localStorage.getItem('rgp-v1')||'{}'))}catch{}
if(profile.night===true)profile.weather=1
delete profile.night
if(![0,1,2].includes(profile.weather))profile.weather=0
// Older saves wrote the default false even when steering was never selected.
if(mobile&&!profile.steeringChosen)profile.wheel=true
profile.name=clean(profile.name)
profile.rim=rimID(profile.rim)
let view
try{const canvas=$('screen')
 view=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})?new View(canvas):new Soft(canvas)}catch(err){
 $('menu').innerHTML='<nav><h1>3D unavailable</h1><p>Enable hardware acceleration and WebGL 2, then reload the game.</p></nav>';throw err
}
if(!Number.isInteger(profile.skin)||!skins[profile.skin])profile.skin=0
$('wheel').innerHTML=skinSVG(profile.skin,'touch')
cockpitWheel(profile.skin)
let split=false,watchID=null
const ready=new Set()
const effects=new Effects($('effects')),exploded=new Set()
let mode='home',preview=profile.paint,noticeTimer,room=null,players=[],myID='you',r=null,paused=false,inputs={},last=0,bank=0,stamp=0,signalTimer,readyTimer,waitingTimer,credited=false,lastFrame=0,finishTimer=0,lastHit=0,light=-1,lapCount=0,playback=null,poses=null,sent=null,onlineAt=0,hostReady=false
const keys=new Set(),pointer=new Map(),wheel=new Wheel($('wheel'),()=>rotated)
const throttle=[new Throttle(),new Throttle()],reduceMotion=matchMedia('(prefers-reduced-motion:reduce)')
const coarse=matchMedia('(any-pointer:coarse)')
function syncSteering(){
 hud.classList.toggle('wheel',profile.wheel&&!split)
 hud.classList.toggle('manual',!!profile.steeringChosen&&!split)
 const b=$('steerSwitch')
 b.hidden=split
 b.innerHTML=icon(profile.wheel?'arrows':'wheel')
 b.title=profile.wheel?'Use arrows':'Use steering wheel'
 b.setAttribute('aria-label',b.title)
}
function notify(str){$('notice').textContent=str;$('notice').className='show';clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').className='',2800)}
function save(){
 $('pts').textContent=profile.pts.toLocaleString();$('sound').innerHTML=icon(profile.audio?'sound':'mute')
 try{localStorage.setItem('rgp-v1',JSON.stringify(profile))}catch{notify('Storage unavailable. Progress will last for this session.')}
}
function buzz(n){if(profile.haptic&&navigator.vibrate)navigator.vibrate(n)}
function click(id,fn){$(id).onclick=fn}
function btn(id,name,style='primary',disabled=false){return '<button class="'+style+'" id="'+id+'" '+(disabled?'disabled':'')+'>'+name+'</button>'}
function paint(i){let a=paints[i];document.documentElement.style.setProperty('--tint',a[2]);$('numeral').textContent=a[1];preview=i}
function home(){
 mode='home';paint(profile.paint);view.drag=0
 let tile=(id,title,sub,ico,tone)=>'<button id="'+id+'" class="tile '+(id==='solo'?'red':'')+'" style="--tone:'+tone+'">'+icon(ico)+'<div><b>'+title+'</b><small>'+sub+'</small></div>'+icon('right')+'</button>'
 let a=paints[preview]
 ui.innerHTML='<nav><div class="tag">Main menu</div>'+tile('solo','Grand Prix','Race 7 AI drivers','flag','white')+tile('multi','Multiplayer','Race with friends','users','#5edaff')+tile('garage','Garage','Liveries, wheels & steering','garage','#bb97ff')+'</nav><div class="bottom"><button class="driver" id="driver">'+icon('helmet')+'<div><span class="label">Driver</span><b>'+profile.name+'</b></div>'+icon('edit')+'</button><button class="carinfo" id="active"><span class="swatch"></span><div><span class="label">Current car</span><b>'+a[0]+' <i>#'+a[1]+'</i></b></div>'+icon('right')+'</button></div>'
 click('solo',solo);click('multi',friends);click('garage',garage);click('active',garage);click('driver',settings)
}
let shop='cars',skinPreview=profile.skin,rimPreview=profile.rim,showCar=false
const closeUp=()=>mode==='garage'&&(shop==='steering'||shop==='rims'&&!showCar)
function garage(){
 if(mode!=='garage'){
  view.drag=0;paint(profile.paint);skinPreview=profile.skin;rimPreview=profile.rim;shop='cars';showCar=false
 }
 mode='garage'
 const steering=shop==='steering',tyres=shop==='rims'
 const items=steering?skins:tyres?rims:paints
 const index=steering?skinPreview:tyres?rimPreview:preview
 const collection=steering?profile.wheels:tyres?profile.rims:profile.owned
 const owned=collection.includes(index)
 const equipped=(steering?profile.skin:tyres?profile.rim:profile.paint)===index
 const [name,num,,,cost,price]=items[index],points=shop==='cars'?price:cost
 const options=items.map(([n,,c,d],i)=>
  '<button class="paint '+(i===index?'selected':'')+'" aria-label="'+n+'" aria-pressed="'+(i===index)+'" data-paint="'+i+'" style="--p:'+c+';--s:'+d+'">'+(collection.includes(i)?'':icon('lock'))+'</button>'
 ).join('')
 ui.innerHTML=`<div class="garage ${closeUp()?'wheelShop':''}">
  <div class="pair shopTabs">
   <button id="carsTab" class="${shop==='cars'?'on':''}">Liveries</button>
   <button id="rimsTab" class="${tyres?'on':''}">Wheels</button>
   <button id="wheelTab" class="${steering?'on':''}">Steering</button>
  </div>
  <div class="itemTitle"><span class="label">${collection.length} of ${items.length} owned</span>
   <h1>${name}${shop==='cars'?' #'+num:''}</h1></div>
  ${btn('prev',icon('left'),'arrow')+btn('next',icon('right'),'arrow next')}
  ${tyres?btn('fit',showCar?'Close-up':'On car','fit'):''}
  ${tyres&&!showCar?'<div id="rimFace" class="rimPreview"></div>':''}
  ${steering?'<div class="rimPreview">'+skinSVG(index,'preview')+'</div>':''}
  <div class="shopFooter"><div class="swatches">${options}</div>
   <div class="row">${btn('back','Back','secondary')+btn('buy',equipped?'Equipped':owned?'Equip':'Unlock · '+points+' P','primary',equipped)}</div>
   <p class="muted">${steering?'For touch steering and the cockpit view.':tyres&&!showCar?'Front and rear set · Cosmetic only':'All cars perform equally. Drag to rotate.'}</p></div>
 </div>`
 click('carsTab',()=>{shop='cars';garage()})
 click('wheelTab',()=>{shop='steering';garage()})
 click('rimsTab',()=>{shop='rims';showCar=false;garage()})
 if(tyres){
  if(!showCar)$('rimFace').append(wheelFace(index))
  click('fit',()=>{showCar=!showCar;garage()})
 }
 const select=i=>{
  i=(i+items.length)%items.length
  if(steering)skinPreview=i
  else if(tyres)rimPreview=i
  else paint(i)
  garage()
 }
 $('prev').setAttribute('aria-label','Previous design')
 $('next').setAttribute('aria-label','Next design')
 click('prev',()=>select(index-1));click('next',()=>select(index+1))
 ui.querySelectorAll('.paint').forEach(b=>b.onclick=()=>select(+b.dataset.paint))
 click('back',home);click('buy',()=>{
  if(!owned){
   if(profile.pts<points)return notify('Earn '+(points-profile.pts)+' more points in Grand Prix.')
   profile.pts-=points;collection.push(index);tone(990,.4,.13)
  }
  if(steering){
   profile.skin=index
   $('wheel').innerHTML=skinSVG(index,'touch')
   cockpitWheel(index)
  }else if(tyres)profile.rim=index
  else profile.paint=index
  save();garage();notify(name+' equipped')
 })
}
function clearKeys(){throttle.forEach(t=>t.reset());wheel.reset();keys.clear();pointer.clear();document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))}
function close(){overlay.hidden=true;overlay.innerHTML='';paused=false;last=performance.now();clearKeys()}
function panel(tag,title,body,onClose=close,cls=''){
 overlay.hidden=false;overlay.innerHTML='<section role="dialog" aria-label="'+title+'" class="panel '+cls+'">'+(onClose?'<button class="icon close" id="close" aria-label="Close">'+icon('x')+'</button>':'')+'<div class="tag">'+tag+'</div><h1>'+title+'</h1>'+body+'</section>'
 if(onClose)click('close',onClose)
 overlay.scrollTop=0;clearKeys()
}
function pair(key,title,opts,values=opts.map((_,i)=>i)){
 return '<div class="label">'+title+'</div><div class="pair" data-pair="'+key+'">'+opts.map((n,i)=>'<button data-val="'+values[i]+'" class="'+(+profile[key]===values[i]?'on':'')+'">'+n+'</button>').join('')+'</div>'
}
const steering=()=>pair('wheel','Steering',[icon('wheel')+' Steering wheel',icon('arrows')+' Arrows'],[1,0])
function bindPairs(){
 overlay.querySelectorAll('[data-pair]').forEach(row=>row.querySelectorAll('button').forEach(b=>b.onclick=()=>{
  let k=row.dataset.pair,v=+b.dataset.val;profile[k]=typeof profile[k]==='boolean'?!!v:v
  if(k==='wheel')profile.steeringChosen=true
  row.querySelectorAll('button').forEach(a=>a.classList.toggle('on',a===b));save();unlock(profile.audio)
  if(k==='wheel')syncSteering()
  if(k==='weather')showWeather()
  if(k==='laps'&&$('distance'))$('distance').textContent=distance()
 }))
}
function settings(){
 let race=mode==='race'
 if(race){paused=!room;engine(null,false)}
 panel(race?'Race control':'Preferences',race?(room?'Race is live':'Paused'):'Settings',
 (!race?'<label class="label" for="name">Driver name</label><input id="name" maxlength="14">':'')+
 '<div class="preferences">'+[split?'':steering(),pair('cam','Camera',['Chase','Cockpit']),pair('audio','Audio',['Off','On']),pair('haptic','Touch vibration',['Off','On'])].filter(Boolean).map(row=>'<div>'+row+'</div>').join('')+'</div>'+
 (split?'':'<p class="muted">Turn the rim or drag the centre left or right. Release to straighten.</p>')+
 '<p class="muted">WASD or arrows to drive · Space to brake · C for camera · Esc for menu</p>'+
 (race?'':'<p class="muted">V8 audio by <a target="_blank" rel="noopener" href="https://freesound.org/people/LG/sounds/77914/">LG</a> · edited loop · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></p>')+
 '<div class="actions">'+(race?btn('quit','Retire','secondary'):'')+btn('apply',race?'Resume':'Save')+'</div>',close,race?'pausePanel':'settingsPanel')
 if(!race)$('name').value=profile.name
 bindPairs()
 click('apply',()=>{if(race)immersive();if(!race){profile.name=clean($('name').value);save();mode==='home'?home():garage()}close()})
 if(race)click('quit',()=>panel('Race control','Retire from race?',(room?.host?'<p>Leaving will end the race for everyone.</p>':'<p>Your result will be a DNF.</p>')+'<div class="actions">'+btn('stay','Resume','secondary')+btn('leave','Retire')+'</div>',close)) 
}
overlay.addEventListener('click',e=>{if(e.target.id==='stay')close();if(e.target.id==='leave')exit()})
const lapLabel=n=>n+(n===1?' lap':' laps')
const distance=()=>lapLabel(profile.laps)+' · '+(L*profile.laps/1000).toFixed(2)+' km'
const lengths=()=>pair('laps','Race distance',['1 lap','3 laps','5 laps','8 laps'],[1,3,5,8])
const routeID=()=>circuits.indexOf(circuit)
const recordKey=()=>r?.wet?'wetBest'+routeID():routeID()?'best'+routeID():'best'
// Build previews from the same metre samples as the race. The gallery is
// only opened during setup, and always restores the active circuit.
const previews=new Map(),routeColors=['#63dfff','#49e2ba','#c094ff','#ff8069','#a9e879','#ffc262']
function previewRoute(id){
 if(previews.has(id))return previews.get(id)
 const current=routeID()
 selectCircuit(id)
 const pts=track.filter((p,i)=>i%26===0)
 const xs=pts.map(p=>p.x),zs=pts.map(p=>p.z)
 const minX=Math.min(...xs),minZ=Math.min(...zs),dx=Math.max(...xs)-minX,dz=Math.max(...zs)-minZ
 const scale=Math.min(164/dx,102/dz)
 const points=pts.map(p=>[Math.round(96+(p.x-minX-dx/2)*scale),Math.round(64+(p.z-minZ-dz/2)*scale)])
 const path='M'+points.join('L')+'Z',[x,y]=points[0]
 const svg=`<svg class="trace" viewBox="0 0 192 128" aria-hidden="true">
  <path d="${path}" stroke="#050914" stroke-width="12"/>
  <path d="${path}" stroke="currentColor" stroke-width="6"/>
  <path class="lapTrace" d="${path}" pathLength="100" stroke="white" stroke-width="6" stroke-dasharray="14 86"/>
  <circle cx="${x}" cy="${y}" r="6" fill="white" stroke="#0a0d1b" stroke-width="3"/>
 </svg>`
 const data={svg,km:(L/1000).toFixed(3)}
 selectCircuit(current)
 previews.set(id,data)
 return data
}
const number=i=>String(i+1).padStart(2,'0')
function picker(){
 useRoute(profile.route)
 const weather=pair('weather','Conditions',[icon('sun')+' Day',icon('moon')+' Night',icon('rain')+' Monsoon'])
 return '<div class="venue"><div class="circuit"><button id="prevRoute" aria-label="Previous circuit">'+icon('left')+'</button><button id="route" aria-label="Choose circuit" aria-haspopup="dialog"></button><button id="nextRoute" aria-label="Next circuit">'+icon('right')+'</button></div>'+weather+'</div>'
}
function showWeather(){
 const picker=overlay.querySelector('.venue')
 picker.classList.toggle('night',profile.weather===1)
 picker.classList.toggle('wet',profile.weather===2)
 const hint=$('raceHint')
 if(hint)hint.textContent=profile.weather===2?'Brake early in a straight line. Ease off before turning to let the tyres grip again.':'Brake before turns and follow the yellow arrows. The car icon turns red at critical damage.'
 for(const el of picker.querySelectorAll('[data-pair=weather] button'))el.setAttribute('aria-pressed',String(el.classList.contains('on')))
}
function bindRoute(){
 showWeather()
 const control=$('route')
 function refresh(){
  const i=routeID()
  control.parentElement.style.setProperty('--track',routeColors[i])
  control.innerHTML=`<span class="route"><small>${number(i)} / ${number(circuits.length-1)} · ${circuit.style}</small><b>${circuit.name}</b><span id="distance">${distance()}</span></span>${previewRoute(i).svg}`
  control.setAttribute('aria-label',circuit.name+' · Choose circuit')
 }
 function choose(i){
  profile.route=(i+circuits.length)%circuits.length
  useRoute(profile.route);refresh();save()
 }
 click('prevRoute',()=>choose(routeID()-1))
 click('nextRoute',()=>choose(routeID()+1))
 control.onclick=()=>{
  const form=overlay.firstElementChild,top=overlay.scrollTop
  const gallery=document.createElement('section')
  gallery.className='panel gallery'
  gallery.setAttribute('role','dialog')
  gallery.setAttribute('aria-label','Choose circuit')
  gallery.innerHTML='<button id="closeGallery" class="icon close" aria-label="Back to setup">'+icon('x')+'</button><div class="tag">Race setup</div><h1>Choose circuit</h1><div class="tracks">'+circuits.map((c,i)=>{
   const {svg,km}=previewRoute(i)
   return `<button class="trackCard" style="--track:${routeColors[i]}" aria-pressed="${i===routeID()}"><span class="route"><small>${number(i)} · ${c.style}</small><b>${c.name}</b><span>${km} km</span></span>${svg}</button>`
  }).join('')+'</div>'
  form.hidden=true;overlay.append(gallery);overlay.scrollTop=0
  function back(){
   gallery.remove();form.hidden=false;overlay.scrollTop=top;control.focus({preventScroll:true})
  }
  click('closeGallery',back)
  const cards=gallery.querySelectorAll('.trackCard')
  cards.forEach((card,i)=>card.onclick=()=>{choose(i);back()})
  cards[routeID()].focus({preventScroll:true})
 }
 refresh()
}
function solo(){
 immersive()
 panel('Grand Prix','Race setup',picker()+'<div class="setupOptions">'+steering()+pair('difficulty','Difficulty',levels.map(l=>l.name))+lengths()+'</div><p class="muted" id="raceHint"></p><div class="actions">'+btn('go','Start race '+icon('right'))+'</div>',close,'setup')
 bindRoute();bindPairs()
 click('go',()=>{
  const cars=[{...driver('you',profile.name,profile.paint,0),rim:profile.rim}]
  cars.push(...opponents(cars[0],profile.difficulty,paints.length))
  start({cars,...gridClock(),laps:profile.laps})
 })
}
function friends(key=''){
 if(key instanceof Event)immersive()
 panel('Multiplayer','Race with friends','<p>2–6 drivers · The host chooses the circuit, conditions and distance.</p>'+picker()+'<label class="label" for="name">Driver name</label><input id="name" maxlength="14">'+steering()+lengths()+'<div class="actions">'+btn('host','Create room')+'</div><div class="label">Or enter a room code</div><div class="row"><input id="code" maxlength="5" placeholder="ABCDE">'+btn('join','Join','secondary')+'</div><div class="label">On one keyboard</div>'+btn('split','Split-screen · 2 players','secondary'))
 $('name').value=profile.name;$('code').value=typeof key==='string'?key:''
 bindRoute();bindPairs()
 function join(host,auto=false){
  let k=host?code():$('code').value.trim().toUpperCase()
  if(!/^[A-Z0-9]{5}$/.test(k))return notify('Enter a five-character room code.')
  if(!auto)immersive()
  profile.name=clean($('name').value);save();home()
  panel('Multiplayer','Connecting…','<p id="joining">Opening a connection to the grid.</p>',exit)
  players=[];hostReady=false
  waitingTimer=setTimeout(()=>fail('Room timed out. Check your connection.'),30000)
  try{room=new Room(k,host,receive,fail,msg=>{if($('joining'))$('joining').textContent=msg})}catch{fail('This browser could not start a peer connection.')}
 }
 click('split',()=>{
  profile.name=clean($('name').value);save()
  panel(circuit.name+' · '+distance(),'Split-screen',
    '<div class="row"><h2>Left · '+profile.name+'</h2><b>W A S D</b></div><div class="row"><h2>Right · Player 2</h2><b>Arrow keys</b></div><p>First across the line wins. The second driver has 60 seconds to finish. Both cars share the camera setting.</p><div class="actions">'+btn('cancel','Back','secondary')+btn('local','Start race')+'</div>')
  click('cancel',friends);click('local',startSplit)
 })
 click('host',()=>join(true));click('join',()=>join(false))
 if(typeof key==='string'&&/^[A-Z0-9]{5}$/i.test(key))return join(false,true)
 $('code').onkeydown=e=>{if(e.key==='Enter')join(false)}
}
function startSplit(){
 split=true;document.body.classList.add('split')
 start({cars:[{...driver('you',profile.name,profile.paint,0),rim:profile.rim},driver('second','Player 2',profile.paint===1?0:1,1)],...gridClock(),laps:profile.laps})
}
function fail(message){
 if(mode==='results'){
  room?.close();room=null
  $('again').disabled=true;label('again','Room closed')
  notify(message);return
 }
 exit();panel('Multiplayer','Connection lost','<p>'+message+'</p><p class="muted">Make sure the host is still in the lobby. If this network blocks direct connections, you can also race on one keyboard.</p><div class="actions">'+btn('retry','Multiplayer')+'</div>');click('retry',friends)
}
function exit(){
 split=false;document.body.classList.remove('split');level=0;view.resize(1)
 clearTimeout(waitingTimer);clearTimeout(readyTimer);room?.close();room=null;players=[];myID='you';r=null;playback=poses=null;engine(null,false);clearTimeout(signalTimer);close()
 for(let id of ['bar','menu','studio','fade'])$(id).hidden=false
 hud.hidden=true;home()
}
function roster(night=profile.weather===1,wet=profile.weather===2){
 clearTimeout(waitingTimer)
 let is=room.host
 room.joined=true; if(is)room.send({type:'lobby',players,route:routeID(),laps:profile.laps,night,wet})
 panel(circuit.name+(wet?' · Monsoon · ':night?' · Night · ':' · Day · ')+lapLabel(profile.laps),'Starting grid','<div class="row"><strong class="room">'+room.key+'</strong>'+btn('copy',icon('copy')+' Invite','secondary')+'</div>'+players.map((p,i)=>'<div class="row"><b style="color:'+paints[p.paint][2]+'">#'+paints[p.paint][1]+'</b><div>'+clean(p.name)+(p.id===myID?' (you)':'')+'</div><span class="label">'+(i?'Driver':'Host')+'</span></div>').join('')+'<p class="muted">Keep the host tab open throughout the race. Direct connections may be blocked on some networks.</p><div class="actions">'+btn('leave','Leave','secondary')+(is?btn('launch','Start race','primary',players.length<2):'<span>Waiting for host…</span>')+'</div>',exit)
 click('copy',async()=>{
  let link=new URL(location.href);link.searchParams.set('room',room.key)
  try{await navigator.clipboard.writeText(link.href);notify('Invite link copied')}catch{notify('Share code '+room.key)}
 })
 if(mobile)addFullscreenButton($('leave').parentElement)
 if(is)click('launch',()=>{immersive();launch()})
}
function launch(){
 if(!room?.host||players.length<2)return
 const cars=players.map((a,i)=>({...driver(a.id,a.name,a.paint,i),rim:a.rim}))
 const race={cars,laps:profile.laps,round:(r?.round??0)+1,...gridClock()}
 start(race);room.send({type:'start',race})
}
function showVotes(){
 if(!r.round){
  $('again').disabled=true;label('again','Host needs update')
  return
 }
 const voted=ready.has(myID),alone=players.length<2
 const button=$('again')
 button.disabled=alone
 button.setAttribute('aria-pressed',String(voted))
 button.title=voted?'Cancel rematch vote':'Vote to race again'
 label('again',alone?'No rivals left':(voted?'Ready':'Rematch')+' · '+ready.size+'/'+players.length)
 const order=ranking(r)
 overlay.querySelectorAll('tbody tr').forEach((row,i)=>{
  row.classList.toggle('ready',ready.has(order[i].id))
 })
}
// Only the host counts votes. Losing a peer must not strand a ready grid.
function syncVotes(){
 if(players.length>=2&&players.every(a=>ready.has(a.id)))return launch()
 room.send({type:'votes',round:r.round,ids:players.map(a=>a.id),ready:[...ready]})
 showVotes()
}
function rematch(){
 if(split)return startSplit()
 if(!room){exit();solo();return}
 const vote=!ready.has(myID)
 if(vote)immersive()
 if(room.host){
  if(vote)ready.add(myID);else ready.delete(myID)
  syncVotes()
 }else{
  $('again').disabled=true
  room.send({type:'vote',round:r.round,vote})
 }
}
function receive(m,id,wire){
 if(!room)return
 let host=room.host
 if(!wire){
  if(m.type==='open'){myID=room.id;players=[{id:myID,name:profile.name,paint:profile.paint,rim:profile.rim}];roster()}
  if(m.type==='connect'&&!host){myID=room.id;room.send({type:'hello',frames:true,name:profile.name,paint:profile.paint,rim:profile.rim})}
  if(m.type==='lost'&&host){
   players=players.filter(a=>a.id!==id)
   ready.delete(id)
   if(mode==='results')syncVotes()
   else if(!r)roster()
   else{let p=r.cars.find(a=>a.id===id);if(p&&!p.done)p.dnf=true}
  }
  return
 }
 if(host){
  if(m.type==='hello'){
   if(players.some(a=>a.id===id))return r?undefined:roster()
   if(r||players.length>=6)return room.send({type:'full'},id)
   let paint=Number.isInteger(m.paint)&&paints[m.paint]?m.paint:0
   let name=clean(m.name)
   if(players.some(a=>a.name===name))name=name.slice(0,11)+' '+(players.length+1)
   players.push({id,name,paint,rim:rimID(m.rim),frames:m.frames===true});roster()
  }
  if(m.type==='vote'&&mode==='results'&&m.round===r.round&&players.some(a=>a.id===id)){
   if(m.vote===true)ready.add(id);else ready.delete(id)
   syncVotes()
  }
  if(m.type==='input'&&mode==='race'&&(m.round??1)===r.round&&players.some(a=>a.id===id)){
   inputs[id]={turn:clamp(+m.turn||0,-1,1),brake:!!m.brake,gas:!!m.gas,at:performance.now()}
  }
 }else{
  if(m.type==='full')return fail('Room full or already racing.')
  if(m.type==='lobby'&&!r&&Array.isArray(m.players)&&[1,3,5,8].includes(m.laps)){
   room.joined=true
   useRoute(m.route)
   players=m.players.slice(0,6).map(a=>({...a,rim:rimID(a.rim),paint:Number.isInteger(a.paint)&&paints[a.paint]?a.paint:0}));profile.laps=m.laps;roster(m.night===true,m.wet===true)
  }
  if(m.type==='votes'&&mode==='results'&&m.round===r.round&&Array.isArray(m.ids)&&Array.isArray(m.ready)){
   players=players.filter(a=>m.ids.includes(a.id))
   ready.clear()
   for(const a of players)if(m.ready.includes(a.id))ready.add(a.id)
   showVotes()
  }
  if(m.type==='start'&&(!r||mode==='results'&&m.race?.round===r.round+1)&&Array.isArray(m.race?.cars)&&m.race.cars.length<=6&&m.race.cars.some(a=>a.id===myID)&&m.race.cars.every(a=>Number.isInteger(a.paint)&&paints[a.paint])&&[1,3,5,8].includes(m.race.laps)){
   for(const a of m.race.cars)a.rim=rimID(a.rim)
   players=players.filter(a=>m.race.cars.some(c=>c.id===a.id))
   start(m.race)
  }
  if(m.type==='frame'&&mode==='race'&&playback){
   const frame=unpack(m,playback.grid),now=performance.now()
   if(frame&&playback.push(frame,now))onlineAt=now
  }
  if(m.type==='state'&&r&&mode==='race'&&m.race?.round===r.round&&Array.isArray(m.race?.cars)&&m.race.cars.length===r.cars.length&&m.race.cars.every((a,i)=>a.id===r.cars[i].id&&a.paint===r.cars[i].paint&&rimID(a.rim)===r.cars[i].rim)&&m.race.laps===r.laps){
   const now=performance.now()
   for(const a of m.race.cars)a.rim=rimID(a.rim)
   if(m.final){r=m.race;results()}
   else if(playback.push(m.race,now))onlineAt=now
  }
 }
}
// Cache the circuit outline. Only the car positions move.
let coord
const outline=document.createElement('canvas')
outline.width=422;outline.height=380
function useRoute(id){
 const prev=circuit
 selectCircuit(Number.isInteger(id)?id:0)
 if(prev===circuit&&coord)return
 const xs=track.map(p=>p.x),zs=track.map(p=>p.z)
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
 const scale=Math.min(298/(right-left),338/(bottom-top))
 coord=p=>[253+(p.x-(left+right)/2)*scale,190+(p.z-(top+bottom)/2)*scale]
 const g=outline.getContext('2d')
 g.clearRect(0,0,422,380)
 g.beginPath();for(let i=0;i<L;i+=12)g.lineTo(...coord(track[i]));g.closePath()
 g.lineJoin='round';g.lineWidth=17;g.strokeStyle='#0d1725ab';g.stroke();g.lineWidth=7;g.strokeStyle='#fbfdff';g.stroke()
 // A stripe crosses the exact timing line. Keep the flag outside the
 // circuit so clustered cars cannot obscure it, even on a small HUD.
 const [x,y]=coord(track[0]).map(Math.round)
 g.fillStyle='#080910';g.fillRect(x-36,y-8,57,16)
 g.fillStyle='#fff';g.fillRect(x-34,y-4,53,8)
}
function finishFlag(g){
 const [x,y]=coord(track[0]).map(Math.round)
 g.save()
 g.translate(x-100,y-69)
 g.fillStyle='#080910';g.fillRect(0,0,82,64);g.fillRect(70,55,12,22)
 g.fillStyle='#fff';g.fillRect(74,56,4,16)
 g.fillRect(3,3,76,58)
 for(let row=0;row<3;row++)for(let col=0;col<4;col++){
  g.fillStyle=(row+col)%2?'#000':'#fff'
  g.fillRect(5+col*18,5+row*18,18,18)
 }
 g.restore()
}
function drawMap(c,cars=[],focus=myID){
 const g=c.getContext('2d')
 g.clearRect(0,0,c.width,c.height);g.drawImage(outline,0,0)
 for(let a of [...cars].sort((a,b)=>Number(a.id===focus)-Number(b.id===focus))){
  if(a.dnf)continue
  g.beginPath();g.arc(...coord(point(a.s)),a.id===focus?14:10,0,Math.PI*2);g.fillStyle=a.id===focus?'#56fff0':paints[a.paint][2];g.fill();g.lineWidth=4;g.strokeStyle='#090819';g.stroke()
 }
 finishFlag(g)
}
function signal(msg,duration=1050){
 $('signal').textContent=msg;clearTimeout(signalTimer);signalTimer=setTimeout(()=>$('signal').textContent='',duration)
}
// Reduce canvas resolution only after sustained slow frames. Keep the HUD
// at native resolution, and require several fast windows before stepping up.
let nextHUD=0,nextMap=0,sampleTime=0,sampleFrames=0,fastWindows=0,level=0
const scales=[1,.85,.7,.58]
function adaptResolution(dt){
 if(document.hidden||dt<=0||dt>.5)return
 sampleTime+=dt;sampleFrames++
 if(sampleTime<.65)return
 const fps=sampleFrames/sampleTime
 sampleTime=sampleFrames=0
 fastWindows=fps>56?fastWindows+1:0
 let next=level
 if(fps<51&&level<scales.length-1)next++
 else if(fastWindows>=12&&level>0)next--
 if(next!==level){
  fastWindows=0;level=next;view.resize(scales[level])
 }
}
function gridClock(){
 // Host chooses the hold once so every driver gets the same lights out.
 const hold=.8+Math.random()*.95
 return {time:-4.45-hold,hold,route:routeID(),night:profile.weather===1,wet:profile.weather===2}
}
function start(race){
 useRoute(race.route)
 if(race.wet)for(const car of race.cars){car.slip=0;car.pressure=0}
 if(!room)immersive()
 ready.clear();watchID=null;setSpectator(null);clearTimeout(signalTimer)
 syncSteering();nextHUD=nextMap=sampleTime=sampleFrames=fastWindows=0
 r=race;inputs={};sent=null;exploded.clear();effects.begin(r,scales[level]);mode='race';close();lastHit=0;lapCount=0;credited=false
 bank=0;light=-1;stamp=0;finishTimer=0;onlineAt=performance.now()
 for(let id of ['bar','menu','studio','fade'])$(id).hidden=true
 hud.hidden=false;$('edge').style.opacity=0;$('signal').textContent='';$('advice').hidden=true
 $('lights').hidden=false;$('lights').innerHTML='<i></i>'.repeat(5)
 view.start(r.cars,cockpitWheel(profile.skin),myID,split,r.night===true,r.wet===true);last=performance.now();unlock(profile.audio)
 playback=room&&!room.host?new Playback(r,last):null
 poses=playback?null:new Poses(r)
}
const local=()=>r.cars.find(a=>a.id===myID)
function input(){
 const has=key=>keys.has(key)||touching(key)
 const digital=Number(has('ArrowRight')||keys.has('KeyD'))-Number(has('ArrowLeft')||keys.has('KeyA'))
 return {turn:digital||wheel.turn,gas:has('ArrowUp')||keys.has('KeyW'),brake:has('ArrowDown')||keys.has('KeyS')||keys.has('Space')}
}
function touching(key){
 for(const value of pointer.values())if(value===key)return true
 return false
}
const lastHTML=new WeakMap()
function markup(el,html){
 if(lastHTML.get(el)===html)return
 lastHTML.set(el,html);el.innerHTML=html
}
function label(id,value){
 const el=$(id)
 if(el.textContent!==String(value))el.textContent=value
}
// Both drivers get their own silhouette so split-screen damage stays independent.
function condition(a,id){
 const el=$(id),damage=clamp(Math.round(a.damage),0,100)
 if(el.dataset.damage===String(damage))return
 el.dataset.damage=String(damage)
 el.style.setProperty('--damage',damage+'%')
 el.classList.toggle('critical',damage>=76)
 el.classList.toggle('worn',damage>=50)
 el.setAttribute('aria-label','Damage '+damage+'%')
 if(!el.firstElementChild)el.innerHTML=`<svg aria-hidden="true" viewBox="0 0 44 88">
  <defs><g id="${id}-car">
   <path d="M9 20L22 25L35 20M9 27L22 31L35 27M8 65L22 61L36 65M8 71L22 67L36 71" fill="none" stroke-width="2.6"/>
   <path d="M2 3H16L19 5H25L28 3H42V11H26L27 29L33 34L35 43L30 61L26 68V76H38V85H6V76H18V68L14 61L9 43L11 34L17 29L18 11H2Z"/>
   <rect x="1" y="15" width="9" height="16" rx="2"/><rect x="34" y="15" width="9" height="16" rx="2"/>
   <rect x="1" y="58" width="10" height="17" rx="2"/><rect x="33" y="58" width="10" height="17" rx="2"/>
  </g></defs>
  <use class="shell" href="#${id}-car" stroke-width="1.5"/>
  <g class="health"><use href="#${id}-car" fill="currentColor" stroke="currentColor" stroke-width="1.3"/></g>
  <path d="M18 39Q22 34 26 39L25 49L22 55L19 49Z" fill="#101524" stroke="#8290a6" stroke-width="1.1"/>
 </svg>`
}
function splitInfo(a,i,order,watching){
 let el=$('local'+i),speed=Math.round(a.v*3.6),alert=''
 let o=obstacles.find(o=>diff(o.s,a.s)>0&&diff(o.s,a.s)<Math.max(110,a.v*2.7)&&a.x*o.side>1.2)
 let safe=ahead(a.s,r.wet).v
 if(watching)alert='OUT · SPECTATING'
 else if(a.dnf)alert='OUT · DNF'
 else if(a.done)alert='FINISH '+format(a.done)
 else if(a.hit>.2)alert='IMPACT'
 else if(a.slip>.42)alert='SKID · EASE OFF'
 else if(a.off)alert='OFF TRACK'
 else if(a.v>safe-4&&safe<93)alert='BRAKE'
 else if(o)alert=o.side>0?'◀ KEEP LEFT':'KEEP RIGHT ▶'
 else if(r.time<0)alert=i?'ARROW KEYS':'W A S D'
 condition(a,i?'condition2':'condition')
 markup(el,'<b>P'+(order.indexOf(a)+1)+' · '+clean(a.name)+'</b><div>LAP '+Math.min(r.laps,a.laps.length+1)+' / '+r.laps+' &nbsp; '+speed+' KM/H</div><strong>'+alert+'</strong>')
}
const racing=a=>!a.done&&!a.dnf
const canWatch=p=>p.dnf&&blastAge(p,r.time)>2.45
function cycleDriver(step){
 if(!watchID||mode!=='race')return
 const live=r.cars.filter(racing)
 if(live.length<2)return
 const i=live.findIndex(a=>a.id===watchID)
 watchID=live[(i+step+live.length)%live.length].id
 nextMap=0
}
function setSpectator(target,canSwitch=false){
 const active=!!target
 if($('spectator').hidden===active){
  clearKeys()
  clearTimeout(signalTimer);$('signal').textContent=''
  hud.classList.toggle('watching',active)
  $('spectator').hidden=!active
  nextMap=0
 }
 if(!target)return
 label('watched',clean(target.name))
 for(const id of ['watchPrev','watchNext'])if($(id).hidden===canSwitch)$(id).hidden=!canSwitch
}
function follow(p,order){
 if(!room||(!watchID&&!canWatch(p)))return p
 const live=order.filter(racing)
 // Stay on the final crash until results arrive if nobody else is moving.
 const target=live.find(a=>a.id===watchID)||live[0]||order.find(a=>a.id===watchID&&blastAge(a,r.time)<=2.45)
 watchID=target?.id??null
 setSpectator(target,live.length>1)
 return target||p
}
function showRace(now,focus=local()){
 const frame=poses?poses.render(r,bank):r
 const active=effects.begin(frame,scales[level])
 function camera(p,side,alternate=false){
  let age=blastAge(p,r.time),burn=p.wreck!=null
  let shake=burn?Math.max(0,1.3-age*2.2):p.hit
  const surge=reduceMotion.matches||alternate||(!split&&p!==local())?0:throttle[side??0].value
  view.render(frame,p.id,!burn&&(alternate?!profile.cam:profile.cam),now/1000,shake,side,surge)
  if(active)effects.viewport(frame,side,view.anchors||[],p,reduceMotion.matches)
 }
 if(split){
  const order=ranking(r)
  for(let i=0;i<2;i++){
   const a=r.cars[i],other=r.cars[1-i],watching=canWatch(a)&&racing(other)
   const subject=watching?other:a
   splitInfo(subject,i,order,watching);camera(subject,i,watching)
  }
 }else camera(focus,null)
}
function advance(dt,now){
 let u=input(),guest=room&&!room.host
 if(split){
  u={turn:+keys.has('KeyD')-keys.has('KeyA'),gas:keys.has('KeyW'),brake:keys.has('KeyS')}
  inputs.second={turn:+keys.has('ArrowRight')-keys.has('ArrowLeft'),gas:keys.has('ArrowUp'),brake:keys.has('ArrowDown')}
 }
 inputs[myID]=u
 if(guest){
  if(now-onlineAt>20000)return fail('Lost the host connection.')
  // Button edges go out on the next paint. Limit continuous thumb motion
  // to 60 Hz, with a heartbeat to keep held controls alive.
  const edge=!sent||sent.gas!==u.gas||sent.brake!==u.brake||(!sent.turn!==!u.turn)||sent.turn*u.turn<0
  if(racing(local())&&(edge||now-stamp>=40||sent.turn!==u.turn&&now-stamp>=16)){
   room.send({type:'input',round:r.round,...u})
   stamp=now;sent=u
  }
  r=playback.read(now,dt,myID,u)
 }else{
  if(room)for(let i in inputs)if(now-inputs[i].at>800)delete inputs[i]
  bank=Math.min(bank+dt,.20)
  while(bank>=STEP){
   if(bank<STEP*2)poses.capture(r)
   if(r.time<0)r.time=Math.min(0,r.time+STEP)
   else tick(r,inputs)
   bank-=STEP
  }
  if(room&&now-stamp>=1000/30){
   // Retain the full packet format for rooms with an older browser tab.
   const compact=players.every(a=>a.id===myID||a.frames)
   room.send(compact?pack(r):{type:'state',race:r})
   stamp=now-(now-stamp)%(1000/30)
  }
 }
 let p=local(),order=ranking(r),elapsed=Math.max(0,r.time)
 if(!guest){
  if((room||split)&&order[0].done&&!finishTimer)finishTimer=r.time+60
  if((room||split)&&finishTimer&&r.time>=finishTimer)r.cars.forEach(a=>{if(!a.done)a.dnf=true})
  if(r.cars.every(a=>(a.done||a.dnf)&&blastAge(a,r.time)>2.45)){
   room?.send({type:'state',race:r,final:true});results();return
  }
 }
 if(!room&&!split&&(p.done||p.dnf&&blastAge(p,r.time)>2.45)){
  // Complete the AI classification using the very same driving model.
  let until=r.time+300
  while(r.time<until&&r.cars.some(a=>!a.done&&!a.dnf))tick(r,{})
  r.cars.forEach(a=>{if(!a.done)a.dnf=true});results();return
 }
 let count=r.time<0?clamp(Math.floor(r.time+4+(r.hold??1))+1,0,5):6
 if(count>light){
  light=count
  ;[...$('lights').children].forEach((l,i)=>l.classList.toggle('lit',i<count))
  $('lights').hidden=count===6
  if(count>0)gridSignal(count===6)
  if(count===6){signal('GO!',750);buzz(65)}
 }
 const focus=follow(p,order)
 const soundCar=split&&canWatch(p)&&racing(r.cars[1])?r.cars[1]:focus
 let near=Math.min(...r.cars.filter(a=>a!==soundCar&&racing(a)).map(a=>Math.abs(diff(a.s,soundCar.s))))
 const surge=throttle[0].update(dt,r.time>0?p:null,u)
 if(split)throttle[1].update(dt,r.time>0?r.cars[1]:null,inputs.second)
 let {gear,rev}=engine(racing(soundCar)?soundCar:null,soundCar===p&&u.gas&&!u.brake,near,soundCar===p?surge:0,r.time<0,soundCar.s%L,r.wet)
 for(let car of r.cars){
  if(car.wreck==null||exploded.has(car.id))continue
  exploded.add(car.id)
  if(car===p||split||Math.abs(diff(car.s,focus.s))<38)explosion()
  if(car===p||split)buzz([130,65,100])
  if(car===p&&!split&&!watchID)signal('CAR RETIRED',1900)
 }
 let crash=p.crashes!==lastHit
 if(split&&!r.cars[1].dnf&&r.cars[1].hit>.75&&r.cars[1].hit<=.75+dt)hit()
 if(crash&&!p.dnf){
  hit();buzz([70,35,110]);lastHit=p.crashes
  if(!split)signal(p.impact?'IMPACT  −'+p.impact+'%':'IMPACT',720)
 }
 if(!split&&p.laps.length>lapCount){
  lapCount=p.laps.length;tone(750,.16);tone(1000,.22,.12)
  signal(p.done?'FINISH  ·  '+format(p.done):'LAP '+lapCount+'   '+format(p.laps.at(-1)),2100)
 }
 label('time',format(focus.done||focus.wreck||elapsed))
 label('lap',Math.min(r.laps,focus.laps.length+1)+' / '+r.laps)
 if(split)return showRace(now)
 // Keep awards, controls and impacts tied to the local driver above.
 if(now>=nextHUD){nextHUD=now+33;updateHUD(focus,order,gear,rev,now)}
 showRace(now,focus)
}
function updateHUD(p,order,gear,rev,now){
 $('edge').style.opacity=Math.max(0,p.hit-.1)
 label('pos',p.dnf?'OUT':order.indexOf(p)+1);label('field',' / '+order.length)
 condition(p,'condition')
 label('speed',Math.round(p.v*3.6));label('gear',gear)
 $('leds').style.setProperty('--cut',100-rev*100+'%')
 let advice='',color='white'
 if(p.dnf){advice='OUT · DNF';color='#ff886c'}
 else if(watchID)advice=''
 else if(p.done){advice='FINISHED · WAITING FOR DRIVERS'}
 else if(r.time<0)advice=profile.wheel||coarse.matches?'HOLD GAS TO LAUNCH':'HOLD ↑ OR W TO LAUNCH'
 else{
  let o=obstacles.find(o=>diff(o.s,p.s)>-2&&diff(o.s,p.s)<Math.max(112,p.v*2.7))
  let corner=corners.find(c=>diff(c.s,p.s)>-8&&diff(c.s,p.s)<Math.max(130,p.v*(r.wet?4.3:3.3))&&(r.wet?c.wetSpeed:c.speed)<90)
  const target=corner&&Math.round((r.wet?corner.wetSpeed:corner.speed)*3.6)
  let safe=ahead(p.s,r.wet).v
  if(p.slip>.42){advice='SKID · EASE OFF';color='#ffbd70'}
  else if(p.off){advice='OFF TRACK';color='#ff9274'}
  else if(p.v>safe-4&&safe<93){advice='BRAKE   '+(corner?(corner.side>0?'↱ ':'↰ ')+target:'');color='#ff5858'}
  else if(o&&p.x*o.side>1.2){advice=(o.side>0?'◀ KEEP LEFT':'KEEP RIGHT ▶');color='#ffce4f'}
  else if(p.damage>=76&&Math.floor(r.time)%6===0){advice='CRITICAL DAMAGE';color='#ff8466'}
  else if(corner){advice=(corner.side>0?'↱  ':'↰  ')+Math.max(0,Math.floor(diff(corner.s,p.s)/5)*5)+' m  ·  '+target+' KM/H';color='#fcf4b4'}
 }
 if($('advice').hidden===!!advice)$('advice').hidden=!advice
 label('advice',advice);$('advice').style.color=color
 if(now>=nextMap){
  nextMap=now+80
  markup($('list'),order.map((a,i)=>'<div class="'+(p===a?'me':'')+'">'+(i+1)+'<i style="background:'+paints[a.paint][2]+'"></i>'+clean(a.name)+(a.done?' ✓':a.dnf?' DNF':'')+'</div>').join(''))
  drawMap($('map'),r.cars,p.id)
 }
}
function results(){
 if(credited)return
 credited=true;mode='results';hud.hidden=true;engine(null,false);clearKeys()
 let order=ranking(r),p=local(),pos=order.indexOf(p)+1,win=split?!!order[0].done:!!p.done&&pos===1
 let award=p.done&&!split?Math.round(([100,75,55,40,30,20,15,10][pos-1]+(p.crashes?0:15))*r.laps/3*(room?1:[.75,1,1.35][profile.difficulty])):0
 profile.pts+=award
 let best=Math.min(...p.laps)
 if(!split&&p.done&&(!profile[recordKey()]||best<profile[recordKey()]))profile[recordKey()]=best
 save()
 let fastest=Math.min(...r.cars.flatMap(a=>a.laps))
 panel(circuit.name+' · '+lapLabel(r.laps),split?(win?clean(order[0].name)+' wins!':'No finishers'):win?'Victory!':p.dnf?'Retired':'P'+pos+' · Race over',
 (split?'<p>Split-screen · '+distance()+'</p>':'<div class="row"><h2>+'+award+' P</h2><span>'+(p.wreck!=null?'DNF · Car destroyed':p.crashes+' impacts · Damage '+p.damage+'%')+'</span></div>')+'<table><thead><tr><th>Pos</th><th>Driver</th><th>Best lap</th><th>Time</th><th>Gap</th></tr></thead><tbody>'+
 order.map((a,i)=>'<tr class="'+(a===p?'me':'')+'"><td>'+(i+1)+'</td><td>'+clean(a.name)+'</td><td class="'+(Math.min(...a.laps)===fastest?'best':'')+'">'+(a.laps.length?format(Math.min(...a.laps)):'—')+'</td><td>'+(a.done?format(a.done):'DNF')+'</td><td>'+(i&&a.done?'+'+(a.done-order[0].done).toFixed(3):'—')+'</td></tr>').join('')+'</tbody></table><p class="muted">Personal best · '+(profile[recordKey()]?format(profile[recordKey()]):'—')+' &nbsp; <span class="best">Purple = fastest lap</span></p><div class="actions">'+btn('back','Main menu','secondary')+btn('again',room||split?'Rematch':'Race again')+'</div>',null,'finish '+(win?'win':''))
 click('again',rematch);click('back',exit)
 if(room){if(room.host)syncVotes();else showVotes()}
 // Keep table geometry fixed, then tap as each driver lands.
 overlay.querySelectorAll('tbody tr').forEach((row,i)=>{
  row.style.animationDelay=(.18+i*.225)+'s'
  row.addEventListener('animationend',()=>{
   if(mode==='results'&&row.isConnected){resultTap();buzz(12)}
  },{once:true})
 })
 if(win){
  for(let i=0;i<(mobile?48:115)&&!reduceMotion.matches;i++){
   let el=document.createElement('i');el.className='confetti';el.style.cssText='background:'+['#ff4153','#ffe078','#3ee2f8','#fff'][i%4]+';left:'+Math.random()*100+'%;animation-delay:'+Math.random()+'s'
   overlay.append(el)
  }
  // One cleanup per podium, scoped to this result even after a quick rematch.
  const pieces=overlay.querySelectorAll('.confetti')
  if(pieces.length)setTimeout(()=>pieces.forEach(el=>el.remove()),4200)
  victory();buzz([80,70,80])
 }else{[390,328,261].forEach((x,i)=>tone(x,.51,i*.18,.26,'triangle'));buzz(130)}
}
function toggleCam(){profile.cam=1-profile.cam;save();notify(profile.cam?'Cockpit camera':'Chase camera')}
click('home',home);click('bank',garage);click('settings',settings);click('pause',settings);click('view',toggleCam)
for(const [id,step] of [['watchPrev',-1],['watchNext',1]]){
 $(id).innerHTML=icon(step<0?'left':'right')
 click(id,()=>cycleDriver(step))
}
click('steerSwitch',()=>{
 clearKeys();profile.wheel=!profile.wheel;profile.steeringChosen=true;syncSteering();save()
})
click('sound',()=>{profile.audio=!profile.audio;unlock(profile.audio);save()})
for(let [id,k] of [['sound','sound'],['settings','settings'],['pause','pause'],['view','cam']])$(id).innerHTML=icon(k)
document.querySelectorAll('#touch button').forEach(b=>{
 let key=b.dataset.key
 if(key.endsWith('Left')||key.endsWith('Right'))b.innerHTML=icon(key.slice(5).toLowerCase())
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);pointer.set(e.pointerId,key);b.classList.add('pressed');buzz(14)}
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{pointer.delete(e.pointerId);b.classList.remove('pressed')}
})
let dragX=null
$('screen').onpointerdown=e=>{if(!closeUp()&&(mode==='garage'||mode==='home')){dragX=rotated?e.clientY:e.clientX;$('screen').setPointerCapture(e.pointerId)}}
$('screen').onpointermove=e=>{if(dragX!==null){view.drag+=((rotated?e.clientY:e.clientX)-dragX)*.009;dragX=rotated?e.clientY:e.clientX}}
$('screen').onlostpointercapture=()=>dragX=null
addEventListener('pointerdown',e=>{if(e.target.closest('button')&&!e.target.closest('#touch')){unlock(profile.audio);tone(660,.065,0,.055);buzz(9)}},{capture:true})
addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!e.repeat){if(!overlay.hidden)($('closeGallery')||$('close'))?.click();else if(mode==='race')settings();else if(mode==='garage')home();return}
 if(mode!=='race'||!overlay.hidden)return
 if(e.code==='KeyC'&&!e.repeat)toggleCam()
 if(watchID){
  if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
   e.preventDefault()
   if(!e.repeat)cycleDriver(e.code==='ArrowLeft'||e.code==='KeyA'?-1:1)
  }
  return
 }
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyW','KeyS','KeyA','KeyD'].includes(e.code)){e.preventDefault();keys.add(e.code)}
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',clearKeys)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='race'&&!room&&overlay.hidden)settings();clearKeys()})
// Fullscreen, rotation and browser chrome can all signal the same size change.
// Avoid reallocating the drawing buffer or cancelling a held pedal on duplicates.
let pendingLayout=false
function queueLayout(){
 if(pendingLayout)return
 pendingLayout=true
 requestAnimationFrame(()=>{
  pendingLayout=false
  if(!layout())return
  clearKeys();view.resize();lastFrame=0
  if(paused&&r)showRace(performance.now())
 })
}
function addFullscreenButton(parent){
 const b=document.createElement('button')
 b.className='icon expand'
 b.title='Enter fullscreen'
 b.setAttribute('aria-label',b.title)
 b.innerHTML=icon('expand')
 b.hidden=fullscreen()
 b.onclick=async()=>{
  await immersive()
  // Give prefixed implementations time to deliver their change event.
  setTimeout(()=>{
   if(!fullscreen())notify('Fullscreen unavailable. Try Add to Home Screen and open the game from its icon.')
  },600)
 }
 parent.prepend(b)
}
function syncFullscreen(){
 const active=fullscreen()
 document.querySelectorAll('.expand').forEach(b=>b.hidden=active)
 if(active)lockLandscape()
 queueLayout()
}
addEventListener('resize',queueLayout)
if(mobile){
 addFullscreenButton(document.querySelector('.tools'))
 addFullscreenButton($('raceTools'))
 window.visualViewport?.addEventListener('resize',queueLayout)
 addEventListener('orientationchange',queueLayout)
 addEventListener('pageshow',syncFullscreen)
 document.addEventListener('fullscreenchange',syncFullscreen)
 document.addEventListener('webkitfullscreenchange',syncFullscreen)
 syncFullscreen()
}
addEventListener('contextmenu',e=>{if(mode==='race')e.preventDefault()})
function loop(now){
 requestAnimationFrame(loop)
 let dt=Math.max(0,(now-last)/1000);last=now
 if(mode==='race'&&!paused){
  adaptResolution(dt)
  advance(Math.min(.2,dt),now)
 }else if(mode==='home'||mode==='garage'){
  if(!closeUp()&&now-lastFrame>32){
   view.preview(preview,mode,now/1000,mode==='garage'&&shop==='rims'?rimPreview:profile.rim)
   lastFrame=now
  }
 }
}
save();home()
const query=new URL(location.href)
if(query.searchParams.has('room')){friends(query.searchParams.get('room'));query.searchParams.delete('room');history.replaceState(null,'',query)}
requestAnimationFrame(loop)
