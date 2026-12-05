import {useState} from 'react';
import {BellRing,Camera,Check,Copy,Mail,MessageCircle,Music2,ShieldCheck} from 'lucide-react';
import BrandMark from './BrandMark';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';
import {useLocalePreference} from './LanguagePicker';
import {Ambient} from './PocketUI';
import {tr} from './i18n.ts';
import './pocket.css';
import './contact.css';

const email='hello.rivse@gmail.com';
export default function Contact({signedIn}:{signedIn:boolean}){
 useLocalePreference();
 const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('expiry-pocket-theme')==='carbon'?'carbon':'obsidian'}catch{return 'obsidian'}});
 const [copied,setCopied]=useState(false),[copyError,setCopyError]=useState(false);
 function toggle(){const next=theme==='carbon'?'obsidian':'carbon';setTheme(next);try{localStorage.setItem('expiry-pocket-theme',next)}catch{}}
 async function copy(){try{await navigator.clipboard.writeText(email);setCopied(true);setCopyError(false)}catch{setCopyError(true)}}
 return <div className="pocket-app ep-welcome du-contact" data-theme={theme}><Ambient/><div className="du-contact-shell">
  <SiteHeader theme={theme} onToggle={toggle} signedIn={signedIn}/>
  <main>
   <a className="du-contact-back" href={signedIn?'/documents':'/'}>{signedIn?tr('Înapoi la actele mele'):tr('Înapoi la început')}</a>
   <section className="du-contact-intro" aria-labelledby="contact-title">
    <div className="du-contact-avatar"><BrandMark size={64}/><span><MessageCircle size={18}/></span></div>
    <div><h1 id="contact-title">{tr('Contact & ajutor')}</h1><p>{tr('Ai o întrebare sau o sugestie? Suntem aici să te ajutăm.')}</p></div>
   </section>
   <div className="du-contact-grid">
    <section className="du-contact-card" aria-labelledby="contact-email">
     <div className="du-contact-row"><span className="du-contact-icon"><Mail size={21}/></span><div><h2 id="contact-email">Email</h2><a className="du-contact-email" href={'mailto:'+email}>{email}</a></div></div>
     <p className="du-contact-description">{tr('Scrie-ne despre cont, acte sau o problemă în aplicație.')}</p>
     <div className="du-contact-actions"><a className="ep-primary" href={'mailto:'+email}>{tr('Trimite un email')}</a><button type="button" className="ep-secondary" onClick={()=>void copy()} aria-label={tr('Copiază adresa de email')}>{copied?<Check size={17}/>:<Copy size={17}/>} {copied?tr('Copiat'):tr('Copiază')}</button></div>
     {(copyError||copied)&&<p className="du-contact-copy-status" role="status">{copyError?tr('Poți selecta și copia adresa de mai sus.'):tr('Adresa de email a fost copiată.')}</p>}
    </section>
    <section className="du-contact-card" aria-labelledby="contact-social">
     <h2 id="contact-social">{tr('Rețele sociale')}</h2>
     <p className="du-contact-description">{tr('Noutăți și idei pentru actele tale, la timp.')}</p>
     <div className="du-contact-social-links">
      <a className="ep-secondary" href="https://www.tiktok.com/@rivse.com" target="_blank" rel="noopener noreferrer">
       <Music2 size={18} aria-hidden="true"/> <strong>TikTok</strong> <span className="du-contact-handle">@rivse.com</span>
      </a>
      <a className="ep-secondary" href="https://www.instagram.com/rivseapp/" target="_blank" rel="noopener noreferrer">
       <Camera size={18} aria-hidden="true"/> <strong>Instagram</strong> <span className="du-contact-handle">@rivseapp</span>
      </a>
     </div>
    </section>
   </div>
   <section className="du-contact-help"><BellRing size={19}/><h2>{tr('Ai o problemă cu alertele?')}</h2><a className="ep-secondary" href={signedIn?'/reminders':'/login?next=/reminders'}>{tr('Vezi setările')}</a></section>
   <p className="du-contact-privacy"><ShieldCheck size={17}/>{tr('Pentru siguranța ta, nu trimite parole, CNP-uri sau copii ale actelor prin email.')}</p>
  </main>
  <SiteFooter/>
 </div></div>;
}
