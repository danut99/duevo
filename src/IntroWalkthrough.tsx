import {tr} from './i18n.ts';
import {useState} from 'react';
import {ArrowLeft,ArrowRight,BellRing,Car,CheckCircle2,CreditCard,Globe,IdCard,ShieldCheck,Sparkles} from 'lucide-react';
const steps = [
 {
  label: 'Adaugi polița',
  summary: 'Salvezi data din poliță',
  title: 'Când expiră RCA-ul?',
  accent: 'Salvează data din poliță.',
  text: 'Urmează să pleci la drum în weekend și vrei să știi dacă RCA-ul mai e valabil. Adaugă data expirării la mașina ta ca s-o găsești ușor data viitoare.',
 },
 {
  label: 'Verifici termenul',
  summary: 'Vezi câte zile mai ai',
  title: 'RCA-ul expiră în 9 zile.',
  accent: 'Ai timp să compari ofertele.',
  text: 'Deschizi Rivse și vezi câte zile mai ai până expiră polița. Poți verifica dacă acoperă tot weekendul și îți poți face timp să o reînnoiești înainte de plecare.',
 },
 {
  label: 'Primești alerta',
  summary: 'Reînnoiești la timp',
  title: 'Te pregătești de plecare.',
  accent: 'Rivse îți amintește de poliță.',
  text: 'Cu o săptămână înainte de expirare, primești alerta pe care ai ales-o. După ce cumperi polița nouă, actualizezi data în Rivse pentru următoarea reamintire.',
 },
];
const internationalSteps = [
 {
  Icon: CreditCard,
  label: 'Subscriptions',
  summary: 'Next payment and monthly total',
  title: 'You meant to cancel the free trial.',
  accent: 'Then the charge showed up.',
  text: 'The trial ended and your card was charged 24 USD for a yearly plan. Save the trial in Subscriptions to see what it adds to your monthly total. Set a reminder in the subscription to get a heads-up before you’re billed.',
  Illustration: SubscriptionExample,
 },
 {
  Icon: Car,
  label: 'Vehicle inspection',
  summary: 'Avoid a late renewal',
  title: 'Inspection due soon?',
  accent: 'Give yourself time to book.',
  text: 'Driving with an expired inspection can mean a fine. Save your inspection date, whether it’s a HU (TÜV), contrôle technique, ITV, revisione or MOT. Choose when to get a reminder by email or web push so you have time to book.',
  Illustration: InspectionExample,
 },
 {
  Icon: IdCard,
  label: 'Travel documents',
  summary: 'Check them before booking',
  title: 'Planning a trip?',
  accent: 'Check your passport or ID first.',
  text: 'A passport or ID card that doesn’t meet entry rules can stop you at the gate. Check what your destination accepts, save the expiry date and set a reminder with enough time to renew.',
  Illustration: TravelExample,
 },
];

