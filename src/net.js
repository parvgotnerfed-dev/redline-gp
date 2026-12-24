import {Peer} from './vendor.js'
const PREFIX='redlinegp-v3-',letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const ICE_SERVERS=[
 {urls:'stun:stun.l.google.com:19302'},
 {urls:'stun:stun.cloudflare.com:3478'},
 {urls:'stun:global.stun.twilio.com:3478'}
]
export const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>letters[n%letters.length]).join('')
export class Room{
 constructor(key,host,receive,fail,status){
  this.key=key;this.host=host;this.peers=new Map();this.serial=0;this.lastInput=new Map()
  const target=PREFIX+key
  this.pending=null;this.joined=false;this.dead=false
  this.peer=new Peer(host?target:'rgp-player-'+code()+code(),{
   debug:2,secure:true,
   config:{iceServers:ICE_SERVERS,sdpSemantics:'unified-plan',iceCandidatePoolSize:4}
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
   const active=()=>{
    if(this.peers.get(c.peer)===c)return
    if(this.dead){c.close();return}
    this.peers.set(c.peer,c)
    if(!host){clearInterval(this.lookupTimer);this.lookupTimer=null;this.pending=null}
    receive({type:'connect'},c.peer)
   }
   c.on('open',active)
   c.on('data',data=>{
    if(this.dead||!data||typeof data!=='object')return
    if(!this.peers.has(c.peer)&&c.open)active()
    if(this.peers.get(c.peer)===c)deliver(data)
   })
   const lost=()=>{
    if(this.dead||this.peers.get(c.peer)!==c)return
    this.peers.delete(c.peer);this.lastInput.delete(c.peer)
    if(host)receive({type:'lost'},c.peer)
    else error('The host disconnected.')
   }
   c.on('close',()=>{
    const wasPending=this.pending===c
    if(wasPending)this.pending=null
    if(wasPending&&!this.dead&&!this.peers.has(c.peer)&&!host)error('The direct connection closed before it opened. ICE could not establish a peer-to-peer route.')
    lost()
   })
   c.on('error',err=>{
    const wasPending=this.pending===c
    if(wasPending)this.pending=null
    if(this.dead)return
    if(this.peers.get(c.peer)===c){lost();return}
    if(wasPending&&!host){
     const detail=err?.message||err?.type||'WebRTC negotiation error'
     error('Direct connection failed: '+detail)
    }
   })
   c.on('iceStateChanged',state=>{
    if(host)return
    if(state==='checking'){
     clearInterval(this.lookupTimer);this.lookupTimer=null
     status('Host found. Establishing a direct connection…')
    }else if(state==='connected'||state==='completed'){
     status('Direct connection established. Joining the lobby…')
    }else if(state==='failed'){
     error('The direct connection was blocked by the network. Try another network.')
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
     if(this.dead||this.peers.size||this.pending)return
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
   if(e.type==='peer-unavailable'&&!host){
    if(this.pending){const pending=this.pending;this.pending=null;pending.close()}
    status('Room not visible yet. Retrying…');return
   }
   if(e.type==='peer-unavailable')error('Room not found. Check the code with your host.')
   else if(e.type==='unavailable-id')error('Room code in use. Create another room.')
   else if(e.type==='webrtc')error('The browser could not establish a direct WebRTC connection.')
   else if(!this.peers.size)error('Connection unavailable ('+e.type+'). Try again or use another network.')
  })
  this.peer.on('disconnected',()=>{
   if(!this.dead&&!this.peer.destroyed&&this.id){
    status('Reconnecting to the signalling server…')
    this.peer.reconnect()
   }
  })
 }
 send(data,id){
  if(data.type==='input')data={...data,seq:++this.serial}
  const realtime=data.type==='frame'||data.type==='input'||data.type==='state'&&!data.final
  for(const c of this.peers.values())if(c.open&&(!id||id===c.peer)){
   // Discard replaceable updates rather than letting old positions queue up.
   // Lobby, start, final results and rematch messages remain reliable.
   const buffered=c.dataChannel?.bufferedAmount??0
   if((data.type==='frame'||data.type==='state'&&!data.final)&&buffered>2048)continue
   if(data.type==='input'&&buffered>1024)continue
   c.send(data)
  }
 }
 close(){
  this.dead=true;clearInterval(this.retry);clearInterval(this.lookupTimer)
  this.pending?.close();this.pending=null
  for(const c of this.peers.values())c.close()
  this.peer.destroy();this.peers.clear();this.lastInput.clear()
 }
}
