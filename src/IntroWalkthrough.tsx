import {useState} from 'react';
import {ArrowLeft,ArrowRight,BellRing,Car,CheckCircle2,CreditCard,type LucideIcon} from 'lucide-react';
import type {Language} from './i18n';

type Example = {
 label:string;
 shortLabel:string;
 title:string;
 problem:string;
 help:string;
 record:string;
 value:string;
 details:[string,string][];
};

const examples:({Icon:LucideIcon}&Record<Language,Example>)[] = [
 {
  Icon:Car,
  ro:{
   label:'Acte și mașini',
   shortLabel:'Acte',
   title:'Ai luat biletele. Când expiră pașaportul copilului?',
   problem:'Când pregătești plecarea, verifici pașapoartele familiei și rovinieta mașinii cu care mergi. Cu două mașini, e ușor să confunzi datele.',
   help:'În Rivse vezi termenele fiecărei mașini și datele de expirare ale actelor în profilul fiecărei persoane. Regăsești și istoricul reînnoirilor și al reviziilor.',
   record:'Două mașini și două profiluri',
   value:'Termenele familiei',
   details:[['Mașina de zi cu zi','ITP · expiră pe 18 martie'],['Mașina familiei','Rovinietă · expirată'],['Profilul meu','Permis de conducere'],['Profilul copilului','Pașaport · expiră pe 22 martie']],
  },
  en:{
   label:'Documents & cars',
   shortLabel:'Documents',
   title:'You booked the trip. When does your child’s passport expire?',
   problem:'Getting ready to leave means checking the family’s passports and making sure the car you’re taking is ready. With two cars, it’s easy to mix up which one is due for inspection.',
   help:'In Rivse, you can check deadlines by vehicle and track each person’s document expiry dates in a separate profile. Look up past renewals and services too.',
   record:'Two cars and two profiles',
   value:'Family deadlines',
   details:[['Daily car','Inspection · expires 18 March'],['Family car','Vignette · expired'],['My profile','Driving licence'],['Child’s profile','Passport · expires 22 March']],
  },
 },
 {
  Icon:BellRing,
  ro:{
   label:'Termene și reamintiri',
   shortLabel:'Reamintiri',
   title:'Ți-ai amintit de service abia în seara dinainte?',
   problem:'Mâine trebuie să lași mașina la service și ai deja o întâlnire la aceeași oră. O alertă cu trei zile înainte îți lasă timp să schimbi programarea sau să rogi pe cineva să ducă mașina.',
   help:'Vezi termenele lunii și restanțele, alegi o alertă prin email sau push și adaugi programarea în calendar prin export. După vizită o marchezi ca rezolvată.',
   record:'Programare la service',
   value:'18 martie',
   details:[['Reamintire','15 martie · email și push'],['După vizită','Marchezi programarea ca rezolvată']],
  },
  en:{
   label:'Deadlines & reminders',
   shortLabel:'Reminders',
   title:'Remembered the garage appointment the night before?',
   problem:'You’re dropping the car off tomorrow and there’s already a meeting at the same time. Three days’ notice gives you time to reschedule or ask someone to take the car.',
   help:'See what’s due this month or overdue, set an email or push reminder and export the appointment to your calendar. Mark it complete after the visit.',
   record:'Garage appointment',
   value:'18 March',
   details:[['Reminder','15 March · email and push'],['After the visit','Mark the appointment complete']],
  },
 },
 {
  Icon:CreditCard,
  ro:{
   label:'Abonamente și perioade de probă',
   shortLabel:'Abonamente',
   title:'Ai convertit un PDF. Apoi a venit plata pe un an.',
   problem:'Ai uitat să anulezi perioada de probă după ce ai terminat. Între timp, 25 lei pe lună pentru muzică și 120 lei pe an pentru stocare în cloud ajung împreună la 420 lei pe an.',
   help:'Pui o alertă înainte de termenul de anulare sau de următoarea plată. Vezi când se reînnoiesc abonamentele și costul estimat pe lună și pe an.',
   record:'Perioadă de probă · prima plată pe 18 martie',
   value:'119,99 lei / an',
   details:[['Anulează până la','17 martie'],['Reamintire','14 martie'],['Abonamente active pe lună','35 lei estimat'],['Abonamente active pe an','420 lei estimat']],
  },
  en:{
   label:'Subscriptions & free trials',
   shortLabel:'Subscriptions',
   title:'You converted one PDF. Then a year’s bill showed up.',
   problem:'You finished the job and forgot to cancel the trial. Meanwhile, €10 a month for music and €60 a year for cloud storage already add up to €180 a year.',
   help:'Set a reminder before the cancellation deadline or the next charge. See when your subscriptions renew and their estimated monthly and yearly totals.',
   record:'Free trial · first charge on 18 March',
   value:'€24 / year',
   details:[['Cancel by','17 March'],['Reminder','14 March'],['Active plans per month','€15 estimated'],['Active plans per year','€180 estimated']],
  },
 },
];

