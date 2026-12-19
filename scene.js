(()=>{
const canvas=document.querySelector('canvas'),pause=document.querySelector('#pause')
const ctx=canvas.getContext('2d',{alpha:false})
const surface=document.createElement('canvas')
const fusionSurface=document.createElement('canvas')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const TAU=Math.PI*2
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

// Every ball is a body and every cut makes two more. Constants are per millisecond.
const DRAG=.0011       // how quickly free motion bleeds away
const PULL=.000012     // spring drawing each ball back toward the middle
const RETURN=.0000027  // softer attraction: fragments drift before returning
const RETURN_DRAG=.0017
const MERGE_MS=950    // time to fuse the two surfaces and transfer the area
const BOUNCE=.78       // restitution against the walls
const KNOCK=.84        // restitution between two balls
const GRAB=.22         // gentler push from slow cursor movement
const HAND_EASE=85     // ms to ease out of pointer overlap, instead of snapping
const SETTLE_PULL=PULL*.5  // slower return to rest for the intact/merging sphere
const SETTLE_DRAG=.0019
const SETTLE_LIMIT=.65
const MERGE_RECOIL=.45
const SOFT=.17         // peak squash on the hardest impact
const EASE=105         // ms for a squash to round out again
const OPEN=360         // ms for a fresh cut to round itself into a ball
const MAX=16           // most balls allowed on screen
const FLOOR=14         // a piece this small (canvas px) is left uncut
const QUIET=1100       // ms of stillness before the loop sleeps
const LIMIT=.0085      // top speed, as a share of the starting radius per ms
const BLADE=.95        // CSS px/ms a stroke must beat to cut (a finger gets a discount)

let base=1,scale=1,frame=0,last=0,paused=false,calm=0,homeX=0,homeY=0
let bodies=[],absorptions=[]
let modalBlocked=false
const modalOpen=()=>!!document.querySelector('dialog[open]')
const inputBlocked=e=>paused||modalOpen()||!!e?.target?.closest?.('dialog,header,footer,button,a,input,textarea,select,#analytics-choice')
const absorbing=b=>absorptions.some(m=>m.small===b)
const mergeTarget=b=>absorptions.some(m=>m.big===b)
const trail=[],clearTrail=()=>{trail.length=0}
let px=0,py=0,pvx=0,pvy=0,pt=0,pLive=false,holdOff=false
const coarse=matchMedia('(pointer: coarse)')
const gate=()=>coarse.matches?BLADE*.72:BLADE

// One master sphere, shaded once. Every ball is this image drawn at its own size.
function shadeSphere(){
 const n=surface.width=surface.height=Math.ceil(2*base)+4
 const c=surface.getContext('2d'),image=c.createImageData(n,n)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i+.5-n/2)/base,y=(j+.5-n/2)/base
  const d=x*x+y*y
  if(d>1.01)continue
  const z=Math.sqrt(Math.max(0,1-d))
  const light=x*.55-y*.45+z*.7
  const noise=((52.982*((i*.06711056+j*.00583715)%1))%1)-.5
  const value=12+163*smooth((light+.32)/1.32)+noise*19
  const k=4*(j*n+i)
  image.data[k]=image.data[k+1]=image.data[k+2]=value
  image.data[k+3]=255*clamp((1-Math.sqrt(d))*base+.5)
 }
 c.putImageData(image,0,0)
}
function sphere(r){const w=surface.width*r/base;ctx.drawImage(surface,-w/2,-w/2,w,w)}
function body(x,y,r){return{x,y,vx:0,vy:0,r,hit:0,axis:0,cut:null,sibling:null}}

