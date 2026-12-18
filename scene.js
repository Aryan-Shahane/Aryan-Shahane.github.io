(()=>{
const canvas=document.querySelector('canvas'),pause=document.querySelector('#pause')
const ctx=canvas.getContext('2d',{alpha:false})
const surface=document.createElement('canvas')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let radius=1,cut=null,frame=0,last=0,paused=false
const trail=[]
const clearTrail=()=>{trail.length=0}
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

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
function orbit(t,range,side){
 // A damped radial impulse and a slower sideways arc. Both settle at zero.
 const s=t*5.8
 const radial=range*s*Math.exp(1-s)*(1-smooth((t-.62)/.38))
 const tangent=side*range*.72*Math.sin(Math.PI*t)**2
 return [radial,tangent]
}
function paint(){
 const w=canvas.width,h=canvas.height
 ctx.fillStyle='black';ctx.fillRect(0,0,w,h)
 ctx.save();ctx.translate(w/2,h/2)
 if(!cut){sphere();ctx.restore();return}
 const [out,along]=orbit(cut.elapsed/cut.duration,cut.range,cut.side)
 const r=radius,edge=cut.offset*r
 ctx.rotate(cut.angle)
 for(const small of [false,true]){
  ctx.save()
  if(small)ctx.translate(out*r,along*r)
  // The same chord clips both pieces, so the original grain lines up again.
  ctx.beginPath();ctx.rect(edge,-2*r,small?3*r:-3*r,4*r);ctx.clip()
  ctx.rotate(-cut.angle);sphere();ctx.rotate(cut.angle)
  const half=Math.sqrt(r*r-edge*edge)
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip()
  const width=Math.min(half*.12,r*.045)
  const bevel=ctx.createLinearGradient(edge,0,edge+(small?width:-width),0)
  bevel.addColorStop(0,small?'#ffffff80':'#000000a8')
  bevel.addColorStop(1,small?'#ffffff00':'#00000000')
  ctx.globalAlpha=smooth(Math.hypot(out,along)*18)
  ctx.fillStyle=bevel;ctx.fillRect(edge,-half,small?width:-width,2*half)
  ctx.restore()
 }
 ctx.restore()
}
function request(){if(cut&&!paused&&!frame)frame=requestAnimationFrame(update)}
function update(now){
 frame=0
 if(!cut||paused)return
 cut.elapsed+=last?Math.min(100,now-last):0;last=now
 if(cut.elapsed>=cut.duration)cut=null
 paint();request()
}
function sweep(e){
 if(paused||cut||e.pointerType!=='mouse'||e.buttons||document.querySelector('dialog[open]'))return clearTrail()
 const R=radius*innerWidth/canvas.width
 const now=e.timeStamp,x=(e.clientX-innerWidth/2)/R,y=(e.clientY-innerHeight/2)/R
 while(trail.length&&now-trail[0].time>95)trail.shift()
 trail.push({x,y,time:now})
 for(const start of trail){
  const dt=now-start.time
  const u=x-start.x,v=y-start.y,len=Math.hypot(u,v)
  if(dt<=0||len*R<Math.max(Math.min(85,.31*R),dt*.95))continue
  let nx=-v/len,ny=u/len,offset=nx*x+ny*y
  const side=offset<0?-1:1
  nx*=side;ny*=side;offset*=side
  if(offset>=.985)continue
  const half=Math.sqrt(1-offset*offset)
  const along=-(start.x*u+start.y*v)/len
  if(Math.min(len,along+half)-Math.max(0,along-half)<.16)continue
  const speed=len*R/dt
  const power=1-Math.exp(-Math.max(0,speed-.95)/1.85)
  // Allow longer flights toward the wide edges, keeping the cap in view.
  const mx=Math.max(0,canvas.width/2/radius-1.05)
  const my=Math.max(0,canvas.height/2/radius-1.05)
  const room=Math.min(mx/Math.hypot(nx,.72*ny),my/Math.hypot(ny,.72*nx))
  const range=Math.min(1.35,room)*(.18+.82*power)*(reduce.matches ? .22 : 1)
  cut={angle:Math.atan2(ny,nx),offset,side:-side,range,elapsed:0,duration:reduce.matches?1000:3600+power*1700}
  last=0;clearTrail();request();return
 }
}
function resize(){
 const scale=Math.min(devicePixelRatio,2300/Math.max(innerWidth,innerHeight))
 canvas.width=Math.round(innerWidth*scale);canvas.height=Math.round(innerHeight*scale)
 radius=Math.min(canvas.width*.34,canvas.height*.285)
 clearTrail();shadeSphere();paint()
}
pause.onclick=()=>{
 paused=!paused;last=0
 pause.textContent=paused?'▷':'Ⅱ'
 pause.title=paused?'Resume motion':'Pause motion'
 pause.setAttribute('aria-label',pause.title)
 clearTrail();request()
}
addEventListener('resize',resize)
addEventListener('pointermove',sweep,{passive:true})
for(const event of ['pointerdown','pointerup','pointercancel','blur'])addEventListener(event,clearTrail)
document.addEventListener('mouseleave',clearTrail)
document.querySelector('main p').style.textShadow='0 1px 5px #000b, 0 0 18px #0008'
resize()
})()
