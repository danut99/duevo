import {useEffect,useState} from 'react';
import {ArrowLeft,BriefcaseBusiness,CalendarClock,Car,ClipboardList,Pencil,Plus,RefreshCw,Search,Trash2,Users} from 'lucide-react';
import BrandMark from './BrandMark';
import {supabase} from './supabase';
import {locale,tr} from './i18n';
import './pocket.css';
import './business.css';

type Activity='broker'|'service'|'itp';
type Profile={user_id:string;name:string;activity:Activity};
type RecordItem={id:string;client_name:string;phone:string;plate:string;kind:'RCA'|'ITP'|'REV';due_date:string};
const types:Record<Activity,{label:string;description:string;defaultKind:RecordItem['kind']}>={broker:{label:'Broker asigurări',description:'Polițe și reînnoiri',defaultKind:'RCA'},service:{label:'Service auto',description:'Revizii și intervenții',defaultKind:'REV'},itp:{label:'Stație ITP',description:'Inspecții și scadențe',defaultKind:'ITP'}};
const kindLabel=(kind:RecordItem['kind'])=>kind==='REV'?tr('Revizie'):kind;
const dayDifference=(date:string,today:string)=>Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
function statusLabel(days:number){if(days<0)return days===-1?tr('Expirat de o zi'):tr('Expirat de {0} zile',-days);if(days===0)return tr('Expiră astăzi');if(days===1)return tr('Expiră mâine');return tr('Expiră în {0} zile',days)}
export default function Business({userId}:{userId:string}){
 const [profile,setProfile]=useState<Profile|null>(null),[records,setRecords]=useState<RecordItem[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[setup,setSetup]=useState(false),[formOpen,setFormOpen]=useState(false),[editing,setEditing]=useState<RecordItem|null>(null),[query,setQuery]=useState('');
 const [theme]=useState(()=>{try{return localStorage.getItem('expiry-pocket-theme')==='carbon'?'carbon':'obsidian'}catch{return 'obsidian'}});
 const [renewing,setRenewing]=useState<RecordItem|null>(null),[notice,setNotice]=useState(''),[filter,setFilter]=useState<'all'|'overdue'|'soon'|'valid'>('all');
 async function load(){
  if(!supabase){setError(tr('Conexiunea la baza de date nu este configurată.'));setLoading(false);return}
  setLoading(true);setError('');
  const [p,r]=await Promise.all([supabase.from('business_profiles').select('user_id,name,activity').eq('user_id',userId).maybeSingle(),supabase.from('business_records').select('id,client_name,phone,plate,kind,due_date').eq('user_id',userId).order('due_date')]);
  if(p.error||r.error)setError(tr('Nu am putut încărca Duevo Business. Verifică conexiunea și actualizarea bazei de date.'));
  else{setProfile(p.data as Profile|null);setRecords((r.data||[]) as RecordItem[])}
  setLoading(false);
 }
 useEffect(()=>{void load()},[userId]);
 async function saveProfile(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(!supabase)return;const f=new FormData(e.currentTarget),name=String(f.get('name')||'').trim(),activity=String(f.get('activity')||'');
  if(!name||name.length>100||!['broker','service','itp'].includes(activity))return;
  setBusy(true);setError('');const {data,error}=await supabase.from('business_profiles').upsert({user_id:userId,name,activity}).select('user_id,name,activity').single();
  if(error)setError(tr('Nu am putut salva profilul. Încearcă din nou.'));else{setProfile(data as Profile);setSetup(false)}setBusy(false);
 }
 async function saveRecord(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(!supabase)return;const f=new FormData(e.currentTarget),values={user_id:userId,client_name:String(f.get('client')||'').trim(),phone:String(f.get('phone')||'').trim(),plate:String(f.get('plate')||'').trim().toUpperCase(),kind:String(f.get('kind')),due_date:String(f.get('due_date')||'')};
  if(!values.client_name||!values.plate||!values.due_date||!['RCA','ITP','REV'].includes(values.kind)){setError(tr('Completează clientul, numărul auto și data.'));return}
  setBusy(true);setError('');const request=editing?supabase.from('business_records').update(values).eq('id',editing.id).eq('user_id',userId):supabase.from('business_records').insert(values);
  const {data,error}=await request.select('id,client_name,phone,plate,kind,due_date').single();
  if(error)setError(tr('Nu am putut salva înregistrarea. Încearcă din nou.'));else{setRecords(prev=>[...prev.filter(item=>item.id!==data.id),data as RecordItem].sort((a,b)=>a.due_date.localeCompare(b.due_date)));setEditing(null);setFormOpen(false)}setBusy(false);
 }
 async function remove(item:RecordItem){
  if(!supabase||!confirm(tr('Ștergi înregistrarea pentru {0}?',item.client_name)))return;setBusy(true);setError('');
  const {error}=await supabase.from('business_records').delete().eq('id',item.id).eq('user_id',userId);
  if(error)setError(tr('Nu am putut șterge înregistrarea.'));else setRecords(prev=>prev.filter(x=>x.id!==item.id));setBusy(false);
 }
 async function renew(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(!supabase||!renewing||busy)return;
  const date=String(new FormData(event.currentTarget).get('new_date')||'');
  if(!date||date<=renewing.due_date){setError(tr('Alege o dată după scadența actuală.'));return}
  setBusy(true);setError('');setNotice('');
  const {data,error}=await supabase.from('business_records').update({due_date:date}).eq('id',renewing.id).eq('user_id',userId).eq('due_date',renewing.due_date).select('id,client_name,phone,plate,kind,due_date').maybeSingle();
  if(error||!data)setError(tr('Termenul nu a putut fi actualizat. Reîncarcă și încearcă din nou.'));
  else{setRecords(prev=>prev.map(item=>item.id===data.id?data as RecordItem:item).sort((a,b)=>a.due_date.localeCompare(b.due_date)));setRenewing(null);setNotice(tr('Noua scadență a fost salvată.'))}setBusy(false);
 }
 const today=new Date().toLocaleDateString('sv-SE'),horizon=new Date();horizon.setDate(horizon.getDate()+30);const until=horizon.toLocaleDateString('sv-SE');
 const overdue=records.filter(r=>r.due_date<today),soon=records.filter(r=>r.due_date>=today&&r.due_date<=until),valid=records.filter(r=>r.due_date>until);
 const visible=records.filter(r=>(filter==='all'||filter==='overdue'&&r.due_date<today||filter==='soon'&&r.due_date>=today&&r.due_date<=until||filter==='valid'&&r.due_date>until)&&[r.client_name,r.plate,r.phone].some(v=>v.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
 return <div className="pocket-app du-business" data-theme={theme}><div className="du-business-shell">
  <header className="du-business-nav"><a href="/documents"><ArrowLeft size={17}/>{tr('Cont personal')}</a><a href="/"><BrandMark size={26}/><strong>Duevo <span>Business</span></strong></a></header>
  <main>
   <div className="du-business-hero"><div><span className="du-business-eyebrow"><BriefcaseBusiness size={15}/> DUEVO BUSINESS</span><h1>{profile?profile.name:tr('Mai aproape de clienții tăi.')}</h1><p>{profile?tr(types[profile.activity].label):tr('Clienți, mașini și termene importante, într-un singur loc.')}</p></div>{profile&&<button className="ep-secondary" onClick={()=>setSetup(true)}><Pencil size={15}/>{tr('Editează profilul')}</button>}</div>
   {notice&&<div className="du-business-success" role="status">{notice}<button type="button" onClick={()=>setNotice('')} aria-label={tr('Închide')}>×</button></div>}
   {error&&<div className="ep-error" role="alert">{error} {loading?null:<button type="button" onClick={()=>void load()}>{tr('Încearcă din nou')}</button>}</div>}
   {loading?<p role="status">{tr('Se încarcă…')}</p>:(!profile||setup)?<form className="du-business-panel du-business-form" onSubmit={saveProfile}><h2>{profile?tr('Profilul afacerii'):tr('Configurează spațiul Business')}</h2><p>{tr('Alege activitatea pentru a vedea ce este relevant pentru tine.')}</p><label>{tr('Numele afacerii')}<input name="name" maxLength={100} required defaultValue={profile?.name} placeholder={tr('Ex: Service Auto')}/></label><fieldset><legend>{tr('Cu ce te ocupi?')}</legend><div className="du-business-types">{(Object.keys(types) as Activity[]).map(type=><label key={type}><input type="radio" name="activity" value={type} required defaultChecked={profile?profile.activity===type:type==='broker'}/><span><strong>{tr(types[type].label)}</strong><small>{tr(types[type].description)}</small></span></label>)}</div></fieldset><div className="du-business-form-actions"><button className="ep-primary" disabled={busy}>{tr('Salvează')}</button>{profile&&<button type="button" className="ep-secondary" onClick={()=>setSetup(false)}>{tr('Renunță')}</button>}</div></form>:<>
    <div className="du-business-stats"><div><Users size={18}/><span>{tr('Nume de clienți')}</span><strong>{new Set(records.map(r=>r.client_name.trim().toLocaleLowerCase())).size}</strong></div><div><Car size={18}/><span>{tr('Numere auto')}</span><strong>{new Set(records.map(r=>r.plate.trim().toLocaleUpperCase())).size}</strong></div><div><CalendarClock size={18}/><span>{tr('Expirate sau scadente în 30 de zile')}</span><strong>{overdue.length+soon.length}</strong></div></div>
    <section className="du-business-panel"><div className="du-business-section-head"><div><h2>{tr('Termene și clienți')}</h2><p>{tr('Urmărește scadențele și datele de contact într-un singur loc.')}</p></div><button className="ep-primary" onClick={()=>{setEditing(null);setFormOpen(true)}}><Plus size={16}/>{tr('Adaugă termen')}</button></div>
     <p className="du-business-note">{tr('Termenele sunt afișate aici. Notificările automate pentru Business nu sunt încă disponibile.')}</p>
     {formOpen&&<form key={editing?.id||'new'} className="du-business-form du-business-entry-form" onSubmit={saveRecord}><h3>{editing?tr('Editează termenul'):tr('Termen nou')}</h3><div className="du-business-fields"><label>{tr('Nume client')}<input name="client" required maxLength={100} defaultValue={editing?.client_name}/></label><label>{tr('Telefon (opțional)')}<input name="phone" type="tel" maxLength={30} defaultValue={editing?.phone}/></label><label>{tr('Număr auto')}<input name="plate" required maxLength={30} defaultValue={editing?.plate}/></label><label>{tr('Tip termen')}<select name="kind" defaultValue={editing?.kind||types[profile.activity].defaultKind}><option value="RCA">RCA</option><option value="ITP">ITP</option><option value="REV">{tr('Revizie')}</option></select></label><label>{tr('Data scadenței')}<input name="due_date" type="date" required defaultValue={editing?.due_date}/></label></div><div className="du-business-form-actions"><button className="ep-primary" disabled={busy}>{tr('Salvează')}</button><button type="button" className="ep-secondary" disabled={busy} onClick={()=>{setFormOpen(false);setEditing(null)}}>{tr('Renunță')}</button></div></form>}
     <div className="du-business-toolbar"><div className="du-business-filters" aria-label={tr('Filtrează termenele')}>{([['all',tr('Toate'),records.length],['overdue',tr('Expirate'),overdue.length],['soon',tr('În 30 de zile'),soon.length],['valid',tr('Mai târziu'),valid.length]] as const).map(([value,label,count])=><button key={value} type="button" aria-pressed={filter===value} onClick={()=>setFilter(value)}>{label}<span>{count}</span></button>)}</div><label className="du-business-search"><Search size={16}/><span className="du-business-sr">{tr('Caută clienți sau vehicule')}</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr('Caută client, număr auto sau telefon')}/></label></div>
     {visible.length?<div className="du-business-list">{visible.map(item=>{const days=dayDifference(item.due_date,today),status=days<0?'overdue':days<=30?'soon':'valid';return <article key={item.id} className={'du-business-record is-'+status}><div className="du-business-record-main"><span className="du-business-kind">{kindLabel(item.kind)}</span><div className="du-business-entry"><strong>{item.client_name}</strong><small><span className="du-business-plate">{item.plate}</span>{item.phone&&<> · <a href={'tel:'+item.phone.replace(/[^+0-9]/g,'')}>{item.phone}</a></>}</small></div><div className="du-business-date"><span className="du-business-status">{statusLabel(days)}</span><small>{tr('Scadență')}: {new Date(item.due_date+'T12:00:00').toLocaleDateString(locale(),{day:'numeric',month:'short',year:'numeric'})}</small></div><div className="du-business-record-actions"><button className="du-business-renew" type="button" disabled={busy} onClick={()=>{setRenewing(item);setFormOpen(false);setError('');setNotice('')}}><RefreshCw size={14}/>{item.kind==='REV'?tr('Actualizează revizia'):tr('Înregistrează reînnoirea')}</button><button type="button" className="ep-icon-button" aria-label={tr('Editează {0}',item.client_name)} onClick={()=>{setEditing(item);setFormOpen(true);setRenewing(null)}}><Pencil size={16}/></button><button type="button" className="ep-icon-button" disabled={busy} aria-label={tr('Șterge {0}',item.client_name)} onClick={()=>void remove(item)}><Trash2 size={16}/></button></div></div>{renewing?.id===item.id&&<form className="du-business-renew-form" onSubmit={renew}><div><strong>{item.kind==='REV'?tr('Actualizează următoarea revizie'):tr('Înregistrează noua scadență')}</strong><small>{tr('Această acțiune actualizează data în Duevo; reînnoirea se face separat.')}</small></div><label>{tr('Noua scadență')}<input type="date" name="new_date" required min={item.due_date} /></label><button className="ep-primary" disabled={busy}>{tr('Salvează')}</button><button className="ep-secondary" type="button" disabled={busy} onClick={()=>setRenewing(null)}>{tr('Renunță')}</button></form>}</article>})}</div>:<div className="du-business-empty"><ClipboardList size={25}/><p>{query||filter!=='all'?tr('Nu există termene în acest filtru.'):tr('Adaugă primul termen pentru a începe.')}</p></div>}
    </section>
   </>}
  </main>
 </div></div>;
}
