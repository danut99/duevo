import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import LanguageRoot from './LanguagePicker';
import {subscribeLanguage} from './i18n';
import SiteHeader from './SiteHeader';
import PublicAnalytics from './PublicAnalytics';
import {supabase} from './supabase';
import './styles.css';
import './dark.css';
import './pocket.css';
import './carbon.css';

function PublicHeader(){
 const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('expiry-pocket-theme')==='carbon'?'carbon':'obsidian'}catch{return 'obsidian'}});
 const [signedIn,setSignedIn]=useState(false);
 useEffect(()=>{document.body.dataset.theme=theme},[theme]);
 useEffect(()=>subscribeLanguage(()=>window.dispatchEvent(new Event('rivse:language-changed'))),[]);
 useEffect(()=>{let active=true;void supabase?.auth.getSession().then(({data})=>{if(active)setSignedIn(!!data.session)}).catch(()=>{});return()=>{active=false}},[]);
 const toggle=()=>setTheme(current=>{const next=current==='carbon'?'obsidian':'carbon';try{localStorage.setItem('expiry-pocket-theme',next)}catch{}return next});
 return <div className="pocket-app rivse-public-header" data-theme={theme}><SiteHeader theme={theme} onToggle={toggle} signedIn={signedIn}/></div>;
}
const root=document.getElementById('rivse-public-header');
if(root)createRoot(root).render(<LanguageRoot>
 <PublicHeader/>
 <PublicAnalytics footerLinks={document.querySelector('.rivse-footer-links') ?? undefined}/>
</LanguageRoot>);

const vignetteCalendar = document.querySelector<HTMLFormElement>('#rovinieta-calendar');
if (vignetteCalendar) {
 void import('./rovinieta-calendar').then(({ mountRovinietaCalendar }) => mountRovinietaCalendar(vignetteCalendar));
}

const itpSearch = document.querySelector<HTMLFormElement>('#itp-station-search');
if (itpSearch) {
 void import('./itp-station-search').then(({ mountItpStationSearch }) => mountItpStationSearch(itpSearch));
}
