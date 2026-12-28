const $ = s => document.querySelector(s)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = x => Math.max(0,Math.min(1,x))
const make = (parent,tag='i') => parent.appendChild(document.createElement(tag))
const field = $('.field'), grid = $('#grid'), ctx = grid.getContext('2d')
const menu = $('#menu'), toggle = $('#toggle'), sound = $('#sound')
const title = $('#studio h2'), identity = $('.identity')
const words = title.innerText.split(' ')
title.replaceChildren(...words.map(w => {
  const span = document.createElement('span')
  span.textContent = w+' '
  return span
}))
// Each column fills from its base. Adjacent rows overlap in time but
// never overtake the row below, even when scrolling backwards.
const wipe=$('.wipe')
const cols=30, rows=17
// Keep a fixed rhythm for each column so reversing the scroll retraces it.
const starts=Array.from({length:cols},(_,x)=>{
  const side=x/(cols-1)
  const drift=.031+.025*side+.006*Math.sin(x*.55)+.005*Math.sin(x*2.31)
  const times=[.018*side]
  for(let y=1;y<rows;y++){
    const wave=.011*Math.sin(x*.38+y*.76)+.006*Math.cos(x*.94-y*.52)
    const jitter=.009*Math.sin(x*73.37+y*39.17)
    times.push(times[y-1]+Math.max(.013,drift+wave+jitter))
  }
  return times
})
// Sample the same wave on square cells. Clip partial cells at the edges.
let steps=[], curtain=[], curtainEnd, curtainHeight, menuProgress=0, menuFrame
function fitTiles(layer,fromTop){
  const size=pageGrid.unit
  const offset=v=>v-Math.ceil(v/size)*size
  const left=offset(pageGrid.x),top=offset(pageGrid.y)
  const nx=Math.ceil((layer.parentElement.clientWidth-left)/size)
  const ny=Math.ceil((layer.parentElement.clientHeight-top)/size)
  layer.style.left=left+'px'
  layer.style.top=top+'px'
  layer.style.gridTemplateColumns='repeat('+nx+','+size+'px)'
  layer.style.gridAutoRows=size+'px'
  layer.style.placeContent='start'
  layer.setAttribute('aria-hidden','true')
  while(layer.childElementCount>nx*ny)layer.lastElementChild.remove()
  while(layer.childElementCount<nx*ny)make(layer)
  return Array.from(layer.children,(tile,i)=>{
    const col=fromTop?nx-1-i%nx:i%nx
    const row=fromTop?Math.floor(i/nx):ny-1-Math.floor(i/nx)
    const x=Math.round(col*(cols-1)/Math.max(1,nx-1))
    const y=row*(rows-1)/Math.max(1,ny-1)
    const lo=Math.floor(y),f=y-lo
    const time=starts[x][lo]*(1-f)+starts[x][Math.ceil(y)]*f
    return fromTop?{tile,start:time*.64+x*.009}:
      {tile,start:time,duration:.10+Math.min(y,4)*.014}
  })
}
function resizeTiles(){
  fitTrail()
  alignPage()
  alignMenu()
  steps=fitTiles(wipe,false)
  curtainHeight=menu.offsetHeight
  curtain=fitTiles($('#menu .tiles'),true)
  curtainEnd=Math.max(...curtain.map(e=>e.start))+.24
  paintCurtain()
  scrollScene()
}
function paintCurtain(){
  let count=0
  for(const entry of curtain){
    const u=clamp((menuProgress*curtainEnd-entry.start)/.24)
    if(u!==entry.u)entry.tile.style.opacity=u*u*(3-2*u)
    if(crossedTile(entry.u,u))count++
    entry.u=u
  }
  tileFluffs(count)
}
function moveCurtain(open){
  cancelAnimationFrame(menuFrame)
  const target=Number(open), origin=menuProgress, start=performance.now()
  function drawCurtain(now){
    const distance=reduced.matches?1:(now-start)/(open?680:490)
    menuProgress=origin+Math.sign(target-origin)*Math.min(distance,Math.abs(target-origin))
    paintCurtain()
    if(Math.abs(menuProgress-target)>.0001)menuFrame=requestAnimationFrame(drawCurtain)
  }
  drawCurtain(start)
}
for(const matrix of document.querySelectorAll('.matrix')){
  for(let i=0;i<9;i++)make(matrix,'b')
}
for(const ring of document.querySelectorAll('.status i')){
  ring.setAttribute('aria-hidden','true')
  ;[2,3,8,12,15,14,9,5].forEach((n,i)=>{
    const pixel=make(ring,'b')
    pixel.style.gridArea=Math.ceil(n/4)+'/'+((n-1)%4+1)
    pixel.style.setProperty('--t',(i-8)*.15+'s')
  })
}
const links=Array.from(document.querySelectorAll('.links a'))
const scrollLink=$('.controls a')
scrollLink.onclick=()=>setMenu(false)
let current=0
function syncSection(){
  const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-2
  const next=bottom?'#home':links.slice(1).find(a=>$(a.hash).getBoundingClientRect().top>2)?.hash || '#contact'
  if(scrollLink.hash!==next){
    scrollLink.setAttribute("href",next)
    scrollLink.firstChild.textContent=bottom?'Scroll up ':'Scroll down '
  }
  current=bottom?links.length-1:Math.max(0,links.findLastIndex(a=>$(a.hash).getBoundingClientRect().top<=innerHeight*.38))
  links.forEach((a,i)=>{
    if(i===current)a.setAttribute('aria-current','location')
    else a.removeAttribute('aria-current')
  })
}
function setMenu(open){
  if(open===!menu.inert)return
  syncSection()
  if(open && menu.offsetHeight!==curtainHeight)resizeTiles()
  moveCurtain(open)
  foley(open?'open':'close')
  if(open)preview(current,true)
  menu.inert=!open
  menu.classList.toggle('open',open)
  toggle.setAttribute('aria-expanded',open)
  toggle.firstChild.textContent=open?'Close':'Menu'
  $('main').inert=$('footer').inert=open
}
toggle.onclick=()=>setMenu(menu.inert)
$('.home').onclick=()=>setMenu(false)
links.forEach((a,i)=>{
  a.style.setProperty('--delay',(.34+i*.052)+'s')
  a.onclick=()=>setMenu(false)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!menu.inert){setMenu(false);toggle.focus()}
})
const dialog=$('dialog')
$('#legal').onclick=()=>dialog.showModal()
dialog.onclick=e=>{
  if(e.target!==dialog)return
  const {left,right,top,bottom}=dialog.getBoundingClientRect()
  if(e.clientX<left || e.clientX>right || e.clientY<top || e.clientY>bottom)dialog.close()
}

