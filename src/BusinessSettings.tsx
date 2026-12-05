import {useEffect,useRef,useState} from 'react';
import {BellRing,Building2,CalendarDays,Download,FileSpreadsheet,FileUp,MessageSquareText,RotateCcw,Save,ShieldCheck,Upload} from 'lucide-react';
import {tr} from './i18n';
import {activities,csvColumns,defaultTemplate,kindName,exportCsv,fillTemplate,importRows,parseCsv,recordsCalendar,templateKeys,toCsv,validEmail} from './business-logic';
import type {Activity,ImportRow} from './business-logic';
import {importRecords,latestDigest,saveProfile} from './business-data';
import {getEmailConfig} from './email';
import type {EmailConfig} from './email';
import {saveFile} from './reminder-utils';
import {formatDate,useBusiness} from './business-context';

const leadOptions=[60,30,14,7,3,1,0];
export default function BusinessSettings(){
 const store=useBusiness(),{profile}=store;
 useEffect(()=>{const id=location.hash.slice(1);if(id)requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:'start'}))},[]);
 return <div className="du-biz-page">
  <header className="du-biz-page-head"><div><h1>{tr('Setări')}</h1><p>{tr('Profilul afacerii, mesaje, notificări și date.')}</p></div></header>
  <ProfileSection key={'p'+profile.name+profile.activity}/>
  <TemplateSection key={'t'+profile.activity}/>
  <DigestSection/>
  <ImportSection/>
  <ExportSection/>
  <p className="du-biz-footnote"><ShieldCheck size={14}/>{tr('Datele clienților sunt vizibile doar în contul tău. Folosește-le pentru relația cu clienții, cu acordul lor de a fi contactați.')}</p>
 </div>;
}

function ProfileSection(){
 const store=useBusiness(),{profile}=store,[activity,setActivity]=useState<Activity>(profile.activity),[error,setError]=useState('');
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setError('');const f=new FormData(e.currentTarget),text=(k:string)=>String(f.get(k)||'').trim(),email=text('email');
  if(!text('name')){setError(tr('Scrie numele afacerii.'));return}
  if(email&&!validEmail(email)){setError(tr('Adresa de email nu pare validă.'));return}
  await store.run(async()=>store.setProfile(await saveProfile(store.userId,{name:text('name'),activity,phone:text('phone'),email,city:text('city')})),tr('Profil salvat.'));
 }
 return <form className="du-biz-card du-biz-form" id="profil" onSubmit={submit}><div className="du-biz-section-head"><div><span className="du-biz-section-icon"><Building2 size={18}/></span><h2>{tr('Profilul afacerii')}</h2></div></div>
  <div className="du-biz-fields"><label>{tr('Numele afacerii')}<input name="name" required maxLength={100} defaultValue={profile.name}/></label><label>{tr('Telefon afacere (opțional)')}<input name="phone" type="tel" maxLength={30} defaultValue={profile.phone} placeholder="07xx xxx xxx"/></label><label>{tr('Email afacere (opțional)')}<input name="email" type="email" maxLength={254} defaultValue={profile.email}/></label><label>{tr('Oraș (opțional)')}<input name="city" maxLength={80} defaultValue={profile.city}/></label></div>
  <fieldset><legend>{tr('Activitate')}</legend><div className="du-biz-activity">{(Object.keys(activities) as Activity[]).map(a=><label key={a}><input type="radio" name="activity" checked={activity===a} onChange={()=>setActivity(a)}/><span><strong>{tr(activities[a].label)}</strong><small>{tr(activities[a].description)}</small></span></label>)}</div></fieldset>
  <p className="du-biz-hint">{tr('Numele și telefonul afacerii apar în mesajele către clienți.')}</p>
  {error&&<p className="ep-error" role="alert">{error}</p>}
  <div className="du-biz-form-actions"><button className="ep-primary" disabled={store.busy}><Save size={15}/>{tr('Salvează profilul')}</button></div>
 </form>;
}