// A piece opens from the parent's segment into a whole ball: its radius closes on the
// new one, the chord slides off the edge, and its centre walks to the segment's centroid.
function draw(b){
 const c=b.cut
 let R=b.r,ox=0,oy=0,u=null,fade=0
 if(c){
  const e=smooth(c.t/OPEN)
  R=c.R+(b.r-c.R)*e
  u=c.u+(-1.03-c.u)*e
  ox=-c.nx*c.c*(1-e);oy=-c.ny*c.c*(1-e)
  fade=1-e
 }
 ctx.save()
 ctx.translate(b.x+ox,b.y+oy)
 if(b.hit>.002){ctx.rotate(b.axis);ctx.scale(1+b.hit,1-b.hit);ctx.rotate(-b.axis)}
 if(u!==null){
  ctx.rotate(c.chord)
  ctx.beginPath();ctx.rect(u*R,-2*R,3*R,4*R);ctx.clip()
  ctx.rotate(-c.chord)
 }
 sphere(R)
 if(fade>.01){
  ctx.beginPath();ctx.arc(0,0,R,0,TAU);ctx.clip()
  ctx.rotate(c.chord)
  const edge=u*R,half=Math.sqrt(Math.max(0,R*R-edge*edge))
  const width=Math.max(1,Math.min(half*.12,R*.045))
  const g=ctx.createLinearGradient(edge,0,edge+width,0)
  g.addColorStop(0,'#ffffff80');g.addColorStop(1,'#ffffff00')
  ctx.globalAlpha=fade
  ctx.fillStyle=g;ctx.fillRect(edge,-half,width,2*half)
 }
 ctx.restore()
}
// A fused pair is one implicit 3D surface, not two overlapping sprites.
// Smoothly combine the squared depths of the spheres. Its gradient gives
// a continuous normal and naturally widens the liquid neck on contact.
function drawFusion(big){
 const parts=absorptions.filter(m=>m.big===big).map(m=>({
  x:m.small.x,y:m.small.y,r:m.small.r,r2:m.small.r*m.small.r,
  k:Math.max(.01,m.small.r*m.small.r*(.35+1.25*smooth(m.t/175)))
 }))
 let x0=big.x-big.r,y0=big.y-big.r,x1=big.x+big.r,y1=big.y+big.r
 for(const p of parts){
  const margin=p.r*1.2
  x0=Math.min(x0,p.x-margin);y0=Math.min(y0,p.y-margin)
  x1=Math.max(x1,p.x+margin);y1=Math.max(y1,p.y+margin)
 }
 const pad=4+Math.max(0,...parts.map(p=>p.r*.13))
 x0-=pad;y0-=pad;x1+=pad;y1+=pad
 // Keep the short-lived fusion effect affordable at high DPI.
 const maxSide=parts.length>2?340:420
 const ratio=Math.min(1,maxSide/Math.max(x1-x0,y1-y0))
 const w=Math.ceil((x1-x0)*ratio),h=Math.ceil((y1-y0)*ratio)
 const pixel=1/ratio
 if(fusionSurface.width!==w)fusionSurface.width=w
 if(fusionSurface.height!==h)fusionSurface.height=h
 const c=fusionSurface.getContext('2d'),image=c.createImageData(w,h)
 const R2=big.r*big.r
 for(let j=0;j<h;j++){
  const y=y0+(j+.5)*pixel,by=y-big.y
  for(let i=0;i<w;i++){
   const x=x0+(i+.5)*pixel,bx=x-big.x
   let f=R2-bx*bx-by*by,nx=bx,ny=by
   for(const p of parts){
    const dx=x-p.x,dy=y-p.y,g=p.r2-dx*dx-dy*dy
    const t=clamp(.5+.5*(f-g)/p.k)
    f=g+(f-g)*t+p.k*t*(1-t)
    nx=dx+(nx-dx)*t;ny=dy+(ny-dy)*t
   }
   // The half-gradient is (nx,ny), so this antialiases the zero contour
   // and shades the curved surface using the original sphere's light.
   if(f< -pixel*big.r*2)continue
   const radial=nx*nx+ny*ny
   const alpha=clamp(f/(2*Math.max(1,Math.sqrt(radial))*pixel)+.5)
   if(alpha<=0)continue
   const z=Math.sqrt(Math.max(0,f)),norm=Math.sqrt(radial+z*z)||1
   const light=(nx*.55-ny*.45+z*.7)/norm
   const noise=((52.982*((i*.06711056+j*.00583715)%1))%1)-.5
   const value=12+163*smooth((light+.32)/1.32)+noise*19
   const k=(j*w+i)*4
   image.data[k]=image.data[k+1]=image.data[k+2]=value
   image.data[k+3]=255*alpha
  }
 }
 c.putImageData(image,0,0)
 ctx.drawImage(fusionSurface,x0,y0,w*pixel,h*pixel)
}
function paint(){
 ctx.fillStyle='black';ctx.fillRect(0,0,canvas.width,canvas.height)
 for(const b of bodies){
  if(absorbing(b))continue
  if(mergeTarget(b))drawFusion(b)
  else draw(b)
 }
}
function land(b,speed,axis){
 const s=SOFT*(1-Math.exp(-speed/.9))*(reduce.matches?.3:1)
 if(s>b.hit){b.hit=s;b.axis=axis}
}
function beginMerge(big,small){
 if(small.sibling){small.sibling.sibling=null;small.sibling=null}
 const a=big.r*big.r+absorptions.reduce((sum,m)=>sum+(m.big===big?m.small.r*m.small.r:0),0),b=small.r*small.r
 const dx=small.x-big.x,dy=small.y-big.y,d=Math.hypot(dx,dy)
 const nx=d>1e-6?dx/d:1,ny=d>1e-6?dy/d:0
 const contact=clamp((d-big.r)/Math.max(small.r,1e-6),-1,1)
 absorptions.push({big,small,t:0,area:b,nx,ny,contact})
 // An inelastic merge gives the main sphere a soft, damped recoil.
 big.vx=(a*big.vx+b*small.vx)/(a+b)*MERGE_RECOIL
 big.vy=(a*big.vy+b*small.vy)/(a+b)*MERGE_RECOIL
 small.hit=0
}
function absorb(dt){
 for(const m of absorptions){
  m.t+=dt
  const e=smooth(m.t/(reduce.matches?180:MERGE_MS))
  const remaining=m.area*(1-e),previous=m.small.r*m.small.r
  m.big.r=Math.sqrt(m.big.r*m.big.r+previous-remaining)
  m.small.r=Math.sqrt(remaining)
 }
 for(const m of absorptions){
  const e=smooth(m.t/(reduce.matches?180:MERGE_MS))
  m.big.x=clamp(m.big.x,m.big.r,canvas.width-m.big.r)
  m.big.y=clamp(m.big.y,m.big.r,canvas.height-m.big.r)
  // Keep the fragment on the growing surface, never send it toward the centre.
  // As it loses area, sink the shrinking cap just below that same edge.
  const inward=smooth(m.t/((reduce.matches?180:MERGE_MS)*.78))
  const distance=m.big.r+m.small.r*(m.contact+(-.85-m.contact)*inward)
  m.small.x=m.big.x+m.nx*distance
  m.small.y=m.big.y+m.ny*distance
  if(e===1)bodies.splice(bodies.indexOf(m.small),1)
 }
 absorptions=absorptions.filter(m=>m.small.r>0)
}
function step(dt){
 const main=absorptions[0]?.big||bodies.reduce((a,b)=>!a||b.r>a.r?b:a,null)
 const n=bodies.length,soft=1/(1+.3*(n-1))
 // Fast means blade, slow means hand: a cutting stroke must not shove its target aside.
 const blading=Math.hypot(pvx,pvy)/scale>gate()
 const top=base*LIMIT
 for(const b of bodies){
  if(absorbing(b))continue
  if(b.cut&&(b.cut.t+=dt)>=OPEN)b.cut=null
  if(pLive&&!holdOff&&!blading){
   const dx=b.x-px,dy=b.y-py,d=Math.hypot(dx,dy)||1,reach=b.r*1.05
   if(d<reach){
    const nx=dx/d,ny=dy/d,vn=pvx*nx+pvy*ny
    const correction=(reach-d)*(1-Math.exp(-dt/HAND_EASE))
    b.x+=nx*correction;b.y+=ny*correction
    if(vn>0){const kick=Math.min(vn,top*1.4);b.vx+=nx*kick*GRAB;b.vy+=ny*kick*GRAB;land(b,kick*.45,Math.atan2(ny,nx)+Math.PI/2)}
   }
  }
  const returning=main&&b!==main&&!b.cut&&!main.cut
  const settling=n===1||mergeTarget(b)
  const target=returning?main:{x:homeX,y:homeY,vx:0,vy:0}
  const pull=returning?RETURN:settling?SETTLE_PULL:PULL*soft
  b.vx+=(target.x-b.x)*pull*dt
  b.vy+=(target.y-b.y)*pull*dt
  const k=Math.exp(-(returning?RETURN_DRAG:settling?SETTLE_DRAG:DRAG)*dt)
  if(returning){
   b.vx-=target.vx*(k-1)
   b.vy-=target.vy*(k-1)
  }
  b.vx*=k;b.vy*=k
  const sp=Math.hypot(b.vx,b.vy)
  const limit=settling?top*SETTLE_LIMIT:top
  if(sp>limit){b.vx*=limit/sp;b.vy*=limit/sp}
  b.x+=b.vx*dt;b.y+=b.vy*dt
  const r=b.r
  if(b.x<r){b.x=r;if(b.vx<0){land(b,-b.vx,Math.PI/2);b.vx*=-BOUNCE}}
  if(b.x>canvas.width-r){b.x=canvas.width-r;if(b.vx>0){land(b,b.vx,Math.PI/2);b.vx*=-BOUNCE}}
  if(b.y<r){b.y=r;if(b.vy<0){land(b,-b.vy,0);b.vy*=-BOUNCE}}
  if(b.y>canvas.height-r){b.y=canvas.height-r;if(b.vy>0){land(b,b.vy,0);b.vy*=-BOUNCE}}
  b.hit*=Math.exp(-dt/EASE)
 }
 // The largest ball absorbs fragments on contact; other pairs still bounce.
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const a=bodies[i],b=bodies[j]
  if(a.cut||b.cut||absorbing(a)||absorbing(b))continue
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),gap=a.r+b.r-d
  if(gap<0){
   if(a.sibling===b){a.sibling=b.sibling=null}
   continue
  }
  const radial=(b.vx-a.vx)*dx+(b.vy-a.vy)*dy
  // Newly rounded siblings may still overlap while leaving their original cut.
  // Let them separate naturally; their first returning contact is a merge.
  if(a.sibling===b&&radial>0)continue
  if(a===main||b===main){
   beginMerge(main,a===main?b:a)
   continue
  }
  if(d<1e-6)continue
  const nx=dx/d,ny=dy/d,ma=a.r*a.r,mb=b.r*b.r,sum=ma+mb
  a.x-=nx*gap*mb/sum;a.y-=ny*gap*mb/sum
  b.x+=nx*gap*ma/sum;b.y+=ny*gap*ma/sum
  const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny
  if(rv>=0)continue
  const imp=-(1+KNOCK)*rv/sum,axis=Math.atan2(ny,nx)+Math.PI/2
  a.vx-=nx*imp*mb;a.vy-=ny*imp*mb
  b.vx+=nx*imp*ma;b.vy+=ny*imp*ma
  land(a,-rv*.5,axis);land(b,-rv*.5,axis)
 }
 absorb(dt)
 const fade=Math.exp(-dt/42)
 pvx*=fade;pvy*=fade
}
// Area-preserving split. Each half becomes a ball of the same area as its segment.
function split(parent,chord,u,speed){
 const R=parent.r,nx=Math.cos(chord),ny=Math.sin(chord)
 const parts=[[chord,u,nx,ny],[chord+Math.PI,-u,-nx,-ny]].map(([ch,uu,ax,ay])=>{
  const s=Math.sqrt(Math.max(0,1-uu*uu))
  const area=R*R*(Math.acos(clamp(uu,-1,1))-uu*s)
  return {ch,uu,ax,ay,area,rT:Math.sqrt(area/Math.PI),c:area>1e-9?2/3*R*R*R*s*s*s/area:0}
 })
 if(Math.min(parts[0].rT,parts[1].rT)<FLOOR)return false
 const total=parts[0].area+parts[1].area
 const made=parts.map(p=>{
  const nb=body(parent.x+p.ax*p.c,parent.y+p.ay*p.c,p.rT)
  const push=speed*(.3+1.1*(1-p.area/total))   // the lighter piece leaves faster
  nb.vx=parent.vx+p.ax*push;nb.vy=parent.vy+p.ay*push
  nb.cut={chord:p.ch,u:p.uu,R,nx:p.ax,ny:p.ay,c:p.c,t:0}
  return nb
 })
 if(parent.sibling)parent.sibling.sibling=null
 made[0].sibling=made[1];made[1].sibling=made[0]
 bodies.splice(bodies.indexOf(parent),1,...made)
 return true
}
// A fast enough stroke parts whichever ball it crosses, largest first.
function sweep(now,x,y){
 if(paused||modalOpen())return clearTrail()
 while(trail.length&&now-trail[0].t>135)trail.shift()
 trail.push({x,y,t:now})
 if(bodies.length>=MAX)return
 for(const s of trail){
  const dt=now-s.t
  const ux=x-s.x,uy=y-s.y,len=Math.hypot(ux,uy)
  if(dt<=0||len<Math.max(18*scale,dt*gate()*scale))continue
  const speed=len/dt/scale
  const power=1-Math.exp(-Math.max(0,speed-gate())/1.85)
  const nx=-uy/len,ny=ux/len
  for(const b of [...bodies].sort((p,q)=>q.r-p.r)){
   if(b.cut||absorbing(b)||mergeTarget(b)||b.r<2*FLOOR||len<Math.min(58*scale,.5*b.r))continue
   const dist=nx*(s.x-b.x)+ny*(s.y-b.y),u=dist/b.r
   if(Math.abs(u)>=.985)continue
   const half=b.r*Math.sqrt(1-u*u)
   const along=((b.x-s.x)*ux+(b.y-s.y)*uy)/len
   if(Math.min(len,along+half)-Math.max(0,along-half)<.16*b.r)continue
   const launch=b.r*(reduce.matches?.0009:.0030)*(.45+.95*power)
   if(!split(b,Math.atan2(ny,nx),u,launch))continue
   holdOff=true;calm=0;clearTrail();request();return
  }
 }
}
function restless(){
 if(bodies.length>1||absorptions.length)return true
 if(pLive)for(const b of bodies)if(Math.hypot(b.x-px,b.y-py)<b.r*1.12)return true
 for(const b of bodies){
  if(b.cut||b.hit>.004||Math.hypot(b.vx,b.vy)>.003)return true
  if(bodies.length===1&&Math.hypot(b.x-homeX,b.y-homeY)>.4)return true
 }
 return false
}
function request(){if(!paused&&!modalOpen()&&!frame)frame=requestAnimationFrame(update)}
function update(now){
 frame=0
 if(paused||modalOpen()){release();last=0;return}
 const dt=last?Math.min(34,now-last):16
 last=now
 step(dt)
 paint()
 calm=restless()?0:calm+dt
 if(calm<QUIET)request()
 else for(const b of bodies){b.vx=b.vy=0;b.hit=0}
}
function reset(e){
 if(e&&inputBlocked(e))return
 absorptions=[]
 bodies=[body(homeX,homeY,base)]
 calm=0;clearTrail();paint()
}
function resize(){
 const s=Math.min(devicePixelRatio,2300/Math.max(innerWidth,innerHeight))
 canvas.width=Math.round(innerWidth*s);canvas.height=Math.round(innerHeight*s)
 scale=canvas.width/innerWidth
 base=Math.min(canvas.width*.34,canvas.height*.285)
 homeX=canvas.width/2;homeY=canvas.height/2
 shadeSphere();reset()
}
// Browsers merge fast moves into one event. A blade needs every sample, so ask for them.
function track(e){
 if(inputBlocked(e)){release();return}
 const merged=e.getCoalescedEvents&&e.getCoalescedEvents()
 for(const ev of (merged&&merged.length?merged:[e])){
  const now=ev.timeStamp,x=ev.clientX*scale,y=ev.clientY*scale
  if(pLive&&now>pt){const d=Math.max(1,now-pt);pvx=(x-px)/d;pvy=(y-py)/d}
  px=x;py=y;pt=now;pLive=true
  sweep(now,x,y)
 }
 calm=0;request()
}
function release(){pLive=false;holdOff=false;pvx=pvy=0;clearTrail()}
function press(e){if(inputBlocked(e)){release();return}holdOff=false;pvx=pvy=0;pt=e.timeStamp;px=e.clientX*scale;py=e.clientY*scale;pLive=true;clearTrail();calm=0;request()}
pause.onclick=()=>{
 paused=!paused;last=0;calm=0
 pause.textContent=paused?'▷':'Ⅱ'
 pause.title=paused?'Resume motion':'Pause motion'
 pause.setAttribute('aria-label',pause.title)
 release();request()
}
// Dialogs may stack. Suspend until the final popup closes, not just the top one.
// Discard buffered swipes so a click to close a dialog cannot cut the sphere.
function syncModal(){
 const blocked=modalOpen()
 if(blocked===modalBlocked)return
 modalBlocked=blocked;release();last=0;calm=0
 if(blocked){
  if(frame){cancelAnimationFrame(frame);frame=0}
 }else request()
}
if(typeof MutationObserver==='function'&&document.body){
 new MutationObserver(syncModal).observe(document.body,{
  childList:true,subtree:true,attributes:true,attributeFilter:['open']
 })
}
addEventListener('resize',resize)
addEventListener('pointermove',track,{passive:true})
addEventListener('pointerdown',press,{passive:true})
addEventListener('dblclick',reset)
for(const event of ['pointerup','pointercancel','blur'])addEventListener(event,release)
document.addEventListener('mouseleave',release)
document.querySelector('main p').style.textShadow='0 1px 5px #000b, 0 0 18px #0008'
resize()
})()