export default function IntroWalkthrough({signedIn, international = false}:{signedIn:boolean;international?:boolean}){
 const [step,setStep]=useState(0);
 const visibleSteps = international ? internationalSteps : steps;
 const current = visibleSteps[step];
 const {Illustration} = internationalSteps[step];
 return <section className="ep-walkthrough" aria-labelledby="walkthrough-heading">
  <div className="ep-walk-heading">
   <div className="ep-section-heading ep-uppercase">
    <h2 id="walkthrough-heading">{tr("Cum funcționează")}</h2>
    {!international && <span>{tr("3 PAȘI SIMPLI")}</span>}
   </div>
   <p className="ep-walk-lead">{international ? 'Track a payment or set an expiry reminder.' : 'Un exemplu de la salvarea poliței RCA până la reînnoire.'}</p>
  </div>
  <div className="ep-walk-tabs" role="group" aria-label={international ? 'Choose an example' : tr("Pașii demonstrației")}>
   {visibleSteps.map((item,i)=>{
    const ExampleIcon = internationalSteps[i].Icon;
    return <button key={item.label} type="button" aria-pressed={step===i} onClick={()=>setStep(i)}>
     <span className="ep-step-number" aria-hidden="true">{international ? <ExampleIcon size={16}/> : `0${i+1}`}</span>
     <span className="ep-step-copy"><strong>{tr(item.label)}</strong><small>{tr(item.summary)}</small></span>
    </button>;
   })}
  </div>
  <div className="ep-walk-copy">
   <div className="ep-walk-description" aria-live="polite">
    {!international && <small>0{step+1} / 03 • {tr(current.label)}</small>}
    <h3>{tr(current.title)}<br/><span>{tr(current.accent)}</span></h3>
    <p>{tr(current.text)}</p>
   </div>
   <div className="ep-walk-controls">
    {step>0&&<button type="button" className="ep-icon-button" aria-label={international ? 'Previous example' : tr("Pasul anterior")} onClick={()=>setStep(step-1)}><ArrowLeft size={18}/></button>}
    {step<visibleSteps.length-1 ? <button type="button" className="ep-secondary" onClick={()=>setStep(step+1)}>{international ? 'Next example' : tr("Pasul următor")} <ArrowRight size={17}/></button>
     : <a className="ep-secondary" href={signedIn ? (international ? '/app' : '/documents') : '/register'}>{signedIn ? tr("Deschide portofelul") : international ? 'Create a free account' : tr("Creează cont")}<CheckCircle2 size={17}/></a>}
   </div>
  </div>
 <div className="ep-walk-visual" aria-label={`${tr("Exemplu")}: ${tr(current.label)}`}>
 {international ? <div className="ep-walk-stage rivse-en-walk-example">
  <div className="ep-between ep-walk-mini"><span>{current.label}</span><b>Example</b></div>
  <Illustration/>
 </div> : step===0?<div className="ep-walk-stage"><div className="ep-between ep-walk-mini"><span>{tr("DOSARE INTELIGENTE")}</span><b>{tr("+1 ACT SALVAT")}</b></div><div className="ep-walk-document ep-walk-float"><span className="ep-walk-icon"><ShieldCheck size={20}/></span><div><strong>{tr("Asigurare RCA")}</strong><small>{tr("BN 24 EXP • 12 LUNI")}</small></div><b>{tr("AUTO")}</b></div><div className="ep-walk-connector"><svg viewBox="0 0 280 56" fill="none" aria-hidden="true"><path d="M74 4C74 30 198 24 198 52" stroke="#ff5d1f" strokeWidth="2.2" strokeDasharray="4 5" className="ep-walk-dash"/><circle cx="74" cy="4" r="4" fill="#ff5d1f"/><circle cx="136" cy="28" r="11" fill="#18181c" stroke="#ff5d1f"/><circle cx="198" cy="52" r="4" fill="#10b981"/></svg><Sparkles size={14}/></div><div className="ep-walk-folder"><i/><div><span className="ep-walk-icon"><Car size={20}/></span><span><strong>{tr("Auto & Vehicul")}</strong><small>{tr("RCA • ITP • Rovinietă")}</small></span><b>{tr("4 acte")}</b></div></div></div>:step===1?<div className="ep-walk-stage"><div className="ep-walk-document"><span className="ep-walk-icon"><ShieldCheck size={20}/></span><div><strong>{tr("Asigurare RCA")}</strong><small>{tr("BN 24 EXP")}</small></div><b>{tr("ÎN 9 ZILE")}</b></div><div className="ep-walk-arc"><svg viewBox="0 0 280 92" fill="none" aria-hidden="true"><path d="M22 68Q140 8 258 68" stroke="#36363f" strokeWidth="2.4" strokeDasharray="4 5"/><path d="M22 68Q112 22 192 44" stroke="#ff5d1f" strokeWidth="2.8" strokeDasharray="4 5" className="ep-walk-dash"/><circle cx="22" cy="68" r="5" fill="#18181b" stroke="#10b981" strokeWidth="2.5"/><circle cx="192" cy="44" r="10" fill="#ff5d1f" fillOpacity=".22"/><circle cx="192" cy="44" r="5.5" fill="#ff5d1f" stroke="white" strokeWidth="2"/><circle cx="258" cy="68" r="5" fill="#18181b" stroke="#71717a" strokeWidth="2"/></svg><span className="ep-walk-float">{tr("92% timp scurs")}</span></div><div className="ep-walk-dates"><div><small>{tr("EMIS LA")}</small><strong>{tr("01 DEC 2025")}</strong></div><div><small>{tr("EXPIRĂ LA")}</small><strong>{tr("30 NOI 2026")}</strong></div></div></div>:<div className="ep-walk-stage"><div className="ep-between ep-walk-mini"><span>{tr("TIMELINE MEMENTO")}</span><b>{tr("EXEMPLU")}</b></div><div className="ep-walk-timeline"><svg viewBox="0 0 8 180" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M4 0V180" stroke="#ff5d1f" strokeWidth="2" strokeDasharray="4 5" className="ep-walk-dash"/></svg><div className="ep-walk-node"><i/><span><strong>{tr("Cu 30 zile înainte")}</strong><small>{tr("Memento preventiv")}</small></span><b>{tr("-30Z")}</b></div><div className="ep-walk-node ep-walk-notification ep-walk-float"><i/><span className="ep-walk-icon"><BellRing size={18}/></span><span><strong>{tr("RCA expiră în curând")}</strong><small>{tr("Email sau notificare")}</small></span><b>{tr("ACUM")}</b></div><div className="ep-walk-node ep-walk-renewed"><i/><CheckCircle2 size={18}/><strong>{tr("Dată de expirare actualizată")}</strong><b>{tr("OK")}</b></div></div></div>}
 {!international && <p className="ep-walk-disclaimer">{tr("Exemplu ilustrativ · email pe adresa verificată, notificări activate pe dispozitiv")}</p>}</div></section>;
}

function SubscriptionExample() {
 return <>
  <div className="ep-walk-document">
   <span className="ep-walk-icon"><CreditCard size={20} aria-hidden="true"/></span>
   <div><strong>Free trial</strong><small>First payment · 18 March</small></div>
   <b>24 USD / year</b>
  </div>
  <dl className="rivse-en-payment-summary">
   <div><dt>Reminder before payment</dt><dd>16 March</dd></div>
   <div><dt>Estimated monthly total</dt><dd>2 USD</dd></div>
  </dl>
 </>;
}

function InspectionExample() {
 return <ol className="ep-walk-timeline rivse-en-inspection-timeline">
  <li className="ep-walk-node ep-walk-notification">
   <i aria-hidden="true"/>
   <span className="ep-walk-icon"><BellRing size={16} aria-hidden="true"/></span>
   <span><strong>Reminder to book</strong><small>14 days before expiry</small></span>
   <b>4 March</b>
  </li>
  <li className="ep-walk-node">
   <i aria-hidden="true"/>
   <span><strong>Inspection expires</strong><small>Book before this date</small></span>
   <b>18 March</b>
  </li>
 </ol>;
}

function TravelExample() {
 return <div className="rivse-en-travel-visual">
  <div className="rivse-en-passport">
   <Globe size={30} aria-hidden="true"/>
   <strong>Passport</strong>
  </div>
  <dl className="rivse-en-travel-dates">
   <div><dt>Expires</dt><dd>30 September</dd></div>
   <div><dt>Reminder to check entry rules</dt><dd>2 July</dd></div>
  </dl>
 </div>;
}