function TemplateSection(){
 const store=useBusiness(),{profile}=store,[value,setValue]=useState(profile.message_template||defaultTemplate(profile.activity)),area=useRef<HTMLTextAreaElement>(null);
 const sample=fillTemplate(value,{client:'Ion Popescu',tip:kindName(activities[profile.activity].defaultKind),numar:'B 123 ABC',data:formatDate(store.today,{day:'numeric',month:'long',year:'numeric'}),zile:'7',firma:profile.name,telefon:profile.phone});
 function insert(key:string){const el=area.current,token='{'+key+'}';if(!el){setValue(value+token);return}const start=el.selectionStart,end=el.selectionEnd,next=value.slice(0,start)+token+value.slice(end);setValue(next);requestAnimationFrame(()=>{el.focus();el.setSelectionRange(start+token.length,start+token.length)})}
 const labels:Record<string,string>={client:'nume client',tip:'tip termen',numar:'număr auto',data:'data scadenței',zile:'zile rămase',firma:'numele afacerii',telefon:'telefonul afacerii'};
 return <section className="du-biz-card du-biz-form" id="mesaje"><div className="du-biz-section-head"><div><span className="du-biz-section-icon"><MessageSquareText size={18}/></span><h2>{tr('Mesajul către clienți')}</h2><p className="du-biz-muted">{tr('Folosit la WhatsApp, SMS și email. Îl poți ajusta înainte de fiecare trimitere.')}</p></div></div>
  <textarea ref={area} rows={4} maxLength={1000} value={value} onChange={e=>setValue(e.target.value)} aria-label={tr('Mesajul către clienți')}/>
  <div className="du-biz-chips is-small" aria-label={tr('Inserează câmp')}>{templateKeys.map(k=><button type="button" key={k} onClick={()=>insert(k)}>{'{'+k+'}'}<small>{tr(labels[k])}</small></button>)}</div>
  <div className="du-biz-preview"><small>{tr('Previzualizare')}</small><p>{sample}</p></div>
  <div className="du-biz-form-actions"><button type="button" className="ep-primary" disabled={store.busy} onClick={()=>void store.run(async()=>store.setProfile(await saveProfile(store.userId,{message_template:value.trim()===defaultTemplate(profile.activity)?'':value.trim()})),tr('Mesaj salvat.'))}><Save size={15}/>{tr('Salvează mesajul')}</button><button type="button" className="ep-secondary" onClick={()=>setValue(defaultTemplate(profile.activity))}><RotateCcw size={15}/>{tr('Mesajul implicit')}</button></div>
 </section>;
}

