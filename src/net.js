import {Peer} from './vendor.js'
const PREFIX='redlinegp-v1-',letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const code=()=>Array.from({length:5},()=>letters[Math.floor(Math.random()*letters.length)]).join('')
export class Room{
 constructor(key,host,receive,fail){
  this.key=key;this.host=host;this.peers=new Map()
  this.peer=new Peer(host?PREFIX+key:undefined,{debug:0})
  const error=message=>{if(!this.dead)fail(message)}
  const connect=c=>{
   c.on('open',()=>{
    if(this.dead){c.close();return}
    this.peers.set(c.peer,c);receive({type:'connect'},c.peer)
   })
   c.on('data',data=>{if(!this.dead&&data&&typeof data==='object'&&this.peers.get(c.peer)===c)receive(data,c.peer,true)})
   const lost=()=>{
    if(!this.dead&&this.peers.delete(c.peer)){
     if(host)receive({type:'lost'},c.peer)
     else error('The host disconnected.')
    }
   }
   c.on('close',lost);c.on('error',lost)
  }
  this.peer.on('open',id=>{
   if(this.dead)return
   this.id=id
   if(!host)connect(this.peer.connect(PREFIX+key,{reliable:true,serialization:'json'}))
   else receive({type:'open'},id)
  })
  this.peer.on('connection',c=>{if(host&&this.peers.size<8)connect(c);else c.close()})
  this.peer.on('error',e=>{
   if(e.type==='peer-unavailable')error('Room not found. Check the code with your host.')
   else if(e.type==='unavailable-id')error('Room code in use. Create another room.')
   else if(!this.peers.size)error('Connection unavailable. Try another network.')
  })
  this.peer.on('disconnected',()=>{if(!this.dead&&!this.peer.destroyed)this.peer.reconnect()})
 }
 send(data,id){for(let c of this.peers.values())if(c.open&&(!id||id===c.peer))c.send(data)}
 close(){this.dead=true;this.peer.destroy();this.peers.clear()}
}
