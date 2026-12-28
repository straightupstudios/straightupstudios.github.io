// Solid squares trace each stroke. Then move a single hard boundary from
// that shape to the approved outline, without blending two images.
;(function introduce(){
  const root=document.documentElement
  const svg=document.querySelector('.identity h1 svg')
  const slogan=document.querySelector('.identity p')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const canvas=document.createElement('canvas')
  canvas.setAttribute('aria-hidden','true')
  function finish(){
    canvas.remove()
    root.classList.remove('entering')
  }


  // Stroke widths in SVG units. Each pair is a column and row, in drawing order.
  const strokes={
    S:[21.635,'30 20 10 01 12 22 32 43 34 24 14'],
    T:[21,'00 10 20 30 1.51 1.52 1.53 1.54'],
    R:[22,'04 03 02 01 00 10 20 31 22 12 23 34'],
    A:[22,'04 03 02 01 10 20 31 32 33 34 12 22'],
    I:[22,'00 01 02 03 04'],
    G:[21,'30 20 10 01 02 03 14 24 33 32 22'],
    H:[22,'00 01 02 03 04 12 22 32 31 30 33 34'],
    U:[22,'00 01 02 03 14 24 33 32 31 30'],
    P:[22,'04 03 02 01 00 10 20 31 22 12'],
    D:[22,'04 03 02 01 00 10 20 31 32 33 24 14'],
    O:[22,'10 20 31 32 33 24 14 03 02 01']
  }

  // Distance to the nearest opposite pixel, using horizontal and diagonal
  // passes. Only pixels that change sides need an animation time.
  function distances(mask,w){
    const d=new Float32Array(mask.length).fill(1e4)
    for(const dir of [1,-1]){
      for(let i=dir===1?w+1:d.length-w-2;i>=w+1 && i<d.length-w-1;i+=dir){
        const a=i-dir,b=i-dir*w
        if(mask[i]!==mask[a] || mask[i]!==mask[b])d[i]=.5
        else d[i]=Math.min(d[i],d[a]+1,d[b]+1,d[b-1]+1.414,d[b+1]+1.414)
      }
    }
    return d
  }
  const scale=innerWidth<600?1:2
  function prepare(path,index){
    const char='STRAIGHTUPTUDIOS'[index]
    const [width,order]=strokes[char]
    const stroke=index===0?135:width
    const box=path.getBBox()
    const transform=path.parentNode.transform.baseVal.getItem(0).matrix
    const factor=scale*transform.a
    const size=Math.round(stroke*factor)
    const w=Math.ceil(box.width*factor)+4,h=Math.ceil(box.height*factor)+4
    const left=Math.round(scale*transform.e+factor*box.x)-2
    const top=Math.round(scale*transform.f+factor*box.y)-2
    const surface=document.createElement('canvas')
    surface.width=w;surface.height=h
    const pen=surface.getContext('2d',{willReadFrequently:true})
    pen.fillStyle='white'
    pen.setTransform(factor,0,0,factor,scale*transform.e-left,scale*transform.f-top)
    pen.fill(new Path2D(path.getAttribute('d')),'evenodd')
    pen.resetTransform()
    const read=()=>new Uint32Array(pen.getImageData(0,0,w,h).data.buffer).map(v=>v>>>31)
    const target=read()
    pen.clearRect(0,0,w,h)
    const columns=char==='S'?4:3
    const spanX=Math.min(columns*size,w-4-size)
    const spanY=Math.min(4*size,h-4-size)
    const cells=order.split(' ').map(key=>{
      const x=Number(key.slice(0,-1)),y=Number(key.slice(-1))
      return [
        Math.round((w-size-spanX)/2+x*spanX/columns),
        Math.round((h-size-spanY)/2+y*spanY/4)
      ]
    })
    for(const [x,y] of cells)pen.fillRect(x,y,size,size)
    const source=read(),a=distances(source,w),b=distances(target,w)
    const image=pen.createImageData(w,h)
    const pixels=new Uint32Array(image.data.buffer)
    const changes=[]
    for(let i=0;i<source.length;i++){
      pixels[i]=source[i]?0xffffffff:0
      if(source[i]===target[i])continue
      // Fill the joins slightly before pulling the square corners inward.
      const crossing=a[i]/(a[i]+b[i])
      changes.push({i,at:target[i]?crossing*.9:.1+crossing*.9})
    }
    changes.sort((u,v)=>u.at-v.at)
    pen.clearRect(0,0,w,h)
    let drawn=0,next=0
    return {surface,left,top,cells,size,paint(time){
      while(drawn<cells.length && time>=drawn*420/cells.length){
        const [x,y]=cells[drawn++]
        pen.fillRect(x,y,size,size)
      }
      if(time<440)return
      if(time>=900 && next===changes.length)return
      const t=Math.min(1,(time-440)/460)
      const ease=t*t*(3-2*t)
      while(next>0 && changes[next-1].at>ease){
        const i=changes[--next].i
        pixels[i]=source[i]?0xffffffff:0
      }
      while(next<changes.length && changes[next].at<=ease){
        const i=changes[next++].i
        pixels[i]=target[i]?0xffffffff:0
      }
      pen.putImageData(image,0,0)
    }}
  }

  // Reuse the same stroke geometry for the header, including the reverse
  // trip into square blocks just before the flip.
  const home=document.querySelector('.home')
  const icon=document.createElement('canvas')
  icon.setAttribute('aria-hidden','true')
  icon.width=Math.round(630*219/624*scale)
  icon.height=219*scale
  const pen=icon.getContext('2d')
  const mark=prepare(svg.querySelector('g path'),0)
  function animateMark(from,to,duration){
    home.append(icon)
    const start=performance.now()
    return new Promise(resolve=>{
      function draw(now){
        const t=motion.matches?1:Math.max(0,Math.min(1,(now-start)/duration))
        mark.paint(from+(to-from)*t)
        pen.clearRect(0,0,icon.width,icon.height)
        pen.drawImage(mark.surface,mark.left,mark.top)
        if(t<1)requestAnimationFrame(draw)
        else resolve()
      }
      draw(start)
    })
  }
  home.mark={icon,animateMark,mark}
  if(motion.matches || (location.hash && location.hash!=='#home'))return finish()
  animateMark(0,900,900).then(()=>icon.remove())

  try{
    canvas.width=973*scale;canvas.height=219*scale
    const ctx=canvas.getContext('2d')
    const letters=Array.from(svg.querySelectorAll('g path'),prepare)
    letters[0].delay=letters[1].delay=0
    letters[10].delay=85
    const order=letters.filter(letter=>letter.delay===undefined)
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1))
      ;[order[i],order[j]]=[order[j],order[i]]
    }
    order.forEach((letter,i)=>letter.delay=215+Math.floor(i/3)*235+Math.random()*100)
    const end=Math.max(...letters.map(l=>l.delay))+900
    const sloganDuration=1100
    // Independent scale composes with the scroll transform, even on early scroll.
    const push=document.querySelector('.field').animate(
      {scale:['1','1.055']},
      {duration:end+sloganDuration,easing:'cubic-bezier(.22,.5,.32,1)',fill:'forwards'}
    )
    motion.addEventListener('change',()=>push.cancel(),{once:true})
    svg.parentNode.append(canvas)
    function frame(){
      if(motion.matches || scrollY>30)return finish()
      const elapsed=push.currentTime
      if(elapsed>=end){
        finish()
        const rise=slogan.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:sloganDuration,easing:'cubic-bezier(.32,0,.18,1)'})
        // Anchor to the zoom timeline even if the last paint frame ran late.
        rise.startTime=push.startTime+end
        return
      }
      ctx.clearRect(0,0,canvas.width,canvas.height)
      for(const letter of letters){
        if(elapsed<letter.delay)continue
        letter.paint(elapsed-letter.delay)
        ctx.drawImage(letter.surface,letter.left,letter.top)
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }catch(error){finish();console.error(error)}
})()