const track=new Audio('assets/twelve-drop.m4a')
track.preload='none'
track.loop=true
track.volume=.34
// Short filtered noise bursts for moving tiles. One output for all effects,
// so turning sound off also silences any scheduled tail of the gesture.
let fx
function createFoley(){
  const audio=new AudioContext()
  const output=audio.createGain()
  output.connect(audio.destination)
  const noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  const voices=new Set()
  function burst(start,duration,attack,from,to,level,q){
    const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),env=audio.createGain()
    src.buffer=noise
    filter.type='bandpass'
    filter.Q.value=q
    filter.frequency.setValueAtTime(from,start)
    filter.frequency.exponentialRampToValueAtTime(to,start+duration)
    env.gain.setValueAtTime(0,start)
    env.gain.linearRampToValueAtTime(level,start+attack)
    env.gain.exponentialRampToValueAtTime(.0001,start+duration)
    src.connect(filter).connect(env).connect(output)
    voices.add(src)
    src.onended=()=>voices.delete(src)
    src.start(start,Math.random()*.4,duration)
  }
  // Every moving square uses the same two soft noise sweeps as a hover.
  // Divide overlapping voices by their combined power, with a short decay.
  let density=0,lastTile=-1,lastSweep=-1,previousTone=0
  function hover(start,level){
    const length=.13+Math.random()*.07
    const base=380+Math.random()*180
    burst(start,length,length*.32,base,base*2.35,.052*level,.85)
    burst(start+.035,length*.74,length*.24,base*1.7,base,.032*level,1.15)
  }
  return {
    resume:()=>audio.resume().catch(()=>{}),
    mute(){
      for(const src of voices)src.stop()
      voices.clear()
    },
    fluffs(count,level){
      if(audio.state!=='running'||document.hidden)return
      const now=audio.currentTime
      density=count+density*Math.exp(-(now-lastTile)/.085)
      lastTile=now
      const gain=level/Math.sqrt(density)
      for(let i=0;i<count;i++)hover(now+.016*i/count,gain)
    },
    play(kind,amount){
      const now=audio.currentTime
      if(audio.state!=='running'||document.hidden)return
      if(kind==='hover')return this.fluffs(1,amount)
      if(kind==='switch'){
        // A crisp contact followed by the lower, damped return of the switch.
        previousTone=(previousTone+1+Math.floor(Math.random()*3))%4
        const hz=[1620,2060,2540,3020][previousTone]*(.95+.1*Math.random())
        const level=amount*(.74+Math.random()*.22)
        burst(now,.032+.012*Math.random(),.0015,hz,hz*.57,level*.29,2.4)
        burst(now+.005,.05,.003,560+Math.random()*190,260,level*.21,1.3)
        burst(now+.027+Math.random()*.008,.038,.002,hz*.73,800,level*.17,2)
        return
      }
      // A low, airy swish with overlapping, rounded pulses. No click transients.
      if(kind==='flip'){
        pieces.forEach((_,i)=>{
          hover(now+i*.036,.145)
          hover(now+.34+i*.036,.145)
        })
      }
      const menu=kind==='open'||kind==='close'
      if(!menu && now-lastSweep<.21)return
      lastSweep=now
      const reverse=kind==='close'||kind==='back'
      const length=menu ? (reverse ? .42 : .57) : kind==='flip' ? .61 : .32
      const lo=310+Math.random()*120,hi=(menu?1840:1220)+Math.random()*210
      burst(now,length,length*.34,reverse?hi:lo,reverse?lo:hi,amount*.065,.87)
      const pulses=menu?5:3
      for(let i=0;i<pulses;i++){
        const phase=reverse?1-i/pulses:i/pulses
        const hz=470+phase*620
        burst(now+i*length*.58/pulses,length*.4,length*.11,hz,hz*.75,amount*.045,1.45)
      }
    }
  }
}
function crossedTile(before,after){
  return (before<.25 && after>=.25)||(before>.75 && after<=.75)
}
function tileFluffs(count){
  if(count && !reduced.matches && !track.paused && !track.error)fx?.fluffs(count,.32)
}
function foley(kind,amount=1){
  if(!track.paused && !track.error)fx?.play(kind,amount)
}

