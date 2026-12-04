import {useEffect,useMemo,useRef,useState} from 'react';
import {ChevronDown,CreditCard,Plus,Pencil,Settings2,Trash2} from 'lucide-react';
import {supabase} from './supabase';
import {getCountry,getLanguage,tr,locale} from './i18n';
import DocumentSaved from './DocumentSaved';
import ReminderDelivery from './ReminderDelivery';
import type {ReminderItem} from './next-reminder';
import {dateOnly} from './reminder-utils';
import {daysUntil} from './PocketUI';
import './subscriptions.css';

const internationalServices=[
 {name:'Netflix',mark:'N',color:'#e50914'},
 {name:'Spotify',mark:'♪',color:'#168848'},
 {name:'YouTube Premium',mark:'▶',color:'#e62117'},
 {name:'Disney+',mark:'D+',color:'#5666d7'},
 {name:'HBO Max',mark:'M',color:'#7954dc'},
 {name:'Apple Music',mark:'♫',color:'#ec4b67'},
 {name:'ChatGPT',mark:'✳',color:'#15816b'},
 {name:'Google One',mark:'G',color:'#4285f4'},
];
const services=[
 ...internationalServices,
 {name:'Digi',mark:'D',color:'#1683bb'},
 {name:'Orange',mark:'O',color:'#e87300'},
 {name:'Vodafone',mark:'V',color:'#df1515'},
 {name:'YOXO',mark:'Y',color:'#e65c20'},
];
function ServiceIcon({name}:{name:string}){
 const normalizedName=name.trim().toLowerCase();
 const catalogName=normalizedName==='max'?'hbo max':normalizedName;
 const service=services.find(item=>item.name.toLowerCase()===catalogName);
 return <span className="du-sub-avatar" aria-hidden="true" style={service?{background:service.color,color:'#fff'}:undefined}>{service?.mark||Array.from(name.trim())[0]?.toLocaleUpperCase(locale())}</span>;
}
const management:Record<string,string>={'netflix':'https://help.netflix.com/en/node/407','spotify':'https://support.spotify.com/us/article/cancel-premium/','chatgpt':'https://help.openai.com/en/articles/7232927-canceling-your-chatgpt-subscription'};
type BillingChannel='direct'|'apple'|'google'|'other';
type Mode='renewal'|'trial';
type Subscription={
 id:string;
 name:string;
 amount:number;
 currency:string;
 interval_months:number;
 next_date:string;
 cancelled_at?:string|null;
 trial_ends_on?:string|null;
 cancel_by?:string|null;
 billing_channel?:BillingChannel;
 management_url?:string|null;
 reminder_days?:number[];
};
const channels:Record<BillingChannel,string>={
 other:'Necunoscut sau alt furnizor',direct:'Direct la furnizor',apple:'Apple App Store',google:'Google Play',
};
const reminderOptions=[1,3,7,30];
const defaults:Record<Mode,number[]>={trial:[3,1],renewal:[7,1]};
const currencies=['RON','EUR','USD','GBP','CHF','CAD','AUD','NZD','PLN','CZK','HUF','DKK','NOK','SEK','JPY','INR','BRL','MXN','SGD','ZAR'];
const currencyByRegion:Record<string,string>={
 US:'USD',GB:'GBP',CH:'CHF',CA:'CAD',AU:'AUD',NZ:'NZD',PL:'PLN',CZ:'CZK',HU:'HUF',
 DK:'DKK',NO:'NOK',SE:'SEK',JP:'JPY',IN:'INR',BR:'BRL',MX:'MXN',SG:'SGD',ZA:'ZAR',
 AT:'EUR',BE:'EUR',DE:'EUR',ES:'EUR',FI:'EUR',FR:'EUR',GR:'EUR',IE:'EUR',IT:'EUR',NL:'EUR',PT:'EUR',
};
function defaultCurrency() {
 if(getCountry()==='RO')return 'RON';
 const region=new Intl.Locale(navigator.language).region;
 return region ? currencyByRegion[region]||'' : '';
}
const formatAmount=(item:Subscription)=>new Intl.NumberFormat(locale(),{style:'currency',currency:item.currency}).format(Number(item.amount));
const formatDate=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString(locale(),{day:'numeric',month:'short',year:'numeric'});

