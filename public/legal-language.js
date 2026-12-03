(()=>{
 const choose=language=>{
  document.documentElement.lang=language;
  document.querySelectorAll('[data-language]').forEach(section=>{section.hidden=section.dataset.language!==language});
  document.querySelectorAll('[data-set-language]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.setLanguage===language)));
  const heading=document.querySelector('main > section[data-language]:not([hidden]) h1');
  if(heading)document.title=heading.textContent+' | Rivse';
  document.querySelectorAll('head meta[data-ro][data-en]').forEach(meta=>{meta.content=meta.dataset[language]});
  const guideLink=document.querySelector('[data-guides-link]');
  if(guideLink)guideLink.href=language==='ro'?'/ro/ghiduri/':'/en/guides/';
 };
 let saved=null;try{saved=localStorage.getItem('duevo-language')}catch{}
 const language=saved==='ro'?'ro':'en';
 choose(language);
 document.querySelectorAll('[data-set-language]').forEach(button=>button.addEventListener('click',()=>{const next=button.dataset.setLanguage;try{localStorage.setItem('duevo-language',next)}catch{}choose(next)}));
 window.addEventListener('rivse:language-changed',()=>{try{const next=localStorage.getItem('duevo-language');if(next==='ro'||next==='en')choose(next)}catch{}});
})();