function DigestSection(){
 const store=useBusiness(),{profile}=store;
 const [enabled,setEnabled]=useState(profile.digest_enabled),[hour,setHour]=useState(profile.digest_hour),[leads,setLeads]=useState(profile.lead_days),[config,setConfig]=useState<EmailConfig|null|'error'>(null),[last,setLast]=useState<{local_date:string;status:string}|null>(null);
 useEffect(()=>{let live=true;getEmailConfig().then(c=>{if(live)setConfig(c)}).catch(()=>{if(live)setConfig('error')});latestDigest().then(d=>{if(live)setLast(d)}).catch(()=>{});return()=>{live=false}},[]);
 const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Bucharest';
 const ready=config&&config!=='error'&&config.configured&&config.verified;
 return <section className="du-biz-card du-biz-form" id="notificari"><div className="du-biz-section-head"><div><span className="du-biz-section-icon"><BellRing size={18}/></span><h2>{tr('Notificări zilnice pe email')}</h2><p className="du-biz-muted">{tr('Un singur email pe zi, doar când există scadențe la intervalele alese. Clienții nu primesc nimic automat.')}</p></div></div>
  <label className="du-biz-switch"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/><span/><strong>{enabled?tr('Digest zilnic activ'):tr('Digest zilnic oprit')}</strong></label>
  <div className="du-biz-fields"><label>{tr('Ora de trimitere')}<select value={hour} onChange={e=>setHour(Number(e.target.value))}>{Array.from({length:24},(_,h)=><option key={h} value={h}>{String(h).padStart(2,'0')}:00</option>)}</select></label><div className="du-biz-field-static"><span>{tr('Destinatar')}</span><strong>{config&&config!=='error'?config.email||'—':'…'}</strong><small>{tr('Adresa confirmată a contului Rivse.')}</small></div></div>
  <fieldset><legend>{tr('Include scadențele care ajung la')}</legend><div className="du-biz-chips">{leadOptions.map(n=><button type="button" key={n} role="checkbox" aria-checked={leads.includes(n)} onClick={()=>setLeads(prev=>prev.includes(n)?prev.filter(v=>v!==n):[...prev,n].sort((a,b)=>b-a))}>{n===0?tr('Ziua scadenței'):n===1?tr('O zi'):tr('{0} zile',n)}</button>)}</div></fieldset>
  {config==='error'&&<p className="du-biz-hint">{tr('Nu am putut verifica serviciul de email. Setările se salvează oricum.')}</p>}
  {config&&config!=='error'&&!config.verified&&<p className="ep-error">{tr('Confirmă adresa de email a contului pentru a primi digestul.')}</p>}
  {config&&config!=='error'&&!config.configured&&<p className="du-biz-hint">{tr('Serviciul de email nu este configurat încă pe server. Setările se păstrează și vor fi folosite după activare.')}</p>}
  {last&&<p className="du-biz-hint">{tr('Ultimul digest: {0} · {1}',formatDate(last.local_date),last.status==='accepted'?tr('trimis'):last.status==='failed'?tr('eșuat'):last.status==='cancelled'?tr('anulat'):tr('în curs'))}</p>}
  <p className="du-biz-hint">{tr('Fus orar: {0}. Trimiterea poate întârzia până la 15 minute.',timezone)}</p>
  <div className="du-biz-form-actions"><button type="button" className="ep-primary" disabled={store.busy||!leads.length} onClick={()=>void store.run(async()=>store.setProfile(await saveProfile(store.userId,{digest_enabled:enabled,digest_hour:hour,lead_days:leads,digest_timezone:timezone})),enabled?(ready?tr('Digest activat.'):tr('Setări salvate. Digestul pornește după confirmarea emailului și configurarea serviciului.')):tr('Setări salvate.'))}><Save size={15}/>{tr('Salvează notificările')}</button></div>
 </section>;
}

