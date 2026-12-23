const $=s=>document.querySelector(s),many=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
function chip(){
return '<defs><linearGradient id="g"><stop stop-color="#607aff"/><stop offset="1" stop-color="#0030e8"/></linearGradient><pattern id="dots" width="10" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".8" fill="white"/></pattern></defs><ellipse cx="211" cy="212" rx="95" ry="18" fill="#2236a9" opacity=".27" style="filter:blur(11px)"/>'+many(4,i=>`<g transform="translate(211 ${165-i*32})"><path d="M-115 0v10L0 65l115-55V0L0 55Z" fill="${i===2?'#112cc2':'#8da8e4'}" stroke="white"/><path d="M-115 0 0-55 115 0 0 55Z" fill="${i===2?'url(#g)':'#c4d6ff'}" fill-opacity="${i===2?1:.57}" stroke="white" stroke-width="2"/><path d="M-100 0 0-47 100 0 0 47Z" fill="url(#dots)" opacity=".85"/></g>`)+ '<path d="M96 101 54 122v46l47 22M326 101l42 21v43l-48 25" fill="none" stroke="#153cff" stroke-dasharray="3 3"/><circle cx="54" cy="122" r="4" fill="#153cff"/><circle cx="368" cy="165" r="4" fill="#153cff"/>'
}
function waves(){return many(40,i=>'<path stroke="#1645f8" opacity=".78" stroke-width=".95" fill="none" d="M'+many(161,k=>{let x=k/160;return (k?' L':'')+x*400+' '+(124+Math.sin(x*14+i*.051)*Math.sin(x*3.14)*72+(i-20)*1.25*Math.cos(x*10)).toFixed(1)})+'"/>')}
function blocks(){return [[212,55],[148,91],[276,91],[212,127],[340,127],[276,163]].map(([x,y])=>`<g transform="translate(${x} ${y})" stroke="#101218" stroke-linejoin="round"><path fill="#fdfbf7" d="M0-30 55 0 0 30-55 0Z"/><path fill="#080808" d="M-55 0 0 30V78L-55 48Z"/><path fill="#353535" d="M55 0 0 30V78L55 48Z"/></g>`).join('')}
const names=['projects','experience','about'],url=n=>''+n+'.json'
let data={},result=[],seq=0,select
const ready=Promise.all(names.map(async n=>data[n]=await (await fetch(url(n)+(n==="projects"?"?v=20261222a":""))).json()))
const linkedin='https://www.linkedin.com/in/aryan-shahane-260774278'
function home(){document.querySelectorAll('dialog').forEach(d=>d.close())}
function contact(){return `<a href="mailto:${data.about.email}">Email ↗</a><a href="${data.about.github}">GitHub ↗</a><a href="${linkedin}">LinkedIn ↗</a>`}
function chart(){return many(23,i=>`<path stroke="white" opacity=".8" fill="none" stroke-width="1.8" d="M0 ${160+4*i} Q90 ${30+i*9} 154 ${135+2*i} T268 ${90+i*3} T400 ${15+i*4}"/>`)}
function projectArt(p,i){
 if(p.name==='Johnson & Johnson')return '<span class="art brand-art jnj-art"><img src="johnson-johnson.webp" alt="Johnson &amp; Johnson Innovative Medicine GenAI proposal cover" loading="lazy" decoding="async"></span>'
 if(p.name==='Purdue Research Foundation')return '<span class="art brand-art prf-art"><img src="purdue-research-foundation.webp" alt="Purdue Research Foundation logo" loading="lazy" decoding="async"></span>'
 if(p.name==='Purdue Stack')return '<span class="art brand-art tenon-art"><img src="tenon.webp" alt="Tenon logo" loading="lazy" decoding="async"></span>'
 if(p.name==='LangLegacy')return '<span class="art langlegacy-art"><span class="langlegacy-image"><img src="langlegacy.webp" alt="LangLegacy winner artwork featuring a microphone and a world map" width="414" height="406"></span></span>'
 if(p.name==='ResearchCollab')return '<span class="art researchcollab-art"><img src="researchcollab.webp" alt="ResearchCollab logo" width="67" height="94"><span class="researchcollab-wordmark">researchcollab</span></span>'
 if(p.name==='AIDA³ Purdue')return '<span class="art aida-art"><img src="aida3-preview.webp" alt="Purdue UAS research and test facility" loading="lazy" decoding="async"></span>'
 const illustration=[chip,waves,blocks,chart][i]||blocks
 return '<span class="art"><svg viewBox="0 0 400 260" aria-hidden="true">'+illustration()+'</svg></span>'
}

