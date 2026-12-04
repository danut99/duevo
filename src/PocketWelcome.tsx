import HeroGoogleSignIn from './HeroGoogleSignIn';
import './contact.css';
import {tr,getLanguage} from './i18n.ts';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';
import {useEffect,useRef,useState} from 'react';
import {Apple,ArrowRight,BellRing,CalendarDays,Car,Check,ChevronRight,ClipboardCheck,Cloud,CreditCard,Download,HeartPulse,IdCard,Layers,LayoutDashboard,Music2,ParkingCircle,PlayCircle,ShieldCheck,Smartphone,Sparkles,UserRound,Users,X,type LucideIcon} from 'lucide-react';
import './public-guides.css';
import {Ambient} from './PocketUI';
import HeroPreview from './HeroPreview';
import IntroWalkthrough from './IntroWalkthrough';
import InstallGuide from './InstallGuide';
import {promptInstall} from './install';
import './pocket.css';
import './intro-benefits.css';
import './intro-calendar.css';
import './english-welcome.css';
import publicContent from './public-landing-content.json';

type Benefit = {
 Icon: LucideIcon;
 short: string;
 summary: string;
 title: string;
 detail: string;
 tag: string;
 preview: {
  caption: string;
  rows: {Icon: LucideIcon; label: string; value: string; note?: string; overdue?: boolean}[];
  total?: string;
  tiles?: boolean;
 };
};

