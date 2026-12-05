import {getLanguage,tr} from './i18n.ts';
import RenewalSuggestions from './RenewalSuggestions';
import CalendarExportCard from './CalendarExportCard';
import {useState} from 'react';
import {BellRing,CheckCircle2,RefreshCw,ShieldCheck} from 'lucide-react';
import type {Doc} from './supabase';
import {renewDocument} from './supabase';
import {docType,metrics,shortDate} from './PocketUI';
import NotificationSettings from './NotificationSettings';
import SubscriptionReminderStatus from './SubscriptionReminderStatus';
import {subscriptionPath,subscriptionReminder} from './subscription-data';
import type {Subscription} from './subscription-data';
import type {ReminderDelivery} from './reminder-delivery';

export default function AlertCenter({docs,multiple,open,onChanged,state,onStateChange,settingsFirst=false,subscriptions=[],delivery,onDeliveryChange}:{
 docs:Doc[];settingsFirst?:boolean;multiple:boolean;open:(path:string)=>void;onChanged:(doc:Doc)=>void;
 state:{filter:string};onStateChange:(state:{filter:string})=>void;subscriptions?:Subscription[];delivery?:ReminderDelivery;onDeliveryChange?:()=>void;
}){
 const {filter}=state;const setFilter=(filter:string)=>onStateChange({...state,filter});const [busy,setBusy]=useState(''),[error,setError]=useState('');
 const sorted=[...docs].sort((a,b)=>a.expires.localeCompare(b.expires)),expired=sorted.filter(d=>metrics(d).status==='expired'),expiring=sorted.filter(d=>metrics(d).status==='expiring'),urgent=[...expired,...expiring],active=urgent.length,next=urgent[0]||sorted[0];
 const [renewing,setRenewing]=useState<Doc|null>(null),[renewDate,setRenewDate]=useState('');
 async function renew(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!renewing)return;setBusy(renewing.id);setError('');try{onChanged(await renewDocument(renewing,String(new FormData(e.currentTarget).get('expires'))));setRenewing(null)}catch{setError(tr("Nu am putut salva reînnoirea. Verifică data și încearcă din nou."))}finally{setBusy('')}}
 const settings=<section className="ep-tools ep-settings-visible" aria-label={tr("Setări notificări")}><NotificationSettings docs={docs} onDeliveryChange={onDeliveryChange}/></section>;
 const subscriptionAlerts=subscriptions.flatMap(subscription=>{
  const item=subscriptionReminder(subscription);
  return item?[{subscription,item}]:[];
 }).sort((a,b)=>a.item.expires.localeCompare(b.item.expires));
 const subscriptionSection=subscriptionAlerts.length>0&&<section aria-labelledby="subscription-reminders-title">
  <div className="ep-section-heading ep-alert-group-heading"><h2 id="subscription-reminders-title">{tr('Reamintiri pentru abonamente')}</h2></div>
  <div className="du-alert-subscription-list">
   {subscriptionAlerts.map(({subscription,item})=><article className="ep-card du-alert-subscription" key={subscription.id}>
    <div>
     <h3>{subscription.name}</h3>
     <p className="du-alert-subscription-date">
      {tr(subscription.cancel_by?'Anulează până la:':subscription.trial_ends_on?'Sfârșitul perioadei de probă:':'Următoarea plată:')}{' '}
      <time dateTime={item.expires}>{shortDate(item.expires)}</time>
     </p>
     <SubscriptionReminderStatus item={item} delivery={delivery}/>
    </div>
    <button type="button" className="ep-secondary" onClick={()=>open(subscriptionPath(subscription.id))}>{tr('Vezi abonamentul')}</button>
   </article>)}
  </div>
 </section>;
 const heading=<div className="ep-screen-heading ep-reminders-heading">
  <div><h1 tabIndex={-1}>{tr("Reamintiri")}</h1><p>{tr("Alege când și cum primești reamintirile.")}</p></div>
  {!settingsFirst&&docs.length>0&&<button type="button" className="ep-secondary" onClick={()=>open('/reminders?settings=1')}>{tr('Setări de reamintiri')}</button>}
 </div>;
 const english=getLanguage()==='en';
 if(!docs.length&&(english||settingsFirst||subscriptionAlerts.length>0))return <div className="ep-screen ep-reminders">
  {heading}{settingsFirst&&settings}{subscriptionSection}{!settingsFirst&&settings}{!english&&<CalendarExportCard docs={docs}/>}
 </div>;
 return <div className="ep-screen ep-reminders">{heading}
 {settingsFirst&&settings}

 <section className="ep-card ep-alert-summary"><div className="ep-document-row"><span className={'ep-wallet-icon '+(!active?'ep-wallet-clear':'')}>{active?<BellRing size={24}/>:<ShieldCheck size={24}/>}</span><div><small>{tr("Stare portofel")}</small><h2>{active?`${active} ${active===1?tr("alertă activă"):tr("alerte active")}`:tr("Nicio alertă restantă")}</h2><p>{next?<>{tr("Următorul termen:")} <strong>{next.name}</strong> ({metrics(next).countdown})</>:tr("Toate documentele sunt valide")}</p></div></div><div className="ep-alert-filters">{[['all',tr("Toate"),urgent.length],['expired',tr("Depășite"),expired.length],['expiring',tr("Curând"),expiring.length]].map(([key,label,count])=><button key={key} className="ep-pill" aria-pressed={filter===key} onClick={()=>setFilter(String(key))}>{tr(label)}<span>{count}</span></button>)}</div></section>
 {renewing&&<form className="ep-card ep-form-card" onSubmit={renew}><h2>{tr("Reînnoiește")} {renewing.name}</h2><p>{tr("Introdu data de expirare de pe actul reînnoit.")}</p><label htmlFor="alert-renew-date">{tr("Noua dată de expirare")}</label><input id="alert-renew-date" value={renewDate} onChange={e=>setRenewDate(e.target.value)} type="date" name="expires" required min={new Date(Math.max(Date.now(),new Date(renewing.expires+'T12:00:00').getTime()+86400000)).toLocaleDateString('sv-SE')}/><RenewalSuggestions doc={renewing} onChoose={setRenewDate}/><div className="ep-term-actions"><button className="ep-primary" disabled={!!busy}>{tr("Confirmă reînnoirea")}</button><button type="button" className="ep-secondary" disabled={!!busy} onClick={()=>setRenewing(null)}>{tr("Renunță")}</button></div></form>}
 {error&&<div className="ep-error" role="alert">{error}</div>}
 {([['expired',expired],['expiring',expiring]] as const).map(([status,items])=>(filter==='all'||filter===status)&&items.length>0?<section className={status} key={status}><div className="ep-section-heading ep-alert-group-heading"><h2>{status==='expired'?tr("Acum • Termene depășite"):tr("Curând • Următoarele 30 de zile")}</h2><span>{items.length} {items.length===1?tr("termen"):tr("termene")}</span></div><div className="ep-alert-list">{items.map(doc=>{const {Icon}=docType(doc),m=metrics(doc);return <article className={'ep-card ep-alert-document '+status} key={doc.id}><div className="ep-document-row"><span className="ep-document-icon"><Icon size={18}/></span><div className="ep-document-name"><strong>{doc.name}</strong><small>{status==='expired'?doc.reference:`${doc.entryType==='other'?tr("Termen"):tr("Expiră")} ${shortDate(doc.expires)}${doc.eventTime?' · '+doc.eventTime:''}`}</small>{status==='expired'&&<small className="ep-state-text">{doc.entryType==='other'?tr("Termen depășit:"):tr("Expirat la")} {shortDate(doc.expires)}{doc.eventTime?' · '+doc.eventTime:''}</small>}</div><span className="ep-badge">{status==='expired'?m.countdown:m.badge}</span></div>{status==='expired'?<div className="ep-alert-actions">{doc.entryType!=='other'&&<button className="ep-primary" disabled={!multiple||busy===doc.id} onClick={()=>{setRenewDate('');setRenewing(doc)}}><RefreshCw size={13}/>{busy===doc.id?tr("Se salvează…"):tr("Marchează reînnoit")}</button>}<button className="ep-pill" onClick={()=>open(`/documents/${doc.id}`)}>{tr("Detalii")}</button></div>:<><div className="ep-alert-progress"><span style={{width:`${m.ratio}%`}}/></div><div className="ep-between"><button className="ep-text-button" onClick={()=>open(`/documents/${doc.id}`)}>{doc.entryType==='other'?tr("Deschide termen"):tr("Deschide document")}</button></div></>}</article>})}</div></section>:null)}
 {(filter==='expired'&&!expired.length||filter==='expiring'&&!expiring.length||!urgent.length)&&<div className="ep-card ep-empty"><CheckCircle2 className="ep-green" size={26}/><strong>{tr("Nicio alertă în această categorie")}</strong><p>{tr("Toate documentele filtrate sunt în regulă.")}</p></div>}
 {subscriptionSection}{!settingsFirst&&settings}<CalendarExportCard docs={docs}/></div>;
}