export default function IntroWalkthrough({signedIn,international = false}:{signedIn:boolean;international?:boolean}){
 const [selected,setSelected]=useState(0);
 const language = international ? 'en' : 'ro';
 const current = examples[selected];
 const {Icon} = current;
 const {label,title,problem,help,record,value,details} = current[language];
 const signupHref = signedIn ? (international ? '/app' : '/documents') : '/register';
 const signupLabel = international
  ? (signedIn ? 'Open wallet' : 'Create a free account')
  : (signedIn ? 'Deschide portofelul' : 'Creează cont');

 return <section className="ep-walkthrough ep-personal-walkthrough" aria-labelledby="walkthrough-heading">
  <div className="ep-walk-heading">
   <div className="ep-section-heading ep-uppercase">
    <h2 id="walkthrough-heading">{international ? 'How it works' : 'Cum funcționează'}</h2>
   </div>
  </div>
  <div className="ep-walk-tabs" role="group" aria-label={international ? 'Choose an example' : 'Alege un exemplu'}>
   {examples.map(({Icon:ExampleIcon,[language]:example},index)=>
    <button key={example.label} type="button" aria-label={example.label} aria-pressed={selected===index}
     aria-controls="walkthrough-example" onClick={()=>setSelected(index)}>
     <span className="ep-step-number" aria-hidden="true"><ExampleIcon size={16}/></span>
     <span className="ep-step-copy" aria-hidden="true">
      <strong className="ep-walk-desktop-label">{example.label}</strong>
      <strong className="ep-walk-mobile-label">{example.shortLabel}</strong>
     </span>
    </button>
   )}
  </div>
  <div className="ep-walk-copy">
   <div className="ep-walk-description" id="walkthrough-example" aria-live="polite">
    <h3>{title}</h3>
    <p>{problem}</p>
    <p>{help}</p>
   </div>
  </div>
  <figure className="ep-walk-visual ep-walk-stage">
   <figcaption className="ep-walk-mini">{international ? 'Example' : 'Exemplu'} · {label}</figcaption>
   <div className="ep-walk-document">
    <span className="ep-walk-icon"><Icon size={20} aria-hidden="true"/></span>
    <div><strong>{record}</strong></div>
    <b>{value}</b>
   </div>
   <dl className="ep-walk-example-details">
    {details.map(([term,description])=><div key={term}><dt>{term}</dt><dd>{description}</dd></div>)}
   </dl>
  </figure>
  <div className="ep-walk-controls">
   {selected>0&&<button type="button" className="ep-icon-button" aria-label={international ? 'Previous example' : 'Exemplul anterior'} onClick={()=>setSelected(selected-1)}><ArrowLeft size={18}/></button>}
   {selected<examples.length-1
    ? <button type="button" className="ep-secondary" onClick={()=>setSelected(selected+1)}>{international ? 'Next example' : 'Exemplul următor'} <ArrowRight size={17}/></button>
    : <a className="ep-secondary" href={signupHref}>{signupLabel}<CheckCircle2 size={17}/></a>}
  </div>
 </section>;
}
