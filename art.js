// Two low-resolution, procedural posters. Each is drawn at 256 x 160.
function randomSource(seed) {
  return () => (seed = seed*16807%2147483647)/2147483647
}
function poster(id,paint){
  const canvas=document.getElementById(id)
  const ctx=canvas.getContext('2d')
  const rect=(x,y,w,h,color)=>{
    ctx.fillStyle=color
    ctx.fillRect(Math.floor(x),Math.floor(y),w,h)
  }
  let visible=false,last=0,hovered=false,energy=0,time=0,wind=0
  function insideArt(e){
    const cells=canvas.parentElement.coverCells
    if(!cells)return true
    const row=Math.floor(e.offsetY*cells.length/canvas.clientHeight)
    const col=Math.floor(e.offsetX*cells[0].length/canvas.clientWidth)
    return cells[row]?.[col]?.opacity===0
  }
  canvas.addEventListener('pointermove',e=>{hovered=e.pointerType!=='touch' && insideArt(e)})
  canvas.addEventListener('pointerleave',()=>{hovered=false})
  let lastTap=-1
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerType==='touch' && insideArt(e))lastTap=performance.now()+1400
  })
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  function loop(now){
    if(!visible)return
    if(now-last>(hovered||energy>.01?32:65)){
      // Integrate speed so a hover never jumps to a different animation frame.
      const dt=Math.min(.09,(now-last)/1000)
      energy+=(Number(hovered || now<lastTap)-energy)*(1-Math.exp(-dt*5))
      time+=dt
      wind+=dt*energy
      paint(rect,time,energy,wind)
      last=now
    }
    if(!motion.matches)requestAnimationFrame(loop)
  }
  paint(rect,0,0,0)
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    if(visible&&!motion.matches)requestAnimationFrame(loop)
  }).observe(canvas)
  motion.addEventListener('change',()=>{if(!motion.matches&&visible)requestAnimationFrame(loop)})
}
poster('boom',(box,t,energy,wind)=>{
  const rand=randomSource(678)
  box(0,0,256,160,'#100428')
  const palette=['#30063a','#761247','#ec2140','#ff5826','#ffab26','#ffeb81','#fffce4']
  for(let i=0;i<420;i++){
    const angle=rand()*Math.PI*2
    const radius=((rand()+(t+wind*1.35)*.12)%1)**1.7*158
    const speed=rand()
    const size=Math.ceil((1-radius/180)*speed*(10+energy*3))
    const color=palette[Math.max(0,Math.min(6,Math.floor(6.7-radius/(17+energy*5)-rand()*3+energy*.55)))]
    for(let n=0;n<1+speed*radius*(.3+energy*.18);n+=2){
      const r=radius-n
      box(125+Math.cos(angle)*r,77+Math.sin(angle)*r*.82,size,size,color)
    }
  }
  for(let i=0;i<40;i++){
    const x=rand()*256,y=rand()*160
    const s=1+Math.floor(rand()*4)
    if(Math.hypot(x-128,y-80)>46)box(x,y,s,s,'#ffb448')
  }
  for(const sign of [-1,1]){
    for(let i=0;i<10;i++)box(127+sign*(25+i*2),80-i,2,3,'#fff')
    box(127,80+sign*27,2,12,'white')
  }
})
poster('roof',(box,t,energy,wind)=>{
  const rand=randomSource(341), colors=['#111465','#1e2091','#3836c7','#6552ee','#9863ef','#d480dd','#ff9eae','#ffbf9b']
  colors.forEach((c,i)=>box(0,i*16,256,32,c))
  for(let i=0;i<60;i++)box(rand()*256,rand()*62,1,1,'#ffffffaa')
  for(let y=-22;y<=22;y++){
    const w=Math.round(Math.sqrt(484-y*y))
    box(181-w,66+y,w*2,1,'#ffe7c0')
  }
  for(let i=0;i<36;i++)box((rand()*325+t*2+wind*12)%325-60,32+rand()*55,10+Math.floor(rand()*55),1+Math.floor(rand()*3),'#ffb2dc66')
  const lights=randomSource(982)
  for(let l=0;l<3;l++){
    const shade=['#6143b5','#302381','#150e50'][l]
    for(let x=-3;x<256;){
      const w=6+Math.floor(rand()*19),y=75+l*22+Math.floor(rand()*40)
      box(x,y,w,100,shade);box(x+4,y-5,3,5,shade)
      if(rand()>.67)box(x+5,y-17,1,18,shade)
      for(let j=x+3;j<x+w-2;j+=4)for(let k=y+4;k<160;k+=6){
        if(rand()>.66)box(j,k,2,3,rand()>.6?'#ffbf95':'#9996ff77')
        else if(lights()<energy*.12)box(j,k,2,3,'#ffda88')
      }
      x+=w+1
    }
  }
  const dark='#08072b'
  box(0,108,97,52,dark);box(0,106,99,3,dark);box(0,105,99,1,'#ffc4df')
  box(0,87,41,20,dark);box(12,55,2,33,dark);box(5,59,17,1,dark);box(8,63,12,1,dark)
  box(207,121,49,39,dark);box(205,119,51,3,dark)
  box(80,90,6,6,dark);box(79,96,7,6,dark);box(79,101,2,5,dark);box(84,101,2,5,dark)
  for(let j=0;j<14;j++)box(81-j,96+Math.sin(t*4-j*.4)*1.3,1,2,'#ff344d')
})