document.addEventListener('click',event=>{
  const control=event.target.closest('button,a[href]')
  if(control && control!==sound)foley('switch',.64)
},true)
for(const h of [7,15,22,11,17,6]){
  const bar=make($('#sound i'),'b')
  bar.style.setProperty('--h',h+'px')
  bar.style.setProperty('--d',-h*.13+'s')
}
function updateSound(){
  const playing=!track.paused && !track.error
  if(track.error)fx?.mute()
  sound.setAttribute('aria-pressed',playing)
  sound.lastChild.textContent=playing?'Sound on':'Sound off'
}
track.onplay=track.onpause=track.onerror=updateSound
sound.onclick=async()=>{
  if(!track.paused){
    track.pause()
    fx?.mute()
    fx?.play('switch',.5)
    return
  }
  if(window.AudioContext){
    try{fx??=createFoley();fx.resume()}catch{ /* Music can play without Web Audio. */ }
  }
  try{await track.play();foley('switch',.65)}
  catch(error){
    updateSound()
    if(error.name!=='AbortError') sound.lastChild.textContent='Retry sound'
  }
}

// Source-space grid coordinates stay aligned at every viewport size.
const vertical=matchMedia('(max-aspect-ratio:1/1)')
function fitTrail(){
  grid.width=vertical.matches?941:1672
  grid.height=vertical.matches?1672:941
  trail.clear()
  lastCell=null
}
vertical.addEventListener('change',fitTrail)
const trail=new Map()
let lastCell, frame
fitTrail()
$('#home').onpointermove=e=>{
  if(reduced.matches||e.pointerType==='touch'||scrollY>0)return
  const rect=grid.getBoundingClientRect()
  const [ox,oy,dx,dy]=vertical.matches?[3,-3,52.1,52.3]:[7,2,57.15,57.5]
  const x=Math.floor(((e.clientX-rect.left)*grid.width/rect.width-ox)/dx)
  const y=Math.floor(((e.clientY-rect.top)*grid.height/rect.height-oy)/dy)
  const key=x+':'+y
  if(key===lastCell)return
  lastCell=key
  foley('hover',.48)
  const now=performance.now()
  trail.set(key,{x:ox+x*dx,y:oy+y*dy,size:Math.round(dx),start:now})
  if(!frame)frame=requestAnimationFrame(draw)
}
function draw(now){
  ctx.clearRect(0,0,grid.width,grid.height)
  for(const [key,p] of trail){
    const a=clamp(1-(now-p.start)/700)
    if(!a){trail.delete(key);continue}
    ctx.fillStyle='rgba(12,136,255,'+a*a*.27+')'
    ctx.fillRect(p.x,p.y,p.size,p.size)
  }
  frame=trail.size?requestAnimationFrame(draw):0
}
// Take one square from the hero at its resting zoom. Keep that pitch in
// document space so the content grid stays still as the hero zooms away.
const pageGrid={unit:0,x:0,y:0}
const ground=make(document.body,'div')
ground.className='page-trail'
ground.setAttribute('aria-hidden','true')
const surfaces=Array.from(document.querySelectorAll('.portrait,.projects article,.upcoming'))
function alignPage(){
  const portrait=vertical.matches
  const factor=parseFloat(getComputedStyle(field).width)/grid.width*(reduced.matches?1:1.055)
  const unit=(portrait?52.1:57.15)*factor
  const x=document.documentElement.clientWidth/2+((portrait?3:7)-grid.width/2)*factor
  const y=$('#home').offsetHeight/2+((portrait?-3:2)-grid.height/2)*factor
  Object.assign(pageGrid,{unit,x,y})
  ground.replaceChildren()
  menuTrail.replaceChildren()
  previousCell=null
  const games=$('#games')
  const single=matchMedia('(max-width:760px)').matches
  const available=games.clientWidth
  // Center on a grid line in portrait and a cell center in landscape.
  const parity=portrait?0:1
  const maxWidth=document.documentElement.clientWidth-24
  let total=2*Math.round((available/unit-parity)/2)+parity
  if(total*unit>maxWidth)total-=2
  total=Math.max(5,total)
  const gap=single?0:total%2?1:2
  const across=single?total:(total-gap)/2
  const down=Math.max(5,Math.round(across*5/8))
  const style=document.documentElement.style
  style.setProperty('--cell',unit+'px')
  style.setProperty('--poster-gap',gap*unit+'px')
  style.setProperty('--art-width',total*unit+'px')
  style.setProperty('--art-height',down*unit+'px')
  style.setProperty('--strip-height',Math.max(2,Math.round(104/unit))*unit+'px')
  // Shift only the media and captions, never the heading or scroll anchors.
  const snap=(value,origin)=>origin+Math.round((value-origin)/unit)*unit-value
  for(const item of surfaces)item.style.translate='none'
  const shifts=surfaces.map(item=>{
    const rect=item.getBoundingClientRect()
    return snap(rect.left,x)+'px '+snap(rect.top+scrollY,y)+'px'
  })
  surfaces.forEach((item,i)=>item.style.translate=shifts[i])
}

