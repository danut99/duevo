import {useEffect,useMemo,useState} from 'react';
import {CalendarClock,Check,CheckCircle2,ChevronDown,Copy,History,Mail,MessageCircle,MessageSquareText,MoreHorizontal,Pencil,Phone,RefreshCw,RotateCcw,Trash2,X,XCircle} from 'lucide-react';
import {locale,tr} from './i18n';
import {activities,addDays,channelName,contactLinks,dayDiff,dueLabel,kindName,kindsFor,messageFor,normalizePlate,recordTitle,renewLabel,statusName,validEmail} from './business-logic';
import type {Channel,Kind,RecordEvent,RecordItem,Status} from './business-logic';
import {deleteRecord,recordAction,renewRecord,saveClient,saveRecord,saveVehicle} from './business-data';
import {formatDate,formatMoney,useBusiness} from './business-context';

type Panel='contact'|'renew'|'status'|'history'|null;
const eventLabel:Record<RecordEvent['action'],string>={created:'Termen adăugat',contacted:'Client contactat',confirmed:'Client confirmat',lost:'Marcat pierdut',reopened:'Redeschis',renewed:'Reînnoit'};
const renewSteps:Record<Kind,[number,string][]>={RCA:[[6,'+6 luni'],[12,'+1 an']],ITP:[[12,'+1 an'],[24,'+2 ani']],CAS:[[12,'+1 an']],ROV:[[1,'+1 lună'],[12,'+1 an']],REV:[[6,'+6 luni'],[12,'+1 an']],OTHER:[[1,'+1 lună'],[12,'+1 an']]};
function addMonths(iso:string,months:number){const [y,m,d]=iso.split('-').map(Number),value=new Date(Date.UTC(y,m-1+months,1));value.setUTCDate(Math.min(d,new Date(Date.UTC(y,m+months,0)).getUTCDate()));return value.toISOString().slice(0,10)}

export function RecordRow({item,compact=false,showClient=true}:{item:RecordItem;compact?:boolean;showClient?:boolean}){
 const store=useBusiness(),{profile,today,clientById,vehicleById,events,busy}=store;
 const [panel,setPanel]=useState<Panel>(null),[editing,setEditing]=useState(false);
 const client=clientById.get(item.client_id),vehicle=item.vehicle_id?vehicleById.get(item.vehicle_id):undefined;
 const days=dayDiff(item.due_date,today),urgency=item.status==='lost'?'lost':days<0?'overdue':days<=7?'week':days<=30?'month':'later';
 const toggle=(next:Panel)=>setPanel(panel===next?null:next);
 if(editing)return <RecordForm item={item} onDone={()=>setEditing(false)}/>;
 return <article className={'du-biz-record is-'+urgency+(compact?' is-compact':'')}>
  <div className="du-biz-record-main">
   <span className={'du-biz-kind kind-'+item.kind.toLowerCase()}>{item.kind==='OTHER'?tr('ALT'):item.kind==='CAS'?'CASCO':item.kind}</span>
   <div className="du-biz-record-who">
    {showClient?<button type="button" className="du-biz-link" onClick={()=>store.go('/business/app/clienti/'+item.client_id)}>{client?.name||tr('Client')}</button>:<strong>{recordTitle(item)}</strong>}
    <small>{showClient&&item.kind==='OTHER'&&item.label?<>{item.label} · </>:null}{vehicle?<span className="du-biz-plate">{vehicle.plate}</span>:tr('Fără vehicul')}{vehicle?.model&&<> · {vehicle.model}</>}{item.amount!==null&&<> · {formatMoney(item.amount,item.currency)}</>}</small>
   </div>
   <div className="du-biz-record-due"><span className="du-biz-due-pill">{item.status==='lost'?tr('Pierdut'):dueLabel(days)}</span><small>{formatDate(item.due_date)}</small></div>
   <span className={'du-biz-status status-'+item.status}>{statusName(item.status,profile.activity)}</span>
   <div className="du-biz-record-actions">
    <button type="button" className={'du-biz-action primary'+(panel==='contact'?' is-open':'')} aria-expanded={panel==='contact'} onClick={()=>toggle('contact')}><MessageCircle size={15}/><span>{tr('Contactează')}</span></button>
    <button type="button" className={'du-biz-action'+(panel==='renew'?' is-open':'')} aria-expanded={panel==='renew'} onClick={()=>toggle('renew')}><RefreshCw size={15}/><span>{renewLabel(item.kind)}</span></button>
    <details className="du-biz-more"><summary aria-label={tr('Mai multe acțiuni')}><MoreHorizontal size={17}/></summary><div>
     <button type="button" onClick={e=>{(e.currentTarget.closest('details') as HTMLDetailsElement).open=false;toggle('status')}}><CheckCircle2 size={15}/>{tr('Schimbă starea')}</button>
     <button type="button" onClick={e=>{(e.currentTarget.closest('details') as HTMLDetailsElement).open=false;toggle('history')}}><History size={15}/>{tr('Istoric')}</button>
     <button type="button" onClick={()=>setEditing(true)}><Pencil size={15}/>{tr('Editează')}</button>
     <button type="button" className="danger" disabled={busy} onClick={()=>{if(confirm(tr('Ștergi termenul {0} pentru {1}?',recordTitle(item),client?.name||'')))void store.run(async()=>{await deleteRecord(item.id);store.removeRecord(item.id)},tr('Termen șters.'))}}><Trash2 size={15}/>{tr('Șterge')}</button>
    </div></details>
   </div>
  </div>
  {panel==='contact'&&<ContactPanel item={item} onClose={()=>setPanel(null)}/>}
  {panel==='renew'&&<RenewPanel item={item} onClose={()=>setPanel(null)}/>}
  {panel==='status'&&<StatusPanel item={item} onClose={()=>setPanel(null)}/>}
  {panel==='history'&&<HistoryPanel item={item} events={events.filter(e=>e.record_id===item.id)}/>}
 </article>;
}

