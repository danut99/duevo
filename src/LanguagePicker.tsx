import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import type {ReactNode} from 'react';
import {ArrowUpRight,Globe2,X} from 'lucide-react';
import {getLanguage,hasChosenLanguage,setLanguage,subscribeLanguage,tr,getCountry} from './i18n.ts';
import type {Language} from './i18n.ts';
import {publicLanguageDestination} from './public-language';
import './language.css';

const preferenceSnapshot=()=>getLanguage()+':'+getCountry();
export function useLocalePreference(){return useSyncExternalStore(subscribeLanguage,preferenceSnapshot)}

export function LanguageButton(){
 const language=useSyncExternalStore(subscribeLanguage,getLanguage);
 return <button type="button" className="du-language-button" aria-label={tr('Schimbă limba')} onClick={()=>window.dispatchEvent(new Event('duevo:choose-language'))}><Globe2 size={17}/><span>{language.toUpperCase()}</span></button>;
}
export default function LanguageRoot({children}:{children:ReactNode}){
 const currentTheme=()=>{try{return document.querySelector('.pocket-app[data-theme]')?.getAttribute('data-theme')||localStorage.getItem('expiry-pocket-theme')||'obsidian'}catch{return 'obsidian'}};
 const [theme,setTheme]=useState(currentTheme);
 const language=useSyncExternalStore(subscribeLanguage,getLanguage);
 const [welcome,setWelcome]=useState(()=>location.pathname==='/'&&!hasChosenLanguage());
 const [open,setOpen]=useState(welcome);
 const dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLElement|null>(null);
 const title=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{document.documentElement.lang=language},[language]);
 useEffect(()=>{
  const choose=()=>{
   opener.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
   setTheme(currentTheme());
   setWelcome(false);
   setOpen(true);
  };
  window.addEventListener('duevo:choose-language',choose);
  return()=>window.removeEventListener('duevo:choose-language',choose);
 },[]);
 useEffect(()=>{
  const panel=dialog.current;
  if(!open||!panel)return;
  panel.showModal();
  title.current?.focus();
  return()=>{
   panel.close();
   opener.current?.focus();
  };
 },[open]);

 function chooseLanguage(selected:Language){
  setLanguage(selected);
  const {pathname,search,hash}=window.location;
  const destination=publicLanguageDestination(pathname,selected);
  if(destination&&destination!==pathname){
   window.location.assign(destination+search+hash);
  }else{
   setOpen(false);
  }
 }
 return <><div className={open?'du-language-background-paused':undefined} inert={open}>{children}</div>
 <dialog ref={dialog} className="du-language-dialog" data-theme={theme} data-welcome={welcome||undefined} aria-labelledby="du-language-title" aria-describedby={welcome?'du-language-description':undefined} onCancel={()=>setOpen(false)}>
  <img className="du-language-logo" src="/rivse-wordmark-original-r.png" width={142} height={48} alt="Rivse"/>
  {welcome?<div className="du-language-welcome" lang="en">
   <h2 id="du-language-title" ref={title} tabIndex={-1}>Stay ahead of <span>expiry dates.</span></h2>
   <p id="du-language-description">Keep passports, insurance policies and other important documents in one place. Get reminders before they expire.</p>
   <p className="du-language-prompt" id="du-language-prompt">Choose your language to get started</p>
  </div>:<h2 id="du-language-title" ref={title} tabIndex={-1}><span lang="ro">Limbă</span> / <span lang="en">Language</span></h2>}
  <div className="du-language-options" role="group" aria-labelledby={welcome?'du-language-prompt':'du-language-title'}>
   <button type="button" lang="ro" onClick={()=>chooseLanguage('ro')}>
    <span className="du-language-code" aria-hidden="true">RO</span>
    <span>Română</span>
    <ArrowUpRight size={17} aria-hidden="true"/>
   </button>
   <button type="button" lang="en" onClick={()=>chooseLanguage('en')}>
    <span className="du-language-code" aria-hidden="true">EN</span>
    <span>English</span>
    <ArrowUpRight size={17} aria-hidden="true"/>
   </button>
  </div>
  <button type="button" className="du-language-close" aria-label={language==='ro'?'Închide':'Close'} onClick={()=>setOpen(false)}><X size={19}/></button>
 </dialog></>;
}
