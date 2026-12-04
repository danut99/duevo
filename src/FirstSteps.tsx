import {useEffect,useState} from 'react';
import {ArrowRight,BellRing,CalendarDays,Car,CheckCircle2,CreditCard,IdCard,Mail} from 'lucide-react';
import {getLanguage,tr} from './i18n.ts';
import {emailSpamInstructions,getEmailConfig} from './email';
import type {EmailConfig} from './email';
import EmailTestButton from './EmailTestButton';
import {deviceSettings,enablePush,getPushConfig,pushSupported,testPush} from './push';
import type {PushConfig} from './push';
import './first-steps.css';

const englishChoices=[
 {Icon:IdCard,title:'Personal document',copy:'Passport, ID card or driving licence.',path:'/documents/new?category=Personal&onboarding=1'},
 {Icon:Car,title:'Vehicle document',copy:'Insurance, inspection or road vignette.',path:'/documents/new?category=Vehicles&onboarding=1'},
 {Icon:CalendarDays,title:'Custom deadline',copy:'An appointment or any date you want to remember.',path:'/documents/new?category=Personal&kind=OTHER&onboarding=1'},
 {Icon:CreditCard,title:'Subscription',copy:'Track free trials, renewal dates and monthly spending.',path:'/documents?category=Subscriptions&add=1'},
];

export default function FirstSteps({open,onSkip,subscriptionsAvailable=true}:{open:(path:string)=>void;onSkip:()=>void;subscriptionsAvailable?:boolean}){
 if(getLanguage()==='en')return <section className="ep-screen du-start" aria-labelledby="first-steps-title">
  <header className="du-start-intro">
   <div><h1 id="first-steps-title" tabIndex={-1}>Welcome to Rivse</h1>
   <p>Keep track of document expiry dates, appointments and recurring payments.</p></div>
   <button type="button" className="du-start-explore" onClick={onSkip}>Explore dashboard<ArrowRight size={16} aria-hidden="true"/></button>
  </header>
  <section className="du-start-tracking" aria-labelledby="first-choices-title">
   <h2 id="first-choices-title">What would you like to track?</h2>
   <ul className="du-start-choices">
    {englishChoices.filter(({Icon})=>subscriptionsAvailable||Icon!==CreditCard).map(({Icon,title,copy,path})=><li key={path}>
     <button type="button" onClick={()=>open(path)}>
      <span className="du-start-icon"><Icon size={22} aria-hidden="true"/></span>
      <span className="du-start-choice-copy"><strong>{title}</strong><small>{copy}</small></span>
      <ArrowRight className="du-start-arrow" size={18} aria-hidden="true"/>
     </button>
    </li>)}
   </ul>
  </section>
  <footer className="du-start-footer">
   <div className="du-start-reminder-option">
    <span className="du-start-icon"><BellRing size={19} aria-hidden="true"/></span>
    <div>
     <button type="button" className="du-start-reminders" aria-describedby="first-steps-reminder-description" onClick={()=>open('/reminders?settings=1')}>Set up reminders<ArrowRight size={16} aria-hidden="true"/></button>
     <p id="first-steps-reminder-description">Get an email or device notification before an expiry or deadline.</p>
    </div>
   </div>
  </footer>
 </section>;

 const choices=[
  {Icon:Car,title:'Adaugă un act auto',copy:'RCA, ITP, rovinietă sau alt act al mașinii.',path:'/documents/new?category=Vehicles&onboarding=1'},
  {Icon:IdCard,title:'Adaugă un act personal',copy:'Buletin, permis, pașaport sau alt act.',path:'/documents/new?category=Personal&onboarding=1'},
  {Icon:CalendarDays,title:'Adaugă un termen',copy:'O programare sau o altă dată importantă.',path:'/documents/new?category=Personal&kind=OTHER&onboarding=1'},
  {Icon:CreditCard,title:'Adaugă un abonament',copy:'Urmărește perioadele de probă, reînnoirile și costul lunar.',path:'/documents?category=Subscriptions&add=1'},
 ];
 return <section className="ep-screen du-start" aria-labelledby="first-steps-title">
  <header className="du-start-intro">
   <div><h1 id="first-steps-title" tabIndex={-1}>Bine ai venit în Rivse</h1>
   <p>Adaugă un act, o programare sau un abonament ca să urmărești datele importante.</p></div>
   <button type="button" className="du-start-explore" onClick={onSkip}>Explorează contul<ArrowRight size={16} aria-hidden="true"/></button>
  </header>
  <section className="du-start-tracking" aria-labelledby="first-choices-title">
   <h2 id="first-choices-title">Ce vrei să urmărești?</h2>
   <ul className="du-start-choices">
    {choices.filter(({Icon})=>subscriptionsAvailable||Icon!==CreditCard).map(({Icon,title,copy,path})=><li key={path}>
     <button type="button" onClick={()=>open(path)}>
      <span className="du-start-icon"><Icon size={22} aria-hidden="true"/></span>
      <span className="du-start-choice-copy"><strong>{title}</strong><small>{copy}</small></span>
      <ArrowRight className="du-start-arrow" size={18} aria-hidden="true"/>
     </button>
    </li>)}
   </ul>
  </section>
  <footer className="du-start-footer">
   <div className="du-start-reminder-option">
    <span className="du-start-icon"><BellRing size={19} aria-hidden="true"/></span>
    <div>
     <button type="button" className="du-start-reminders" aria-describedby="first-steps-reminder-description" onClick={()=>open('/reminders?settings=1')}>Setează reamintirile<ArrowRight size={16} aria-hidden="true"/></button>
     <p id="first-steps-reminder-description">Primești un email sau o notificare înainte de o expirare sau un termen.</p>
    </div>
   </div>
  </footer>
 </section>;
}

