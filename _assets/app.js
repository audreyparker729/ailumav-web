const $ = s => document.querySelector(s)
const menu = $('#menu')
menu.onclick = () => menu.setAttribute('aria-expanded', $('nav').classList.toggle('open'))
$('nav').onclick = () => {
  $('nav').classList.remove('open')
  menu.setAttribute('aria-expanded',false)
}
if ($('#studio')) start()

function start(){
  const board = $('canvas'), game = $('#game'), modal = $('dialog')
  const grades = ['Easy','Medium','Hard']
  // Start row, end row, mirror bends along the solution, fixed blocks, displaced pieces.
  const levels = [
    [4,3,[[3,1],[8,3]],[[1,2],[5,4],[6,3],[10,1]],[[3,8,3]]],
    [1,4,[[2,4]],[[4,1],[6,2],[8,3],[10,2]],[[0,5,1],[1,2,2]]],
    [3,1,[[4,4],[9,1]],[[2,2],[5,1],[6,3],[10,4]],[[1,3,4],[2,9,4],[3,7,2]]],
    [4,2,[[2,1],[6,4],[10,2]],[[3,3],[4,4],[7,1],[8,2],[11,4]],[[0,2,4],[2,5,1],[5,10,3]]],
    [2,3,[[3,4],[7,1],[9,3]],[[1,4],[4,2],[6,1],[8,4],[10,2]],[[1,2,4],[2,7,4],[3,6,3],[4,9,2]]],
    [1,4,[[2,3],[5,1],[10,4]],[[3,1],[4,2],[6,3],[8,4],[9,2]],[[0,2,2],[1,2,3],[2,5,4],[4,8,1]]],
    [3,2,[[2,1],[5,4],[8,1],[10,2]],[[1,1],[3,3],[4,4],[6,1],[7,2],[9,3],[11,4]],[[1,2,1],[2,4,1],[3,5,3],[5,7,4],[7,10,4]]],
    [4,1,[[1,2],[4,4],[7,2],[10,1]],[[2,4],[3,1],[5,2],[6,3],[8,4],[9,1],[11,3]],[[0,3,4],[2,4,3],[3,4,4],[4,7,3],[6,9,2],[7,10,1]]],
    [2,3,[[2,4],[4,1],[7,4],[10,3]],[[1,3],[3,2],[5,4],[6,2],[8,1],[9,3],[11,2]],[[0,2,1],[1,1,4],[2,4,4],[3,5,1],[4,7,2],[5,8,3],[6,10,4],[7,10,1]]]
  ].map(([source,target,bends,blocks,changes],id)=>{
    let row=source
    const solution=bends.flatMap(([x,y])=>{
      const dir=Math.sign(y-row), pair=[[x,row,dir],[x,y,dir]]
      row=y
      return pair
    })
    const initial=structuredClone(solution)
    for(const [i,x,y] of changes) initial[i]=[x,y,-initial[i][2]]
    return {source,target,blocks,solution,initial,grade:grades[Math.floor(id/3)],id}
  })
  let level, pieces, history, drag, won, timer, audio, sound=false, matrix
  const pad=n=>String(n).padStart(2,'0')
  const at=(a,x,y)=>a.findIndex(p=>p[0]===x && p[1]===y)
  function trace(l, mirrors){
    let x=0,y=l.source,dx=1,dy=0
    const path=[[x,y]]
    for(let i=0;i<400;i++){
      x+=dx;y+=dy
      if(x===12 && y===l.target) return {path:[...path,[x,y]],lit:true}
      if(x<0||x>12||y<0||y>5||at(l.blocks,x,y)>=0){
        path.push([x-dx*.32,y-dy*.32])
        break
      }
      const m=at(mirrors,x,y)
      if(m>=0){
        path.push([x,y])
        const d=mirrors[m][2]
        ;[dx,dy]=[d*dy,d*dx]
      }
    }
    return {path,lit:false}
  }
  function paint(canvas,l,mirrors){
    const small=canvas!==board, tall=!small && matchMedia('(max-width:680px)').matches
    const w=1400,h=tall?2200:600, unit=tall?158:100
    const point=([x,y])=>tall?[700+(y-2.5)*unit,1100+(x-6)*unit]:[100+x*100,50+y*100]
    const scale=small?.55:Math.min(2,canvas.clientWidth*devicePixelRatio/w||1)
    canvas.width=Math.round(w*scale)
    canvas.height=Math.round(h*scale)
    const c=canvas.getContext('2d')
    c.scale(canvas.width/w,canvas.height/h)
    const line=(pts,color,size=2)=>{
      c.beginPath()
      pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
      c.strokeStyle=color;c.lineWidth=size;c.stroke()
    }
    function disk(r,fill,stroke,width=2){
      c.beginPath();c.arc(0,0,r,0,Math.PI*2)
      if(fill){c.fillStyle=fill;c.fill()}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
    }
    function box(x,y,a,b,r,color,edge){
      c.beginPath();c.roundRect(x,y,a,b,r)
      c.fillStyle=color;c.fill()
      if(edge){c.strokeStyle=edge;c.lineWidth=1.5;c.stroke()}
    }
    function place(p,fn){
      c.save();c.translate(...point(p));c.scale(unit/100,unit/100);fn();c.restore()
    }
    function glow(color,blur){c.shadowColor=color;c.shadowBlur=blur*scale*unit/100}
    function steel(a,b,r){
      const g=c.createLinearGradient(0,-r,0,r);g.addColorStop(0,a);g.addColorStop(1,b);return g
    }
    const bg=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.68)
    bg.addColorStop(0,'#112842');bg.addColorStop(1,'#060f20')
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    for(let x=0;x<=12;x++)line([point([x,-3]),point([x,8])],'#213852',1.2)
    for(let y=0;y<=5;y++)line([point([-2,y]),point([14,y])],'#213852',1.2)
    for(let x=0;x<=12;x++)for(let y=0;y<=5;y++)place([x,y],()=>disk(2.4,'#48627b'))
    for(const a of [-1,1])for(const b of [-1,1]){
      c.save();c.translate(a<0?w:0,b<0?h:0);c.scale(a,b)
      line([[23,44],[23,23],[44,23]],'#426582',3);c.restore()
    }
    for(const p of l.blocks) place(p,()=>{
      glow('#000a',10)
      box(-32,-29,64,65,9,'#050e1d')
      glow('transparent',0)
      box(-32,-32,64,64,9,steel('#455e78','#1f314a',32),'#506881')
      box(-26,-26,52,52,6,steel('#31465e','#22354c',26),'#182d45')
      for(let j=-1;j<=1;j++)line([[j*9-6,9],[j*9+6,-9]],'#51677f',3)
    })
    const result=trace(l,mirrors)
    const ray=result.path.map(point)
    c.save();c.lineJoin='round'
    for(const [width,col,blur] of [[25,'#00cbff20',38],[10,'#03cdff',23],[6,'#23edff',10],[3,'white',0]]){
      glow('#00eaff',blur);line(ray,col,width*unit/100)
    }
    c.restore()
    place([0,l.source],()=>{
      if(tall)c.rotate(Math.PI/2)
      box(-30,-31,47,62,8,'#172f4a','#6585a1')
      box(-39,-21,68,42,6,steel('#6f8ba8','#102038',22),'#95b0c9')
      box(-33,-15,49,30,4,'#081d32')
      for(let j=0;j<3;j++)box(-26+j*10,-9,4,18,2,'#02dfff')
      glow('#00eaff',20)
      box(21,-22,8,44,3,'#27ecff')
      box(24,-17,4,34,2,'white')
    })
    place([12,l.target],()=>{
      const gold=result.lit?'#4bffb1':'#ffb415'
      glow(gold,20);disk(33,'#211d1a',gold,4)
      glow(gold,8);disk(24,null,gold,2);disk(13,gold,'#fff5b4',3)
      for(let i=0;i<4;i++){c.rotate(Math.PI/2);line([[0,29],[0,41]],gold,4)}
    })
    mirrors.forEach((p,i)=>place(p,()=>{
      const active=at(result.path,p[0],p[1])>=0
      disk(41,'#152c44aa',active?'#317aa0':'#3e5b74',1.5)
      disk(34,'#0b1c31','#27425b')
      c.rotate(p[2]*Math.PI/4)
      glow('#000',8);box(-43,-9,86,20,5,'#132234','#7e94b4')
      glow(active?'#22dfff':'#5773a4',12)
      box(-39,-7,78,13,3,steel('#ffffff','#82caf4',6))
      box(-33,-4,66,4,2,'#fff')
      for(const x of [-43,36])box(x,-10,7,20,2,'#7793ad','#b4cde4')
      if(active){glow('#00eaff',18);disk(6,'white')}
      if(!small&&drag?.i===i)disk(45,null,'#fff')
    }))
    if(!small) matrix={w,h,unit,point,tall}
    return result.lit
  }
  function beep(freq){
    if(!sound)return
    const osc=audio.createOscillator(),gain=audio.createGain()
    osc.frequency.value=freq
    gain.gain.setValueAtTime(.07,audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.18)
    osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+.2)
  }
  $('#sound').onclick=()=>{
    audio ||= new AudioContext()
    audio.resume()
    sound=!sound
    const btn=$('#sound')
    btn.title=sound?'Mute sound':'Enable sound'
    btn.setAttribute('aria-label',btn.title)
    btn.querySelector('path').setAttribute('d',sound?'M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8m4-11q7 7 0 14':'M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6')
    beep(540)
  }
  function message(text){
    clearTimeout(timer)
    $('output').textContent=text
    $('output').hidden=false
    timer=setTimeout(()=>$('output').hidden=true,4200)
  }
  function draw(){
    paint(board,level,pieces)
    const {w,h,unit,point}=matrix
    pieces.forEach((p,i)=>{
      const [x,y]=point(p),btn=$('#keys').children[i]
      btn.style.cssText='left:'+x/w*100+'%;top:'+y/h*100+'%;width:'+unit/w*90+'%;height:'+unit/h*90+'%'
      btn.setAttribute('aria-label','Mirror '+(i+1)+', column '+(p[matrix.tall?1:0]+1)+', row '+(p[matrix.tall?0:1]+1)+(p[2]>0?', backslash':', slash'))
    })
  }
  function refresh(){
    drag=null
    $('output').hidden=true
    const n=history.length
    $('#count').textContent=n
    $('#undo').disabled=!n
    won=trace(level,pieces).lit
    $('#win').hidden=!won
    $('#hint').disabled=won
    draw()
    if(won){
      const key='mirror-best-'+level.id
      let best=n
      try{
        best=Math.min(n,Number(localStorage.getItem(key))||n)
        localStorage.setItem(key,best)
      }catch{}
      $('#win p').textContent=n+' move'+(n===1?'':'s')+' · Best '+best
      $('#next').textContent=level.id===8?'Play again →':'Next level →'
      $('#next').focus({preventScroll:true})
      document.querySelectorAll('.library').forEach(section=>gallery(section))
      beep(880)
    }
  }
  function load(id){
    level=levels[(id+9)%9]
    history=[]
    pieces=structuredClone(level.initial)
    $('#difficulty').textContent=$('#difficulty').dataset.grade=level.grade
    $('#num').textContent=pad(level.id+1)
    $('#keys').replaceChildren(...pieces.map((_,i)=>{
      const button=document.createElement('button')
      button.onclick=e=>{if(!e.detail)change(i)}
      button.onkeydown=e=>{
        let delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
        if(!delta)return
        e.preventDefault()
        if(matrix.tall)delta.reverse()
        const [x,y]=pieces[i]
        change(i,x+delta[0],y+delta[1])
      }
      return button
    }))
    refresh()
  }
  function free(x,y){
    return x>=0&&x<=12&&y>=0&&y<=5&&!(x===0&&y===level.source)&&!(x===12&&y===level.target)&&at(level.blocks,x,y)<0&&at(pieces,x,y)<0
  }
  function change(i,x,y){
    if(won)return
    const [a,b,d]=pieces[i]
    const rotate=x===undefined || (x===a&&y===b)
    if(!rotate&&!free(x,y)){draw();return message('Choose an empty grid point.')}
    history.push(structuredClone(pieces))
    pieces[i]=rotate?[a,b,-d]:[x,y,d]
    refresh()
    if(!won)beep(rotate?440:320)
  }
  function position(e){
    const rect=board.getBoundingClientRect(),{w,h,point,unit,tall}=matrix
    const [u,v]=point([0,0])
    const xy=[((e.clientX-rect.left)*w/rect.width-u)/unit,((e.clientY-rect.top)*h/rect.height-v)/unit]
    return (tall?xy.reverse():xy).map(Math.round)
  }
  const surface=$('.board')
  surface.onpointerdown=e=>{
    if(won||drag||e.target.closest("output"))return
    const i=at(pieces,...position(e))
    if(i<0)return
    surface.setPointerCapture(e.pointerId)
    drag={i,id:e.pointerId}
    draw()
  }
  surface.onpointermove=e=>{
    const [x,y]=position(e)
    board.style.cursor=drag?'grabbing':at(pieces,x,y)>=0?'grab':'default'
    if(drag?.id===e.pointerId){
      const temp=structuredClone(pieces)
      if(free(x,y))temp[drag.i]=[x,y,temp[drag.i][2]]
      paint(board,level,temp)
    }
  }
  surface.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    const i=drag.i
    drag=null
    change(i,...position(e))
  }
  surface.onpointercancel=()=>{drag=null;draw()}
  $('#hint').onclick=()=>{
    const missing=level.solution.find(([x,y,d])=>pieces[at(pieces,x,y)]?.[2]!==d)
    if(!missing)return
    const [x,y]=missing,i=at(pieces,x,y)
    const source=i>=0?pieces[i]:pieces.find(([a,b])=>at(level.solution,a,b)<0)
    const label=([a,b])=>matrix.tall?'column '+(b+1)+', row '+(a+1):'column '+(a+1)+', row '+(b+1)
    message(i>=0?'Rotate the mirror at '+label(source):'Move '+label(source)+' to '+label(missing))
  }
  $('#reset').onclick=()=>load(level.id)
  $('#undo').onclick=()=>{if(history.length){pieces=history.pop();refresh()}}
  $('#left').onclick=()=>load(level.id-1)
  $('#right').onclick=$('#next').onclick=()=>load(level.id+1)
  $('#full').onclick=async()=>{
    if(document.fullscreenElement)return document.exitFullscreen()
    if(game.classList.contains('expanded'))return game.classList.remove('expanded')
    try{await game.requestFullscreen()}catch{game.classList.add('expanded')}
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape')game.classList.remove('expanded')})
  $('#select').onclick=e=>{e.preventDefault();modal.showModal()}
  $('#close').onclick=()=>modal.close()
  function gallery(section,filter=section.dataset.filter||'All'){
    section.dataset.filter=filter
    section.querySelectorAll('.filters button').forEach(btn=>{
      btn.setAttribute('aria-pressed',btn.textContent===filter)
      btn.onclick=()=>{
        gallery(section,btn.textContent)
        if(section.id==='levels'&&btn.textContent!=='All')load(levels.find(l=>l.grade===btn.textContent).id)
      }
    })
    const cards=section.querySelector('.cards')
    cards.replaceChildren()
    for(const l of levels){
      if(filter!=='All'&&filter!==l.grade)continue
      const btn=document.createElement('button')
      btn.className='card'
      let best
      try{best=Number(localStorage.getItem('mirror-best-'+l.id))}catch{}
      btn.innerHTML='<canvas aria-hidden="true"></canvas><strong>Level '+pad(l.id)+'</strong><span class="badge" data-grade="'+l.grade+'">'+l.grade+'</span>'+(best?' · Best '+best:'')
      cards.append(btn)
      paint(btn.firstChild,l,l.initial)
      btn.onclick=()=>{
        modal.close()
        load(l.id)
        board.focus({preventScroll:true})
        $('#studio').scrollIntoView()
      }
    }
  }
  load(0)
  document.querySelectorAll('.library').forEach(section=>gallery(section))
  new ResizeObserver(draw).observe(board)
}
