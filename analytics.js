// Basic, opt-in Google Analytics consent. No Google tag loads before approval.
(()=>{
 const ID='G-9BPGK7B394',KEY='portfolio-analytics-consent';
 const host=location.hostname==='aryan-shahane.github.io';
 const settings=document.querySelector('#analytics-settings');
 const panel=document.querySelector('#analytics-choice');
 const allow=document.querySelector('#analytics-allow');
 const decline=document.querySelector('#analytics-decline');
 let granted=false,loaded=false,choice=null;
 const denied={analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
 const approved={...denied,analytics_storage:'granted'};
 const setChoice=value=>{choice=value;try{localStorage.setItem(KEY,value)}catch{}};
 try{choice=localStorage.getItem(KEY)}catch{}
 const safeLocation=()=>location.origin+location.pathname;
 function enable(){
  if(!host)return;
  granted=true;window['ga-disable-'+ID]=false;
  if(!loaded){
   window.dataLayer=window.dataLayer||[];
   window.gtag=function(){window.dataLayer.push(arguments)};
   window.gtag('consent','default',denied);
   window.gtag('consent','update',approved);
   window.gtag('js',new Date());
   window.gtag('config',ID,{
    allow_google_signals:false,allow_ad_personalization_signals:false,
    page_location:safeLocation(),cookie_expires:15552000,cookie_update:false
   });
   const script=document.createElement('script');
   script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+ID;
   document.head.append(script);loaded=true;
  }else window.gtag('consent','update',approved);
 }
 function disable(){
  granted=false;window['ga-disable-'+ID]=true;
  if(loaded)window.gtag('consent','update',denied);
  // Clear this property's first-party analytics cookies when consent is withdrawn.
  for(const entry of document.cookie.split(';')){
   const name=entry.trim().split('=')[0];
   if(name==='_ga'||name==='_ga_'+ID.slice(2)){
    document.cookie=name+'=; Max-Age=0; path=/';
    document.cookie=name+'=; Max-Age=0; path=/; domain='+location.hostname;
   }
  }
 }
 window.portfolioEvent=(event,params={})=>{
  if(granted&&typeof window.gtag==='function')window.gtag('event',event,params);
 };
 if(!host)return;
 settings.hidden=false;
 settings.onclick=()=>{panel.hidden=!panel.hidden; if(!panel.hidden)allow.focus()};
 allow.onclick=()=>{setChoice('allowed');enable();panel.hidden=true};
 decline.onclick=()=>{setChoice('denied');disable();panel.hidden=true};
 if(choice==='allowed')enable();
 else {disable();if(choice!=='denied')panel.hidden=false;}
 // Record destinations by category, never the literal email address.
 document.addEventListener('click',e=>{
  const a=e.target.closest?.('a[href]');if(!a)return;
  const href=a.getAttribute('href')||'';
  const contact_method=href.startsWith('mailto:')?'email':href.startsWith('https://github.com/')?'github':href.startsWith('https://www.linkedin.com/')?'linkedin':null;
  if(contact_method)window.portfolioEvent('contact_click',{contact_method});
 });
})();
