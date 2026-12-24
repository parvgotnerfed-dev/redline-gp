import {Peer} from './vendor.js'
const PREFIX='redlinegp-v3-',letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const ICE_CONFIG={
 iceServers:[
  {urls:'stun:stun.l.google.com:19302'},
  {
   urls:[
    'turn:eu-0.turn.peerjs.com:3478',
    'turn:us-0.turn.peerjs.com:3478',
    'turn:eu-0.turn.peerjs.com:3478?transport=tcp',
    'turn:us-0.turn.peerjs.com:3478?transport=tcp'
   ],
   username:'peerjs',
   credential:'peerjsp'
  }
 ],
 sdpSemantics:'unified-plan'
}
export const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>letters[n%letters.length]).join('')
export class Room{
 constructor(key,host,receive,fail,status){
  this.receive=receive;this.key=key;this.host=host;this.peers=new Map();this.fast=new Map();this.serial=0;this.lastInput=new Map()
  const target=PREFIX+key
  this.peer=new Peer(host?target:'rgp-player-'+code()+code(),{debug:1,secure:true,config:ICE_CONFIG})
  const error=message=>{if(!this.dead)fail(message)}
  let attempts=0,pending,joinStarted=0
  const JOIN_TIMEOUT=57000,ATTEMPT_TIMEOUT=24000
  // A cross-network ICE check can take longer than a same-machine connection.
  // Give each direct/relay candidate round time to finish before replacing it.
  const join=message=>{
   if(this.dead||this.joined||this.peers.size)return
   if(!joinStarted)joinStarted=Date.now()
   clearTimeout(this.attempt)
   if(Date.now()-joinStarted>=JOIN_TIMEOUT)return error(message)
   const old=pending;pending=null;old?.close()
   attempts++
   if(attempts>1)status('Retrying network path ('+attempts+')…')
   if(this.peer.disconnected&&!this.peer.destroyed){
    try{this.peer.reconnect()}catch{}
   }else if(!this.peer.destroyed){
    try{pending=this.peer.connect(target,{reliable:true});connect(pending)}catch{pending=null}
   }
   this.attempt=setTimeout(()=>join(message),Math.max(250,Math.min(ATTEMPT_TIMEOUT,JOIN_TIMEOUT-(Date.now()-joinStarted))))
  }
  // Phones drop the signalling socket while the app is in the background.
  this.wake=()=>{if(!document.hidden&&!this.dead&&this.peer.disconnected&&!this.peer.destroyed)this.peer.reconnect()}
  globalThis.document?.addEventListener('visibilitychange',this.wake)
  const connect=c=>{
   if(!c)return error('Could not reach the host.')
   const active=()=>{
    if(this.peers.get(c.peer)===c)return
    if(this.dead){c.close();return}
    this.peers.set(c.peer,c)
    if(!host)status('Connected. Joining the starting grid…')
    receive({type:'connect'},c.peer)
   }
   c.on('open',active)
   c.on('data',data=>{
    if(this.dead||!data||typeof data!=='object')return
    if(!this.peers.has(c.peer)&&c.open)active()
    if(this.peers.get(c.peer)===c)this.deliver(data,c.peer)
   })
   const lost=()=>{
    if(!this.dead&&this.peers.get(c.peer)===c&&this.peers.delete(c.peer)){
     this.dropFast(c.peer)
     if(host)receive({type:'lost'},c.peer)
     else error('The host disconnected.')
    }else if(!host&&c===pending)join('Could not establish a connection to the host.')
   }
   c.on('close',lost);c.on('error',lost)
   c.on('iceStateChanged',state=>{
    if(!host&&state==='checking')status('Host found. Checking direct and relay routes…')
    if(state==='failed'&&!host&&c===pending){
     status('Network route failed. Trying another route…')
     join('Could not establish a route to the host. Try the phone on Wi-Fi or disable VPN/data saver.')
    }
   })
   if(c.open)active()
  }
  this.peer.on('open',id=>{
   if(this.dead||this.id)return
   this.id=id
   if(!host){
    status('Looking for room '+key+'…')
    join('Could not establish a connection to the host.')
    // Repeat the join until acknowledged, including after a busy host tab resumes.
    this.retry=setInterval(()=>{if(this.joined){clearInterval(this.retry);return}if(this.peers.size)receive({type:'connect'},target)},1300)
   }else receive({type:'open'},id)
  })
  this.peer.on('connection',c=>{if(host&&this.peers.size<8)connect(c);else c.close()})
  this.peer.on('error',e=>{
   // A failed guest ICE attempt must not tear down the host's room.
   // Signalling and WebRTC errors are retried during the join window.
   const transient=['network','disconnected','socket-error','socket-closed','server-error','webrtc']
   if(host&&this.id&&transient.includes(e.type))return
   if(e.type==='peer-unavailable'&&!host){
    clearTimeout(this.attempt)
    this.attempt=setTimeout(()=>join('Room not found. Check the code with your host.'),Math.min(4000,1500+attempts*500))
   }else if(e.type==='peer-unavailable')error('Room not found. Check the code with your host.')
   else if(e.type==='unavailable-id')error('Room code in use. Create another room.')
   else if(!host&&transient.includes(e.type)){
    if(this.peer.disconnected&&!this.peer.destroyed){try{this.peer.reconnect()}catch{}}
    clearTimeout(this.attempt)
    this.attempt=setTimeout(()=>join('Connection to the signalling service failed. Check your network.'),1500)
   }else if(!this.peers.size)error('Connection unavailable. Try another network.')
  })
  this.peer.on('disconnected',()=>{if(!this.dead&&!this.peer.destroyed&&this.id)this.peer.reconnect()})
 }
 ensureFast(c){
  if(this.fast.has(c.peer)||!c.peerConnection)return
  // Keep critical lobby/results messages reliable; use an unordered,
  // zero-retransmit channel for replaceable input and position packets.
  try{
   const dc=c.peerConnection.createDataChannel('rgp-realtime',{negotiated:true,id:42,ordered:false,maxRetransmits:0})
   const fast={dc,ready:false};this.fast.set(c.peer,fast)
   const probe=()=>{try{if(dc.readyState==='open'&&!fast.ready)dc.send('{"type":"probe"}')}catch{}}
   dc.onopen=probe
   dc.onmessage=e=>{
    if(this.dead||this.peers.get(c.peer)!==c)return
    try{
     const data=JSON.parse(e.data)
     if(data.type==='probe'){dc.send('{"type":"ack"}');return}
     if(data.type==='ack'){fast.ready=true;clearInterval(fast.timer);return}
     if(data.type==='frame'||data.type==='input'||data.type==='state'&&!data.final)this.deliver(data,c.peer)
    }catch{}
   }
   fast.timer=setInterval(probe,500)
   dc.onclose=()=>{clearInterval(fast.timer);fast.ready=false}
  }catch{this.fast.set(c.peer,{ready:false})} // Fall back to the reliable channel.
 }
 deliver(data,id){
  if(this.dead||!data||typeof data!=='object')return
  if(data.type==='input'&&Number.isSafeInteger(data.seq)){
   if(data.seq<=(this.lastInput.get(id)??-1))return
   this.lastInput.set(id,data.seq)
  }
  this.receive(data,id,true)
 }
 dropFast(id){
  const fast=this.fast.get(id);if(fast){clearInterval(fast.timer);fast.dc?.close();this.fast.delete(id)}
  this.lastInput.delete(id)
 }
 send(data,id){
  if(data.type==='input')data={...data,seq:++this.serial}
  const realtime=data.type==='frame'||data.type==='input'||data.type==='state'&&!data.final
  let json
  for(let c of this.peers.values())if(c.open&&(!id||id===c.peer)){
   // Avoid queueing obsolete positions behind a slow connection.
   // Start, final results and rematch messages must always get through.
   if(realtime)this.ensureFast(c)
   const fast=this.fast.get(c.peer)
   if(realtime&&fast?.ready&&fast.dc.readyState==='open'){
    if(fast.dc.bufferedAmount>2048)continue
    try{fast.dc.send(json??=JSON.stringify(data));continue}catch{fast.ready=false}
   }
   if((data.type==='frame'||(data.type==='state'&&!data.final))&&c.dataChannel?.bufferedAmount>2048)continue
   if(data.type==='input'&&c.dataChannel?.bufferedAmount>1024)continue
   c.send(data)
  }
 }
 close(){this.dead=true;clearInterval(this.retry);clearTimeout(this.attempt);globalThis.document?.removeEventListener('visibilitychange',this.wake);for(const id of this.fast.keys())this.dropFast(id);this.peer.destroy();this.peers.clear()}
}
