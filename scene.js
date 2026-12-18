(()=>{
const canvas=document.querySelector('canvas'),pause=document.querySelector('#pause'),dot=document.querySelector('#pointer')
const gl=canvas.getContext('webgl',{antialias:false,alpha:false,preserveDrawingBuffer:true})
let time=0,previous=0,px=0,py=0,dx=0,dy=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches
let draw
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
 uniform float t;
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
   vec3 p=vec3(uv,.42);
   float d=.5;
   for(int i=0;i<34;i++){
    d=field(p); if(d<.00025||p.z<-.025)break;
    p.z-=d;
   }
   if(d>.0004){gl_FragColor=vec4(0.,0.,0.,1.);return;}
   vec2 e=vec2(.0004,0.);
   vec3 n=normalize(vec3(field(p+e.xyy),field(p+e.yxy),field(p+e.yyx))-d);
   vec3 light=normalize(vec3(.6+mouse.x*.27,.44+mouse.y*.27,.64));
   float shade=smoothstep(-.32,1.,dot(n,light))*.74;
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
   gl_FragColor=vec4(vec3(max(0.,shade+grain*.084)),1.);
 }`)
 gl.linkProgram(program);gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const v=gl.getAttribLocation(program,'vertex')
 gl.enableVertexAttribArray(v);gl.vertexAttribPointer(v,2,gl.FLOAT,false,0,0)
 const loc=name=>gl.getUniformLocation(program,name),size=loc('size'),mouse=loc('mouse'),balls=loc('balls[0]')
 draw=arr=>{
 gl.viewport(0,0,canvas.width,canvas.height)
 gl.uniform2f(size,canvas.width,canvas.height);gl.uniform2f(mouse,dx,dy)
 gl.uniform3fv(balls,new Float32Array(arr.flat()))
 gl.drawArrays(gl.TRIANGLES,0,3)
 }
}else{
 const c=canvas.getContext('2d')
 draw=arr=>{
 const w=canvas.width,h=canvas.height,k=Math.min(h,w*1.09)
 c.clearRect(0,0,w,h)
 for(let [a,b,r] of arr){
 const x=w/2+k*a,y=h/2-k*b,R=r*k
 const g=c.createRadialGradient(x+.48*R,y-.4*R,0,x+.42*R,y-.35*R,R*1.55)
 g.addColorStop(0,'#bebebe');g.addColorStop(.64,'#777');g.addColorStop(1,'black')
 c.fillStyle=g;c.beginPath();c.arc(x,y,R,0,7);c.fill()
 }
 }
}
function paint(){
 const t=time*.31,s=Math.sin,c=Math.cos,spread=innerWidth<innerHeight?.83:1
 const arr=[
 [-.05+.125*s(t),.09+.08*c(t),.229+.023*c(t)],
 [.36*spread*c(.88*t),-.15+.22*s(t*.88),.107],
 [-.21*spread+.14*s(t*1.1),-.286+.09*s(t),.126],
 [-.31*spread*c(t),.17+.12*s(1.3*t),.094],
 [.15+.11*c(t),.26*s(t+.3),.069]]
 const intro=paused?1:1-Math.pow(1-Math.min(1,time/1.65),4)
 draw(arr.map(([x,y,r],i)=>[(x+dx*(.035+i*.008))*(.42+.58*intro),(y+dy*.052)*(.42+.58*intro),r*(.23+.77*intro)]))
}
function resize(){
 let k=Math.min(devicePixelRatio,1550/Math.max(innerWidth,innerHeight))
 canvas.width=innerWidth*k;canvas.height=innerHeight*k;paint()
}
function tick(now){
 if(paused)return
 if(now-previous>=30){time+=Math.min(.06,(now-previous)/1000);previous=now;dx+=(px-dx)*.07;dy+=(py-dy)*.07;paint()}
 requestAnimationFrame(tick)
}
function state(){
 pause.textContent=paused?'▷':'Ⅱ';pause.title=paused?'Play motion':'Pause motion';pause.setAttribute('aria-label',pause.title)
 if(!paused)requestAnimationFrame(tick)
}
pause.onclick=()=>{paused=!paused;state()}
addEventListener('resize',resize)
addEventListener('pointermove',e=>{
 if(e.pointerType!='mouse'||paused)return
 px=e.clientX/innerWidth*2-1;py=1-e.clientY/innerHeight*2
 dot.style.opacity=1;dot.style.transform='translate('+(e.clientX+12)+'px,'+(e.clientY+12)+'px)'
})
document.addEventListener('mouseleave',()=>dot.style.opacity=0)
resize();state()
})()