const menuTrail=make(menu,'div')
menuTrail.className='page-trail'
menuTrail.setAttribute('aria-hidden','true')
menu.insertBefore(menuTrail,$('.links'))
let previousCell
function coverAt(px,py){
  for(const el of artwork){
    const rect=el.getBoundingClientRect()
    const dx=px-rect.left,dy=py-rect.top
    if(dx<0||dy<0||dx>=rect.width||dy>=rect.height)continue
    if(!el.coverCells)return {opacity:0}
    const row=Math.floor(dy/pageGrid.unit),col=Math.floor(dx/pageGrid.unit)
    return el.coverCells[row]?.[col]
  }
}
const artwork=document.querySelectorAll('.portrait,.reveal,.upcoming,h3 img')
document.addEventListener('pointermove',event=>{
  if(event.pointerType==='touch'||reduced.matches||dialog.open)return
  const {unit,x,y}=pageGrid
  const inMenu=!menu.inert
  const py=inMenu?event.clientY:event.pageY
  const col=Math.floor((event.clientX-x)/unit),row=Math.floor((py-y)/unit)
  const left=x+col*unit,top=y+row*unit
  const onHero=!inMenu && py<$('#home').offsetHeight
  const key=(inMenu?'menu:':'page:')+col+':'+row
  let coverCell
  if(key===previousCell)return
  if(inMenu){
    const rect=display.getBoundingClientRect()
    const mx=Math.floor((event.clientX-rect.left)/unit),my=Math.floor((py-rect.top)/unit)
    if(mx>=0 && mx<side && my>=0 && my<side && pixels[my*side+mx].to)return
  }else if(onHero){
    if(scrollY<=0)return
  }else{
    coverCell=coverAt(left+unit/2,top+unit/2-scrollY)
    if(event.target.closest("h3 img") || coverCell?.opacity===0){
      previousCell=null
      return
    }
  }
  previousCell=key
  const tile=make(inMenu?menuTrail:ground)
  tile.style.left=left+'px'
  tile.style.top=top+'px'
  if(onHero)tile.className='crossing'
  if(coverCell){
    coverCell.trails.add(tile)
    tile.style.setProperty('--cover',coverCell.opacity)
  }
  tile.animate([{opacity:0},{opacity:1,offset:.08},{opacity:0}],{duration:760,easing:'ease-out'}).onfinish=()=>{
    coverCell?.trails.delete(tile)
    tile.remove()
  }
  foley('hover',.405)
})

