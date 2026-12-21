import {Peer} from './vendor.js'
const PREFIX='redlinegp-v3-',letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>letters[n%letters.length]).join('')
export class Room{
 constructor(key,host,receive,fail,status){
  this.key=key;this.host=host;this.peers=new Map()
  const target=PREFIX+key
  this.peer=new Peer(host?target:'rgp-player-'+code()+code(),{debug:1,secure:true})
  const error=message=>{if(!this.dead)fail(message)}
  const connect=c=>{
   if(!c)return error('Could not reach the host.')
   const active=()=>{
    if(this.dead){c.close();return}
    this.peers.set(c.peer,c);receive({type:'connect'},c.peer)
   }
   c.on('open',active)
   c.on('data',data=>{
    if(this.dead||!data||typeof data!=='object')return
    if(!this.peers.has(c.peer)&&c.open)active()
    if(this.peers.get(c.peer)===c)receive(data,c.peer,true)
   })
   const lost=()=>{
    if(!this.dead&&this.peers.get(c.peer)===c&&this.peers.delete(c.peer)){
     if(host)receive({type:'lost'},c.peer)
     else error('The host disconnected.')
    }
   }
   c.on('close',lost);c.on('error',lost)
   c.on('iceStateChanged',state=>{
    if(!host&&state==='checking')status('Host found. Establishing a direct connection…')
    if(state==='failed'&&!host)error('Direct connection failed. Try another network.')
   })
  }
  this.peer.on('open',id=>{
   if(this.dead||this.id)return
   this.id=id
   if(!host){
    status('Looking for room '+key+'…')
    connect(this.peer.connect(target,{reliable:true}))
    // Repeat the join until acknowledged, including after a busy host tab resumes.
    this.retry=setInterval(()=>{if(this.peers.size&&!this.joined)receive({type:'connect'},target)},1300)
   }else receive({type:'open'},id)
  })
  this.peer.on('connection',c=>{if(host&&this.peers.size<8)connect(c);else c.close()})
  this.peer.on('error',e=>{
   if(e.type==='peer-unavailable')error('Room not found. Check the code with your host.')
   else if(e.type==='unavailable-id')error('Room code in use. Create another room.')
   else if(!this.peers.size)error('Connection unavailable. Try another network.')
  })
  this.peer.on('disconnected',()=>{if(!this.dead&&!this.peer.destroyed&&this.id)this.peer.reconnect()})
 }
 send(data,id){
  for(let c of this.peers.values())if(c.open&&(!id||id===c.peer)){
   // Avoid queueing obsolete positions behind a slow connection.
   // Start, final results and rematch messages must always get through.
   if((data.type==='frame'||(data.type==='state'&&!data.final))&&c.dataChannel?.bufferedAmount>2048)continue
   if(data.type==='input'&&c.dataChannel?.bufferedAmount>1024)continue
   c.send(data)
  }
 }
 close(){this.dead=true;clearInterval(this.retry);this.peer.destroy();this.peers.clear()}
}
