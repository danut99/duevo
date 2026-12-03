(()=>{
 const choose=language=>{
  document.documentElement.lang=language;
  document.querySelectorAll('[data-language]').forEach(section=>{section.hidden=section.dataset.language!==language});
  document.querySelectorAll('[data-set-language]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.setLanguage===language)));
 };
 let saved=null;try{saved=localStorage.getItem('duevo-language')}catch{}
 let language=saved==='ro'||saved==='en'?saved:null;
 if(!language){let zone='';try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone}catch{}if(zone==='Europe/Bucharest')language='ro';else{const tags=navigator.languages?.length?navigator.languages:[navigator.language];language=tags.map(tag=>String(tag||'').toLowerCase().split('-')[0]).find(tag=>tag==='ro'||tag==='en')||'en'}}
 choose(language);
 document.querySelectorAll('[data-set-language]').forEach(button=>button.addEventListener('click',()=>{const next=button.dataset.setLanguage;try{localStorage.setItem('duevo-language',next)}catch{}choose(next)}));
 window.addEventListener('rivse:language-changed',()=>{try{const next=localStorage.getItem('duevo-language');if(next==='ro'||next==='en')choose(next)}catch{}});
})();