// One cell per square in the artwork. Every start after the center has
// an earlier edge-neighbor. Nulls remain cut out at the end of the reveal.
const portraitStarts=[
  [.74, .51, .38, null, null],
  [.55, .28, .09, .34, .63],
  [.43, .16,   0, .22, .47],
  [null,.39, .13, .29, .57],
  [null,.66, .32, .53, null]
]
// Grow from the middle. Each cell starts after one of its edge neighbors.
// Fixed per-cell timing keeps the same silhouette on the way back up.
function gameWave(cols,rows,seed,corners){
  const starts=Array.from({length:rows},()=>Array(cols).fill(Infinity))
  const cx=Math.floor(cols/2),cy=Math.floor(rows/2)
  starts[cy][cx]=0
  let latest=0
  for(let distance=1;distance<cols+rows;distance++){
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      if(Math.abs(x-cx)+Math.abs(y-cy)!==distance)continue
      const edge=starts[y][x-Math.sign(x-cx)]
      const vertical=starts[y-Math.sign(y-cy)][x]
      const noise=Math.sin(x*71.37+y*39.17+seed)*458.33
      const delay=Math.min(edge,vertical)+.32+1.6*(noise-Math.floor(noise))
      starts[y][x]=delay
      latest=Math.max(latest,delay)
    }
  }
  // Each corner lists the number of missing squares in successive rows.
  corners.forEach((cut,index)=>cut.forEach((n,row)=>{
    const y=index<2?row:rows-row-1
    for(let i=0;i<n;i++)starts[y][index%2?cols-i-1:i]=null
  }))
  return starts.map(row=>row.map(v=>v===null?null:v*.74/latest))
}

