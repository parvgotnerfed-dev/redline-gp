// Name, shape, trim, stitching, point cost. IDs are stable in saved profiles.
export const skins=[
 ['Redline','classic','#ff304b','#bbc6da',0],
 ['Apex','formula','#ff394b','#fff4e5',0],
 ['Icebreaker','yoke','#52e8ff','#3684ff',60],
 ['Heritage','spoke','#d58944','#ffe2a7',100],
 ['Night Shift','formula','#bb84ff','#ff66c5',160],
 ['Rally','spoke','#faff38','#6b808e',210],
 ['Monarch','yoke','#ffca57','#ffefd0',280],
 ['Hyperdrive','formula','#23fcca','#55a6ff',400]
]
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const mirror=fn=>[-1,1].map(s=>'<g transform="translate(80 0) scale('+s+' 1)">'+fn(s)+'</g>').join('')
export function skinSVG(id,prefix){
 const [,shape,trim,accent]=skins[id]
 if(!id)return document.getElementById('classic').innerHTML.trim().replaceAll('spokes',prefix+'Spokes').replaceAll('leather',prefix+'Leather')
 const round=shape==='spoke',open=shape==='yoke',wood=id===3
 const metal='url(#'+prefix+'Metal)',grip='url(#'+prefix+'Grip)'
 const shell=open?'M23 38L48 53H112L137 38L142 81L108 122H52L18 81Z':'M24 35L47 24H113L136 35V108L110 131H50L24 108Z'
 const face=round?`
  <circle cx="80" cy="80" r="69" stroke="#060910" stroke-width="21"/>
  <circle cx="80" cy="80" r="69" stroke="${wood?trim:grip}" stroke-width="16"/>
  <circle cx="80" cy="80" r="74" stroke="${accent}" stroke-opacity=".55" stroke-width="1.5"/>
  <circle cx="80" cy="80" r="63" stroke="${accent}" stroke-width="1.5" stroke-dasharray="2 3"/>
  ${repeat(3,i=>`<g transform="rotate(${[0,98,-98][i]} 80 80)">
   <path d="M64 88L73 144H87L96 88Z" fill="${metal}" stroke="#101422" stroke-width="2"/>
   ${repeat(3,j=>`<circle cx="80" cy="${110+j*11}" r="${4.5-j*.65}" fill="#141826"/>`)}
  </g>`)}
  <path d="M73 11H87" stroke="${wood?'#381d12':trim}" stroke-width="17" stroke-linecap="butt"/>
  <circle cx="80" cy="80" r="25" fill="${metal}" stroke="#080911" stroke-width="2"/>
  <circle cx="80" cy="80" r="19" fill="#111729" stroke="${trim}" stroke-width="2"/>
  ${repeat(6,i=>`<circle transform="rotate(${i*60} 80 80)" cx="80" cy="58" r="1.6" fill="#070910"/>`)}
  <path transform="translate(65 73) scale(.39)" fill="${trim}" d="M0 38 19 3H8L6 8h7L0 31Zm8 0L27 3h39q12 0 6 11l-5 8q-3 5-12 5l7 11H44L34 18h20l3-5H36L23 38Z"/>`
 :`
  <path d="${shell}" fill="${grip}" stroke="#03060c" stroke-width="7"/>
  <path d="${shell}" stroke="${trim}" stroke-width="2.8"/>
  ${mirror(s=>`
   <path d="M44 48Q44 22 59 25Q78 28 76 75L72 111Q67 137 48 124L42 115L48 104L51 65Z" fill="${grip}" stroke="#060913" stroke-width="5"/>
   <path d="M52 40Q69 16 68 77L64 104Q62 125 50 114" stroke="${trim}" stroke-width="8"/>
   <path d="M58 51L55 100" stroke="${accent}" stroke-width="1.6" stroke-dasharray="2 3"/>
   ${repeat(3,j=>`<circle cx="40" cy="${57+j*16}" r="6.2" fill="${[trim,accent,s<0?'#ffb022':'#ff3d54'][j]}" stroke="#050819" stroke-width="2.5"/>`)}
   <circle cx="25" cy="105" r="10" fill="#131824" stroke="${accent}" stroke-width="2.5" stroke-dasharray="3 1.7"/>
   <path d="M25 105L20 99" stroke="${trim}" stroke-width="3"/>`)}
  <rect x="50" y="${open?59:46}" width="60" height="${open?32:45}" rx="5" fill="#040711" stroke="#606775" stroke-width="1.6"/>
  ${repeat(11,i=>`<circle cx="${50+i*6}" cy="${open?65:35}" r="2.1" fill="${i<5?trim:i<8?accent:'#ff435b'}"/>`)}
  <path fill="${trim}" transform="translate(63 ${open?70:59}) scale(.45)" d="M0 38 19 3H8L6 8h7L0 31Zm8 0L27 3h39q12 0 6 11l-5 8q-3 5-12 5l7 11H44L34 18h20l3-5H36L23 38Z"/>
  <circle cx="80" cy="107" r="9" fill="${trim}" stroke="#03050b" stroke-width="3"/>
  <path d="M80 102V111" stroke="#171825" stroke-width="3"/>`
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="384" height="384" fill="none" stroke="none" aria-hidden="true">
 <defs>
  <linearGradient id="${prefix}Metal" x2=".3" y2="1"><stop stop-color="#eef6ff"/><stop offset=".5" stop-color="#758190"/><stop offset="1" stop-color="#e6f0fa"/></linearGradient>
  <linearGradient id="${prefix}Grip" x2=".17" y2="1"><stop stop-color="#4d576a"/><stop offset=".5" stop-color="#0c101c"/><stop offset=".94" stop-color="#282d3b"/><stop offset="1" stop-color="#677187"/></linearGradient>
 </defs>${face}</svg>`
}
// Decode once per skin for the cockpit renderers. The touch control uses
// inline SVG so the rim stays sharp when the game lowers render resolution.
const images=new Map()
export function cockpitWheel(id){
 if(!id)return null
 if(!images.has(id)){
  const image=new Image()
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(skinSVG(id,'cockpit'))
  images.set(id,image)
 }
 return images.get(id)
}
