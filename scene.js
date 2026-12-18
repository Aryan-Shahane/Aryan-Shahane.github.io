(()=>{
const canvas=document.querySelector('canvas'),pause=document.querySelector('#pause'),dot=document.querySelector('#pointer')
const gl=canvas.getContext('webgl',{antialias:false,alpha:false,preserveDrawingBuffer:true})
let dx=0,dy=0,paused=false
let draw,stroke=null,cutTime=0
const cut=[0,1,0,0] // normal, offset and half-gap in scene coordinates
if(gl){
 const program=gl.createProgram()
 function shader(type,code){
  const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 shader(gl.VERTEX_SHADER,'attribute vec2 vertex;void main(){gl_Position=vec4(vertex,0.,1.);}')
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 uniform vec2 size,mouse;
 uniform vec4 cut;
 uniform vec3 balls[5];
 float field(vec3 p){
   float d=2.;
   for(int i=0;i<5;i++){
    vec3 ball=balls[i];
    float b=length(p-vec3(ball.xy,0.))-ball.z;
    float h=max(.0,.085-abs(b-d))/.085;
    d=min(d,b)-h*h*.02125;
   }
   return d;
 }
 void main(){
   vec2 uv=(gl_FragCoord.xy-.5*size)/min(size.y,size.x*1.09);
   float side=dot(uv,cut.xy)-cut.z;
   float edge=abs(side)-cut.w;
   if(edge<0.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
   uv-=cut.xy*sign(side)*cut.w;
   vec3 p=vec3(uv,.42);
   float d=.5;
   for(int i=0;i<34;i++){
    d=field(p); if(d<.00025||p.z<-.025)break;
    p.z-=d;
   }
   if(d>.0004){gl_FragColor=vec4(0.,0.,0.,1.);return;}
   vec2 e=vec2(.0004,0.);
   vec3 n=normalize(vec3(field(p+e.xyy),field(p+e.yxy),field(p+e.yyx))-d);
   float rim=(1.-smoothstep(0.,.016,edge))*smoothstep(0.,.02,cut.w);
   n=normalize(mix(n,vec3(-sign(side)*cut.xy,.3),rim*.76));
   vec3 light=normalize(vec3(.6+mouse.x*.27,.44+mouse.y*.27,.64));
   float shade=smoothstep(-.32,1.,dot(n,light))*.71;
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
   gl_FragColor=vec4(vec3(max(0.,shade+grain*.084)),1.);
 }`)
 gl.linkProgram(program);gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const v=gl.getAttribLocation(program,'vertex')
 gl.enableVertexAttribArray(v);gl.vertexAttribPointer(v,2,gl.FLOAT,false,0,0)
 const loc=name=>gl.getUniformLocation(program,name),size=loc('size'),mouse=loc('mouse'),balls=loc('balls[0]'),slice=loc('cut')
 draw=arr=>{
 gl.viewport(0,0,canvas.width,canvas.height)
 gl.uniform2f(size,canvas.width,canvas.height);gl.uniform2f(mouse,dx,dy)
 gl.uniform4fv(slice,cut)
 gl.uniform3fv(balls,new Float32Array(arr.flat()))
 gl.drawArrays(gl.TRIANGLES,0,3)
 }
}else{
 const c=canvas.getContext('2d')
 draw=arr=>{
 const w=canvas.width,h=canvas.height,k=Math.min(h,w*1.09)
 c.clearRect(0,0,w,h)
 for(const side of cut[3]>0?[-1,1]:[0]){
 c.save()
 if(side){
  const [nx,ny,offset,gap]=cut
  c.translate(w/2+k*nx*(offset+gap*side),h/2-k*ny*(offset+gap*side))
  const angle=Math.atan2(-ny,nx)
  c.rotate(angle);c.beginPath();c.rect(0,-2*(w+h),side*2*(w+h),4*(w+h));c.clip()
  c.rotate(-angle);c.translate(-w/2-k*nx*offset,-h/2+k*ny*offset)
 }
 for(let [a,b,r] of arr){
 const x=w/2+k*a,y=h/2-k*b,R=r*k
 const g=c.createRadialGradient(x+.48*R,y-.4*R,0,x+.42*R,y-.35*R,R*1.55)
 g.addColorStop(0,'#bebebe');g.addColorStop(.64,'#777');g.addColorStop(1,'black')
 c.fillStyle=g;c.beginPath();c.arc(x,y,R,0,7);c.fill()
 }
 c.restore()
 }
 }
}
// Slow, bounded orbits keep the small lobes attached at rest.
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const cursorStrength=.75, responseMs=330
const position=[],radii=[.202,.135,.098,.125,.107]
let frame=0,last=0,clock=0,pointer=null
function request(){if(!paused&&!frame)frame=requestAnimationFrame(update)}
function update(now){
 frame=0
 if(paused)return
 if(last&&now-last<30&&!reduce.matches)return request()
 const elapsed=last?Math.min(100,now-last):33
 last=now
 const k=Math.min(innerHeight,innerWidth*1.09)
 const blend=reduce.matches?1:1-Math.exp(-elapsed/responseMs)
 if(document.querySelector('dialog[open]'))pointer=null
 const [x,y]=(!stroke&&!cutTime&&pointer)||[2,2]
 // Stop the idle orbit before contact so it can't carry a blob into the cursor.
 const gap=Math.min(...position.map(([a,b,r])=>Math.hypot(a-x,b-y)-r))
 const drift=Math.min(1,Math.max(0,(gap-.18)/.12))
 if(cutTime>0){
  cutTime=Math.max(0,cutTime-elapsed)
  const smooth=q=>q*q*(3-2*q)
  cut[3]=(reduce.matches ? .022:.039)*smooth(Math.min(1,(2500-cutTime)/360,cutTime/1250))
 }
 if(!reduce.matches&&!stroke&&!cutTime)clock+=elapsed*.00016*drift*drift*(3-2*drift)
 const t=clock,cx=.035*Math.sin(t),cy=.032*Math.cos(t*.83)
 radii.forEach((r,i)=>{
  const angle=i*1.57+.53*t+.24*Math.sin(t*1.2+i)
  const orbit=i ? .244+.048*Math.sin(t*1.35+2*i):0
  const a=cx+orbit*Math.cos(angle),b=cy+orbit*Math.sin(angle)
  const vx=a-x,vy=b-y,d=Math.hypot(vx,vy)
  // Only press on nearby surfaces. Ease out at the edge of the interaction.
  const f=Math.min(1,Math.max(0,(r+.155-d)/(.155+.55*r)))
  const influence=cursorStrength*f*f*(3-2*f)
  const push=(i ? .132:.076)*influence
  const radius=r*(1-.075*influence)
  const edgeX=.485*innerWidth/k-radius,edgeY=.46*innerHeight/k-radius
  const tx=a+push*vx/Math.hypot(d,.046)
  const ty=b+push*vy/Math.hypot(d,.046)
  const goal=[Math.min(edgeX,Math.max(-edgeX,tx)),Math.min(edgeY,Math.max(-edgeY,ty)),radius]
  if(!position[i])position[i]=goal
  else goal.forEach((v,j)=>position[i][j]+=(v-position[i][j])*blend)
 })
 draw(position)
 if(!reduce.matches||cutTime)request()
 else last=0
}
function aim(x,y){pointer=[x,y];request()}
function reset(){dot.style.opacity=0;pointer=null;request()}
reduce.addEventListener('change',reset)
function resize(){
 const k=Math.min(devicePixelRatio,1450/Math.max(innerWidth,innerHeight))
 canvas.width=innerWidth*k;canvas.height=innerHeight*k
 last=0;reset()
}
function point(e){
 if(paused||!e.isPrimary)return
 if(document.querySelector('dialog[open]'))return reset()
 const k=Math.min(innerHeight,innerWidth*1.09)
 aim((e.clientX-innerWidth/2)/k,(innerHeight/2-e.clientY)/k)
 if(e.pointerType==='mouse'){
  dot.style.opacity=1;dot.style.transform='translate('+(e.clientX+12)+'px,'+(e.clientY+12)+'px)'
 }
}
pause.onclick=()=>{
 paused=!paused;last=0
 pause.textContent=paused?'▷':'Ⅱ'
 pause.title=paused?'Resume interaction':'Pause interaction'
 pause.setAttribute('aria-label',pause.title)
 reset()
}
addEventListener('resize',resize)
const stage=document.querySelector('main')
const guide=document.createElement('div')
guide.style.cssText='position:fixed;height:1px;background:#dcffac;transform-origin:left center;pointer-events:none;display:none;box-shadow:0 0 6px #dcffac77'
document.body.append(guide)
function cancelStroke(){
 if(stroke&&stage.hasPointerCapture(stroke.id))stage.releasePointerCapture(stroke.id)
 stroke=null;guide.style.display='none'
}
stage.addEventListener('pointerdown',e=>{
 if(paused||!e.isPrimary||e.button!==0)return
 stroke={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false}
})
addEventListener('pointermove',e=>{
 point(e)
 if(!stroke||stroke.id!==e.pointerId)return
 const x=e.clientX-stroke.x,y=e.clientY-stroke.y,length=Math.hypot(x,y)
 if(length<10&&!stroke.drag)return
 if(!stroke.drag){stage.setPointerCapture(e.pointerId);stroke.drag=true}
 Object.assign(guide.style,{display:'block',left:stroke.x+'px',top:stroke.y+'px',width:length+'px',transform:'rotate('+Math.atan2(y,x)+'rad)'})
})
addEventListener('pointerup',e=>{
 if(stroke&&stroke.id===e.pointerId){
  const k=Math.min(innerHeight,innerWidth*1.09)
  const x=(stroke.x-innerWidth/2)/k,y=(innerHeight/2-stroke.y)/k
  const u=(e.clientX-stroke.x)/k,v=(stroke.y-e.clientY)/k,len=Math.hypot(u,v)
  // Test the finite stroke, so a drag through empty space does nothing.
  if(len>.08&&position.some(([a,b,r])=>{
   const along=Math.min(1,Math.max(0,((a-x)*u+(b-y)*v)/(len*len)))
   return Math.hypot(a-x-u*along,b-y-v*along)<r
  })){
   cut[0]=-v/len;cut[1]=u/len;cut[2]=cut[0]*x+cut[1]*y
   cutTime=2500;cut[3]=0;request()
  }
  cancelStroke()
 }
 if(e.pointerType!=='mouse')reset()
})
for(const event of ['pointercancel','blur','resize'])addEventListener(event,()=>{cancelStroke();reset()})
document.addEventListener('mouseleave',reset)
document.querySelector('main').style.touchAction='none'
document.querySelector('main').style.userSelect='none'
document.querySelector('main p').style.textShadow='0 1px 5px #000b, 0 0 18px #0008'
resize()
})()