function pixelReveal(element,seed,corners=[]){
  const cover=make(element,'canvas')
  cover.className='pixel-cover'
  cover.setAttribute('aria-hidden','true')
  const brush=cover.getContext('2d')
  const ink=getComputedStyle(document.documentElement).getPropertyValue('--ink')
  const upcoming=element.matches(".upcoming")
  let previousProgress,pattern
  return ()=>{
    const {top,width,height}=element.getBoundingClientRect()
    if(!width || !height)return
    const unit=pageGrid.unit
    const cols=Math.round(width/unit), rows=Math.max(1,Math.round(height/unit))
    const pixels=Math.ceil(unit*Math.min(2,devicePixelRatio))
    if(cover.width!==pixels*cols || cover.height!==pixels*rows){
      cover.width=pixels*cols
      cover.height=pixels*rows
      brush.fillStyle=ink
      pattern=seed?gameWave(cols,rows,seed,corners):portraitStarts
      if(upcoming)pattern[0][0]=pattern[rows-1][cols-1]=null
      element.coverCells=pattern.map(row=>row.map(()=>({opacity:1,trails:new Set()})))
      previousProgress=undefined
    }
    const distance=upcoming?Math.min(190,innerHeight*.38):Math.min(height*.93,innerHeight*.66)
    const progress=reduced.matches?1:clamp((innerHeight-top-height*.16)/distance)
    if(previousProgress===progress)return
    if(!reduced.matches && previousProgress!==undefined && Math.floor(previousProgress*13)!==Math.floor(progress*13))foley(progress>previousProgress?'forward':'back',.84)
    let count=0
    brush.clearRect(0,0,cover.width,cover.height)
    pattern.forEach((row,y)=>row.forEach((start,x)=>{
      const t=start===null?0:clamp((progress-start)/.26)
      if(start!==null && crossedTile((previousProgress-start)/.26,t))count++
      // Fade existing trails with the dark mask, even under a stationary cursor.
      const cell=element.coverCells[y][x]
      cell.opacity=brush.globalAlpha=1-t*t*(3-2*t)
      for(const tile of cell.trails)tile.style.setProperty('--cover',cell.opacity)
      brush.fillRect(x*pixels,y*pixels,pixels,pixels)
    }))
    tileFluffs(count)
    previousProgress=progress
    if(element.matches('.reveal')){
      element.parentNode.style.setProperty('--caption',clamp((progress-.48)/.42))
    }
  }
}
const reveals=[
  pixelReveal($('.portrait')),
  pixelReveal($('#boom').parentNode,17,[[2,1],[2,1],[],[2,1]]),
  pixelReveal($('#roof').parentNode,42,[[],[2,1],[2,1],[2,1]]),
  pixelReveal($('.upcoming'),63)
]
let lastWipeStep
function scrollScene(){
  for(const reveal of reveals)reveal()
  syncSection()
  const p=clamp(scrollY/$('#home').offsetHeight)
  const t=clamp((innerHeight*.92-title.getBoundingClientRect().top)/(innerHeight*.65))
  const motion=!reduced.matches
  const step=Math.floor(Math.min(p,.55)*30)
  if(motion && step!==lastWipeStep && lastWipeStep!==undefined)foley(step>lastWipeStep?'forward':'back',.75)
  lastWipeStep=step
  $('header').classList.toggle('scrolled',p>.64)
  field.style.transform=motion?'translateY('+p*24+'%) scale('+(1+p*.14)+')':''
  identity.style.transform=motion?'translateY('+p*25+'vh) scale('+(1-p*.26)+')':''
  identity.style.opacity=motion?clamp(1-p*2.15):1
  identity.style.filter=motion&&p?'blur('+p*p*28+'px)':''
  let count=0
  for(const {tile,start,duration} of steps){
    const u=motion?clamp((p-start)/duration):0
    const alpha=u*u*(3-2*u)
    if(crossedTile(tile.alpha,alpha))count++
    if(tile.alpha!==alpha){tile.style.opacity=alpha;tile.alpha=alpha}
  }
  tileFluffs(count)
  wipe.style.setProperty('--seam',motion?clamp(p*32):0)
  Array.from(title.children).forEach((word,i)=>{
    word.style.opacity=motion?.2+.8*clamp(t*1.15*words.length-i):1
  })
}
addEventListener('scroll',scrollScene,{passive:true})
// Mobile browser chrome changes the viewport height while scrolling.
// The artwork uses svh, so only rebuild its grid when the layout changes.
let layoutWidth,layoutHeight
function resizeViewport(){
  const width=document.documentElement.clientWidth,height=$('#home').offsetHeight
  if(width===layoutWidth && height===layoutHeight && matchMedia('(pointer:coarse)').matches){
    if(!menu.inert)resizeTiles()
    else scrollScene()
    return
  }
  layoutWidth=width
  layoutHeight=height
  resizeTiles()
}
addEventListener('resize',resizeViewport)
reduced.onchange=resizeTiles
document.fonts.ready.then(resizeViewport)
window.addEventListener("load",resizeTiles)

// Fixed cells crossfade between silhouettes, starting at their base.
const display=make($('.links'),'canvas')
display.width=display.height=480
display.setAttribute('aria-hidden','true')
const screenCtx=display.getContext('2d')
const icons=[
 ['001111110','011111110','110000000','111111100','001111110','000000011','000000011','011111110','011111100'],
 ['000000000','000010000','001010100','101010101','111111111','101010101','001010100','000010000','000000000'],
 ['000000000','001111100','011111110','110111101','100010111','110111011','111101111','110000011','000000000'],
 ['000000000','111111111','110000011','101000101','100101001','100010001','100000001','111111111','000000000']
]
const smallIcons=[
 ['01110','10000','01110','00001','01110'],
 ['00100','10101','11111','10101','00100'],
 ['00000','01110','10101','11111','10001'],
 ['00000','11111','10101','10001','11111']
]
let pixels=[],pixelEnd,animation,side
function alignMenu(){
  const {unit,x,y}=pageGrid
  const stacked=matchMedia('(max-width:760px) and (orientation:portrait)').matches
  side=!stacked && unit*9<Math.min(innerWidth*.46,innerHeight*.79)?9:5
  const width=unit*side
  display.width=display.height=side*48
  display.style.width=width+'px'
  display.style.translate='none'
  const rect=display.getBoundingClientRect()
  const snap=(value,origin)=>origin+Math.round((value-origin)/unit)*unit-value
  display.style.translate=snap(rect.left,x)+'px '+snap(rect.top,y)+'px'
  pixels=Array.from({length:side*side},(_,i)=>{
    const x=i%side,y=Math.floor(i/side)
    return {x,y,value:0,delay:starts[x][Math.floor((side-1-y)*(rows-1)/(side-1))]*.65}
  })
  pixelEnd=Math.max(...pixels.map(p=>p.delay))+.31
  if(!menu.inert)preview(current)
}
resizeTiles()
function preview(index,opening=false){
  cancelAnimationFrame(animation)
  const start=performance.now()+(opening?260:0)
  for(const p of pixels){
    p.from=opening?0:p.value
    p.to=Number((side===9?icons:smallIcons)[index][p.y][p.x])
  }
  function paint(now){
    const t=reduced.matches?1:clamp((now-start)/580)
    let count=0,leaving=0
    screenCtx.clearRect(0,0,display.width,display.height)
    for(const p of pixels){
      const u=clamp((t*pixelEnd-p.delay)/.31)
      const value=p.from+(p.to-p.from)*u*u*(3-2*u)
      if(p.value<.25 && value>=.25)count++
      if(p.value>.75 && value<=.75 && t>0)leaving++
      p.value=value
      const x=p.x*48,y=p.y*48
      screenCtx.fillStyle='#78dbff'
      screenCtx.globalAlpha=.22
      screenCtx.fillRect(x-1,y-1,2,2)
      if(!p.value)continue
      screenCtx.globalAlpha=p.value*(.72+.28*p.x/(side-1))
      screenCtx.fillRect(x,y,48,48)
    }
    if(!menu.inert){
      tileFluffs(count+leaving)
    }
    if(t<1)animation=requestAnimationFrame(paint)
  }
  paint(performance.now())
}
links.forEach((a,i)=>{
  a.onfocus=a.onpointerenter=()=>preview(i)
  a.onblur=a.onpointerleave=()=>preview(current)
})

