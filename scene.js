(()=>{
const canvas=document.querySelector('canvas'),pause=document.querySelector('#pause')
const ctx=canvas.getContext('2d',{alpha:false})
const surface=document.createElement('canvas')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const TAU=Math.PI*2
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

// Every ball is a body and every cut makes two more. Constants are per millisecond.
const DRAG=.0011       // how quickly free motion bleeds away
const PULL=.000012     // spring drawing each ball back toward the middle
const BOUNCE=.78       // restitution against the walls
const KNOCK=.84        // restitution between two balls
const GRAB=.34         // share of the pointer's speed handed over on contact
const SOFT=.17         // peak squash on the hardest impact
const EASE=105         // ms for a squash to round out again
const OPEN=360         // ms for a fresh cut to round itself into a ball
const MAX=16           // most balls allowed on screen
const FLOOR=14         // a piece this small (canvas px) is left uncut
const QUIET=1100       // ms of stillness before the loop sleeps

let base=1,scale=1,frame=0,last=0,paused=false,calm=0,homeX=0,homeY=0
let bodies=[]
const trail=[],clearTrail=()=>{trail.length=0}
let px=0,py=0,pvx=0,pvy=0,pt=0,pLive=false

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
function body(x,y,r){return{x,y,vx:0,vy:0,r,hit:0,axis:0,cut:null}}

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
function paint(){
 ctx.fillStyle='black';ctx.fillRect(0,0,canvas.width,canvas.height)
 for(const b of bodies)draw(b)
}
function land(b,speed,axis){
 const s=SOFT*(1-Math.exp(-speed/.9))*(reduce.matches?.3:1)
 if(s>b.hit){b.hit=s;b.axis=axis}
}
function step(dt){
 const n=bodies.length,soft=1/(1+.3*(n-1))
 for(const b of bodies){
  if(b.cut&&(b.cut.t+=dt)>=OPEN)b.cut=null
  if(pLive){
   const dx=b.x-px,dy=b.y-py,d=Math.hypot(dx,dy)||1,reach=b.r*1.05
   if(d<reach){
    const nx=dx/d,ny=dy/d,vn=pvx*nx+pvy*ny
    b.x+=nx*(reach-d);b.y+=ny*(reach-d)
    if(vn>0){b.vx+=nx*vn*GRAB;b.vy+=ny*vn*GRAB;land(b,vn*.45,Math.atan2(ny,nx)+Math.PI/2)}
   }
  }
  b.vx+=(homeX-b.x)*PULL*soft*dt
  b.vy+=(homeY-b.y)*PULL*soft*dt
  const k=Math.exp(-DRAG*dt)
  b.vx*=k;b.vy*=k
  b.x+=b.vx*dt;b.y+=b.vy*dt
  const r=b.r
  if(b.x<r){b.x=r;if(b.vx<0){land(b,-b.vx,Math.PI/2);b.vx*=-BOUNCE}}
  if(b.x>canvas.width-r){b.x=canvas.width-r;if(b.vx>0){land(b,b.vx,Math.PI/2);b.vx*=-BOUNCE}}
  if(b.y<r){b.y=r;if(b.vy<0){land(b,-b.vy,0);b.vy*=-BOUNCE}}
  if(b.y>canvas.height-r){b.y=canvas.height-r;if(b.vy>0){land(b,b.vy,0);b.vy*=-BOUNCE}}
  b.hit*=Math.exp(-dt/EASE)
 }
 // Ball against ball. Mass goes as area, so a shard bounces off a parent, not the reverse.
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const a=bodies[i],b=bodies[j]
  if(a.cut||b.cut)continue
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),gap=a.r+b.r-d
  if(gap<=0||d<1e-6)continue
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
 bodies.splice(bodies.indexOf(parent),1,...made)
 return true
}
// A fast enough stroke parts whichever ball it crosses, largest first.
function sweep(now,x,y){
 if(paused||document.querySelector('dialog[open]'))return clearTrail()
 while(trail.length&&now-trail[0].t>95)trail.shift()
 trail.push({x,y,t:now})
 if(bodies.length>=MAX)return
 for(const s of trail){
  const dt=now-s.t
  const ux=x-s.x,uy=y-s.y,len=Math.hypot(ux,uy)
  if(dt<=0||len<Math.max(Math.min(85*scale,.31*base),dt*.95*scale))continue
  const speed=len/dt/scale
  const power=1-Math.exp(-Math.max(0,speed-.95)/1.85)
  const nx=-uy/len,ny=ux/len
  for(const b of [...bodies].sort((p,q)=>q.r-p.r)){
   if(b.cut||b.r<2*FLOOR)continue
   const dist=nx*(s.x-b.x)+ny*(s.y-b.y),u=dist/b.r
   if(Math.abs(u)>=.985)continue
   const half=b.r*Math.sqrt(1-u*u)
   const along=((b.x-s.x)*ux+(b.y-s.y)*uy)/len
   if(Math.min(len,along+half)-Math.max(0,along-half)<.16*b.r)continue
   const launch=b.r*(reduce.matches?.0009:.0030)*(.45+.95*power)
   if(!split(b,Math.atan2(ny,nx),u,launch))continue
   calm=0;clearTrail();request();return
  }
 }
}
function restless(){
 if(pLive)for(const b of bodies)if(Math.hypot(b.x-px,b.y-py)<b.r*1.12)return true
 for(const b of bodies){
  if(b.cut||b.hit>.004||Math.hypot(b.vx,b.vy)>.003)return true
  if(bodies.length===1&&Math.hypot(b.x-homeX,b.y-homeY)>.4)return true
 }
 return false
}
function request(){if(!paused&&!frame)frame=requestAnimationFrame(update)}
function update(now){
 frame=0
 if(paused)return
 const dt=last?Math.min(34,now-last):16
 last=now
 step(dt)
 paint()
 calm=restless()?0:calm+dt
 if(calm<QUIET)request()
 else for(const b of bodies){b.vx=b.vy=0;b.hit=0}
}
function reset(e){
 if(e&&e.target.closest('button,a,dialog'))return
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
function track(e){
 const now=e.timeStamp,x=e.clientX*scale,y=e.clientY*scale
 if(pLive&&now>pt){const d=Math.max(1,now-pt);pvx=(x-px)/d;pvy=(y-py)/d}
 px=x;py=y;pt=now;pLive=true
 if(e.pointerType==='mouse'&&!e.buttons)sweep(now,x,y);else clearTrail()
 calm=0;request()
}
function release(){pLive=false;pvx=pvy=0;clearTrail()}
pause.onclick=()=>{
 paused=!paused;last=0;calm=0
 pause.textContent=paused?'▷':'Ⅱ'
 pause.title=paused?'Resume motion':'Pause motion'
 pause.setAttribute('aria-label',pause.title)
 clearTrail();request()
}
addEventListener('resize',resize)
addEventListener('pointermove',track,{passive:true})
addEventListener('pointerdown',track,{passive:true})
addEventListener('dblclick',reset)
for(const event of ['pointerup','pointercancel','blur'])addEventListener(event,release)
document.addEventListener('mouseleave',release)
document.querySelector('main p').style.textShadow='0 1px 5px #000b, 0 0 18px #0008'
resize()
})()