function ImportSection(){
 const store=useBusiness(),[rows,setRows]=useState<ImportRow[]|null>(null),[error,setError]=useState(''),[name,setName]=useState(''),[progress,setProgress]=useState(0),input=useRef<HTMLInputElement>(null);
 const valid=rows?.filter(r=>!r.errors.length)||[],invalid=rows?.filter(r=>r.errors.length)||[];
 async function read(file:File){
  setError('');setRows(null);setName(file.name);
  if(file.size>2_000_000){setError(tr('Fișierul are peste 2 MB. Împarte-l în mai multe fișiere.'));return}
  const result=importRows(parseCsv(await file.text()),activities[store.profile.activity].kinds);if(result.error)setError(result.error);else setRows(result.rows);
 }
 async function run(){
  setProgress(0);
  const done=await store.run(async()=>{const count=await importRecords(store.userId,valid,store.clients,store.vehicles,setProgress);await store.refresh();return count});
  if(done!==undefined){setRows(null);setName('');if(input.current)input.current.value='';store.go('/business/app/termene');}
 }
 return <section className="du-biz-card du-biz-form" id="import"><div className="du-biz-section-head"><div><span className="du-biz-section-icon"><FileUp size={18}/></span><h2>{tr('Import din Excel (CSV)')}</h2><p className="du-biz-muted">{tr('Salvează tabelul ca CSV. Coloane obligatorii: client și data_scadenta. Clienții și vehiculele existente sunt refolosite.')}</p></div></div>
  <div className="du-biz-dropzone"><FileSpreadsheet size={22}/><label className="ep-secondary"><Upload size={15}/>{name||tr('Alege fișierul CSV')}<input ref={input} type="file" accept=".csv,text/csv" onChange={e=>{const file=e.target.files?.[0];if(file)void read(file)}}/></label><button type="button" className="du-biz-link" onClick={()=>saveFile(toCsv([[...csvColumns],['Ion Popescu','0722 123 456','ion@example.com','B 123 ABC','Dacia Logan',activities[store.profile.activity].defaultKind,'',formatDate(store.today,{day:'2-digit',month:'2-digit',year:'numeric'}).replace(/\//g,'.'),'1200','RON','','']]),'rivse-business-model.csv','text/csv;charset=utf-8')}>{tr('Descarcă modelul CSV')}</button></div>
  {error&&<p className="ep-error" role="alert">{error}</p>}
  {rows&&<div className="du-biz-import"><p><strong>{tr('{0} rânduri valide',valid.length)}</strong>{invalid.length>0&&<> · <span className="tone-danger">{tr('{0} cu erori (vor fi ignorate)',invalid.length)}</span></>}</p>
   <div className="du-biz-table-wrap"><table><thead><tr><th>#</th><th>{tr('Client')}</th><th>{tr('Număr auto')}</th><th>{tr('Tip')}</th><th>{tr('Scadență')}</th><th>{tr('Stare')}</th></tr></thead><tbody>{[...invalid,...valid].slice(0,12).map(r=><tr key={r.line} className={r.errors.length?'is-error':''}><td>{r.line}</td><td>{r.client}</td><td>{r.plate}</td><td>{r.kind}</td><td>{r.due_date?formatDate(r.due_date):'—'}</td><td>{r.errors.join(', ')||'✓'}</td></tr>)}</tbody></table></div>
   {rows.length>12&&<p className="du-biz-hint">{tr('Se afișează primele 12 rânduri din {0}.',rows.length)}</p>}
   {store.busy&&progress>0&&<p role="status">{tr('Importate {0} din {1}…',progress,valid.length)}</p>}
   <div className="du-biz-form-actions"><button type="button" className="ep-primary" disabled={store.busy||!valid.length} onClick={()=>void run()}><Upload size={15}/>{tr('Importă {0} termene',valid.length)}</button><button type="button" className="ep-secondary" onClick={()=>{setRows(null);setName('');if(input.current)input.current.value=''}}>{tr('Renunță')}</button></div>
  </div>}
 </section>;
}

function ExportSection(){
 const store=useBusiness(),{records,clients,vehicles,profile}=store,stamp=store.today;
 return <section className="du-biz-card du-biz-form" id="export"><div className="du-biz-section-head"><div><span className="du-biz-section-icon"><Download size={18}/></span><h2>{tr('Export')}</h2><p className="du-biz-muted">{tr('Datele tale rămân ale tale. Le poți descărca oricând.')}</p></div></div>
  <div className="du-biz-export"><button type="button" className="ep-secondary" disabled={!records.length} onClick={()=>saveFile(exportCsv(records,clients,vehicles),`rivse-business-${stamp}.csv`,'text/csv;charset=utf-8')}><FileSpreadsheet size={16}/>{tr('Descarcă CSV ({0} termene)',records.length)}</button>
   <button type="button" className="ep-secondary" disabled={!records.some(r=>r.status!=='lost')} onClick={()=>saveFile(recordsCalendar(records,clients,vehicles,profile.lead_days),`rivse-business-${stamp}.ics`,'text/calendar;charset=utf-8')}><CalendarDays size={16}/>{tr('Export calendar (.ics)')}</button></div>
  <p className="du-biz-hint">{tr('Calendarul include scadențele active, cu alarme la intervalele din notificări. Importă fișierul în Google Calendar, Apple Calendar sau Outlook.')}</p>
 </section>;
}
