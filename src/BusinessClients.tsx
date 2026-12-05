import {useMemo,useState} from 'react';
import {ArrowLeft,Car,Mail,MessageCircle,Pencil,Phone,Plus,Search,Trash2,UserPlus,X} from 'lucide-react';
import {tr} from './i18n';
import {contactLinks,dayDiff,recordTitle,validEmail} from './business-logic';
import type {Client,Vehicle} from './business-logic';
import {deleteClient,deleteVehicle,saveClient,saveVehicle} from './business-data';
import {formatDate,initials,useBusiness} from './business-context';
import {RecordForm,RecordList} from './BusinessRecord';

function ClientForm({client,onDone}:{client?:Client;onDone:(saved?:Client)=>void}){
 const store=useBusiness(),[error,setError]=useState('');
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),values={name:String(f.get('name')||'').trim(),phone:String(f.get('phone')||'').trim(),email:String(f.get('email')||'').trim(),notes:String(f.get('notes')||'').trim()};
  if(!values.name){setError(tr('Scrie numele clientului.'));return}
  if(values.email&&!validEmail(values.email)){setError(tr('Adresa de email nu pare validă.'));return}
  const saved=await store.run(async()=>{const result=await saveClient(store.userId,values,client?.id);store.upsertClient(result);return result},client?tr('Client actualizat.'):tr('Client adăugat.'));
  if(saved)onDone(saved);
 }
 return <form className="du-biz-card du-biz-form" onSubmit={submit}><div className="du-biz-panel-head"><h3>{client?tr('Editează clientul'):tr('Client nou')}</h3><button type="button" className="du-biz-close" aria-label={tr('Închide')} onClick={()=>onDone()}><X size={16}/></button></div>
  <div className="du-biz-fields"><label>{tr('Nume sau firmă')}<input name="name" required maxLength={100} defaultValue={client?.name} autoFocus/></label><label>{tr('Telefon (opțional)')}<input name="phone" type="tel" maxLength={30} defaultValue={client?.phone} placeholder="07xx xxx xxx"/></label><label>{tr('Email (opțional)')}<input name="email" type="email" maxLength={254} defaultValue={client?.email}/></label><label className="wide">{tr('Note (opțional)')}<textarea name="notes" rows={2} maxLength={2000} defaultValue={client?.notes} placeholder={tr('Ex: preferă WhatsApp, flotă de 3 mașini')}/></label></div>
  {error&&<p className="ep-error" role="alert">{error}</p>}
  <div className="du-biz-form-actions"><button className="ep-primary" disabled={store.busy}>{tr('Salvează')}</button><button type="button" className="ep-secondary" onClick={()=>onDone()}>{tr('Renunță')}</button></div></form>;
}