export function FirstAlertCheck({open,onDismiss}:{open:(path:string)=>void;onDismiss:()=>void}){
 const [email,setEmail]=useState<EmailConfig|null>(null),[push,setPush]=useState<PushConfig|null>(null),[connected,setConnected]=useState(false),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let live=true;Promise.allSettled([getEmailConfig(),getPushConfig(),deviceSettings()]).then(([e,p,d])=>{if(!live)return;if(e.status==='fulfilled')setEmail(e.value);if(p.status==='fulfilled')setPush(p.value);if(d.status==='fulfilled')setConnected(!!d.value);setReady(true)});return()=>{live=false}},[]);
 async function run(task:()=>Promise<unknown>,success:string){setBusy(true);setMessage('');setError('');try{await task();setMessage(tr(success))}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const canPush=pushSupported()&&push?.configured&&push.publicKey&&Notification.permission!=='denied';
 return <section className="du-first-alerts" aria-labelledby="first-alert-title"><header><CheckCircle2 size={22}/><div><h2 id="first-alert-title">{tr('Primul act este salvat.')}</h2><p>{tr('Verificăm și alertele?')}</p></div></header><div className="du-first-alert-options">
  <div><Mail size={19}/><strong>{tr('Email')}</strong><p>{email?.email||tr('Pe adresa contului tău.')}</p><p>{tr(emailSpamInstructions)}</p><EmailTestButton disabled={!ready||busy||!email?.configured||!email.verified||!email.preferences?.enabled} retryAt={email?.testRetryAt} label="Trimite email de test" onSend={send=>void run(send,'Emailul de test a fost trimis.')}/></div>
  <div><BellRing size={19}/><strong>{tr('Pe acest dispozitiv')}</strong><p>{connected?tr('Notificările sunt activate.'):tr('Permite notificările pentru alerte pe telefon.')}</p><button type="button" className="ep-secondary" disabled={!ready||busy||!canPush} onClick={()=>void run(async()=>{if(connected)await testPush();else{await enablePush(push!.publicKey!,[9]);setConnected(true)}},connected?'Test trimis. Verifică notificările dispozitivului.':'Notificările sunt activate.')}>{connected?tr('Trimite test'):tr('Activează notificările')}</button></div>
 </div>{error&&<p className="ep-error" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}<footer><button type="button" onClick={()=>open('/reminders?settings=1')}>{tr('Toate setările de alerte')}</button><button type="button" onClick={onDismiss}>{tr('Mai târziu')}</button></footer></section>;
}
