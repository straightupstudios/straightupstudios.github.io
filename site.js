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
function tiles(layer,cols,rows,delay) {
  layer.style.gridTemplateColumns = 'repeat('+cols+',1fr)'
  layer.setAttribute('aria-hidden','true')
  for(let i=0;i<cols*rows;i++){
    const tile = make(layer)
    tile.style.setProperty('--delay',delay(i%cols,Math.floor(i/cols))+'s')
  }
}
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
let steps=[], curtain=[], curtainEnd, menuProgress=0, menuFrame
function fitTiles(layer,fromTop){
  const w=layer.clientWidth,h=layer.clientHeight
  const size=Math.max(1,Math.round(Math.max(w/cols,h/rows)))
  const nx=Math.ceil(w/size),ny=Math.ceil(h/size)
  layer.style.gridTemplateColumns='repeat('+nx+','+size+'px)'
  layer.style.gridAutoRows=size+'px'
  layer.style.alignContent=fromTop?'start':'end'
  layer.style.justifyContent=fromTop?'end':'start'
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
  steps=fitTiles(wipe,false)
  curtain=fitTiles($('#menu .tiles'),true)
  curtainEnd=Math.max(...curtain.map(e=>e.start))+.24
  paintCurtain()
  scrollScene()
}
function paintCurtain(){
  for(const entry of curtain){
    const u=clamp((menuProgress*curtainEnd-entry.start)/.24)
    if(u!==entry.u)entry.tile.style.opacity=u*u*(3-2*u)
    entry.u=u
  }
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
for(const el of document.querySelectorAll('.reveal')){
  const layer = make(el,'div')
  layer.className='tiles'
  tiles(layer,13,9,(x,y)=>(x+y+Math.random()*6)*.022)
  layer.style.gridAutoRows='calc(160% / 13)'
  layer.style.alignContent='start'
  el.classList.add('ready')
  const observer = new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){
      el.classList.add('visible')
      observer.disconnect()
    }
  },{threshold:.12})
  observer.observe(el)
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
let current=0
function syncSection(){
  const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-2
  current=bottom?links.length-1:Math.max(0,links.findLastIndex(a=>$(a.hash).getBoundingClientRect().top<=innerHeight*.38))
  links.forEach((a,i)=>{
    if(i===current)a.setAttribute('aria-current','location')
    else a.removeAttribute('aria-current')
  })
}
function setMenu(open){
  if(open===!menu.inert)return
  syncSection()
  moveCurtain(open)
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

const track=new Audio('assets/twelve.m4a')
track.preload='none'
track.loop=true
for(const h of [7,15,22,11,17,6]){
  const bar=make($('#sound i'),'b')
  bar.style.setProperty('--h',h+'px')
  bar.style.setProperty('--d',-h*.13+'s')
}
function updateSound(){
  const playing=!track.paused && !track.error
  sound.setAttribute('aria-pressed',playing)
  sound.lastChild.textContent=playing?'Sound on':'Sound off'
}
track.onplay=track.onpause=track.onerror=updateSound
sound.onclick=async()=>{
  if(!track.paused){track.pause();return}
  try{await track.play()}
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
  if(reduced.matches||e.pointerType==='touch')return
  const rect=grid.getBoundingClientRect()
  const [ox,oy,dx,dy]=vertical.matches?[3,-3,52.1,52.3]:[7,2,57.15,57.5]
  const x=Math.floor(((e.clientX-rect.left)*grid.width/rect.width-ox)/dx)
  const y=Math.floor(((e.clientY-rect.top)*grid.height/rect.height-oy)/dy)
  const key=x+':'+y
  if(key===lastCell)return
  lastCell=key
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
// One cell per square in the artwork. Every start after the center has
// an earlier edge-neighbor. Nulls remain cut out at the end of the reveal.
const portrait=$('.portrait')
const cover=make(portrait,'canvas')
cover.setAttribute('aria-hidden','true')
const brush=cover.getContext('2d')
const portraitStarts=[
  [.74, .51, .38, null, null],
  [.55, .28, .09, .34, .63],
  [.43, .16,   0, .22, .47],
  [null,.39, .13, .29, .57],
  [null,.66, .32, .53, null]
]
let previousProgress
function drawPortrait(){
  const {top,height}=portrait.getBoundingClientRect()
  const progress=reduced.matches?1:clamp((innerHeight-top-height*.16)/Math.min(height*.93,innerHeight*.66))
  const count=portraitStarts.length
  const unit=Math.ceil(height*Math.min(2,devicePixelRatio)/count)
  if(cover.width!==unit*count){
    cover.width=cover.height=unit*count
    brush.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--ink')
    previousProgress=undefined
  }
  if(previousProgress===progress)return
  previousProgress=progress
  brush.clearRect(0,0,cover.width,cover.height)
  portraitStarts.forEach((row,y)=>row.forEach((start,x)=>{
    const t=start===null?0:clamp((progress-start)/.26)
    brush.globalAlpha=1-t*t*(3-2*t)
    brush.fillRect(x*unit,y*unit,unit,unit)
  }))
}
function scrollScene(){
  drawPortrait()
  syncSection()
  const p=clamp(scrollY/$('#home').offsetHeight)
  const t=clamp((innerHeight*.92-title.getBoundingClientRect().top)/(innerHeight*.65))
  const motion=!reduced.matches
  $('header').classList.toggle('scrolled',p>.64)
  field.style.transform=motion?'translateY('+p*24+'%) scale('+(1+p*.14)+')':''
  identity.style.transform=motion?'translateY('+p*25+'vh) scale('+(1-p*.26)+')':''
  identity.style.opacity=motion?clamp(1-p*2.15):1
  identity.style.filter=motion&&p?'blur('+p*p*28+'px)':''
  for(const {tile,start,duration} of steps){
    const u=motion?clamp((p-start)/duration):0
    const alpha=u*u*(3-2*u)
    if(tile.alpha!==alpha){tile.style.opacity=alpha;tile.alpha=alpha}
  }
  wipe.style.setProperty('--seam',motion?clamp(p*32):0)
  $('.controls').inert=motion && p>.13
  Array.from(title.children).forEach((word,i)=>{
    word.style.opacity=motion?.2+.8*clamp(t*1.15*words.length-i):1
  })
}
addEventListener('scroll',scrollScene,{passive:true})
addEventListener('resize',resizeTiles)
reduced.onchange=scrollScene
resizeTiles()

// Fixed cells crossfade between silhouettes, starting at their base.
const display=make($('.links'),'canvas')
display.width=display.height=480
display.setAttribute('aria-hidden','true')
const screenCtx=display.getContext('2d')
const icons=[
 // Approved S sampled at 18 × 18.
 ["000111111111111000","000111111111111000","000111111111111000","001111111111111000","111100000000000000","111100000000000000","111100000000000000","001111111111111000","000111111111111000","000111111111111000","000111111111111100","000000000000001111","000000000000001111","000000000000001111","000111111111111100","000111111111111000","000111111111111000","000111111111111000"],
 ['000000000','000010000','001010100','101010101','111111111','101010101','001010100','000010000','000000000'],
 ['000000000','001111100','011111110','110111101','100010111','110111011','111101111','110000011','000000000'],
 ['000000000','111111111','110000011','101000101','100101001','100010001','100000001','111111111','000000000']
]
const pixels=Array.from({length:18*18},(_,i)=>{
  const x=i%18,y=Math.floor(i/18)
  return {x,y,value:0,delay:starts[x][Math.floor((17-y)*(rows-1)/17)]*.65}
})
const pixelEnd=Math.max(...pixels.map(p=>p.delay))+.31
let animation
function preview(index,opening=false){
  cancelAnimationFrame(animation)
  const start=performance.now()+(opening?260:0)
  for(const p of pixels){
    p.from=opening?0:p.value
    const step=18/icons[index].length
    p.to=Number(icons[index][Math.floor(p.y/step)][Math.floor(p.x/step)])
  }
  function paint(now){
    const t=reduced.matches?1:clamp((now-start)/580)
    screenCtx.clearRect(0,0,480,480)
    for(const p of pixels){
      const u=clamp((t*pixelEnd-p.delay)/.31)
      p.value=p.from+(p.to-p.from)*u*u*(3-2*u)
      const x=24+p.x*24,y=24+p.y*24
      screenCtx.fillStyle='#78dbff'
      screenCtx.globalAlpha=.22
      screenCtx.fillRect(x-1,y-1,2,2)
      if(!p.value)continue
      screenCtx.globalAlpha=p.value*(.72+.28*p.x/17)
      screenCtx.fillRect(x,y,24,24)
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
const {icon,animateMark,mark}=home.mark
const pieces=mark.cells.map(([x,y])=>{
  const piece=make(shards)
  piece.style.left=(x+mark.left)*100/icon.width+'%'
  piece.style.top=(y+mark.top)*100/icon.width+'%'
  piece.style.width=mark.size*100/icon.width+'%'
  return piece
})
async function flip(){
  if(!shards.hidden || icon.isConnected || reduced.matches)return
  await animateMark(900,440,280)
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
const globalLink=$('#global-link'), note=$('#global-tip')
let noteFrame
function showNote(){
  if(note.classList.contains('show'))return
  note.classList.add('show')
  const cols=Math.ceil(note.offsetWidth/20),rows=Math.ceil(note.offsetHeight/20)
  const start=performance.now()
  function reveal(now){
    const t=clamp((now-start)/300)
    if(reduced.matches || t===1){
      note.style.removeProperty('--cut')
      return
    }
    // A single outline covers all completed rows and the current partial row.
    const cells=Math.floor(t*cols*rows)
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
globalLink.addEventListener('pointerenter',e=>{
  if(e.pointerType==='touch')return
  placeNote(e.clientX,e.clientY)
  showNote()
})
globalLink.addEventListener('pointermove',e=>placeNote(e.clientX,e.clientY))
globalLink.addEventListener('pointerleave',hideNote)
globalLink.addEventListener('focus',()=>{
  if(!globalLink.matches(':focus-visible'))return
  const rect=globalLink.getBoundingClientRect()
  placeNote(rect.left+18,rect.bottom)
  showNote()
})
globalLink.addEventListener('blur',hideNote)
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideNote()})
addEventListener('scroll',hideNote,{passive:true})