const romanianBenefits: Benefit[] = [
 {
  Icon: Users,
  short: 'Profiluri și mașini',
  summary: 'Mai multe profiluri în același cont',
  title: 'Găsești imediat actele mașinii potrivite',
  detail: 'Fiecare mașină are actele și istoricul ei de service. Pentru actele copilului poți crea un profil separat, în același cont.',
  tag: 'O evidență pentru fiecare mașină',
  preview: {
   caption: 'Exemplu de organizare',
   rows: [
    {Icon: Car, label: 'Mașina de zi cu zi', value: 'RCA · ITP'},
    {Icon: Car, label: 'Mașina familiei', value: 'Rovinietă · Service'},
    {Icon: UserRound, label: 'Profilul copilului', value: 'Pașaport'},
   ],
  },
 },
 {
  Icon: LayoutDashboard,
  short: 'Panou lunar',
  summary: 'Vezi cu ce să începi',
  title: 'Îți faci planul lunii dintr-o privire',
  detail: 'Vezi restanțele alături de termenele din luna în curs. După vizita la dentist, poți marca programarea ca rezolvată.',
  tag: 'Acte, programări și alte termene',
  preview: {
   caption: 'Exemplu de plan lunar',
   rows: [
    {Icon: IdCard, label: 'Permis de conducere', value: 'Expirat', overdue: true},
    {Icon: CalendarDays, label: 'Programare la dentist', value: '18 martie'},
    {Icon: ParkingCircle, label: 'Parcare de reședință', value: '25 martie'},
   ],
  },
 },
 {
  Icon: BellRing,
  short: 'Alerte personalizate',
  summary: 'Email sau notificări în browser',
  title: 'Alegi când și cum primești alertele',
  detail: 'Poți pune mai multe alerte pentru același termen. Alegi să le primești prin email, prin notificări în browser sau prin ambele.',
  tag: 'Email și notificări în browser',
  preview: {
   caption: 'Exemplu de alerte înainte de expirarea ITP-ului',
   tiles: true,
   rows: [
    {Icon: CalendarDays, label: 'Îți faci programarea', value: 'Cu 30 de zile înainte'},
    {Icon: BellRing, label: 'Verifici programarea', value: 'Cu 7 zile înainte'},
   ],
  },
 },
 {
  Icon: CreditCard,
  short: 'Abonamente',
  summary: 'Următoarea plată și totalul lunar',
  title: 'Vezi cât te costă abonamentele împreună',
  detail: 'Salvezi suma, frecvența și data următoarei plăți. Rivse împarte costul anual la 12 și îl adaugă la plățile lunare pentru estimare.',
  tag: 'Total lunar estimat',
  preview: {
   caption: 'Exemplu de cost lunar',
   total: '35 lei / lună',
   rows: [
    {Icon: Music2, label: 'Muzică', note: 'Următoarea plată: 12 martie', value: '25 lei / lună'},
    {Icon: Cloud, label: 'Stocare în cloud', note: 'Următoarea plată: 25 martie', value: '120 lei / an'},
   ],
  },
 },
];
const romanianVehicleChecks = [
 { ...publicContent.ro.checks.rca, Icon: ShieldCheck },
 { ...publicContent.ro.checks.itp, Icon: ClipboardCheck },
 { ...publicContent.ro.checks.rovinieta, Icon: Car },
];
const internationalBenefits: Benefit[] = [
 {
  Icon: Users,
  short: 'Profiles & cars',
  summary: 'Multiple profiles and cars in one account',
  title: 'One account for your family and your cars',
  detail: 'Switch between profiles for different people. Add multiple cars to a profile and keep each car’s documents, reminders and service history together.',
  tag: 'Profiles & cars',
  preview: {
   caption: 'Example wallets',
   rows: [
    {Icon: Car, label: 'My wallet', value: 'Daily car · Family car'},
    {Icon: UserRound, label: 'Alex’s wallet', value: 'Personal documents'},
   ],
  },
 },
 {
  Icon: BellRing,
  short: 'Reminders',
  summary: 'A heads-up before the deadline',
  title: 'A reminder early enough to act on',
  detail: 'Set one or more reminders for a saved deadline. Choose how far ahead they arrive and enable email reminders, web push notifications, or both.',
  tag: 'Email & web push',
  preview: {
   caption: 'Example reminder schedule',
   tiles: true,
   rows: [
    {Icon: CalendarDays, label: 'First reminder', value: '30 days before'},
    {Icon: BellRing, label: 'Follow-up', value: '7 days before'},
   ],
  },
 },
 {
  Icon: LayoutDashboard,
  short: 'Dashboard',
  summary: 'See what to handle first',
  title: 'Know what needs your attention first',
  detail: 'Overview puts overdue items first and shows what’s due this month. Mark appointments and other tasks done after you handle them.',
  tag: 'Monthly plan',
  preview: {
   caption: 'Example monthly plan',
   rows: [
    {Icon: ParkingCircle, label: 'Parking permit', value: 'Overdue', overdue: true},
    {Icon: CalendarDays, label: 'Dentist appointment', value: '18 March'},
   ],
  },
 },
 {
  Icon: CreditCard,
  short: 'Monthly spending',
  summary: 'See what your plans add up to',
  title: 'See what your subscriptions add up to',
  detail: 'Rivse works out a monthly estimate from the prices and billing cycles you enter, including yearly plans. Totals are shown per currency.',
  tag: 'Monthly estimate',
  preview: {
   caption: 'Example monthly estimate',
   total: '15 USD',
   rows: [
    {Icon: Music2, label: 'Music plan', value: '10 USD / month'},
    {Icon: Cloud, label: 'Cloud storage', value: '60 USD / year'},
   ],
  },
 },
 {
  Icon: Layers,
  short: 'Other documents',
  summary: 'Licences, permits and more',
  title: 'Keep the rest of your paperwork in view',
  detail: 'Give each record a name and a date. You can also add a custom deadline and choose when Rivse should remind you.',
  tag: 'Custom deadlines',
  preview: {
   caption: 'Examples of what you can track',
   rows: [
    {Icon: IdCard, label: 'Driving licence', value: 'Personal'},
    {Icon: HeartPulse, label: 'Health card', value: 'Personal'},
    {Icon: ParkingCircle, label: 'Parking permit', value: 'Vehicle'},
   ],
  },
 },
];
const internationalSituations = [
 {
  Icon: Car,
  question: 'Inspection or car insurance expired?',
  consequence: 'Driving with either out of date can lead to a fine.',
 },
 {
  Icon: IdCard,
  question: 'Passport or national ID card expiring soon?',
  consequence: 'Check which document your destination accepts and how long it must be valid.',
 },
 {
  Icon: CreditCard,
  question: 'Ever forgotten to cancel a free trial?',
  consequence: 'See the next payment date and what you spend each month.',
 },
];
const romanianSituations = [
 {
  Icon: Car,
  question: 'Ți-a expirat ITP-ul sau RCA-ul fără să-ți dai seama?',
  consequence: 'Dacă circuli, riști o amendă. Când expiră ITP-ul, se suspendă și înmatricularea.',
 },
 {
  Icon: ShieldCheck,
  question: 'Ai crezut că rovinieta mai e valabilă?',
  consequence: 'Pe drumurile unde e obligatorie, lipsa ei te poate costa o amendă.',
 },
 {
  Icon: IdCard,
  question: 'Ai biletele, dar buletinul sau pașaportul a expirat?',
  consequence: 'Poți rata plecarea dacă nu ai un document valabil acceptat la destinație.',
 },
 {
  Icon: CreditCard,
  question: 'Ai fost taxat pentru un abonament de care uitaseși?',
  consequence: 'Vezi când vine următoarea plată și cât te costă abonamentele în medie pe lună.',
 },
];
export default function PocketWelcome({signedIn,onGoogleSignIn,googleBusy,authError}:{signedIn:boolean;onGoogleSignIn?:()=>void;googleBusy?:boolean;authError?:string}){
 const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('expiry-pocket-theme')==='carbon'?'carbon':'obsidian'}catch{return 'obsidian'}}),[index,setIndex]=useState(0),[modal,setModal]=useState(false),[platform,setPlatform]=useState(''),[copied,setCopied]=useState(false);
 const close=useRef<HTMLButtonElement>(null),opener=useRef<HTMLElement|null>(null);
 const international = getLanguage() === 'en';
 const landingContent = publicContent[international ? 'en' : 'ro'];
 const landingBenefits = international ? internationalBenefits : romanianBenefits;
 const situations = international ? internationalSituations : romanianSituations;
 const active = landingBenefits[index] ?? landingBenefits[0], {Icon, preview} = active;

 function toggle(){const value=theme==='obsidian'?'carbon':'obsidian';setTheme(value);try{localStorage.setItem('expiry-pocket-theme',value)}catch{}}
 async function show(value=''){
  opener.current=document.activeElement as HTMLElement;
  if(value==='Android'&&/Android/i.test(navigator.userAgent)&&await promptInstall())return;
  setPlatform(value);setCopied(false);setModal(true);
 }
 useEffect(()=>{if(!modal)return;const previous=document.body.style.overflow;document.body.style.overflow='hidden';close.current?.focus();const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setModal(false);if(e.key==='Tab'){const items=Array.from(document.querySelectorAll<HTMLElement>('.ep-install-modal button,.ep-install-modal a'));const first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}};window.addEventListener('keydown',escape);return()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',escape);opener.current?.focus()}},[modal]);
 async function copy(){try{await navigator.clipboard.writeText(location.origin);setCopied(true)}catch{setCopied(false)}}
 const installModal=modal&&<div className="ep-install-overlay" onClick={e=>{if(e.target===e.currentTarget)setModal(false)}}><section className="ep-install-modal" role="dialog" aria-modal="true" aria-labelledby="install-title"><header><span><Smartphone size={18}/></span><h2 id="install-title">{platform==='iOS'?tr("Instalează pe iPhone"):platform==='Android'?tr("Instalează pe Android"):tr("Linkul aplicației")}</h2><button ref={close} aria-label={tr("Închide")} onClick={()=>setModal(false)}><X size={16}/></button></header><InstallGuide platform={platform} copied={copied} onCopy={copy}/></section></div>;
 return <div className={`pocket-app ep-welcome ep-intro-v2 ${international ? 'ep-welcome-en' : 'ep-welcome-ro'}`} data-theme={theme}><Ambient/><div className="ep-app-shell"><SiteHeader theme={theme} onToggle={toggle} signedIn={signedIn}/>
 <main className="ep-intro-main">
 <section className="ep-landing-hero" aria-labelledby="welcome-heading"><div className="ep-hero-content">
  <div className="ep-intro-hero">
   <div>
    {international ? <span className="ep-intro-label rivse-en-free"><Check size={14} aria-hidden="true"/>Free to use right now</span>
     : <span className="ep-intro-label"><Sparkles size={12} aria-hidden="true"/>Cont gratuit</span>}
    <h1 id="welcome-heading">{landingContent.heading[0]}<br/><span>{landingContent.heading[1]}</span></h1>
    <p className="ep-hero-description">{landingContent.description}</p>
    <ul className="ep-hero-situations">
     {situations.map(({Icon: SituationIcon, question, consequence}) => <li key={question}>
      <SituationIcon size={17} aria-hidden="true"/>
      <span><strong>{question}</strong> {consequence}</span>
     </li>)}
    </ul>
   </div>
   <HeroPreview international={international}/>
  </div>
  {signedIn ? <a className="ep-intro-start" href={international ? '/app' : '/documents'}><span className="ep-intro-start-icon"><ArrowRight size={22}/></span><span><strong>{tr("Deschide Portofelul")}</strong><small>{international ? tr("Vezi ce expiră și ce urmează") : 'Acte, mașini și abonamente'}</small></span><ChevronRight size={18}/></a>
   : international ? <div className="ep-auth-actions rivse-en-signup">
    <HeroGoogleSignIn onClick={onGoogleSignIn} busy={googleBusy} error={authError} emailHref="/register"/>
    <p>No payment card required.</p>
   </div> : <HeroGoogleSignIn onClick={onGoogleSignIn} busy={googleBusy} error={authError}/>}
</div></section> <section className="ep-everywhere" aria-labelledby="everywhere-title"><div className="ep-section-heading ep-uppercase"><h2 id="everywhere-title">{tr("Cu tine, oriunde")}</h2><span className="ep-mono">{tr("TELEFON & CALENDAR")}</span></div><p className="ep-everywhere-lead">{tr("Actele la îndemână. Termenele, în programul tău.")}</p><div className="ep-everywhere-content"><div className="ep-download"><div className="ep-download-heading"><span className="ep-download-icon"><Smartphone size={17}/></span><div><h2>{tr("Rivse pe telefonul tău")}</h2><p>{tr("iOS & Android • Instalare din browser")}</p></div><button onClick={()=>show()}>{tr("Link app")}</button></div><div className="ep-store-buttons"><button className="ep-install-iphone" onClick={()=>show('iOS')}><Apple size={18}/><span><small>{tr("Instalează pe")}</small><strong>{tr("iPhone (iOS)")}</strong></span><Download size={14}/></button><button className="ep-install-android" onClick={()=>show('Android')}><PlayCircle size={18}/><span><small>{tr("Instalează pe")}</small><strong>{tr("Android")}</strong></span><Download size={14}/></button></div></div>
<aside className="ep-intro-calendar-note" aria-label={tr("Export în calendar")}><CalendarDays size={19} aria-hidden="true"/><p><strong>{tr("Și în calendarul tău.")}</strong> {tr("După conectare, poți exporta termenele și reamintirile în Apple Calendar, Google Calendar sau Outlook.")}<small>{tr("Fișier .ics cu import manual.")}</small></p></aside></div></section>
 <IntroWalkthrough signedIn={signedIn} international={international}/>
 <section className="ep-benefits" aria-labelledby="benefits-heading">
  <div className="ep-section-heading ep-uppercase"><h2 id="benefits-heading">{tr("Cum te ajută")}</h2><span className="ep-orange ep-mono">{tr("Atinge un card")}</span></div>
  <div className="ep-benefit-grid">{landingBenefits.map((benefit,n)=><button key={benefit.short} type="button" aria-pressed={active===benefit} aria-controls="benefits-detail" onClick={()=>setIndex(n)}>
   <span className="ep-benefit-top" aria-hidden="true"><span className="ep-benefit-icon"><benefit.Icon size={22}/></span><span className="ep-benefit-select">{active===benefit?<Check size={13}/>:<ChevronRight size={14}/>}</span></span>
   <strong>{tr(benefit.short)}</strong><small>{tr(benefit.summary)}</small>
  </button>)}</div>
  <article className="ep-benefit-detail ep-benefit-panel" id="benefits-detail" aria-live="polite">
   <header className="ep-benefit-heading">
    <span className="ep-benefit-icon"><Icon size={22} aria-hidden="true"/></span>
    <div><span>{active.tag}</span><h3>{active.title}</h3></div>
   </header>
   <figure className="ep-benefit-preview">
    <figcaption><span>{preview.caption}</span>{preview.total && <strong>{preview.total}</strong>}</figcaption>
    <ul className={preview.tiles ? 'ep-benefit-preview-tiles' : undefined}>
     {preview.rows.map(({Icon: RowIcon,label,value,note,overdue})=><li key={label}>
      <RowIcon size={16} aria-hidden="true"/><span>{label}{note && <small>{note}</small>}</span><strong className={overdue ? 'ep-benefit-overdue' : undefined}>{value}</strong>
     </li>)}
    </ul>
   </figure>
   <p>{active.detail}</p>
  </article>
 </section>
 {international ? <section className="du-guides-intro" aria-labelledby="public-guides-title">
  <div className="du-guides-intro-heading">
   <h2 id="public-guides-title">{landingContent.guidesHeading}</h2>
   <a href={landingContent.guidesPath}>{landingContent.guidesLabel} <ArrowRight size={16} aria-hidden="true"/></a>
  </div>
  <div className="du-guides-intro-grid">{landingContent.guides.map(guide => <a key={guide.path} href={guide.path}>
   <strong>{guide.title}</strong><small>{guide.description}</small><b>Read the guide <ArrowRight size={15} aria-hidden="true"/></b>
  </a>)}</div>
  <div className="du-guides-more">
   <h2>Need guidance for your country?</h2>
   <p>Tell us the country and the document or feature you need. Please leave out personal document details.</p>
   <div><a href="mailto:hello.rivse@gmail.com?subject=Country%20guidance%20request&amp;body=Country%3A%20%0ADocument%20or%20feature%3A%20">Request guidance <ArrowRight size={16} aria-hidden="true"/></a></div>
  </div>
 </section> : <section className="du-guides-intro" aria-labelledby="guides-intro-title">
  <div className="du-guides-intro-heading">
   <h2 id="guides-intro-title">{landingContent.guidesHeading}</h2>
   <a href={landingContent.guidesPath}>{landingContent.guidesLabel} <ArrowRight size={16} aria-hidden="true"/></a>
  </div>
  <div className="du-guides-intro-grid">{romanianVehicleChecks.map(({path,title,description,Icon}) => <a key={path} href={path}>
   <span><Icon size={22} aria-hidden="true"/></span><strong>{title}</strong><small>{description}</small><b>Vezi cum verifici <ArrowRight size={15} aria-hidden="true"/></b>
  </a>)}</div>
  <div className="du-guides-more" aria-label="Ghiduri pentru reînnoire și abonamente">
   <h2>Reînnoiri, termene și abonamente</h2>
   <div>
    {landingContent.guides.map(guide => <a key={guide.path} href={guide.path}>{guide.title} <ArrowRight size={15} aria-hidden="true"/></a>)}
    {[
     ['reinnoire-permis','Permis'], ['reinnoire-pasaport','Pașaport'], ['pregatire-itp','Pregătire ITP'],
     ['reinnoire-rca','Reînnoire RCA'], ['cumpara-rovinieta','Cumpărare rovinietă'],
     ['reinnoire-casco','CASCO'], ['card-sanatate','Card de sănătate'],
    ].map(([slug,title]) => <a key={slug} href={'/ro/ghiduri/'+slug+'/'}>{title} <ArrowRight size={15} aria-hidden="true"/></a>)}
   </div>
  </div>
 </section>}
 </main><SiteFooter/></div>
 {installModal}
 </div>;
}





