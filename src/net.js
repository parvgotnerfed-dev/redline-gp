import {Peer} from './vendor.js'
const PREFIX='redlinegp-v3-',letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>letters[n%letters.length]).join('')
export class Room{
 constructor(key,host,receive,fail,status){
  this.key=key;this.host=host;this.peers=new Map();this.serial=0;this.lastInput=new Map()
  const target=PREFIX+key
  this.pending=null;this.joined=false;this.dead=false
  this.peer=new Peer(host?target:'rgp-player-'+code()+code(),{
   // Keep the bundled PeerJS TURN relays available when direct ICE fails.
   debug:1,secure:true
  })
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
   // Negotiate a separate channel only with clients that support it.
   // Both sides confirm readiness over the ordered control connection.
   const enableFast=()=>{
    if(c.fast)return
    try{
     const channel=c.peerConnection.createDataChannel('positions',{
      negotiated:true,id:42,ordered:false,maxRetransmits:0
     })
     c.fast=channel
     channel.onopen=()=>{if(c.open)c.send({type:'fast-ready'})}
     channel.onmessage=({data})=>{
      if(this.peers.get(c.peer)!==c||typeof data!=='string')return
      let packet
      try{packet=JSON.parse(data)}catch{return}
      if(packet?.type===(host?'input':'frame'))deliver(packet)
     }
    }catch{} // Older browsers continue using the control channel.
   }
   const active=()=>{
    if(this.peers.get(c.peer)===c)return
    if(this.dead||(!host&&this.pending!==c)){c.close();return}
    this.peers.set(c.peer,c)
    if(!host){clearInterval(this.lookupTimer);this.lookupTimer=null;this.pending=null}
    receive({type:'connect'},c.peer)
   }
   c.on('open',active)
   c.on('data',data=>{
    if(this.dead||!data||typeof data!=='object')return
    if(!this.peers.has(c.peer)&&c.open)active()
    if(this.peers.get(c.peer)!==c)return
    if(data.type==='fast-ready'){c.fastReady=true;return}
    if(data.fast&&(host?data.type==='hello':data.type==='lobby'))enableFast()
    deliver(data)
   })
   const retry=()=>{
    if(this.dead||host||this.pending!==c)return
    this.pending=null
    status('Retrying the connection…')
    c.close()
   }
   const lost=()=>{
    if(this.dead||this.peers.get(c.peer)!==c)return
    this.peers.delete(c.peer);this.lastInput.delete(c.peer)
    if(host)receive({type:'lost'},c.peer)
    else error('The host disconnected.')
   }
   c.on('close',()=>{retry();lost()})
   c.on('error',()=>{retry();lost()})
   c.on('iceStateChanged',state=>{
    if(host||this.dead||this.pending!==c)return
    if(state==='checking'){
     status('Host found. Establishing a direct connection…')
    }else if(state==='connected'||state==='completed'){
     status('Direct connection established. Joining the lobby…')
    }else if(state==='failed'){
     retry()
    }else if(state==='disconnected'){
     status('Connection interrupted. Waiting for the network…')
    }
   })
  }
  this.peer.on('open',id=>{
   if(this.dead||this.id)return
   this.id=id
   if(!host){
    status('Looking for room '+key+'…')
    const attempt=()=>{
     if(this.dead||this.peers.size||!this.peer.open)return
     if(this.pending){
      if(performance.now()-this.attemptAt<12500)return
      const stale=this.pending;this.pending=null;stale.close()
     }
     this.attemptAt=performance.now()
     status('Looking for room '+key+'…')
     this.pending=this.peer.connect(target,{reliable:true})
     connect(this.pending)
    }
    attempt()
    this.lookupTimer=setInterval(attempt,1800)
    this.retry=setInterval(()=>{
     if(this.peers.size&&!this.joined)receive({type:'connect'},target)
    },1300)
   }else receive({type:'open'},id)
  })
  this.peer.on('connection',c=>{if(host&&this.peers.size<8)connect(c);else c.close()})
  this.peer.on('error',e=>{
   if(this.dead)return
   if(e.type==='peer-unavailable'||e.type==='webrtc'){
    if(host||this.peers.size)return
    if(this.pending){const pending=this.pending;this.pending=null;pending.close()}
    status('Room not visible yet. Retrying…');return
   }
   if(e.type==='unavailable-id')error('Room code in use. Create another room.')
   else if(this.id&&['network','socket-error','socket-closed'].includes(e.type))return
   else if(!this.peers.size)error('Connection unavailable ('+e.type+'). Try again or use another network.')
  })
  this.peer.on('disconnected',()=>{
   if(!this.dead&&!this.peer.destroyed&&this.id){
    status('Reconnecting to the signalling server…')
    clearTimeout(this.reconnectTimer)
    this.reconnectTimer=setTimeout(()=>{
     if(!this.dead&&this.peer.disconnected&&!this.peer.destroyed)this.peer.reconnect()
    },900)
   }
  })
 }
 send(data,id){
  if(data.type==='input')data={...data,seq:++this.serial}
  if(data.type==='hello'||data.type==='lobby')data={...data,fast:true}
  const realtime=data.type==='frame'||data.type==='input'
  let encoded
  for(const c of this.peers.values())if(c.open&&(!id||id===c.peer)){
   // Discard replaceable updates rather than letting old positions queue up.
   // Lobby, start, final results and rematch messages remain reliable.
   if(realtime&&c.fastReady&&c.fast?.readyState==='open'){
    if(c.fast.bufferedAmount>1024)continue
    try{c.fast.send(encoded??=JSON.stringify(data));continue}
    catch{c.fastReady=false}
   }
   const buffered=c.dataChannel?.bufferedAmount??0
   if((data.type==='frame'||data.type==='state'&&!data.final)&&buffered>2048)continue
   if(data.type==='input'&&buffered>1024)continue
   c.send(data)
  }
 }
 close(){
  this.dead=true;clearTimeout(this.reconnectTimer);clearInterval(this.retry);clearInterval(this.lookupTimer)
  this.pending?.close();this.pending=null
  for(const c of this.peers.values())c.close()
  this.peer.destroy();this.peers.clear();this.lastInput.clear()
 }
}