function httpsUrl(value:string){
 try{
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;
 }catch{return null;}
}

function billingLink(item:Subscription){
 if(item.billing_channel==='apple')return {title:'Apple App Store',url:'https://account.apple.com/account/manage/section/subscriptions'};
 if(item.billing_channel==='google')return {title:'Google Play',url:'https://play.google.com/store/account/subscriptions'};
 const custom=item.management_url&&httpsUrl(item.management_url);
 if(custom)return {title:tr('Deschide pagina furnizorului'),url:custom};
 const provider=Object.hasOwn(management,item.name.trim().toLowerCase())?management[item.name.trim().toLowerCase()]:undefined;
 if(provider)return {title:tr('Instrucțiuni furnizor'),url:provider};
 return null;
}

function subscriptionReminder(item:Subscription):ReminderItem|null{
 const days=item.reminder_days||[];
 if(item.cancelled_at||!days.length)return null;
 return {name:item.name,expires:item.cancel_by||item.trial_ends_on||item.next_date,days:Math.max(...days),reminderDays:days};
}

export default function Subscriptions({profileId,summary=false,onOpen,startAdding=false,focusId,openSettings,onSaved}:{
 profileId:string;summary?:boolean;onOpen?:()=>void;startAdding?:boolean;focusId?:string;openSettings?:()=>void;onSaved?:()=>void;
}){
 const suggestions=getLanguage()==='en'?internationalServices:services;
 const [items,setItems]=useState<Subscription[]>([]);
 const [editing,setEditing]=useState<Subscription|null>(null);
 const [mode,setMode]=useState<Mode|null>(startAdding?'renewal':null);
 const [serviceName,setServiceName]=useState('');
 const [currency,setCurrency]=useState(defaultCurrency);
 const [reminderDays,setReminderDays]=useState(defaults.renewal);
 const formHeading=useRef<HTMLHeadingElement>(null);
 const savedNotice=useRef<HTMLDivElement>(null);
 const [paymentChannel,setPaymentChannel]=useState<BillingChannel>('other');
 const [upcomingDays,setUpcomingDays]=useState(30);
 const [saved,setSaved]=useState<Subscription|null>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const savedReminder=useMemo(()=>saved?subscriptionReminder(saved):null,[saved]);

 useEffect(()=>{
  let active=true;
  if(!supabase||!profileId||profileId==='legacy')return;
  void supabase.from('subscriptions').select('*').eq('profile_id',profileId).order('next_date').then(({data,error})=>{
   if(!active)return;
   if(error)setError(tr('Abonamentele nu sunt disponibile. Actualizează baza de date și încearcă din nou.'));
   else setItems(data||[]);
  });
  return()=>{active=false;};
 },[profileId]);

 useEffect(()=>{
  if(!mode)return;
  formHeading.current?.focus({preventScroll:true});
  formHeading.current?.scrollIntoView({block:'start'});
 },[mode,editing]);
 useEffect(()=>{
  if(!saved)return;
  savedNotice.current?.focus({preventScroll:true});
  savedNotice.current?.scrollIntoView({block:'center'});
 },[saved]);

 const focused=!!focusId&&items.some(item=>item.id===focusId);
 useEffect(()=>{
  if(!focused)return;
  const item=document.getElementById('subscription-'+focusId);
  item?.scrollIntoView({block:'center'});
  item?.querySelector('summary')?.focus({preventScroll:true});
 },[focusId,focused]);

 function startForm(next:Mode,item:Subscription|null=null){
  setSaved(null);
  setError('');
  setEditing(item);
  setServiceName(item?.name||'');
  setCurrency(item?.currency||defaultCurrency());
  setPaymentChannel(item?.billing_channel||'other');
  setReminderDays(item?(item.reminder_days||[]):defaults[next]);
  setMode(next);
 }
 function store(item:Subscription){
  setItems(previous=>[...previous.filter(row=>row.id!==item.id),item].sort((a,b)=>a.next_date.localeCompare(b.next_date)));
 }
 async function save(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!supabase||busy||!mode)return;
  const form=new FormData(event.currentTarget);
  const name=String(form.get('name')).trim(),amount=Number(form.get('amount'));
  const months=Number(form.get('months'));
  const trialEnd=mode==='trial'?String(form.get('trial_end')):null;
  const cancelBy=mode==='trial'?(String(form.get('cancel_by'))||null):null;
  const date=String(form.get('date')||trialEnd||'');
  const enteredUrl=String(form.get('management_url')||'').trim();
  const managementUrl=enteredUrl?httpsUrl(enteredUrl):null;
  if(!name||!Number.isFinite(amount)||amount<0||!currencies.includes(currency)||(currency==='JPY'&&!Number.isInteger(amount))
     ||!Number.isInteger(months)||months<1||months>120||!dateOnly(date)
     ||(mode==='trial'&&(!trialEnd||!dateOnly(trialEnd)||trialEnd>date||(cancelBy&&(!dateOnly(cancelBy)||cancelBy>trialEnd))))){
   setError(tr('Verifică suma, data plății și termenul de anulare.'));
   return;
  }
  if(enteredUrl&&(!managementUrl||managementUrl.length>500)){
   setError(tr('Introdu un link HTTPS valid pentru pagina furnizorului.'));
   return;
  }
  setError('');
  setBusy(true);
  try{
   const {data:{user}}=await supabase.auth.getUser();
   if(!user)throw Error();
   const values={
    name,amount,currency,interval_months:months,next_date:date,profile_id:profileId,user_id:user.id,
    trial_ends_on:trialEnd,cancel_by:cancelBy,billing_channel:paymentChannel,management_url:managementUrl,reminder_days:[...reminderDays].sort((a,b)=>b-a),
   };
   const query=editing?supabase.from('subscriptions').update(values).eq('id',editing.id).eq('profile_id',profileId):supabase.from('subscriptions').insert(values);
   const {data,error}=await query.select().single();
   if(error)throw error;
   store(data);
   setSaved(data);
   setMode(null);
   setEditing(null);
   onSaved?.();
  }catch{setError(tr('Nu am putut salva abonamentul. Încearcă din nou.'));}
  finally{setBusy(false);}
 }
 async function remove(item:Subscription){
  if(!supabase||busy||!confirm(tr('Ștergi abonamentul „{0}”?',item.name)))return;
  setSaved(null);
  setError('');
  setBusy(true);
  try{
   const {error}=await supabase.from('subscriptions').delete().eq('id',item.id).eq('profile_id',profileId);
   if(error)throw error;
   setItems(previous=>previous.filter(row=>row.id!==item.id));
  }catch{setError(tr('Nu am putut șterge abonamentul.'));}
  finally{setBusy(false);}
 }
 async function setCancelled(item:Subscription,cancelled:boolean){
  if(!supabase||busy)return;
  if(cancelled&&!confirm(tr('Marchezi abonamentul ca anulat în Rivse? Verifică mai întâi anularea la furnizor.')))return;
  setSaved(null);
  setError('');
  setBusy(true);
  try{
   const {data,error}=await supabase.from('subscriptions').update({cancelled_at:cancelled?new Date().toISOString():null})
    .eq('id',item.id).eq('profile_id',profileId).select().single();
   if(error)throw error;
   store(data);
  }catch{setError(tr('Nu am putut actualiza starea. Verifică actualizarea bazei de date.'));}
  finally{setBusy(false);}
 }

 const active=items.filter(item=>!item.cancelled_at);
 const recurring=active.filter(item=>!item.trial_ends_on);
 const totals=recurring.reduce<Record<string,number>>((acc,item)=>{
  acc[item.currency]=(acc[item.currency]||0)+Number(item.amount)/item.interval_months;
  return acc;
 },{});
 const formatTotals=(multiplier:number)=>Object.entries(totals).map(([currency,total])=>
  new Intl.NumberFormat(locale(),{style:'currency',currency}).format(total*multiplier)
 ).join(' · ');
 const today=new Date().toLocaleDateString('sv-SE');
 const nextCharges=active.filter(item=>item.next_date>=today);
 const upcoming=nextCharges.filter(item=>daysUntil(item.next_date)<=upcomingDays);

 if(summary)return <section className="ep-card du-subscriptions du-sub-summary">
  <div className="du-sub-heading">
   <div><span className="du-sub-icon"><CreditCard size={20}/></span><div><h2>{tr('Abonamente')}</h2>
    <p>{error?tr('Abonamentele nu au putut fi încărcate.'):active.length?tr('{0} abonamente urmărite',active.length):tr('Urmărește plățile recurente într-un singur loc.')}</p>
   </div></div>
   <button type="button" className="ep-secondary" onClick={onOpen}>{tr('Vezi abonamentele')}</button>
  </div>
  {recurring.length>0&&<div className="du-sub-total"><span>{tr('Estimare lunară')}</span><strong>{formatTotals(1)}</strong></div>}
  {nextCharges.slice(0,3).map(item=><div className="du-sub-summary-row" key={item.id}>
   <span>{item.name}</span><strong>{formatAmount(item)}</strong><small>{tr(item.trial_ends_on?'Prima plată:':'Plată:')} {formatDate(item.next_date)}</small>
  </div>)}
 </section>;

 return <section className="ep-card du-subscriptions">
  <div className="du-sub-heading">
   <div><span className="du-sub-icon"><CreditCard size={20}/></span><div><h2>{tr('Abonamentele mele')}</h2><p>{tr('Tot ce plătești regulat, într-un singur loc.')}</p></div></div>
   {profileId!=='legacy'&&!mode&&<div className="du-sub-actions">
    <button type="button" className="ep-primary" disabled={busy} onClick={()=>startForm('trial')}><Plus size={16}/>{tr('Adaugă perioadă de probă')}</button>
    <button type="button" className="ep-secondary" disabled={busy} onClick={()=>startForm('renewal')}><Plus size={16}/>{tr('Adaugă abonament')}</button>
   </div>}
  </div>

  {error&&<p className="ep-error" role="alert">{error}</p>}
  {profileId==='legacy'&&<p>{tr('Actualizează baza de date pentru a folosi abonamentele.')}</p>}
  {saved&&<div className="du-sub-saved" ref={savedNotice} tabIndex={-1}>
   {savedReminder&&openSettings?<DocumentSaved doc={savedReminder} openSettings={openSettings} subscription/>
    :<p role="status">{tr('„{0}” a fost salvat.',saved.name)} {tr('Reamintirile sunt oprite pentru acest abonament.')}</p>}
  </div>}

  {mode&&profileId!=='legacy'&&<form className="du-sub-form" key={(editing?.id||'new')+'-'+mode} onSubmit={save}>
   <div className="du-sub-form-title">
    <h3 ref={formHeading} tabIndex={-1}>{tr(editing?'Editează abonamentul':mode==='trial'?'Perioadă de probă nouă':'Abonament nou')}</h3>
    {!editing&&<button type="button" className="ep-secondary" disabled={busy} onClick={()=>startForm(mode==='trial'?'renewal':'trial')}>
     {tr(mode==='trial'?'Adaugă abonament':'Adaugă perioadă de probă')}
    </button>}
   </div>
   <fieldset className="du-sub-inputs" disabled={busy}>
    <label>{tr('Serviciu')}<input name="name" required maxLength={120} value={serviceName} onChange={event=>setServiceName(event.target.value)} placeholder="Netflix, Spotify…"/></label>
    {!editing&&<div className="du-service-suggestions">
     <span>{tr('Alege un serviciu sau scrie alt nume')}</span>
     <div>{suggestions.map(service=><button type="button" key={service.name} aria-pressed={serviceName===service.name} onClick={()=>setServiceName(service.name)}>
      <ServiceIcon name={service.name}/>{service.name}
     </button>)}</div>
    </div>}
    {mode==='trial'&&<div className="du-sub-fields">
     <label>{tr('Sfârșitul perioadei de probă')}<input name="trial_end" type="date" required defaultValue={editing?.trial_ends_on||''}/></label>
     <label>{tr('Anulează până la (opțional)')}<input name="cancel_by" type="date" defaultValue={editing?.cancel_by||''}/>
      <small>{tr('Reamintirile se calculează înainte de această dată sau de sfârșitul perioadei de probă.')}</small></label>
    </div>}
    <div className="du-sub-fields">
     <label>{tr(mode==='trial'?'Suma primei plăți':'Sumă')}<input name="amount" type="number" min="0" max="9999999999.99" step={currency==='JPY'?1:0.01} required defaultValue={editing?.amount}/></label>
     <label>{tr('Monedă')}<select name="currency" aria-label={tr('Monedă')} required value={currency} onChange={event=>setCurrency(event.target.value)}>
      <option value="" disabled>{tr('Alege moneda')}</option>
      {currencies.map(currency=><option key={currency}>{currency}</option>)}
     </select></label>
    </div>
    <div className="du-sub-fields">
     <label>{tr('O plată la fiecare')}<input name="months" type="number" min="1" max="120" required defaultValue={editing?.interval_months||1}/><small>{tr('luni')}</small></label>
     <label>{tr(mode==='trial'?'Data primei plăți (opțional)':'Următoarea plată')}
      <input name="date" type="date" required={mode==='renewal'} defaultValue={mode==='renewal'&&editing?.trial_ends_on?'':editing?.next_date}/>
      {mode==='trial'&&<small>{tr('Dacă lași câmpul gol, folosim data de sfârșit a perioadei de probă.')}</small>}
     </label>
    </div>
    <div className="du-sub-fields">
     <label>{tr('Cine facturează?')}<select name="billing_channel" aria-label={tr('Cine facturează?')} value={paymentChannel} onChange={event=>setPaymentChannel(event.target.value as BillingChannel)}>
      {Object.entries(channels).map(([value,label])=><option key={value} value={value}>{tr(label)}</option>)}
     </select></label>
     <fieldset className="du-sub-leads"><legend>{tr(mode==='renewal'?'Amintește-mi înainte de plată':'Amintește-mi înainte de termen')}</legend>
      {reminderOptions.map(days=><label key={days}>
       <input type="checkbox" name="reminders" value={days} checked={reminderDays.includes(days)} onChange={event=>setReminderDays(event.target.checked?[...reminderDays,days]:reminderDays.filter(day=>day!==days))}/>
       {tr('Cu {0} {1} înainte',days,tr(days===1?'zi':'zile'))}
      </label>)}
     </fieldset>
    </div>
    <ReminderDelivery enabled={reminderDays.length>0}/>
    {(paymentChannel==='other'||paymentChannel==='direct')&&<label>{tr('Link pentru gestionare (opțional)')}<input name="management_url" type="url" maxLength={500} defaultValue={editing?.management_url||''} placeholder="https://"/></label>}
    <div className="du-sub-actions">
     <button className="ep-primary">{busy?tr('Se salvează…'):tr('Salvează')}</button>
     <button type="button" className="ep-secondary" onClick={()=>{setMode(null);setEditing(null);setError('');}}>{tr('Renunță')}</button>
    </div>
   </fieldset>
  </form>}

  {recurring.length>0&&<div className="du-sub-balance">
   <div><span>{tr('Estimare lunară')}</span><strong>{formatTotals(1)}</strong></div>
   <div><span>{tr('Estimare anuală')}</span><strong>{formatTotals(12)}</strong></div>
   <small>{tr('Estimări bazate pe sumele și frecvențele introduse, nu pe plăți confirmate.')}</small>
  </div>}
  {active.length>0&&<section className="du-sub-upcoming" aria-labelledby="subscription-upcoming-title">
   <div className="du-sub-heading">
    <h3 id="subscription-upcoming-title">{tr('Plăți care urmează')}</h3>
    <div aria-label={tr('Interval pentru plăți')} role="group">
     {[7,30].map(days=><button key={days} className="ep-pill" type="button" aria-pressed={upcomingDays===days} onClick={()=>setUpcomingDays(days)}>{days} {tr('zile')}</button>)}
    </div>
   </div>
   {upcoming.length===0?<p>{tr('Nicio plată în acest interval.')}</p>:<ul>
    {upcoming.map(item=><li key={item.id}><span>{item.name} <small>{item.trial_ends_on&&tr('Prima plată')}</small></span><time dateTime={item.next_date}>{formatDate(item.next_date)}</time><strong>{formatAmount(item)}</strong></li>)}
   </ul>}
   <small>{tr('Datele plăților se actualizează manual.')}</small>
  </section>}
  {items.length===0&&!mode&&!error&&<p className="du-sub-empty">{tr('Adaugă primul abonament și vezi cât te costă lunar.')}</p>}

  <div className="du-sub-list">{items.map(item=>{
   const link=billingLink(item);
   const label=item.cancelled_at?'Ultima dată salvată:':item.trial_ends_on?'Prima plată:':'Următoarea plată:';
   return <article id={'subscription-'+item.id} key={item.id}>
    <ServiceIcon name={item.name}/>
    <div className="du-sub-name">
     <strong>{item.name} {item.cancelled_at?<em className="du-sub-cancelled">{tr('Anulat în Rivse')}</em>:item.trial_ends_on&&<em className="du-sub-cancelled">{tr('Perioadă de probă')}</em>}</strong>
     <small>{tr(label)} {formatDate(item.next_date)}</small>
     {item.trial_ends_on&&<small>{tr('Sfârșitul perioadei de probă:')} {formatDate(item.trial_ends_on)}</small>}
     {item.cancel_by&&!item.cancelled_at&&<small>{tr('Anulează până la:')} {formatDate(item.cancel_by)}</small>}
    </div>
    <div className="du-sub-amount"><strong>{formatAmount(item)}</strong><small>{tr(item.interval_months===1?'lunar':item.interval_months===12?'anual':'la {0} luni',item.interval_months)}</small></div>
    <button type="button" className="ep-icon-button" disabled={busy} aria-label={tr('Editează')+' '+item.name} onClick={()=>startForm(item.trial_ends_on?'trial':'renewal',item)}><Pencil size={16}/></button>
    <button type="button" className="ep-icon-button" disabled={busy} aria-label={tr('Șterge')+' '+item.name} onClick={()=>void remove(item)}><Trash2 size={16}/></button>
    <details className="du-sub-manage" open={item.id===focusId||undefined}>
     <summary><span className="du-manage-icon"><Settings2 size={16}/></span><span><strong>{tr('Gestionează abonamentul')}</strong><small>{tr(channels[item.billing_channel||'other'])}</small></span><ChevronDown className="du-manage-chevron" size={17}/></summary>
     <p>{tr('Anulează la furnizorul care te facturează. Rivse nu poate anula abonamentul pentru tine.')}</p>
     {link&&<a href={link.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{link.title}</a>}
     {!link&&<p>{tr('Verifică ultima chitanță ca să găsești contul sau furnizorul care te facturează.')}</p>}
     <div className="du-sub-actions">
      <button type="button" className="ep-secondary" disabled={busy} onClick={()=>void setCancelled(item,!item.cancelled_at)}>{tr(item.cancelled_at?'Marchează activ':'Am anulat la furnizor')}</button>
      {item.trial_ends_on&&!item.cancelled_at&&<button type="button" className="ep-secondary" disabled={busy} onClick={()=>startForm('renewal',item)}>{tr('Continuă ca abonament recurent')}</button>}
     </div>
    </details>
   </article>;
  })}</div>
 </section>;
}
