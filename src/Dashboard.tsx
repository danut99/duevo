import AppPreloader from './AppPreloader';
import SiteFooter from './SiteFooter';
import PushReminder from './PushReminder';
import FirstSteps,{FirstAlertCheck} from './FirstSteps';
import {LanguageButton,useLocalePreference} from './LanguagePicker';
import {tr,locale,getCountry,getLanguage} from './i18n.ts';
import AddressHelp from './AddressHelp';
import ActListGroup from './ActListGroup';
import VehicleGroups from './VehicleGroups';
import Subscriptions from './Subscriptions';
import {trialsNeedingAttention,useSubscriptions} from './subscription-data';
import BrandMark from './BrandMark';
import CalendarExportCard from './CalendarExportCard';
import Overview from './Overview';
import OverviewSkeleton from './OverviewSkeleton';
import ThemeSwitch from './ThemeSwitch';
import ProfilePicker from './ProfilePicker';
﻿import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Bell,BriefcaseBusiness,Clapperboard,MessageCircle,Check,ChevronLeft,Folder,Home,LogOut,Plus,Trash2,X,ShieldCheck,Search} from 'lucide-react';
import {createDocument,deleteDocument,hasReminderSchema,subscriptionProfile,hasTermActions,listDocuments,updateDocument,listWalletProfiles,listVehicles,createVehicle,deleteVehicle,updateVehicle} from './supabase';
import type {Doc,WalletProfile,Vehicle} from './supabase';
import DocumentEditor from './DocumentEditor';
import DocumentDetail from './DocumentDetail';
import DocumentSaved from './DocumentSaved';
import DocumentPanel from './DocumentPanel';
import NextExpiry from './NextExpiry';
import AlertCenter from './AlertCenter';
import {useReminderDelivery} from './reminder-delivery';
import {Ambient,DocumentCard,Folders,metrics,docType} from './PocketUI';
import './pocket.css';

