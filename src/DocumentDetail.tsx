import {tr,locale} from './i18n.ts';
import RenewalSuggestions from './RenewalSuggestions';
import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,Pencil,RefreshCw} from 'lucide-react';
import type {Doc,Revision} from './supabase';
import {completeTerm,listRevisions,renewDocument} from './supabase';
import {CalendarExport} from './NotificationSettings';
import RenewalHelp from './RenewalHelp';
import {normalizeReminders,reminderLabel} from './reminder-utils';
import {ValidityArc,docType,metrics,shortDate} from './PocketUI';
export default function DocumentDetail({doc,multiple,termActions=false,onChanged,onEdit,onBack,children}:{doc:Doc;multiple:boolean;termActions?:boolean;onChanged:(doc:Doc)=>void;onEdit:()=>void;onBack:()=>void;children:React.ReactNode}){
 const [historyOpen,setHistoryOpen]=useState(false),[renewalSaved,setRenewalSaved]=useState(false);
 const [revisions,setRevisions]=useState<Revision[]>([]),[historyError,setHistoryError]=useState(''),[error,setError]=useState(''),[renewDate,setRenewDate]=useState(''),[renewing,setRenewing]=useState(false),[busy,setBusy]=useState(false);
 const renewalForm=useRef<HTMLFormElement>(null);
 useEffect(()=>{
  if(renewing){
   renewalForm.current?.scrollIntoView({block:'nearest'});
   renewalForm.current?.querySelector('input')?.focus({preventScroll:true});
  }
 },[renewing]);
 useEffect(()=>{let active=true;setRevisions([]);setHistoryError('');if(multiple&&historyOpen)listRevisions(doc.id).then(rows=>{if(active)setRevisions(rows)}).catch(()=>{if(active)setHistoryError(tr("Istoricul nu a putut fi încărcat."))});return()=>{active=false}},[doc.id,doc.version,multiple,historyOpen]);
 async function renew(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const form=new FormData(e.currentTarget);setBusy(true);setError('');try{const updated=await renewDocument(doc,String(form.get('expires')));onChanged(updated);setRenewing(false);setRenewalSaved(true)}catch{setError(tr("Reînnoirea nu a putut fi salvată. Alege o dată viitoare, după data curentă a actului."))}finally{setBusy(false)}}
 async function finish(){setBusy(true);setError('');try{onChanged(await completeTerm(doc,!doc.completedAt))}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const m=metrics(doc),{Icon,code}=docType(doc),other=doc.entryType==='other';
 return <div className={'ep-screen ep-detail '+(doc.completedAt?'valid':m.status)}><div className="ep-screen-heading ep-centered-heading"><button className="ep-icon-button" aria-label={tr("Înapoi")} onClick={onBack}><ChevronLeft size={18}/></button><span>{other?tr("Detalii termen"):tr("Detalii document")}</span><button className="ep-icon-button" aria-label={other?tr("Editează termenul"):tr("Editează actul")} onClick={onEdit}><Pencil size={17}/></button></div>
 <section className="ep-card ep-detail-hero"><div className="ep-document-row"><span className="ep-document-icon"><Icon size={21}/></span><div className="ep-document-name"><small className="ep-orange">{other?tr("Altele"):code}</small><h1>{doc.name}</h1></div><span className="ep-badge">{doc.completedAt?tr("FINALIZAT"):m.badge}</span></div>{!doc.completedAt&&<ValidityArc doc={doc}/>}<div className="ep-between"><span className="ep-muted">{tr("Status termen")}</span><strong className="ep-state-text">{doc.completedAt?tr("Finalizat"):m.countdown}</strong></div></section>
 <section className="ep-card ep-spec-card"><h2>{other?tr("Detalii termen"):tr("Specificații act")}</h2><dl className="ep-spec-grid"><div><dt>{tr("Categorie")}</dt><dd>{doc.category==='Vehicles'?tr("Auto & Vehicul"):tr("Personal & ID")}</dd></div>{!other&&<div><dt>{tr("Serie / Număr")}</dt><dd className="ep-mono">{doc.reference||'—'}</dd></div>}{!other&&doc.issuedOn&&<div><dt>{tr("Emis la")}</dt><dd className="ep-mono">{shortDate(doc.issuedOn)}</dd></div>}<div><dt>{other?tr("Data termenului"):tr("Expiră la")}</dt><dd className="ep-mono ep-orange">{shortDate(doc.expires)}</dd></div>{other&&doc.eventTime&&<div><dt>{tr("Ora")}</dt><dd className="ep-mono">{doc.eventTime}</dd></div>}{other&&doc.notes&&<div className="ep-spec-wide"><dt>{tr("Mențiuni")}</dt><dd className="ep-notes">{doc.notes}</dd></div>}<div className="ep-spec-wide"><dt>{tr("Memento")}</dt><dd>{normalizeReminders(doc.reminderDays,doc.days).map(n=><span key={n}>{other&&n===0?tr("În ziua termenului"):reminderLabel(n)}</span>)}</dd></div></dl></section>
 {other&&<><div className="ep-term-actions"><button className="ep-primary" disabled={busy||!termActions} onClick={finish}>{busy?tr("Se salvează…"):doc.completedAt?tr("Redeschide termenul"):tr("Am rezolvat")}</button><button className="ep-secondary" disabled={busy} onClick={onEdit}>{tr("Reprogramează")}</button></div>{doc.completedAt&&<p className="ep-archive-note">{tr("Finalizat la")} {new Date(doc.completedAt).toLocaleDateString(locale())}{tr(". Termenul apare la „Finalizate” și nu mai trimite alerte.")}</p>}{!!doc.eventReminderMinutes?.length&&<p className="ep-rule-help">{tr("Alerte înainte de programare:")} {doc.eventReminderMinutes.map(n=>`${n} minute`).join(', ')} ({doc.eventTimezone}).</p>}</>}
 {!other&&<RenewalHelp key={doc.id} doc={doc}/>}
 {!other&&<button className="ep-primary ep-wide ep-save" disabled={!multiple} aria-expanded={renewing} onClick={()=>setRenewing(v=>!v)}><RefreshCw size={17}/>{tr("Marchează reînnoit")}</button>}
 {renewalSaved&&<div className="ep-card du-renewal-saved" role="status"><strong>{tr('Data nouă a fost salvată.')}</strong></div>}
 {renewing&&<form ref={renewalForm} className="ep-card ep-form-card ep-renew-form" onSubmit={renew}><h2>{tr("Act reînnoit")}</h2><label htmlFor="renew-expires">{tr("Noua dată de expirare")}</label><input id="renew-expires" value={renewDate} onChange={e=>setRenewDate(e.target.value)} name="expires" type="date" required min={(()=>{const next=new Date(doc.expires+'T12:00:00');next.setDate(next.getDate()+1);return new Date(Math.max(next.getTime(),Date.now())).toLocaleDateString('sv-SE')})()}/><RenewalSuggestions doc={doc} onChoose={setRenewDate}/><div className="ep-between"><button className="ep-primary" disabled={busy}>{busy?tr("Se salvează…"):tr("Confirmă reînnoirea")}</button><button type="button" className="ep-pill" disabled={busy} onClick={()=>setRenewing(false)}>{tr("Renunță")}</button></div></form>}
 {error&&<p className="ep-error" role="alert">{error}</p>}{children}
 <details className="ep-card ep-extra" onToggle={e=>setHistoryOpen(e.currentTarget.open)}><summary>{other?tr("Calendar"):tr("Calendar și istoric")}</summary><CalendarExport docs={doc.completedAt?[]:[doc]}/>{!other&&doc.notes&&<p className="ep-notes">{doc.notes}</p>}{!other&&multiple&&<section className="ep-history"><h2>{tr("Istoric de reînnoire")}</h2>{historyError?<p role="alert">{historyError}</p>:revisions.length?<ul>{revisions.map(row=><li key={row.id}><strong>{tr("Valabil până la")} {new Date(row.expires+'T00:00:00').toLocaleDateString(locale(),{day:'numeric',month:'long',year:'numeric'})}</strong><small>{tr("Actualizat la")} {new Date(row.renewed_at).toLocaleDateString(locale())}</small></li>)}</ul>:<p>{tr("Nicio reînnoire înregistrată încă.")}</p>}</section>}</details>
 </div>;
}

