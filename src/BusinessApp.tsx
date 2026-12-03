import {useCallback,useEffect,useMemo,useState} from 'react';
import {ArrowLeft,BriefcaseBusiness,CalendarClock,LayoutDashboard,LoaderCircle,Settings,Users,X} from 'lucide-react';
import BrandMark from './BrandMark';
import SiteFooter from './SiteFooter';
import ThemeSwitch from './ThemeSwitch';
import {LanguageButton} from './LanguagePicker';
import {tr} from './i18n';
import {activities,todayIso} from './business-logic';
import type {Activity,BusinessProfile,Client,RecordItem,Vehicle} from './business-logic';
import {UpgradeRequired,loadWorkspace,saveProfile} from './business-data';
import type {Workspace} from './business-data';
import {BusinessContext} from './business-context';
import type {BusinessStore} from './business-context';
import BusinessDashboard from './BusinessDashboard';
import BusinessTerms from './BusinessTerms';
import BusinessClients from './BusinessClients';
import BusinessSettings from './BusinessSettings';
import './pocket.css';
import './business.css';

const sortRecords=(list:RecordItem[])=>[...list].sort((a,b)=>a.due_date.localeCompare(b.due_date));
function useTheme(){
 const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('expiry-pocket-theme')==='carbon'?'carbon':'obsidian'}catch{return 'obsidian'}});
 return [theme,()=>{const next=theme==='carbon'?'obsidian':'carbon';setTheme(next);try{localStorage.setItem('expiry-pocket-theme',next)}catch{}}] as const;
}

export default function BusinessApp({userId}:{userId:string}){
 const [theme,toggleTheme]=useTheme();
 const [workspace,setWorkspace]=useState<Workspace|null>(null),[state,setState]=useState<'loading'|'ready'|'upgrade'|'error'>('loading');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [path,setPath]=useState(()=>location.pathname+location.search),[today,setToday]=useState(todayIso());
 const load=useCallback(async()=>{try{setWorkspace(await loadWorkspace(userId));setState('ready')}catch(e){if(e instanceof UpgradeRequired)setState('upgrade');else{setError((e as Error).message);setState('error')}}},[userId]);
 useEffect(()=>{void load()},[load]);
 useEffect(()=>{const pop=()=>setPath(location.pathname+location.search);addEventListener('popstate',pop);const timer=setInterval(()=>setToday(todayIso()),60000);return()=>{removeEventListener('popstate',pop);clearInterval(timer)}},[]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),4500);return()=>clearTimeout(timer)},[notice]);
 const go=useCallback((next:string)=>{history.pushState(null,'',next);setPath(next);setError('');if(!next.includes('#'))scrollTo({top:0})},[]);
 const patch=useCallback((update:(w:Workspace)=>Workspace)=>setWorkspace(w=>w&&update(w)),[]);
 const store=useMemo<BusinessStore|null>(()=>{
  if(!workspace?.profile)return null;
  return {userId,profile:workspace.profile,clients:workspace.clients,vehicles:workspace.vehicles,records:workspace.records,events:workspace.events,today,busy,go,
   clientById:new Map(workspace.clients.map(c=>[c.id,c])),vehicleById:new Map(workspace.vehicles.map(v=>[v.id,v])),
   async run(task,success){setBusy(true);setError('');try{const result=await task();if(success)setNotice(success);return result}catch(e){setError((e as Error).message||tr('A apărut o eroare. Încearcă din nou.'));return undefined}finally{setBusy(false)}},
   setProfile:(profile:BusinessProfile)=>patch(w=>({...w,profile})),
   upsertClient:(client:Client)=>patch(w=>({...w,clients:[...w.clients.filter(c=>c.id!==client.id),client].sort((a,b)=>a.name.localeCompare(b.name))})),
   removeClient:(id:string)=>patch(w=>({...w,clients:w.clients.filter(c=>c.id!==id),vehicles:w.vehicles.filter(v=>v.client_id!==id),records:w.records.filter(r=>r.client_id!==id)})),
   upsertVehicle:(vehicle:Vehicle)=>patch(w=>{const old=w.vehicles.find(v=>v.id===vehicle.id);return {...w,vehicles:[...w.vehicles.filter(v=>v.id!==vehicle.id),vehicle].sort((a,b)=>a.plate.localeCompare(b.plate)),records:old&&old.client_id!==vehicle.client_id?w.records.map(r=>r.vehicle_id===vehicle.id?{...r,client_id:vehicle.client_id}:r):w.records}}),
   removeVehicle:(id:string)=>patch(w=>({...w,vehicles:w.vehicles.filter(v=>v.id!==id),records:w.records.map(r=>r.vehicle_id===id?{...r,vehicle_id:null}:r)})),
   upsertRecord:(record:RecordItem)=>patch(w=>({...w,records:sortRecords([...w.records.filter(r=>r.id!==record.id),record])})),
   removeRecord:(id:string)=>patch(w=>({...w,records:w.records.filter(r=>r.id!==id),events:w.events.filter(e=>e.record_id!==id)})),
   refresh:async()=>{const next=await loadWorkspace(userId);setWorkspace(next)}
  };
 },[workspace,today,busy,userId,go,patch]);

 const url=new URL(path,location.origin),segments=url.pathname.replace(/^\/business\/app\/?/,'').split('/').filter(Boolean),section=segments[0]||'';
 const nav:[string,string,typeof Users][]=[['', 'Panou',LayoutDashboard],['termene','Termene',CalendarClock],['clienti','Clienți',Users],['setari','Setări',Settings]];
 const shell=(content:React.ReactNode,withNav=true)=><div className="pocket-app du-biz" data-theme={theme}>
  <header className="du-biz-top"><div className="du-biz-top-inner">
   <a className="du-biz-brand" href="/business/app" onClick={e=>{e.preventDefault();go('/business/app')}}><BrandMark size={28}/><span><strong className="duevo-wordmark">Rivse</strong><em>Business</em></span></a>
   {withNav&&<nav className="du-biz-nav" aria-label={tr('Meniul Business')}>{nav.map(([key,label,Icon])=><a key={key} href={'/business/app'+(key?'/'+key:'')} aria-current={section===key?'page':undefined} onClick={e=>{e.preventDefault();go('/business/app'+(key?'/'+key:''))}}><Icon size={17}/><span>{tr(label)}</span></a>)}</nav>}
   <div className="du-biz-top-actions"><LanguageButton/><ThemeSwitch theme={theme} onToggle={toggleTheme}/><a className="du-biz-personal" href="/documents" title={tr('Cont personal')}><ArrowLeft size={15}/><span>{tr('Cont personal')}</span></a></div>
  </div></header>
  <main className="du-biz-main">
   {notice&&<div className="du-biz-toast" role="status">{notice}<button type="button" aria-label={tr('Închide')} onClick={()=>setNotice('')}><X size={15}/></button></div>}
   {error&&state==='ready'&&<div className="du-biz-toast is-error" role="alert">{error}<button type="button" aria-label={tr('Închide')} onClick={()=>setError('')}><X size={15}/></button></div>}
   {content}
   <SiteFooter/>
  </main>
 </div>;

 if(state==='loading')return shell(<div className="du-biz-loading" role="status"><LoaderCircle className="spin" size={26}/>{tr('Se încarcă spațiul Business…')}</div>,false);
 if(state==='upgrade')return shell(<div className="du-biz-card du-biz-message"><h1>{tr('Actualizare necesară')}</h1><p>{tr('Rivse Business are nevoie de actualizarea bazei de date. Aplică migrarea 202612020001_business_workspace.sql în Supabase, apoi reîncarcă pagina.')}</p><button className="ep-primary" onClick={()=>location.reload()}>{tr('Reîncarcă')}</button></div>,false);
 if(state==='error'||!workspace)return shell(<div className="du-biz-card du-biz-message"><h1>{tr('Nu am putut încărca datele')}</h1><p>{error}</p><button className="ep-primary" onClick={()=>{setState('loading');void load()}}>{tr('Încearcă din nou')}</button></div>,false);
 if(!store)return shell(<Setup userId={userId} onSaved={profile=>setWorkspace({...workspace,profile})}/>,false);
 const page=section==='termene'?<BusinessTerms key={url.search} params={url.searchParams}/>:section==='clienti'?<BusinessClients clientId={segments[1]}/>:section==='setari'?<BusinessSettings/>:<BusinessDashboard/>;
 return <BusinessContext.Provider value={store}>{shell(page)}</BusinessContext.Provider>;
}

