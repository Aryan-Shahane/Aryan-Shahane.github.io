(()=>{
const canvas=document.querySelector('canvas'),pause=document.querySelector('#pause')
const ctx=canvas.getContext('2d',{alpha:false})
const surface=document.createElement('canvas')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const TAU=Math.PI*2
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

// The ball is a body, not an animation. Every constant below is per millisecond.
const DRAG=.0011        // how quickly free motion bleeds away
const PULL=.000014      // spring that walks the ball back to its resting place
const BOUNCE=.78        // restitution against the walls
const GRAB=.34          // share of the pointer's speed handed over on contact
const SOFT=.17          // peak squash on the hardest landing
const EASE=105          // ms for a squash to round out again
const REJOIN=.000045    // spring that pulls a cut piece home
const SPIN_DRAG=.0014

let radius=1,scale=1,frame=0,last=0,paused=false,homeX=0,homeY=0
const ball={x:0,y:0,vx:0,vy:0,hit:0,axis:0}
let cap=null
const trail=[],clearTrail=()=>{trail.length=0}
let px=0,py=0,pvx=0,pvy=0,pt=0,pLive=false

// Cache the sphere's lighting and grain once. Idle frames require no rendering.
function shadeSphere(){
 const n=surface.width=surface.height=Math.ceil(2*radius)+4
 const c=surface.getContext('2d'),image=c.createImageData(n,n)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(i+.5-n/2)/radius,y=(j+.5-n/2)/radius
  const d=x*x+y*y
  if(d>1.01)continue
  const z=Math.sqrt(Math.max(0,1-d))
  const light=x*.55-y*.45+z*.7
  const noise=((52.982*((i*.06711056+j*.00583715)%1))%1)-.5
  const value=12+163*smooth((light+.32)/1.32)+noise*19
  const k=4*(j*n+i)
  image.data[k]=image.data[k+1]=image.data[k+2]=value
  image.data[k+3]=255*clamp((1-Math.sqrt(d))*radius+.5)
 }
 c.putImageData(image,0,0)
}
function sphere(){ctx.drawImage(surface,-surface.width/2,-surface.height/2)}

// One body, optionally clipped to one side of a chord. squash deforms across `axis`.
function piece(x,y,spin,squash,axis,chord,offset,minor,bevel){
 const r=radius
 ctx.save()
 ctx.translate(x,y)
 if(squash>.002){ctx.rotate(axis);ctx.scale(1+squash,1-squash);ctx.rotate(-axis)}
 ctx.rotate(spin)
 if(chord!==null){
  ctx.rotate(chord)
  ctx.beginPath();ctx.rect(offset*r,-2*r,minor?3*r:-3*r,4*r);ctx.clip()
  ctx.rotate(-chord)
 }
 sphere()
 if(chord!==null&&bevel>.004){
  // The bevel rides the cut face and fades in only once the pieces separate.
  ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.clip()
  ctx.rotate(chord)
  const edge=offset*r,half=Math.sqrt(Math.max(0,r*r-edge*edge))
  const width=Math.max(1,Math.min(half*.12,r*.045))
  const g=ctx.createLinearGradient(edge,0,edge+(minor?width:-width),0)
  g.addColorStop(0,minor?'#ffffff80':'#000000a8')
  g.addColorStop(1,minor?'#ffffff00':'#00000000')
  ctx.globalAlpha=bevel
  ctx.fillStyle=g;ctx.fillRect(edge,-half,minor?width:-width,2*half)
 }
 ctx.restore()
}
function paint(){
 ctx.fillStyle='black';ctx.fillRect(0,0,canvas.width,canvas.height)
 const gap=cap?Math.hypot(cap.x-ball.x,cap.y-ball.y):0
 const bevel=cap?smooth(gap/(radius*.05)):0
 piece(ball.x,ball.y,0,ball.hit,ball.axis,cap?cap.chord:null,cap?cap.offset:0,false,bevel)
 if(cap)piece(cap.x,cap.y,cap.spin,0,0,cap.chord,cap.offset,true,bevel)
}
function land(speed,axis){
 const s=SOFT*(1-Math.exp(-speed/.9))*(reduce.matches?.3:1)
 if(s>ball.hit){ball.hit=s;ball.axis=axis}
}
function step(dt){
 const r=radius
 // A pointer that touches the ball displaces it and lends it some of its own speed.
 if(pLive&&!cap){
  const dx=ball.x-px,dy=ball.y-py,d=Math.hypot(dx,dy)||1,reach=r+r*.05
  if(d<reach){
   const nx=dx/d,ny=dy/d,vn=pvx*nx+pvy*ny
   ball.x+=nx*(reach-d);ball.y+=ny*(reach-d)
   if(vn>0){ball.vx+=nx*vn*GRAB;ball.vy+=ny*vn*GRAB;land(vn*.45,Math.atan2(ny,nx)+Math.PI/2)}
  }
 }
 ball.vx+=(homeX-ball.x)*PULL*dt
 ball.vy+=(homeY-ball.y)*PULL*dt
 const k=Math.exp(-DRAG*dt)
 ball.vx*=k;ball.vy*=k
 ball.x+=ball.vx*dt;ball.y+=ball.vy*dt
 // Walls. The squash axis is the wall itself, so the ball flattens against it.
 if(ball.x<r){ball.x=r;if(ball.vx<0){land(-ball.vx,Math.PI/2);ball.vx*=-BOUNCE}}
 if(ball.x>canvas.width-r){ball.x=canvas.width-r;if(ball.vx>0){land(ball.vx,Math.PI/2);ball.vx*=-BOUNCE}}
 if(ball.y<r){ball.y=r;if(ball.vy<0){land(-ball.vy,0);ball.vy*=-BOUNCE}}
 if(ball.y>canvas.height-r){ball.y=canvas.height-r;if(ball.vy>0){land(ball.vy,0);ball.vy*=-BOUNCE}}
 ball.hit*=Math.exp(-dt/EASE)
 const fade=Math.exp(-dt/42)
 pvx*=fade;pvy*=fade
 if(cap){
  cap.life+=dt
  cap.vx+=(ball.x-cap.x)*REJOIN*dt
  cap.vy+=(ball.y-cap.y)*REJOIN*dt
  const c=Math.exp(-DRAG*1.25*dt)
  cap.vx*=c;cap.vy*=c
  cap.x+=cap.vx*dt;cap.y+=cap.vy*dt
  cap.spin+=cap.spinV*dt
  cap.spinV=cap.spinV*Math.exp(-SPIN_DRAG*dt)-cap.spin*REJOIN*dt*2
  if(cap.life>cap.duration){
   // Close the wound: critically damp the last of it so the grain lines up again.
   const t=1-Math.exp(-dt/150)
   cap.x+=(ball.x-cap.x)*t;cap.y+=(ball.y-cap.y)*t;cap.spin*=1-t
   cap.vx*=1-t;cap.vy*=1-t;cap.spinV*=1-t
   if(Math.hypot(cap.x-ball.x,cap.y-ball.y)<.4&&Math.abs(cap.spin)<.004)cap=null
  }
 }
}
function touching(){return pLive&&Math.hypot(ball.x-px,ball.y-py)<radius*1.12}
function moving(){
 return !!cap||touching()||ball.hit>.004||Math.hypot(ball.vx,ball.vy)>.003||Math.hypot(ball.x-homeX,ball.y-homeY)>.4
}
function request(){if(!paused&&!frame&&moving())frame=requestAnimationFrame(update)}
function update(now){
 frame=0
 if(paused)return
 const dt=last?Math.min(34,now-last):16
 last=now
 step(dt)
 paint()
 if(moving())request()
 else{ball.vx=ball.vy=0;ball.x=homeX;ball.y=homeY;ball.hit=0;paint()}
}
// A fast enough stroke across the ball parts it along the chord the stroke traces.
function sweep(now,x,y){
 if(paused||cap||document.querySelector('dialog[open]'))return clearTrail()
 while(trail.length&&now-trail[0].t>95)trail.shift()
 trail.push({x,y,t:now})
 const r=radius
 for(const s of trail){
  const dt=now-s.t
  const u=x-s.x,v=y-s.y,len=Math.hypot(u,v)
  if(dt<=0||len<Math.max(Math.min(85*scale,.31*r),dt*.95*scale))continue
  let nx=-v/len,ny=u/len
  let offset=(nx*(x-ball.x)+ny*(y-ball.y))/r
  const side=offset<0?-1:1
  nx*=side;ny*=side;offset*=side
  if(offset>=.985)continue
  const half=Math.sqrt(1-offset*offset)
  const along=-((s.x-ball.x)*u+(s.y-ball.y)*v)/len/r
  if(Math.min(len/r,along+half)-Math.max(0,along-half)<.16)continue
  const speed=len/dt/scale
  const power=1-Math.exp(-Math.max(0,speed-.95)/1.85)
  const launch=r*(reduce.matches?.0009:.0032)*(.45+.95*power)
  cap={
   chord:Math.atan2(ny,nx),offset,spin:0,
   x:ball.x,y:ball.y,vx:nx*launch,vy:ny*launch,
   spinV:(ny*.5-nx*.5)*launch/r*(side>0?1:-1),
   life:0,duration:reduce.matches?500:1400+power*900
  }
  // Equal and opposite: the big piece takes a kick back, scaled by what came off.
  const mass=Math.max(.08,(1-offset)*.5)
  ball.vx-=nx*launch*mass;ball.vy-=ny*launch*mass
  clearTrail();request();return
 }
}
function resize(){
 const s=Math.min(devicePixelRatio,2300/Math.max(innerWidth,innerHeight))
 canvas.width=Math.round(innerWidth*s);canvas.height=Math.round(innerHeight*s)
 scale=canvas.width/innerWidth
 radius=Math.min(canvas.width*.34,canvas.height*.285)
 homeX=canvas.width/2;homeY=canvas.height/2
 ball.x=homeX;ball.y=homeY;ball.vx=ball.vy=0;ball.hit=0;cap=null
 clearTrail();shadeSphere();paint()
}
function track(e){
 const now=e.timeStamp,x=e.clientX*scale,y=e.clientY*scale
 if(pLive&&now>pt){const d=Math.max(1,now-pt);pvx=(x-px)/d;pvy=(y-py)/d}
 px=x;py=y;pt=now;pLive=true
 if(e.pointerType==='mouse'&&!e.buttons)sweep(now,x,y);else clearTrail()
 request()
}
function release(){pLive=false;pvx=pvy=0;clearTrail()}
pause.onclick=()=>{
 paused=!paused;last=0
 pause.textContent=paused?'▷':'Ⅱ'
 pause.title=paused?'Resume motion':'Pause motion'
 pause.setAttribute('aria-label',pause.title)
 clearTrail();request()
}
addEventListener('resize',resize)
addEventListener('pointermove',track,{passive:true})
addEventListener('pointerdown',track,{passive:true})
for(const event of ['pointerup','pointercancel','blur'])addEventListener(event,release)
document.addEventListener('mouseleave',release)
document.querySelector('main p').style.textShadow='0 1px 5px #000b, 0 0 18px #0008'
resize()
})()