const aboutPhotos=[
 {src:'about-ocean.webp',alt:'Ocean waves under a blue sky',width:380,height:482,title:'Getting outside',note:'I like spending time outdoors to clear my head and reset.'},
 {src:'about-trail.webp',alt:'A winding trail through green trees',width:380,height:483,title:'The scenic route',note:'Hiking and trekking are some of my favorite ways to get away from my screen.'},
 {src:'about-green-glass.webp',alt:'A bright green glass pumpkin held in a hand',width:381,height:482,title:'Glass pumpkin hunting',note:'I collect handblown glass pumpkins and enjoy finding ones with unique colors.'},
 {src:'about-striped-glass.webp',alt:'A striped glass pumpkin with curled stems',width:380,height:483,title:'One of a kind',note:'My favorite part of collecting them is that no two pieces are exactly alike.'}
]
function photoMarkup(photo,i){
 return `<button type="button" class="photo-card photo-card-${i+1}" aria-label="Flip photo: ${photo.alt}" aria-pressed="false"><span class="photo-rotor"><span class="photo-front"><img src="${photo.src}" alt="${photo.alt}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async"></span><span class="photo-back" id="photo-note-${i}" aria-hidden="true"><strong>${photo.title}</strong><span>${photo.note}</span></span></span></button>`
}
function flipPhoto(card){
 const flipped=card.getAttribute('aria-pressed')!=='true'
 const front=card.querySelector('.photo-front'),back=card.querySelector('.photo-back')
 card.setAttribute('aria-pressed',String(flipped))
 front.setAttribute('aria-hidden',String(flipped))
 back.setAttribute('aria-hidden',String(!flipped))
 if(flipped)card.setAttribute('aria-describedby',back.id)
 else card.removeAttribute('aria-describedby')
}
function configureAbout(container){
 const toggle=container.querySelector('.about-toggle'),title=container.querySelector('h2')
 const bio=container.querySelector('.about-bio'),gallery=container.querySelector('.about-gallery')
 toggle.onclick=()=>{
  const open=gallery.hidden
  bio.hidden=open
  gallery.hidden=!open
  title.textContent=open?'Beyond the résumé':'Aryan Shahane'
  toggle.textContent=open?'← Back to about':'Beyond the résumé ↗'
  toggle.setAttribute('aria-expanded',String(open))
  container.scrollTop=0
 }
 gallery.querySelectorAll('.photo-card').forEach(card=>card.onclick=()=>flipPhoto(card))
}
async function openPage(name){
 try{await ready}catch{return alert('Could not load portfolio data. Please refresh the page.')}
 const a=data.about,projects=data.projects
 const panel=document.createElement('dialog')
 const detail=typeof name==='number'
 const label=detail?projects[name].name:name
 panel.setAttribute('aria-label',label)
 panel.innerHTML=`<div class="head"><strong>${label}</strong><button class="close" aria-label="Close">×</button></div><div class="content"></div>`
 const container=panel.querySelector('.content')
 if(detail){
 panel.classList.add('project-detail')
 const p=projects[name]
 container.innerHTML=`<h2>${p.focus}</h2><div class="detail-body"><p class="copy">${p.detail}</p>${p.image?`<figure class="detail-figure">${p.image_source?`<a class="detail-media" href="${p.image_source}" target="_blank" rel="noopener noreferrer"><img class="detail-image ${p.image_kind}" src="${p.image}" alt="${p.image_alt}" decoding="async">${p.image_kind==='article'?'<span class="article-highlight" aria-hidden="true"></span>':''}</a><figcaption><a href="${p.image_source}" target="_blank" rel="noopener noreferrer">${p.image_credit}</a></figcaption>`:`<div class="detail-media"><img class="detail-image ${p.image_kind}" src="${p.image}" alt="${p.image_alt}" decoding="async"></div><figcaption>${p.image_credit}</figcaption>`}</figure>`:''}</div><div class="detail-stack">${p.stack.join(' &nbsp; / &nbsp; ')}</div><div class="links">${p.name==='LangLegacy'?'<a href="https://devpost.com/software/langlegacy" target="_blank" rel="noopener noreferrer">Devpost ↗</a>':''}<button onclick="this.closest('dialog').close()">← All work</button><button onclick="this.closest('dialog').close();openPage(${(name+1)%projects.length})">Next project →</button>${p.repo?`<a href="${p.repo}" target="_blank" rel="noopener noreferrer">Research repository ↗</a>`:''}</div>`
 }else if(name==='Work'){
 container.innerHTML='<h2 class="work-heading">Take a look at my past work.</h2><div class="projects list">'+projects.map((p,i)=>`<button class="project" onclick="openPage(${i})">${projectArt(p,i)}<b>${p.name}</b><small>${p.focus}</small></button>`).join('')+'</div>'
 }else if(name==='About'){
 container.innerHTML=`<div class="about-top"><h2>Aryan Shahane</h2><button class="about-toggle" aria-expanded="false" aria-controls="about-gallery">Beyond the résumé ↗</button></div><div class="about-bio"><a class="award-note" href="${a.award_source}" target="_blank" rel="noopener noreferrer">${a.award} · Purdue College of Science</a><p class="copy">I grew up in Cupertino and moved to West Lafayette to study Data Science at Purdue.</p><p class="copy">One summer, I found an investment missing from a report by checking it against the original records. Now I work with scientists at Johnson &amp; Johnson on a similar question. When an AI agent hands you a table, how do you know it got the numbers right?</p><p class="copy">I build tools that let people follow the steps and check for themselves.</p><div class="links"><button onclick="this.closest('dialog').close();openPage('Work')">See my work →</button><button onclick="openPage('Résumé')">Résumé</button>${contact()}</div></div><div class="about-gallery" id="about-gallery" hidden><p class="photo-hint">Click or tap a photo to see the other side.</p><div class="photo-grid">${aboutPhotos.map(photoMarkup).join('')}</div></div>`
 configureAbout(container)
 }else if(name==='Beyond the Résumé'){
 container.innerHTML=`<h2>Beyond the résumé</h2><div class="about-gallery"><p class="photo-hint">Click or tap a photo to see the other side.</p><div class="photo-grid">${aboutPhotos.map(photoMarkup).join('')}</div></div>`
 container.querySelectorAll('.photo-card').forEach(card=>card.onclick=()=>flipPhoto(card))
 }else if(name==='Contact'){
 container.innerHTML=`<a class="email" href="mailto:${a.email}">${a.email} ↗</a><div class="links">${contact()}<button onclick="copyAddress(this)">Copy email</button></div>`
 }else if(name==='Résumé'){
 container.innerHTML=`<div class="cv"><h2>Aryan Shahane</h2><p>${a.email} · github.com/Aryan-Shahane</p><h3>Purdue University</h3><p>${a.education} · Expected ${a.graduation}<br><a class="award-link" href="${a.award_source}" target="_blank" rel="noopener noreferrer">${a.award}</a></p>${data.experience.map(e=>`<h3>${e.organization}</h3><small>${e.role} · ${e.dates}</small><p>${e.work}</p>`).join('')}<h3>LangLegacy</h3><p>${projects[1].detail}</p><div class="links"><button onclick="window.portfolioEvent?.('resume_print');window.print()">Print / Save PDF ↗</button>${contact()}</div></div>`
 }else{
 panel.className='dark';container.append($('#api').content.cloneNode(true))
 select=container.querySelector('select')
 names.forEach(n=>select.add(new Option('/'+url(n),n)))
 select.onchange=execute
 }
 document.body.append(panel);panel.showModal()
 if(detail)window.portfolioEvent?.('project_view',{project_name:label})
 else if(name==='Résumé')window.portfolioEvent?.('resume_view')
 else window.portfolioEvent?.('section_view',{section_name:name})
 if(name==='Developer')execute()

 panel.querySelector('.close').onclick=()=>panel.close()
 panel.onclose=()=>panel.remove()
 panel.onclick=e=>{if(e.target===panel)panel.close()}
 let head=panel.querySelector('.head')
 head.onpointerdown=e=>{
 if(e.target.closest('button'))return
 let rect=panel.getBoundingClientRect(),ox=e.clientX-rect.left,oy=e.clientY-rect.top
 head.setPointerCapture(e.pointerId)
 head.onpointermove=ev=>{
 panel.style.margin=0
 panel.style.left=Math.max(0,Math.min(innerWidth-panel.offsetWidth,ev.clientX-ox))+'px'
 panel.style.top=Math.max(0,Math.min(innerHeight-panel.offsetHeight,ev.clientY-oy))+'px'
 }
 head.onlostpointercapture=()=>head.onpointermove=null
 }
}
async function copyAddress(b){
 window.portfolioEvent?.('contact_click',{contact_method:'copy_email'})
 try{await navigator.clipboard.writeText(data.about.email);b.textContent='Copied ✓'}catch{b.textContent=data.about.email}
}
async function execute(){
let id=++seq,start=performance.now();$('output').textContent='Running…'
try{let r=await fetch(url(select.value),{cache:'no-store'}),j=await r.json()
if(id!==seq||!select.isConnected)return
result=[j,Object.fromEntries(r.headers)]
$('output').textContent=r.status+' '+(r.ok?'OK':'')+' · '+Math.round(performance.now()-start)+' ms'
render(0)
}catch{if(id===seq&&select.isConnected){$('output').textContent='Request failed';result=[{},{}];render(0)}}
}
function render(i){
document.querySelectorAll('.tabs button').forEach((b,k)=>b.classList.toggle('active',i===k))
$('pre').innerHTML=JSON.stringify(result[i],null,2).replaceAll('&','&amp;').replaceAll('<','&lt;').replace(/"[^"\n]+"(?=:)/g,'<b>$&</b>');$('pre').scrollTop=0
}
