// Source recording and licence in README. A second transposed band carries lower harmonics.
let ctx,out,sample,layers=[],noise,whoosh,other,on=true
const recording=fetch(new URL('../v8.wav',import.meta.url)).then(r=>r.arrayBuffer()).catch(()=>null)
function loop(buffer,volume,rate=1,filter){
 let node=ctx.createBufferSource(),gain=ctx.createGain()
 node.buffer=buffer;node.loop=true;node.playbackRate.value=rate;gain.gain.value=volume
 if(filter){let f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=filter;node.connect(f);f.connect(gain)}
 else node.connect(gain)
 gain.connect(out);node.start()
 return {node,gain:gain.gain}
}
export function unlock(enabled){
 on=enabled
 if(!ctx&&window.AudioContext){
  ctx=new AudioContext();out=ctx.createGain();out.connect(ctx.destination)
  noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
  let samples=noise.getChannelData(0)
  for(let j=0;j<samples.length;j++)samples[j]=Math.random()*2-1
  whoosh=loop(noise,0,1,1600)
  recording.then(async b=>{
   if(!b)return
   sample=await ctx.decodeAudioData(b)
   layers=[loop(sample,0),loop(sample,0,1,570)]
   other=loop(sample,0)
  }).catch(()=>{})
 }
 if(ctx){ctx.resume().catch(()=>{});out.gain.value=on?.65:0}
}
export function tone(hz,length=.1,at=0,vol=.16,type='sine'){
 if(!ctx||!on)return
 let o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+at
 o.type=type;o.frequency.value=hz;o.connect(g);g.connect(out);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+length);o.start(t);o.stop(t+length+.01)
}
export function hit(){
 if(!ctx)return
 let a=loop(noise,.85,1,920);a.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.37);a.node.stop(ctx.currentTime+.4);tone(58,.57,0,.44,'triangle')
}
export function engine(p,gas,nearest=100,surge=0,grid=false){
 let speed=(p?.v||0)*3.6,threshold=[0,87,124,160,199,236,273,307,340],gear=1
 while(gear<8&&speed>threshold[gear])gear++
 const rev=grid&&gas?.72+.028*Math.sin((ctx?.currentTime||0)*39):gear===1?.29+.71*speed/87:.74+.26*(speed-threshold[gear-1])/(threshold[gear]-threshold[gear-1])
 if(ctx&&layers.length){
  const set=(a,v,s=.047)=>a.setTargetAtTime(v,ctx.currentTime,s)
  layers.forEach(({node,gain},i)=>{
   set(node.playbackRate,Math.max(.21,(rev*1.32+(gas?.045:0)+surge*.057)*(i?.501:1)),.035)
   set(gain,p?(i?.75:.59)*(gas?1:.55)*(1+surge*(i?.23:.12)):0)
  })
  set(other.gain,p?Math.max(0,.29-nearest*.012):0)
  set(other.node.playbackRate,grid?.85+.11*Math.sin(ctx.currentTime*5):.85+rev*.32)
  set(whoosh.gain,p?.off?.31:(p?.v||0)*.00083)
 }
 return {gear,rev}
}

// Short pressure pop, descending bass and a low-pass noise tail.
export function explosion(){
 if(!ctx||!on)return
 const t=ctx.currentTime,o=ctx.createOscillator(),amp=ctx.createGain()
 o.frequency.setValueAtTime(143,t);o.frequency.exponentialRampToValueAtTime(30,t+.44)
 amp.gain.setValueAtTime(.7,t);amp.gain.exponentialRampToValueAtTime(.001,t+1.19)
 o.connect(amp);amp.connect(out);o.start();o.stop(t+1.2)
 for(let [freq,dur,vol] of [[4400,.23,.65],[480,1.95,1.2]]){
  let band=loop(noise,vol,.78,freq)
  band.gain.exponentialRampToValueAtTime(.0005,t+dur);band.node.stop(t+dur+.02)
 }
}

// A short, sustained two-part signal cuts through the engines on the grid.
export function gridSignal(go){
 if(!ctx||!on)return
 const t=ctx.currentTime,end=t+(go?.44:.19)
 for(const [multiple,level] of [[1,.23],[2,.055],[3,.022]]){
  const osc=ctx.createOscillator(),amp=ctx.createGain()
  osc.frequency.value=(go?1046:523)*multiple
  amp.gain.setValueAtTime(0,t)
  amp.gain.linearRampToValueAtTime(level,t+.005)
  amp.gain.setValueAtTime(level*.9,end-.035)
  amp.gain.exponentialRampToValueAtTime(.0001,end)
  osc.connect(amp);amp.connect(out);osc.start(t);osc.stop(end)
 }
}
export function resultTap(){
 if(!ctx||!on)return
 const t=ctx.currentTime,click=loop(noise,.19,1,3700)
 click.gain.exponentialRampToValueAtTime(.0001,t+.044)
 click.node.stop(t+.05)
 tone(155,.115,0,.32,'triangle')
}
export function victory(){
 if(!ctx||!on)return
 // Short layered fanfare over a passing car, fading under the results.
 const t=ctx.currentTime
 if(sample){
  const pass=loop(sample,.001,.68)
  pass.node.playbackRate.exponentialRampToValueAtTime(1.36,t+.48)
  pass.node.playbackRate.exponentialRampToValueAtTime(.64,t+1.44)
  pass.gain.linearRampToValueAtTime(.39,t+.4)
  pass.gain.exponentialRampToValueAtTime(.001,t+1.5)
  pass.node.stop(t+1.51)
 }
 for(const [at,notes] of [[0,[196,392]],[.14,[294,587]],[.29,[392,784]],[.55,[261.63,392,523.25,659.25,1046.5]]]){
  for(const hz of notes){
   tone(hz,at<.5?.46:1.6,at,.146,'triangle')
   tone(hz*1.005,at<.5?.35:1.2,at+.01,.061)
  }
 }
}