function ContactPanel({item,onClose}:{item:RecordItem;onClose:()=>void}){
 const store=useBusiness(),client=store.clientById.get(item.client_id),vehicle=item.vehicle_id?store.vehicleById.get(item.vehicle_id):undefined;
 const [message,setMessage]=useState(()=>messageFor(item,client,vehicle,store.profile,store.today,iso=>formatDate(iso,{day:'numeric',month:'long',year:'numeric'}))),[mark,setMark]=useState(item.status==='open'),[copied,setCopied]=useState(false);
 const links=contactLinks(client?.phone||'',client?.email||'',message);
 function open(channel:Channel,href:string){
  if(!href)return;
  if(channel==='whatsapp')window.open(href,'_blank','noopener,noreferrer');else window.location.href=href;
  if(mark)void store.run(async()=>{store.upsertRecord(await recordAction(item.id,'contacted',channel));await store.refresh()});
 }
 const channels:[Channel,string,typeof Phone][]=[['whatsapp',links.whatsapp,MessageCircle],['sms',links.sms,MessageSquareText],['phone',links.phone,Phone],['email',links.email,Mail]];
 return <div className="du-biz-panel">
  <div className="du-biz-panel-head"><strong>{tr('Mesaj pentru {0}',client?.name||tr('client'))}</strong><button type="button" className="du-biz-close" aria-label={tr('Închide')} onClick={onClose}><X size={16}/></button></div>
  <textarea value={message} maxLength={1000} rows={3} onChange={e=>setMessage(e.target.value)} aria-label={tr('Mesaj')}/>
  <div className="du-biz-channels">{channels.map(([channel,href,Icon])=><button type="button" key={channel} className={'du-biz-channel ch-'+channel} disabled={!href} onClick={()=>open(channel,href)}><Icon size={16}/>{channelName(channel)}</button>)}
   <button type="button" className="du-biz-channel" onClick={()=>{void navigator.clipboard?.writeText(message).then(()=>setCopied(true)).catch(()=>{})}}>{copied?<Check size={16}/>:<Copy size={16}/>}{copied?tr('Copiat'):tr('Copiază')}</button></div>
  {!client?.phone&&!client?.email&&<p className="du-biz-hint">{tr('Adaugă un telefon sau un email în fișa clientului pentru a-l contacta direct.')}</p>}
  <label className="du-biz-check"><input type="checkbox" checked={mark} onChange={e=>setMark(e.target.checked)}/>{tr('Marchează ca „Contactat” după deschidere')}</label>
 </div>;
}

