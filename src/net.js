import {Peer} from './vendor.js'
const PREFIX='redlinegp-v3-',letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>letters[n%letters.length]).join('')
export class Room{
 constructor(key,host,receive,fail,status){
  this.key=key;this.host=host;this.peers=new Map();this.fast=new Map();this.serial=0;this.lastInput=new Map()
  const target=PREFIX+key
  this.pending=null
  this.peer=new Peer(host?target:'rgp-player-'+code()+code(),{debug:1,secure:true})
  const error=message=>{if(!this.dead)fail(message)}
  const connect=c=>{
   if(!c)return error('Could not reach the host.')
   const deliver=data=>{
    if(this.dead||!data||typeof data!=='object')return
    if(data.type==='input'&&Number.isSafeInteger(data.seq)){
     if(data.seq<=(this.lastInput.get(c.peer)??-1))return
     this.lastInput.set(c.peer,data.seq)
    }
    receive(data,c.peer,true)
   }
   const active=()=>{
    if(this.peers.get(c.peer)===c)return
    if(this.dead){c.close();return}
    this.peers.set(c.peer,c)
    if(!host){clearInterval(this.lookupTimer);this.lookupTimer=null;this.pending=null}
    // Keep critical lobby/results messages reliable; use an unordered,
    // zero-retransmit channel for replaceable input and position packets.
    try{
     const dc=c.peerConnection.createDataChannel('rgp-realtime',{negotiated:true,id:42,ordered:false,maxRetransmits:0})
     const fast={dc,ready:false};this.fast.set(c.peer,fast)
     const probe=()=>{if(dc.readyState==='open'&&!fast.ready)dc.send('{"type":"probe"}')}
     dc.onopen=probe
     dc.onmessage=e=>{
      if(this.dead||this.peers.get(c.peer)!==c)return
      try{
       const data=JSON.parse(e.data)
       if(data.type==='probe'){dc.send('{"type":"ack"}');return}
       if(data.type==='ack'){fast.ready=true;clearInterval(fast.timer);return}
       if(data.type==='frame'||data.type==='input'||data.type==='state'&&!data.final)deliver(data)
      }catch{}
     }
     fast.timer=setInterval(probe,500)
     dc.onclose=()=>{clearInterval(fast.timer);fast.ready=false}
    }catch{} // Old browsers/peers retain the normal connection.
    receive({type:'connect'},c.peer)
   }
   c.on('open',active)
   c.on('data',data=>{
    if(this.dead||!data||typeof data!=='object')return
    if(!this.peers.has(c.peer)&&c.open)active()
    if(this.peers.get(c.peer)===c)deliver(data)
   })
   const lost=()=>{
    if(!this.dead&&this.peers.get(c.peer)===c&&this.peers.delete(c.peer)){
     this.dropFast(c.peer)
     if(host)receive({type:'lost'},c.peer)
     else error('The host disconnected.')
    }
   }
   c.on('close',()=>{if(this.pending===c)this.pending=null;lost()})
   c.on('error',()=>{if(this.pending===c)this.pending=null;lost()})
   c.on('iceStateChanged',state=>{
    if(!host&&state==='checking'){
     clearInterval(this.lookupTimer);this.lookupTimer=null
     status('Host found. Establishing a direct connection…')
    }
    if(state==='failed'&&!host)error('Direct connection failed. Try another network.')
   })
  }
  this.peer.on('open',id=>{
   if(this.dead||this.id)return
   this.id=id
   if(!host){
    status('Looking for room '+key+'…')
    const attempt=()=>{
     if(this.dead||this.peers.size||this.pending)return
     status('Looking for room '+key+'…')
     this.pending=this.peer.connect(target,{reliable:true})
     connect(this.pending)
    }
    attempt()
    // PeerJS can report peer-unavailable during a signalling race while the
    // host is still registering its room ID. Retry discovery until the lobby
    // timeout in main.js, rather than treating the first miss as final.
    this.lookupTimer=setInterval(attempt,1800)
    // Once the data channel opens, repeat the hello until the lobby responds.
    this.retry=setInterval(()=>{if(this.peers.size&&!this.joined)receive({type:'connect'},target)},1300)
   }else receive({type:'open'},id)
  })
  this.peer.on('connection',c=>{if(host&&this.peers.size<8)connect(c);else c.close()})
  this.peer.on('error',e=>{
   if(e.type==='peer-unavailable'&&!host){
    if(this.pending){const pending=this.pending;this.pending=null;pending.close()}
    status('Room not visible yet. Retrying…');return
   }
   if(e.type==='peer-unavailable')error('Room not found. Check the code with your host.')
   else if(e.type==='unavailable-id')error('Room code in use. Create another room.')
   else if(!this.peers.size)error('Connection unavailable. Try another network.')
  })
  this.peer.on('disconnected',()=>{if(!this.dead&&!this.peer.destroyed&&this.id)this.peer.reconnect()})
 }
 dropFast(id){
  const fast=this.fast.get(id);if(fast){clearInterval(fast.timer);fast.dc.close();this.fast.delete(id)}
  this.lastInput.delete(id)
 }
 send(data,id){
  if(data.type==='input')data={...data,seq:++this.serial}
  const realtime=data.type==='frame'||data.type==='input'||data.type==='state'&&!data.final
  let json
  for(let c of this.peers.values())if(c.open&&(!id||id===c.peer)){
   // Avoid queueing obsolete positions behind a slow connection.
   // Start, final results and rematch messages must always get through.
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
 close(){this.dead=true;clearInterval(this.retry);clearInterval(this.lookupTimer);this.pending=null;for(const id of this.fast.keys())this.dropFast(id);this.peer.destroy();this.peers.clear()}
}