const folderCategory=(value:string|null)=>value==='Personal'||value==='Subscriptions'?value:'Vehicles';
export default function Dashboard({displayName,avatarUrl,onSignOut,canCreate=false}:{displayName:string;avatarUrl?:string;onSignOut:()=>void;canCreate?:boolean}){
 useLocalePreference();
 const english=getLanguage()==='en';
 const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('expiry-pocket-theme')==='carbon'?'carbon':'obsidian'}catch{return 'obsidian'}});
 const [avatarFailed,setAvatarFailed]=useState(false);
 const [initialReady,setInitialReady]=useState(false);
 const [skippedFirstSteps,setSkippedFirstSteps]=useState(''),[firstSaved,setFirstSaved]=useState('');
 const [savedDocumentId,setSavedDocumentId]=useState('');
 const [path,setPath]=useState(location.pathname),[allDocs,setDocs]=useState<Doc[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[saving,setSaving]=useState(false),[query,setQuery]=useState(history.state?.epUI?.query||''),[filter,setFilter]=useState(history.state?.epUI?.filter||'all'),[category,setCategory]=useState(folderCategory(new URLSearchParams(location.search||history.state?.epOrigin?.url?.split('?')[1]).get('category'))),[multiple,setMultiple]=useState(false);
 const [search,setSearch]=useState(location.search);
 const params=new URLSearchParams(search);
 const [alertState,setAlertState]=useState({filter:'all'});
 const [profiles,setProfiles]=useState<WalletProfile[]>([]),[profileId,setProfileId]=useState('');
 const subscriptions=useSubscriptions(profileId);
 const trials=trialsNeedingAttention(subscriptions.items);
 const [termActions,setTermActions]=useState(false);
 const walletDocs=allDocs.filter(d=>profileId==='legacy'?!d.profileId:d.profileId===profileId);
 const docs=walletDocs.filter(d=>!d.completedAt),archived=walletDocs.filter(d=>!!d.completedAt);
 const [vehicles,setVehicles]=useState<Vehicle[]|null>(null);
 const walletVehicles=vehicles?.filter(v=>v.profile_id===profileId);
 async function addVehicle(plate:string,name:string,vin?:string){const vehicle=await createVehicle(profileId,plate,name,vin);setVehicles(prev=>[...(prev||[]),vehicle]);return vehicle}
 async function editVehicle(vehicle:Vehicle,plate:string,name:string,vin?:string){const updated=await updateVehicle(vehicle,plate,name,vin);setVehicles(prev=>prev?.map(v=>v.id===updated.id?updated:v)||null);setNotice(tr("Datele mașinii au fost salvate."));return updated}
 async function removeVehicle(vehicle:Vehicle){await deleteVehicle(vehicle.id);setVehicles(prev=>prev?.filter(v=>v.id!==vehicle.id)||null);setDocs(prev=>prev.map(d=>d.vehicleId===vehicle.id?{...d,vehicleId:undefined}:d));try{setDocs(await listDocuments())}catch{}setNotice(tr("Mașina a fost ștearsă. Actele au fost păstrate."))}
 const activeProfile=profiles.find(p=>p.id===profileId);
 const main=useRef<HTMLElement>(null);
 const accountMenu=useRef<HTMLDetailsElement>(null);
 function openContact(){window.location.assign('/contact')}
 function positionAccountMenu(){
  const menu=accountMenu.current;
  if(!menu?.open)return;
  const popover=menu.querySelector<HTMLElement>('.ep-account-popover');
  const trigger=menu.querySelector('summary');
  if(!popover||!trigger)return;
  const anchor=trigger.getBoundingClientRect();
  const parent=menu.getBoundingClientRect();
  const width=popover.getBoundingClientRect().width;
  const left=Math.max(16,Math.min(anchor.left+(anchor.width-width)/2,document.documentElement.clientWidth-width-16));
  popover.style.left=`${left-parent.left}px`;
  popover.style.right='auto';
 }
 useEffect(()=>{window.addEventListener('resize',positionAccountMenu);return()=>window.removeEventListener('resize',positionAccountMenu)},[]);
 useEffect(()=>{
  function closeOutside(event:PointerEvent){
   const menu=accountMenu.current;
   if(menu?.open&&event.target instanceof Node&&!menu.contains(event.target))menu.open=false;
  }
  function closeOnEscape(event:KeyboardEvent){
   const menu=accountMenu.current;
   if(event.key==='Escape'&&menu?.open){menu.open=false;menu.querySelector('summary')?.focus()}
  }
  document.addEventListener('pointerdown',closeOutside);
  document.addEventListener('keydown',closeOnEscape);
  return()=>{document.removeEventListener('pointerdown',closeOutside);document.removeEventListener('keydown',closeOnEscape)};
 },[]);
 const name=displayName==='there'?'prietene':displayName.trim().split(/\s+/)[0]||'prietene';
 const initials=displayName==='there'?'DU':displayName.trim().split(/\s+/).slice(0,2).map(p=>Array.from(p)[0]).join('').toLocaleUpperCase('ro-RO');
 const adding=path==='/documents/new',selected=walletDocs.find(d=>path===`/documents/${d.id}`),editing=walletDocs.find(d=>path===`/documents/${d.id}/edit`);
 const origin=history.state?.epOrigin as {url:string;scroll:number;query:string;filter:string}|undefined;
 const viewPath=selected?(origin?.url.split('?')[0]||'/documents'):path;
 const home=viewPath==='/overview'||(english&&viewPath==='/app'),reminders=viewPath==='/reminders',list=viewPath==='/documents'||(!english&&viewPath==='/app');
 const newDocumentPath='/documents/new?category='+(category==='Subscriptions'?'Personal':category);
 const firstStepsKey='duevo-first-steps-'+(activeProfile?.user_id||'')+'-'+profileId;
 let skippedBefore=false;try{skippedBefore=localStorage.getItem(firstStepsKey)==='skipped'}catch{}
 const subscriptionsFolder=category==='Subscriptions';
 const [deliveryRevision,setDeliveryRevision]=useState(0);
 const hasSubscriptionReminders=subscriptions.items.some(item=>!item.cancelled_at&&item.reminder_days?.length);
 const delivery=useReminderDelivery(!!hasSubscriptionReminders&&(home||list||reminders),deliveryRevision);
 const subscriptionId=subscriptionsFolder?params.get('subscription')||undefined:undefined;
 const startSubscription=subscriptionsFolder&&params.get('add')==='1';
 const openingWallet=list&&!params.has('category');
 const canShowFirstSteps=!loading&&!error&&!!profileId&&!walletDocs.length&&!walletVehicles?.length
  &&(home||(!english&&openingWallet))&&skippedFirstSteps!==profileId&&!skippedBefore;
 const emptyEnglishWallet=english&&!loading&&!error&&!walletDocs.length;
 const showDocumentSummary=!emptyEnglishWallet&&(!subscriptionsFolder||docs.length>0);
 const checkingSubscriptions=canShowFirstSteps&&subscriptions.loading;
 const showFirstSteps=canShowFirstSteps&&!checkingSubscriptions&&!subscriptions.items.length;
 function skipFirstSteps(){setSkippedFirstSteps(profileId);try{localStorage.setItem(firstStepsKey,'skipped')}catch{}}
 const restoreScroll=useRef<number|null>(null); const pendingNotice=useRef('');
 const urgent=docs.filter(d=>metrics(d).status!=='valid').sort((a,b)=>a.expires.localeCompare(b.expires));
 const sourceDocs=filter==='archived'?archived:docs;
 const categoryDocs=sourceDocs.filter(d=>category==='all'||category===d.category);
 const visible=categoryDocs.filter(d=>(filter==='all'||filter==='archived'||metrics(d).status===filter)&&(!query.trim()||[d.name,d.reference,d.notes,walletVehicles?.find(v=>v.id===d.vehicleId)?.name||''].some(value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('ro-RO').includes(query.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('ro-RO'))))).sort((a,b)=>a.expires.localeCompare(b.expires));
 const listKey=JSON.stringify([profileId,category,filter,query]);
 const [listSettings,setListSettings]=useState({key:'',limit:10,open:true});
 useEffect(()=>setListSettings({key:listKey,limit:10,open:true}),[listKey]);
 const listLimit=listSettings.key===listKey?listSettings.limit:10,listOpen=listSettings.key===listKey?listSettings.open:true;
 function updateList(change:{limit?:number;open?:boolean}){setListSettings({key:listKey,limit:listLimit,open:listOpen,...change})}
 function snapshot(){return {url:location.pathname+location.search,scroll:window.scrollY,query,filter}}
 function applyLocation(){setSavedDocumentId('');setPath(location.pathname);setSearch(location.search);const ui=history.state?.epUI;setQuery(ui?.query||'');setFilter(ui?.filter||'all');setCategory(folderCategory(new URLSearchParams(location.search||history.state?.epOrigin?.url?.split('?')[1]).get('category')));restoreScroll.current=ui?.scroll||0;setError('');setNotice(pendingNotice.current);pendingNotice.current=''}
 function go(to:string,replace=false,preservePosition=false){
  if(!replace&&to===location.pathname+location.search)return;
  const ui=snapshot();history.replaceState({...history.state,epUI:ui},'');
  const child=/^\/documents\/[^/]+(?:\/edit)?$/.test(to.split('?')[0]);
  const childOrigin=child?(origin||{...ui,url:ui.url.startsWith('/documents/')?'/documents':ui.url}):undefined;
  const nextUI={...ui,scroll:preservePosition?ui.scroll:0};
  const state={epUI:nextUI,epOrigin:childOrigin,epParent:replace?history.state?.epParent:ui.url};
  if(replace)history.replaceState(state,'',to);else history.pushState(state,'',to);
  setSavedDocumentId('');setPath(location.pathname);setSearch(location.search);setCategory(folderCategory(new URLSearchParams(location.search||(childOrigin?.url.split('?')[1]||'')).get('category')));setNotice('');setError('');restoreScroll.current=preservePosition?ui.scroll:child&&!to.includes('/edit')&&!to.startsWith('/documents/new')?null:0;
 }
 function back(){if(history.state?.epParent)history.back();else go('/documents',true)}
 useLayoutEffect(()=>{if(restoreScroll.current!==null){window.scrollTo(0,restoreScroll.current);restoreScroll.current=null}},[path,search,loading,category]);
 useEffect(()=>{history.replaceState({...history.state,epUI:{...history.state?.epUI,query,filter}},'')},[query,filter]);
 useEffect(()=>{const previous=history.scrollRestoration;history.scrollRestoration='manual';const record=()=>{if(!document.body.style.overflow)history.replaceState({...history.state,epUI:{...history.state?.epUI,scroll:window.scrollY}},'')};window.addEventListener('scroll',record,{passive:true});return()=>{history.scrollRestoration=previous;window.removeEventListener('scroll',record)}},[]);
 function chooseTheme(value:string){setTheme(value);try{localStorage.setItem('expiry-pocket-theme',value)}catch{}}
 async function load(){setLoading(true);setError('');try{const wallets=await listWalletProfiles();const [documents,cars,linkedProfile]=await Promise.all([listDocuments(),listVehicles(),subscriptionId&&/^[a-f0-9-]{36}$/i.test(subscriptionId)?subscriptionProfile(subscriptionId).catch(()=>undefined):undefined]);setVehicles(cars);setProfiles(wallets);setDocs(documents);let remembered='';try{remembered=localStorage.getItem('ep-wallet-'+wallets[0]?.user_id)||''}catch{}const linked=documents.find(d=>location.pathname===`/documents/${d.id}`||location.pathname===`/documents/${d.id}/edit`);const id=linked?.profileId||linkedProfile||(wallets.some(p=>p.id===profileId)?profileId:wallets.some(p=>p.id===remembered)?remembered:wallets.find(p=>p.is_default)?.id)||wallets[0]?.id||'';setProfileId(id);await Promise.all([hasReminderSchema().then(setMultiple).catch(()=>{}),hasTermActions().then(setTermActions).catch(()=>{})])}catch{setError(tr("Nu am putut încărca portofelele. Verifică conexiunea și actualizarea bazei de date, apoi încearcă din nou."))}finally{setLoading(false);setInitialReady(true)}}
 function switchProfile(id:string){const profile=profiles.find(p=>p.id===id);setProfileId(id);if(profile)try{localStorage.setItem('ep-wallet-'+profile.user_id,id)}catch{}setQuery('');setFilter('all');setCategory('Vehicles');setAlertState({filter:'all'});if(accountMenu.current)accountMenu.current.open=false;history.replaceState({},'', '/documents');setPath('/documents');setSearch('');setNotice('');setError('');window.scrollTo(0,0)}
 useEffect(()=>{const linked=allDocs.find(d=>location.pathname===`/documents/${d.id}`||location.pathname===`/documents/${d.id}/edit`);if(linked?.profileId&&linked.profileId!==profileId)setProfileId(linked.profileId)},[path,allDocs]);
 useEffect(()=>{void load();const pop=()=>applyLocation();window.addEventListener('popstate',pop);if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});return()=>window.removeEventListener('popstate',pop)},[]);
 useEffect(()=>{if(!selected&&!startSubscription)main.current?.querySelector<HTMLElement>('h1')?.focus({preventScroll:true})},[path,search,showFirstSteps,initialReady,startSubscription]);
 function openCategory(value:string){
  if(!english&&value!==category){setQuery('');setFilter('all')}
  go('/documents'+(value==='all'?'':'?category='+value),false,true);
 }
 function resetFilters(){
  setQuery('');setFilter('all');
  if(english)go('/documents');
 }
 async function remove(doc:Doc){if(!confirm(tr("Ștergi „{0}”? Această acțiune nu poate fi anulată.",doc.name)))return;setSaving(true);try{await deleteDocument(doc);setDocs(prev=>prev.filter(d=>d.id!==doc.id));pendingNotice.current=tr("Document șters.");back()}catch{setError(tr("Nu am putut șterge actul. Încearcă din nou."))}finally{setSaving(false)}}
 const nav=(to:string,label:string,Icon:typeof Home,active:boolean)=><a href={to} aria-label={tr(label)} title={tr(label)} aria-current={active?'page':undefined} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();go(to)}}}><Icon size={21}/><span className="ep-desktop-nav-label">{tr(label)}</span></a>;
 if(!initialReady)return <AppPreloader theme={theme}/>;
 return <div className="pocket-app ep-workspace" data-theme={theme}><Ambient/><div className="ep-app-shell">
  <header className="ep-account-header" inert={selected?true:undefined}><a href="/" className="ep-desktop-brand" aria-label={tr("Rivse — acasă")}><span><BrandMark size={32}/></span><strong className="duevo-wordmark">Rivse</strong></a><nav className="ep-bottom-nav" aria-label={tr("Meniul principal")}>{nav('/documents',tr("Actele mele"),Folder,list||!!editing)}{nav('/overview',english?tr("Dashboard"):"Rezumat",Home,home)}<span className="ep-nav-alert">{nav('/reminders',tr("Reamintiri"),Bell,reminders)}{urgent.length>0&&<span>{urgent.length}</span>}</span></nav><details ref={accountMenu} className="ep-account" onToggle={positionAccountMenu}><summary aria-label={tr("Meniul contului")}><span className="ep-avatar">{avatarUrl?.startsWith('https://')&&!avatarFailed?<img src={avatarUrl} alt="" onError={()=>setAvatarFailed(true)} referrerPolicy="no-referrer"/>:initials}</span><span className="ep-greeting"><small>{tr("Profil activ")}</small><strong>{activeProfile?.name||name}</strong></span></summary><div className="ep-account-popover"><ProfilePicker profiles={profiles} activeId={profileId} onSwitch={switchProfile} onProfiles={profile=>{setProfiles(prev=>prev.some(p=>p.id===profile.id)?prev.map(p=>p.id===profile.id?profile:p):[...prev,profile]);if(!profiles.some(p=>p.id===profile.id))try{localStorage.setItem('ep-wallet-'+profile.user_id,profile.id)}catch{}}}/><span>{displayName==='there'?tr("Contul meu"):displayName}</span><button onClick={()=>window.location.assign('/business/app')}><BriefcaseBusiness size={16}/>Rivse Business</button>{canCreate&&<button onClick={()=>window.location.assign('/creator')}><Clapperboard size={16}/>Creator</button>}<button onClick={openContact}><MessageCircle size={16}/>{tr("Contact & ajutor")}</button><button onClick={onSignOut}><LogOut size={16}/>{tr("Ieși din cont")}</button></div></details>
  <div className="ep-header-actions"><LanguageButton/>{!adding&&!editing&&!showFirstSteps&&!checkingSubscriptions&&!(list&&subscriptionsFolder)&&<button className="ep-primary ep-global-add" aria-label={tr("Adaugă document")} onClick={()=>go(newDocumentPath)}><Plus size={18}/><span>{tr("Adaugă document")}</span></button>}<ThemeSwitch theme={theme} onToggle={()=>chooseTheme(theme==='carbon'?'obsidian':'carbon')}/></div></header>
  <main ref={main} className="ep-main" inert={selected?true:undefined}>{profiles.length>1&&<div className="ep-active-wallet"><span>{tr("Portofel:")} <strong>{activeProfile?.name||'…'}</strong></span><button onClick={()=>{if(accountMenu.current){accountMenu.current.open=true;accountMenu.current.querySelector('summary')?.focus()}}}>{tr("Schimbă profilul")}</button></div>}{notice&&<div className="ep-toast" role="status"><Check size={16}/>{notice}<button aria-label={tr("Închide")} onClick={()=>setNotice('')}><X size={16}/></button></div>}{error&&<div className="ep-error" role="alert">{error}<button onClick={load}>{tr("Încearcă din nou")}</button></div>}
  <PushReminder hidden={!(home||list)||!!selected||showFirstSteps||checkingSubscriptions}/>
  {checkingSubscriptions?<div className="ep-screen ep-overview"><OverviewSkeleton/></div>:showFirstSteps?<FirstSteps open={go} onSkip={skipFirstSteps} subscriptionsAvailable={profileId!=='legacy'}/>:home?<Overview profileId={profileId} subscriptions={subscriptions} trials={trials} delivery={delivery} docs={docs} loading={loading} failed={!!error} open={go} onChanged={updated=>setDocs(prev=>prev.map(doc=>doc.id===updated.id?updated:doc))}/>:adding||editing?<DocumentEditor initialVehicleId={params.get('vehicle')||undefined} initialKind={params.get('kind')||undefined} onboarding={params.get('onboarding')==='1'} termActions={termActions} key={editing?.id||"new-"+profileId} doc={editing} vehicles={walletVehicles} onCreateVehicle={addVehicle} multiple={multiple} initialCategory={category} onCancel={back} onSave={async form=>{const updated=editing?await updateDocument(editing,form,multiple):await createDocument(form,multiple,profileId==='legacy'?undefined:profileId);if(!editing&&!walletDocs.length)setFirstSaved(updated.id);setDocs(prev=>editing?prev.map(d=>d.id===updated.id?updated:d):[...prev,updated]);if(editing&&history.state?.epParent===`/documents/${updated.id}`){pendingNotice.current=tr("Modificările au fost salvate.");back()}else{go(`/documents/${updated.id}`,true);if(editing)setNotice(tr("Modificările au fost salvate."));else setSavedDocumentId(updated.id)}}}/>:reminders?<AlertCenter subscriptions={subscriptions.items} delivery={delivery} onDeliveryChange={()=>setDeliveryRevision(value=>value+1)} settingsFirst={params.get('settings')==='1'} docs={docs} multiple={multiple} open={go} state={alertState} onStateChange={setAlertState} onChanged={updated=>setDocs(prev=>prev.map(d=>d.id===updated.id?updated:d))}/>:list?<div className="ep-screen ep-documents">
   <div className="ep-screen-heading">
    <div><h1 tabIndex={-1}>{tr("Actele mele")}</h1>
    <p>{!english
     ? (subscriptionsFolder ? "Vezi ce plăți urmează și costul lunar estimat." : "Alege un dosar ca să vezi ce ai salvat.")
     : subscriptionsFolder?"Track recurring payments and upcoming charges.":emptyEnglishWallet?"Organise documents and deadlines by folder.":<>{docs.length} {docs.length===1?tr("act salvat"):tr("acte salvate")} {tr("· termenele tale, într-un singur loc")}</>}</p></div>
    {(english||!subscriptionsFolder)&&<button className="ep-primary ep-add-action" onClick={()=>go(newDocumentPath)}><Plus size={15}/>{tr("Adaugă document")}</button>}
   </div>

   {english&&showDocumentSummary&&<CalendarExportCard docs={docs} loading={loading}/>}
   {!loading&&<NextExpiry docs={docs} trials={trials} delivery={delivery} open={go}/>}
   <section className="ep-list-folders"><div className="ep-section-heading"><h2>{tr("Dosarele tale")}</h2></div><Folders docs={docs} open={openCategory} selectedCategory={category}/></section>
   {subscriptionsFolder&&profileId&&<Subscriptions key={profileId} profileId={profileId} data={subscriptions} delivery={delivery} startAdding={startSubscription} onFinishAdding={()=>go('/documents?category=Subscriptions',true,true)} focusId={subscriptionId} openSettings={()=>go('/reminders?settings=1')}/>}
   {category==='Subscriptions'?null:<><section className="ep-list-section"><div className="ep-section-heading ep-list-add-heading"><h2>{category==='Vehicles'?tr("Acte auto"):category==='Personal'?tr("Acte personale"):tr("Toate actele")}</h2>{!emptyEnglishWallet&&(filter!=='all'||(english?category!=='all':!!query.trim()))&&<button className="ep-muted" onClick={resetFilters}>{tr("Resetează")}</button>}{!emptyEnglishWallet&&category!=='Vehicles'&&<button type="button" className="ep-primary ep-local-add" onClick={()=>go('/documents/new?category='+category)}><Plus size={16}/>{tr("Adaugă document")}</button>}</div>{!emptyEnglishWallet&&<><label className="ep-search-field"><Search size={18}/><input type="search" aria-label={tr("Caută acte și termene")} placeholder={tr("Caută după nume, număr auto sau mențiuni")} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label={tr("Șterge căutarea")} onClick={()=>setQuery('')}><X size={18}/></button>}</label><div className="ep-filter-tabs" aria-label={tr("Filtrează actele")}>{[['all',tr("Toate")],['expiring',tr("Expiră curând")],['valid',tr("Valide")],['expired',tr("Expirate")],['archived',tr("Finalizate")]].map(([key,label])=><button key={key} className="ep-pill" aria-pressed={filter===key} onClick={()=>setFilter(key)}>{tr(label)}<span>{key==='archived'?archived.filter(d=>category==='all'||d.category===category).length:key==='all'?docs.filter(d=>category==='all'||d.category===category).length:docs.filter(d=>category==='all'||d.category===category).filter(d=>metrics(d).status===key).length}</span></button>)}</div></>}<ActListGroup enabled={!emptyEnglishWallet&&!(category==='Vehicles'&&walletVehicles)} open={listOpen} onToggle={open=>updateList({open})} title={category==='Personal'?tr("Acte personale"):tr("Toate actele")} count={visible.length}>{listOpen&&<>{category==='Vehicles'&&walletVehicles&&<VehicleGroups onAddDocument={vehicleId=>go('/documents/new?category=Vehicles'+(vehicleId?'&vehicle='+encodeURIComponent(vehicleId):''))} onUpdate={editVehicle} onDelete={removeVehicle} vehicles={walletVehicles} docs={visible} onCreate={addVehicle} open={id=>go(`/documents/${id}`)}/>}<div className="ep-document-list">{loading?<div className="ep-card ep-empty" role="status">{tr("Se încarcă actele…")}</div>:category==='Vehicles'&&walletVehicles?null:visible.slice(0,listLimit).map(doc=><div key={doc.id} className="du-document-card-wrap"><DocumentCard doc={doc} open={()=>go(`/documents/${doc.id}`)}/>{getCountry()==='RO'&&doc.entryType!=='other'&&docType(doc).code==='CI'&&<details className="du-identity-help"><summary>{tr("Dovada adresei · pași și surse")}</summary><AddressHelp/></details>}</div>)}{emptyEnglishWallet?<div className="ep-card ep-empty"><Folder size={24} aria-hidden="true"/><p>No documents or deadlines saved yet.</p><button type="button" className="ep-primary ep-empty-add" onClick={()=>go(newDocumentPath)}><Plus size={16} aria-hidden="true"/>{tr("Adaugă document")}</button></div>:!loading&&!visible.length&&<div className="ep-card ep-empty"><Folder size={24}/><p>{query.trim()?tr("Niciun rezultat pentru această căutare"):filter==='archived'?tr("Niciun termen finalizat"):!english&&filter==='all'?'Nu ai încă acte sau termene în acest dosar.':tr("Niciun document în acest filtru")}</p>{(english||filter!=='all'||!!query.trim())&&<button className="ep-secondary" onClick={resetFilters}>{english?tr("Arată toate actele"):'Resetează filtrele'}</button>}{!docs.length&&<button className="ep-primary ep-add-action" onClick={()=>go(newDocumentPath)}>{tr("Adaugă primul act")}</button>}</div>}</div>{!loading&&!(category==='Vehicles'&&walletVehicles)&&visible.length>10&&<div className="ep-list-more"><p role="status">{tr("Afișate")} {Math.min(listLimit,visible.length)} {tr("din")} {visible.length} {tr("acte")}</p>{listLimit<visible.length&&<button type="button" className="ep-secondary" onClick={()=>updateList({limit:listLimit+10})}>{tr("Arată mai multe (")}{Math.min(10,visible.length-listLimit)})</button>}</div>}</>}</ActListGroup></section>
   </>}
   {!english&&showDocumentSummary&&<CalendarExportCard docs={docs} loading={loading}/>}

  </div>:loading?<div className="ep-empty" role="status">{tr("Se încarcă…")}</div>:<div className="ep-empty"><h1>{tr("Pagina nu a fost găsită")}</h1><button className="ep-secondary" onClick={()=>go('/documents')}><ChevronLeft size={16}/>{tr("Înapoi la acte")}</button></div>}
  </main><div inert={selected?true:undefined}><SiteFooter/></div>{selected&&<DocumentPanel theme={theme} onClose={back}>{savedDocumentId===selected.id&&<DocumentSaved key={selected.id} doc={selected} firstItem={firstSaved===selected.id} openSettings={()=>go('/reminders?settings=1')}/>}{notice&&<div className="ep-toast" role="status">{notice}</div>}{error&&<div className="ep-error" role="alert">{error}</div>}{!english&&firstSaved===selected.id&&<FirstAlertCheck open={go} onDismiss={()=>setFirstSaved('')}/>}<DocumentDetail termActions={termActions} key={selected.id} doc={selected} multiple={multiple} onBack={back} onEdit={()=>go(`/documents/${selected.id}/edit`)} onChanged={updated=>{setDocs(prev=>prev.map(d=>d.id===updated.id?updated:d));setNotice(updated.completedAt?tr("Termen mutat la „Finalizate”."):tr("Modificările au fost salvate."))}}><button className="ep-danger ep-wide" disabled={saving} onClick={()=>remove(selected)}><Trash2 size={16}/>{tr("Șterge documentul")}</button></DocumentDetail></DocumentPanel>}</div>

 </div>;
}