function RenewPanel({item,onClose}:{item:RecordItem;onClose:()=>void}){
 const store=useBusiness(),[date,setDate]=useState(addMonths(item.due_date,renewSteps[item.kind][renewSteps[item.kind].length-1][0]));
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const form=new FormData(e.currentTarget),amountText=String(form.get('amount')||'').trim(),amount=amountText?Number(amountText):null;
  if(!date||date<=item.due_date||(amount!==null&&(!Number.isFinite(amount)||amount<0)))return;
  const saved=await store.run(async()=>{store.upsertRecord(await renewRecord(item,date,amount,String(form.get('note')||'').trim()));await store.refresh();return true},tr('Reînnoire salvată. Termenul nou este {0}.',formatDate(date)));
  if(saved)onClose();
 }
 return <form className="du-biz-panel" onSubmit={submit}>
  <div className="du-biz-panel-head"><div><strong>{tr('Înregistrează reînnoirea')}</strong><small>{tr('Scadența trece la noua dată, iar starea revine la „De contactat” pentru ciclul următor.')}</small></div><button type="button" className="du-biz-close" aria-label={tr('Închide')} onClick={onClose}><X size={16}/></button></div>
  <div className="du-biz-chips">{renewSteps[item.kind].map(([months,label])=><button type="button" key={months} aria-pressed={date===addMonths(item.due_date,months)} onClick={()=>setDate(addMonths(item.due_date,months))}>{tr(label)}</button>)}</div>
  <div className="du-biz-fields">
   <label>{tr('Noua scadență')}<input type="date" required min={addDays(item.due_date,1)} value={date} onChange={e=>setDate(e.target.value)}/></label>
   <label>{tr('Valoare ({0}, opțional)',item.currency)}<input name="amount" type="number" min="0" step="0.01" defaultValue={item.amount??''}/></label>
   <label className="wide">{tr('Notă (opțional)')}<input name="note" maxLength={500} placeholder={tr('Ex: poliță nouă, alt asigurător')}/></label>
  </div>
  <div className="du-biz-form-actions"><button className="ep-primary" disabled={store.busy}><RefreshCw size={15}/>{tr('Salvează reînnoirea')}</button></div>
 </form>;
}

function StatusPanel({item,onClose}:{item:RecordItem;onClose:()=>void}){
 const store=useBusiness(),[note,setNote]=useState('');
 const options:[Status,typeof Check][]=[['contacted',MessageCircle],['confirmed',CheckCircle2],['lost',XCircle],['open',RotateCcw]];
 const apply=(status:Status)=>void store.run(async()=>{store.upsertRecord(await recordAction(item.id,status,null,note.trim()));await store.refresh();onClose()},tr('Stare actualizată: {0}.',statusName(status,store.profile.activity)));
 return <div className="du-biz-panel">
  <div className="du-biz-panel-head"><strong>{tr('Schimbă starea')}</strong><button type="button" className="du-biz-close" aria-label={tr('Închide')} onClick={onClose}><X size={16}/></button></div>
  <div className="du-biz-status-options">{options.filter(([status])=>status!==item.status).map(([status,Icon])=><button type="button" key={status} className={'status-'+status} disabled={store.busy} onClick={()=>apply(status)}><Icon size={16}/>{status==='open'?tr('Redeschide'):statusName(status,store.profile.activity)}</button>)}</div>
  <label className="du-biz-inline-label">{tr('Notă (opțional)')}<input value={note} maxLength={500} onChange={e=>setNote(e.target.value)} placeholder={tr('Ex: revine săptămâna viitoare')}/></label>
 </div>;
}