// Follow the stroke from the upper-right tip to the lower-left tip.
// The original vector stays in place between hover animations.
const home=$('.home'), shards=make(home,'span')
shards.className='shards'
shards.hidden=true
shards.setAttribute('aria-hidden','true')
const {icon,animateMark,mark}=home.mark||{mark:{cells:[]}}
const pieces=mark.cells.map(([x,y])=>{
  const piece=make(shards)
  piece.style.left=(x+mark.left)*100/icon.width+'%'
  piece.style.top=(y+mark.top)*100/icon.width+'%'
  piece.style.width=mark.size*100/icon.width+'%'
  return piece
})
async function flip(){
  if(!icon || !shards.hidden || icon.isConnected || reduced.matches)return
  await animateMark(900,440,280)
  foley('flip',.59)
  shards.hidden=false
  icon.remove()
  const lift=shards.animate([
    {transform:'translateY(0)'},{transform:'translateY(-5px)',offset:.32},
    {transform:'translateY(1px)',offset:.88},{transform:'translateY(0)'}
  ],{duration:880,easing:'ease-in-out'})
  const flips=pieces.map((piece,i)=>piece.animate([
    {transform:'perspective(45px) rotateY(0)',opacity:1},
    {transform:'perspective(45px) translateY(-2px) rotateY(90deg)',opacity:0,offset:.21},
    {transform:'perspective(45px) rotateY(-90deg)',opacity:0,offset:.76},
    {transform:'perspective(45px) rotateY(0)',opacity:1}
  ],{duration:490,delay:i*36,easing:'ease-in-out'}).finished)
  await Promise.all([lift.finished,...flips])
  shards.hidden=true
  await animateMark(440,900,460)
  icon.remove()
}
home.onpointerenter=flip
home.onfocus=()=>{if(home.matches(':focus-visible'))flip()}

// Unfold the note one row at a time, alternating direction at each edge.
document.querySelectorAll('.note-link').forEach(link=>{
  const note=document.getElementById(link.getAttribute('aria-describedby'))
  let noteFrame
  function showNote(){
    if(note.classList.contains('show'))return
    note.classList.add('show')
    foley('note',.48)
    const cols=Math.ceil(note.offsetWidth/20),rows=Math.ceil(note.offsetHeight/20)
    const start=performance.now()
    let previousCells=0
    function reveal(now){
      const t=clamp((now-start)/300)
      const cells=Math.floor(t*cols*rows)
      tileFluffs(cells-previousCells)
      previousCells=cells
      if(reduced.matches || t===1){
        note.style.removeProperty('--cut')
        return
      }
      // A single outline covers all completed rows and the current partial row.
      const row=Math.floor(cells/cols)
      const width=(cells%cols)*100/cols
      const x=(row%2?100-width:width)+'%'
      const edge=row%2?'100%':'0%', far=row%2?'0%':'100%'
      const y=row*20+'px',bottom=(row+1)*20+'px'
      note.style.setProperty('--cut',`polygon(${edge} 0,${far} 0,${far} ${y},${x} ${y},${x} ${bottom},${edge} ${bottom})`)
      noteFrame=requestAnimationFrame(reveal)
    }
    reveal(start)
  }
  function placeNote(x,y){
    const left=Math.max(12,Math.min(x-18,innerWidth-note.offsetWidth-12))
    const top=y+22+note.offsetHeight>innerHeight-12?y-note.offsetHeight-22:y+22
    note.style.transform='translate('+left+'px,'+Math.max(12,top)+'px)'
  }
  function hideNote(){
    cancelAnimationFrame(noteFrame)
    note.classList.remove('show')
    note.style.removeProperty('--cut')
  }
  link.addEventListener('pointerenter',e=>{
    if(e.pointerType==='touch')return
    placeNote(e.clientX,e.clientY)
    showNote()
  })
  link.addEventListener('pointermove',e=>placeNote(e.clientX,e.clientY))
  link.addEventListener('pointerleave',hideNote)
  link.addEventListener('focus',()=>{
    if(!link.matches(':focus-visible'))return
    const rect=link.getBoundingClientRect()
    placeNote(rect.left+18,rect.bottom)
    showNote()
  })
  link.addEventListener('blur',hideNote)
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hideNote()})
  addEventListener('scroll',hideNote,{passive:true})
})