function VehicleForm({clientId,vehicle,onDone}:{clientId:string;vehicle?:Vehicle;onDone:()=>void}){
 const store=useBusiness();
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget);
  const saved=await store.run(async()=>{store.upsertVehicle(await saveVehicle(store.userId,{client_id:String(f.get('client_id')||clientId),plate:String(f.get('plate')||''),model:String(f.get('model')||''),vin:String(f.get('vin')||'')},vehicle?.id));return true},vehicle?tr('Vehicul actualizat.'):tr('Vehicul adăugat.'));
  if(saved)onDone();
 }
 return <form className="du-biz-panel du-biz-form" onSubmit={submit}><div className="du-biz-fields">
  <label>{tr('Număr auto')}<input name="plate" required maxLength={30} className="du-biz-mono" defaultValue={vehicle?.plate} placeholder="B 123 ABC" autoFocus/></label>
  <label>{tr('Marcă și model (opțional)')}<input name="model" maxLength={80} defaultValue={vehicle?.model} placeholder="Dacia Logan"/></label>
  <label>{tr('Serie șasiu (VIN, opțional)')}<input name="vin" maxLength={17} className="du-biz-mono" defaultValue={vehicle?.vin}/></label>
  {vehicle&&<label>{tr('Proprietar')}<select name="client_id" defaultValue={vehicle.client_id}>{store.clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
 </div>{vehicle&&<p className="du-biz-hint">{tr('Dacă schimbi proprietarul, termenele vehiculului se mută la noul client.')}</p>}
 <div className="du-biz-form-actions"><button className="ep-primary" disabled={store.busy}>{tr('Salvează vehiculul')}</button><button type="button" className="ep-secondary" onClick={onDone}>{tr('Renunță')}</button></div></form>;
}

function ClientDetail({client}:{client:Client}){
 const store=useBusiness(),{records,vehicles,events,today}=store;
 const [editing,setEditing]=useState(false),[vehicleForm,setVehicleForm]=useState<string|null>(null),[adding,setAdding]=useState(false);
 const own=vehicles.filter(v=>v.client_id===client.id),terms=records.filter(r=>r.client_id===client.id).sort((a,b)=>a.due_date.localeCompare(b.due_date));
 const ids=new Set(terms.map(t=>t.id)),history=events.filter(e=>ids.has(e.record_id)).slice(0,12);
 const links=contactLinks(client.phone,client.email,'');
 return <div className="du-biz-page">
  <button type="button" className="du-biz-back" onClick={()=>store.go('/business/app/clienti')}><ArrowLeft size={16}/>{tr('Toți clienții')}</button>
  {editing?<ClientForm client={client} onDone={()=>setEditing(false)}/>:<header className="du-biz-card du-biz-client-head">
   <span className="du-biz-avatar is-large">{initials(client.name)}</span>
   <div><h1>{client.name}</h1><p>{[client.phone,client.email].filter(Boolean).join(' · ')||tr('Fără date de contact')}</p>{client.notes&&<p className="du-biz-note">{client.notes}</p>}</div>
   <div className="du-biz-client-actions">
    {links.phone&&<a className="du-biz-action" href={links.phone}><Phone size={15}/><span>{tr('Sună')}</span></a>}
    {links.whatsapp&&<a className="du-biz-action" href={links.whatsapp.replace('?text=','')} target="_blank" rel="noopener noreferrer"><MessageCircle size={15}/><span>WhatsApp</span></a>}
    {links.email&&<a className="du-biz-action" href={'mailto:'+encodeURIComponent(client.email)}><Mail size={15}/><span>{tr('Email')}</span></a>}
    <button type="button" className="du-biz-action" onClick={()=>setEditing(true)}><Pencil size={15}/><span>{tr('Editează')}</span></button>
    <button type="button" className="du-biz-action danger" disabled={store.busy} onClick={()=>{if(confirm(tr('Ștergi clientul {0}, cu {1} vehicule și {2} termene? Acțiunea nu poate fi anulată.',client.name,own.length,terms.length)))void store.run(async()=>{await deleteClient(client.id);store.removeClient(client.id);store.go('/business/app/clienti')},tr('Client șters.'))}}><Trash2 size={15}/><span>{tr('Șterge')}</span></button>
   </div>
  </header>}
  <section className="du-biz-card"><div className="du-biz-section-head"><div><h2>{tr('Vehicule')}</h2><p className="du-biz-muted">{own.length?tr('{0} vehicule',own.length):tr('Niciun vehicul încă.')}</p></div><button type="button" className="ep-secondary" onClick={()=>setVehicleForm('new')}><Plus size={15}/>{tr('Adaugă vehicul')}</button></div>
   {vehicleForm==='new'&&<VehicleForm clientId={client.id} onDone={()=>setVehicleForm(null)}/>}
   <div className="du-biz-vehicles">{own.map(v=>vehicleForm===v.id?<VehicleForm key={v.id} clientId={client.id} vehicle={v} onDone={()=>setVehicleForm(null)}/>:<article key={v.id}><span className="du-biz-vehicle-icon"><Car size={18}/></span><div><strong className="du-biz-plate">{v.plate}</strong><small>{[v.model,v.vin].filter(Boolean).join(' · ')||tr('Fără detalii')}</small></div><span className="du-biz-muted">{tr('{0} termene',terms.filter(t=>t.vehicle_id===v.id).length)}</span><button type="button" className="ep-icon-button" aria-label={tr('Editează {0}',v.plate)} onClick={()=>setVehicleForm(v.id)}><Pencil size={15}/></button><button type="button" className="ep-icon-button" aria-label={tr('Șterge {0}',v.plate)} disabled={store.busy} onClick={()=>{if(confirm(tr('Ștergi vehiculul {0}? Termenele rămân la client, fără vehicul.',v.plate)))void store.run(async()=>{await deleteVehicle(v.id);store.removeVehicle(v.id)},tr('Vehicul șters.'))}}><Trash2 size={15}/></button></article>)}</div>
  </section>
  <section className="du-biz-stack"><div className="du-biz-section-head"><div><h2>{tr('Termene')}</h2><p className="du-biz-muted">{tr('{0} în evidență',terms.length)}</p></div><button type="button" className="ep-primary" onClick={()=>setAdding(true)}><Plus size={15}/>{tr('Adaugă termen')}</button></div>
   {adding&&<RecordForm clientId={client.id} onDone={()=>setAdding(false)}/>}
   <RecordList items={terms} showClient={false} empty={tr('Clientul nu are termene. Adaugă primul termen.')}/>
  </section>
  {history.length>0&&<section className="du-biz-card"><h2>{tr('Istoric client')}</h2><ol className="du-biz-feed">{history.map(e=>{const r=terms.find(t=>t.id===e.record_id);return <li key={e.id} className={'ev-'+e.action}><span/><div><p><strong>{r?recordTitle(r):''}</strong> · {e.action==='renewed'&&e.next_due?tr('reînnoit până la {0}',formatDate(e.next_due)):e.action==='created'?tr('adăugat'):e.action==='contacted'?tr('contactat'):e.action==='confirmed'?tr('confirmat'):e.action==='lost'?tr('pierdut'):tr('redeschis')}</p><small>{formatDate(e.created_at.slice(0,10))}{e.note&&<> · {e.note}</>}</small></div></li>})}</ol></section>}
  {terms.some(t=>dayDiff(t.due_date,today)<0&&t.status!=='lost')&&<p className="du-biz-hint">{tr('Termenele depășite rămân în listă până le reînnoiești sau le marchezi ca pierdute.')}</p>}
 </div>;
}

export default function BusinessClients({clientId}:{clientId?:string}){
 const store=useBusiness(),{clients,vehicles,records,today}=store;
 const [query,setQuery]=useState(''),[creating,setCreating]=useState(false),[sort,setSort]=useState<'due'|'name'>('due');
 const summary=useMemo(()=>{const map=new Map<string,{next?:string;overdue:number;count:number;vehicles:string[]}>();
  for(const c of clients)map.set(c.id,{overdue:0,count:0,vehicles:vehicles.filter(v=>v.client_id===c.id).map(v=>v.plate)});
  for(const r of records){const s=map.get(r.client_id);if(!s||r.status==='lost')continue;s.count++;if(r.due_date<today&&r.status!=='confirmed')s.overdue++;if(!s.next||r.due_date<s.next)s.next=r.due_date}
  return map},[clients,vehicles,records,today]);
 if(clientId){const client=store.clientById.get(clientId);return client?<ClientDetail key={client.id} client={client}/>:<div className="du-biz-page"><div className="du-biz-empty"><p>{tr('Clientul nu a fost găsit.')}</p><button className="ep-secondary" onClick={()=>store.go('/business/app/clienti')}>{tr('Toți clienții')}</button></div></div>}
 const text=query.trim().toLocaleLowerCase();
 const visible=clients.filter(c=>!text||[c.name,c.phone,c.email,...(summary.get(c.id)?.vehicles||[])].some(v=>v.toLocaleLowerCase().includes(text))).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):(summary.get(a.id)?.next||'9999').localeCompare(summary.get(b.id)?.next||'9999'));
 return <div className="du-biz-page">
  <header className="du-biz-page-head"><div><h1>{tr('Clienți')}</h1><p>{tr('{0} clienți · {1} vehicule',clients.length,vehicles.length)}</p></div><button className="ep-primary" onClick={()=>setCreating(true)}><UserPlus size={16}/>{tr('Client nou')}</button></header>
  {creating&&<ClientForm onDone={saved=>{setCreating(false);if(saved)store.go('/business/app/clienti/'+saved.id)}}/>}
  <section className="du-biz-card du-biz-filters"><div className="du-biz-filter-row"><label className="du-biz-search"><Search size={16}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr('Caută după nume, telefon, email sau număr auto')} aria-label={tr('Caută clienți')}/></label><select value={sort} onChange={e=>setSort(e.target.value as typeof sort)} aria-label={tr('Sortare')}><option value="due">{tr('După următoarea scadență')}</option><option value="name">{tr('Alfabetic')}</option></select></div></section>
  {visible.length?<div className="du-biz-client-grid">{visible.map(c=>{const s=summary.get(c.id)!,days=s.next?dayDiff(s.next,today):null;return <button type="button" key={c.id} className={'du-biz-card du-biz-client-card'+(s.overdue?' is-overdue':days!==null&&days<=7?' is-week':'')} onClick={()=>store.go('/business/app/clienti/'+c.id)}>
   <span className="du-biz-avatar">{initials(c.name)}</span>
   <span className="du-biz-client-main"><strong>{c.name}</strong><small>{c.phone||c.email||tr('Fără date de contact')}</small><span className="du-biz-plates">{s.vehicles.slice(0,3).map(p=><em key={p} className="du-biz-plate">{p}</em>)}{s.vehicles.length>3&&<em>+{s.vehicles.length-3}</em>}</span></span>
   <span className="du-biz-client-next">{s.overdue?<b className="tone-danger">{tr('{0} depășite',s.overdue)}</b>:s.next?<b>{formatDate(s.next,{day:'numeric',month:'short'})}</b>:<b className="du-biz-muted">—</b>}<small>{tr('{0} termene',s.count)}</small></span>
  </button>})}</div>:<div className="du-biz-empty"><UserPlus size={24}/><p>{clients.length?tr('Niciun client nu corespunde căutării.'):tr('Adaugă primul client sau importă o listă CSV din Setări.')}</p></div>}
 </div>;
}