function HistoryPanel({item,events}:{item:RecordItem;events:RecordEvent[]}){
 return <div className="du-biz-panel"><strong>{tr('Istoric')}</strong>{events.length?<ol className="du-biz-timeline">{events.map(e=><li key={e.id} className={'ev-'+e.action}><span/><div><strong>{tr(eventLabel[e.action])}{e.channel&&<> · {channelName(e.channel)}</>}</strong><small>{new Date(e.created_at).toLocaleString(locale(),{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}{e.action==='renewed'&&e.previous_due&&e.next_due&&<> · {formatDate(e.previous_due)} → {formatDate(e.next_due)}</>}</small>{e.note&&<p>{e.note}</p>}</div></li>)}</ol>:<p className="du-biz-hint">{tr('Nicio activitate înregistrată pentru {0}.',recordTitle(item))}</p>}</div>;
}

export function RecordForm({item,clientId,onDone}:{item?:RecordItem;clientId?:string;onDone:()=>void}){
 const store=useBusiness(),{clients,vehicles,profile}=store;
 const [selected,setSelected]=useState(item?.client_id||clientId||''),[mode,setMode]=useState<'existing'|'new'>(clients.length||item?'existing':'new'),[query,setQuery]=useState('');
 const [vehicleChoice,setVehicleChoice]=useState(item?.vehicle_id||''),[kind,setKind]=useState<Kind>(item?.kind||activities[profile.activity].defaultKind),[error,setError]=useState('');
 const clientVehicles=useMemo(()=>vehicles.filter(v=>v.client_id===selected),[vehicles,selected]);
 useEffect(()=>{if(!item&&mode==='existing'&&selected&&!clientVehicles.some(v=>v.id===vehicleChoice))setVehicleChoice(clientVehicles.length===1?clientVehicles[0].id:clientVehicles.length?'':'new')},[selected,mode]);
 const matches=clients.filter(c=>[c.name,c.phone,...vehicles.filter(v=>v.client_id===c.id).map(v=>v.plate)].some(v=>v.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))).slice(0,6);
 const ordered=kindsFor(profile.activity,item?[item.kind]:[]);
 const current=store.clientById.get(selected);
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setError('');const f=new FormData(e.currentTarget),text=(key:string)=>String(f.get(key)||'').trim();
  const amountText=text('amount'),amount=amountText?Number(amountText):null,due=text('due_date');
  if(mode==='existing'&&!selected){setError(tr('Alege un client sau adaugă unul nou.'));return}
  if(mode==='new'&&!text('client_name')){setError(tr('Scrie numele clientului.'));return}
  if(mode==='new'&&text('client_email')&&!validEmail(text('client_email'))){setError(tr('Adresa de email nu pare validă.'));return}
  if(!due){setError(tr('Alege data scadenței.'));return}
  if(amount!==null&&(!Number.isFinite(amount)||amount<0)){setError(tr('Valoarea trebuie să fie un număr pozitiv.'));return}
  const plate=normalizePlate(text('plate'));
  if(vehicleChoice==='new'&&plate&&vehicles.some(v=>normalizePlate(v.plate)===plate)){setError(tr('Numărul auto există deja în evidența ta.'));return}
  const ok=await store.run(async()=>{
   let id=selected;
   if(mode==='new'){const created=await saveClient(store.userId,{name:text('client_name'),phone:text('client_phone'),email:text('client_email'),notes:''});store.upsertClient(created);id=created.id}
   let vehicleId:string|null=vehicleChoice&&vehicleChoice!=='new'?vehicleChoice:null;
   if((mode==='new'||vehicleChoice==='new')&&plate){const created=await saveVehicle(store.userId,{client_id:id,plate,model:text('model'),vin:''});store.upsertVehicle(created);vehicleId=created.id}
   const saved=await saveRecord(store.userId,{client_id:id,vehicle_id:vehicleId,kind,label:kind==='OTHER'?text('label'):'',due_date:due,amount,currency:text('currency')==='EUR'?'EUR':'RON',notes:text('notes')},item?.id);
   store.upsertRecord(saved);if(!item)await store.refresh();return true;
  },item?tr('Termen actualizat.'):tr('Termen adăugat.'));
  if(ok)onDone();
 }
 return <form className="du-biz-card du-biz-record-form" onSubmit={submit}>
  <div className="du-biz-panel-head"><h3>{item?tr('Editează termenul'):tr('Termen nou')}</h3><button type="button" className="du-biz-close" aria-label={tr('Închide')} onClick={onDone}><X size={16}/></button></div>
  <fieldset className="du-biz-step"><legend><span>1</span>{tr('Client')}</legend>
   {!item&&<div className="du-biz-segment" role="radiogroup" aria-label={tr('Client')}><button type="button" role="radio" aria-checked={mode==='existing'} disabled={!clients.length} onClick={()=>setMode('existing')}>{tr('Client existent')}</button><button type="button" role="radio" aria-checked={mode==='new'} onClick={()=>{setMode('new');setVehicleChoice('new')}}>{tr('Client nou')}</button></div>}
   {mode==='existing'?current&&(item||clientId)?<p className="du-biz-chosen"><strong>{current.name}</strong>{current.phone&&<small>{current.phone}</small>}{!item&&<button type="button" className="du-biz-link" onClick={()=>setSelected('')}>{tr('Schimbă')}</button>}</p>:<div className="du-biz-picker">
    {current?<p className="du-biz-chosen"><strong>{current.name}</strong>{current.phone&&<small>{current.phone}</small>}<button type="button" className="du-biz-link" onClick={()=>setSelected('')}>{tr('Schimbă')}</button></p>:<>
     <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr('Caută după nume, telefon sau număr auto')} aria-label={tr('Caută client')}/>
     <div className="du-biz-picker-list">{matches.map(c=><button type="button" key={c.id} onClick={()=>setSelected(c.id)}><strong>{c.name}</strong><small>{[c.phone,...vehicles.filter(v=>v.client_id===c.id).map(v=>v.plate)].filter(Boolean).join(' · ')||tr('Fără detalii')}</small></button>)}{!matches.length&&<p className="du-biz-hint">{tr('Niciun client găsit.')} <button type="button" className="du-biz-link" onClick={()=>{setMode('new');setVehicleChoice('new')}}>{tr('Adaugă client nou')}</button></p>}</div>
    </>}
   </div>:<div className="du-biz-fields"><label>{tr('Nume client')}<input name="client_name" required maxLength={100} defaultValue={query} autoFocus/></label><label>{tr('Telefon (opțional)')}<input name="client_phone" type="tel" maxLength={30} placeholder="07xx xxx xxx"/></label><label>{tr('Email (opțional)')}<input name="client_email" type="email" maxLength={254}/></label></div>}
  </fieldset>
  <fieldset className="du-biz-step"><legend><span>2</span>{tr('Vehicul')}</legend>
   {mode==='existing'&&selected&&<div className="du-biz-chips">{clientVehicles.map(v=><button type="button" key={v.id} aria-pressed={vehicleChoice===v.id} onClick={()=>setVehicleChoice(v.id)}><span className="du-biz-plate">{v.plate}</span>{v.model&&<small>{v.model}</small>}</button>)}<button type="button" aria-pressed={vehicleChoice==='new'} onClick={()=>setVehicleChoice('new')}>+ {tr('Vehicul nou')}</button><button type="button" aria-pressed={vehicleChoice===''} onClick={()=>setVehicleChoice('')}>{tr('Fără vehicul')}</button></div>}
   {(mode==='new'||vehicleChoice==='new')&&<div className="du-biz-fields"><label>{tr('Număr auto (opțional)')}<input name="plate" maxLength={30} className="du-biz-mono" placeholder="B 123 ABC"/></label><label>{tr('Marcă și model (opțional)')}<input name="model" maxLength={80} placeholder="Dacia Logan"/></label></div>}
   {mode==='existing'&&!selected&&<p className="du-biz-hint">{tr('Alege întâi clientul.')}</p>}
  </fieldset>
  <fieldset className="du-biz-step"><legend><span>3</span>{tr('Termen')}</legend>
   <div className="du-biz-chips" role="radiogroup" aria-label={tr('Tip termen')}>{ordered.map(code=><button type="button" role="radio" key={code} aria-checked={kind===code} onClick={()=>setKind(code)}>{kindName(code,profile.activity)}</button>)}</div>
   <div className="du-biz-fields">
    {kind==='OTHER'&&<label>{tr('Denumire')}<input name="label" required maxLength={80} defaultValue={item?.label} placeholder={tr('Ex: Schimb anvelope')}/></label>}
    <label>{tr('Data scadenței')}<input name="due_date" type="date" required defaultValue={item?.due_date}/></label>
    <label>{tr('Valoare (opțional)')}<span className="du-biz-money"><input name="amount" type="number" min="0" step="0.01" defaultValue={item?.amount??''} placeholder="0"/><select name="currency" defaultValue={item?.currency||'RON'} aria-label={tr('Monedă')}><option>RON</option><option>EUR</option></select></span></label>
    <label className="wide">{tr('Note (opțional)')}<textarea name="notes" maxLength={2000} rows={2} defaultValue={item?.notes} placeholder={tr('Ex: preferă să fie sunat după ora 17')}/></label>
   </div>
  </fieldset>
  {error&&<p className="ep-error" role="alert">{error}</p>}
  <div className="du-biz-form-actions"><button className="ep-primary" disabled={store.busy}><CalendarClock size={15}/>{store.busy?tr('Se salvează…'):item?tr('Salvează modificările'):tr('Salvează termenul')}</button><button type="button" className="ep-secondary" onClick={onDone}>{tr('Renunță')}</button></div>
 </form>;
}

export function RecordList({items,empty,limit=40,showClient=true}:{items:RecordItem[];empty:string;limit?:number;showClient?:boolean}){
 const [shown,setShown]=useState(limit);
 useEffect(()=>setShown(limit),[items.length,limit]);
 if(!items.length)return <div className="du-biz-empty"><CalendarClock size={24}/><p>{empty}</p></div>;
 return <div className="du-biz-records">{items.slice(0,shown).map(item=><RecordRow key={item.id} item={item} showClient={showClient}/>)}{items.length>shown&&<button type="button" className="ep-secondary du-biz-more-button" onClick={()=>setShown(shown+limit)}><ChevronDown size={15}/>{tr('Arată încă {0}',Math.min(limit,items.length-shown))}</button>}</div>;
}