function Setup({userId,onSaved}:{userId:string;onSaved:(profile:BusinessProfile)=>void}){
 const [activity,setActivity]=useState<Activity>(()=>{const value=new URLSearchParams(location.search).get('activitate');return value==='service'||value==='itp'?value:'broker'}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),name=String(f.get('name')||'').trim();if(!name)return;
  setBusy(true);setError('');
  try{onSaved(await saveProfile(userId,{name,activity,phone:String(f.get('phone')||'').trim(),city:String(f.get('city')||'').trim(),digest_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Bucharest'}));history.replaceState(null,'','/business/app')}
  catch(err){setError((err as Error).message)}finally{setBusy(false)}
 }
 return <form className="du-biz-card du-biz-setup du-biz-form" onSubmit={submit}>
  <span className="du-biz-setup-icon"><BriefcaseBusiness size={24}/></span>
  <span className="du-biz-eyebrow">{tr('PASUL 1 DIN 1')}</span>
  <h1>{tr('Configurează spațiul Business')}</h1>
  <p>{tr('Alege activitatea, iar Rivse îți arată tipurile de termene potrivite. Poți schimba oricând din Setări.')}</p>
  <fieldset><legend>{tr('Cu ce te ocupi?')}</legend><div className="du-biz-activity">{(Object.keys(activities) as Activity[]).map(a=><label key={a}><input type="radio" name="activity" checked={activity===a} onChange={()=>setActivity(a)}/><span><strong>{tr(activities[a].label)}</strong><small>{tr(activities[a].description)}</small></span></label>)}</div></fieldset>
  <div className="du-biz-fields"><label>{tr('Numele afacerii')}<input name="name" required maxLength={100} placeholder={tr('Ex: Service Auto')} autoFocus/></label><label>{tr('Telefon afacere (opțional)')}<input name="phone" type="tel" maxLength={30}/></label><label>{tr('Oraș (opțional)')}<input name="city" maxLength={80}/></label></div>
  {error&&<p className="ep-error" role="alert">{error}</p>}
  <div className="du-biz-form-actions"><button className="ep-primary" disabled={busy}>{busy?<LoaderCircle className="spin" size={16}/>:null}{tr('Creează spațiul Business')}</button></div>
 </form>;
}