// Keep the same light budget, with five solos and three growing shapes.
const ambient=make(field,'div')
ambient.className='ambient'
ambient.setAttribute('aria-hidden','true')
const lights=Array.from({length:14},()=>make(ambient))
let heroVisible=false
const groups=[lights.slice(0,2),lights.slice(2,5),lights.slice(5,9),...lights.slice(9).map(light=>[light])]
function pulse(group,delay=0){
  const [ox,oy,dx,dy]=vertical.matches?[3,-3,52.1,52.3]:[7,2,57.15,57.5]
  const cols=Math.floor(grid.width/dx),rows=Math.floor(grid.height/dy)
  const directions=[[1,0],[-1,0],[0,1],[0,-1]]
  const pick=list=>list[Math.floor(Math.random()*list.length)]
  // Leave one cell between groups so separate pulses never merge.
  const available=(x,y)=>x>=0 && x<cols && y>=0 && y<rows &&
    (Math.abs((x+.5)/cols-.5)>=.31 || Math.abs((y+.5)/rows-.5)>=.17) &&
    !lights.some(other=>other.cell && !group.includes(other) &&
      Math.abs(other.cell.x-x)+Math.abs(other.cell.y-y)<=1)
  const seeds=[]
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    if(available(x,y))seeds.push({x,y})
  }
  const cells=[pick(seeds)]
  while(cells.length<group.length){
    const edges=[]
    for(const cell of cells)for(const [dx,dy] of directions){
      const x=cell.x+dx,y=cell.y+dy
      if(available(x,y) && !cells.some(c=>c.x===x && c.y===y))edges.push({x,y})
    }
    if(!edges.length)return pulse(group,delay)
    cells.push(pick(edges))
  }
  const peak=.09+Math.random()*.15
  const duration=4200+Math.random()*3700,stagger=170+Math.random()*140
  group.forEach((light,i)=>{
    const {x,y}=light.cell=cells[i]
    Object.assign(light.style,{
      left:(ox+x*dx)/grid.width*100+'%',top:(oy+y*dy)/grid.height*100+'%',
      width:dx/grid.width*100+'%',height:dy/grid.height*100+'%'
    })
    const glow=light.animate([{opacity:0},{opacity:peak,offset:.46},{opacity:0}],
      {duration,delay:delay+i*stagger,easing:'ease-in-out'})
    light.glow=glow
    if(i===group.length-1)glow.onfinish=()=>{
      if(light.glow===glow)pulse(group,350+Math.random()*1700)
    }
    if(ambient.classList.contains('paused'))glow.pause()
  })
}
function syncLights(){
  const active=heroVisible && !document.hidden && !reduced.matches
  ambient.classList.toggle('paused',!active)
  groups.forEach((group,i)=>{
    if(active && !group[0].glow)return pulse(group,i*370)
    for(const light of group){
      if(!active)light.glow?.pause()
      else if(light.glow.playState==='paused')light.glow.play()
    }
  })
}
vertical.addEventListener('change',()=>{
  lights.forEach(light=>{light.glow?.cancel();light.glow=null;light.cell=null})
  syncLights()
})
reduced.addEventListener('change',syncLights)
document.addEventListener('visibilitychange',syncLights)
new IntersectionObserver(([entry])=>{
  heroVisible=entry.isIntersecting
  syncLights()
}).observe($('#home'))
