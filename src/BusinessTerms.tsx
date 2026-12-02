import {useMemo,useState} from 'react';
import {Plus,Search,X} from 'lucide-react';
import {tr} from './i18n';
import {bucketOf,kindCodes,kindName,kindsFor,recordTitle,statusCodes,statusName} from './business-logic';
import type {Bucket,Kind,Status} from './business-logic';
import {formatDate,useBusiness} from './business-context';
import {RecordForm,RecordList} from './BusinessRecord';

const periods:[Bucket|'all',string][]=[['all','Toate'],['overdue','Depășite'],['week','7 zile'],['month','8–30 de zile'],['later','Mai târziu']];
export default function BusinessTerms({params}:{params:URLSearchParams}){
 const store=useBusiness(),{records,today,clientById,vehicleById}=store;
 const [period,setPeriod]=useState<Bucket|'all'>(()=>{const value=params.get('perioada');return value==='overdue'||value==='week'||value==='month'||value==='later'?value:'all'});
 const [status,setStatus]=useState<Status|'active'|'all'>(()=>{const value=params.get('stare');return statusCodes.includes(value as Status)?value as Status:'active'});
 const [kind,setKind]=useState<Kind|'all'>(()=>{const value=params.get('tip');return kindCodes.includes(value as Kind)?value as Kind:'all'});
 const [range,setRange]=useState(()=>params.get('pana')?{from:params.get('de')||'',to:params.get('pana')!}:null);
 const [query,setQuery]=useState(params.get('q')||''),[creating,setCreating]=useState(params.get('nou')==='1');
 const counts=useMemo(()=>{const result:Record<string,number>={all:0,overdue:0,week:0,month:0,later:0};for(const r of records)if(r.status!=='lost'){result.all++;result[bucketOf(r.due_date,today)]++}return result},[records,today]);
 const visible=useMemo(()=>{
  const text=query.trim().toLocaleLowerCase();
  return records.filter(r=>{
   if(status==='active'?r.status==='lost':status!=='all'&&r.status!==status)return false;
   if(kind!=='all'&&r.kind!==kind)return false;
   if(range&&(r.due_date<range.from||r.due_date>range.to))return false;
   if(!range&&period!=='all'&&bucketOf(r.due_date,today)!==period)return false;
   if(!text)return true;
   const c=clientById.get(r.client_id),v=r.vehicle_id?vehicleById.get(r.vehicle_id):undefined;
   return [c?.name,c?.phone,c?.email,v?.plate,v?.plate.replace(/\s/g,''),v?.model,recordTitle(r),r.notes].some(value=>value?.toLocaleLowerCase().includes(text));
  }).sort((a,b)=>a.due_date.localeCompare(b.due_date));
 },[records,status,kind,range,period,query,today,clientById,vehicleById]);
 const filtered=period!=='all'||status!=='active'||kind!=='all'||!!range||!!query;
 return <div className="du-biz-page">
  <header className="du-biz-page-head"><div><h1>{tr('Termene')}</h1><p>{tr('{0} scadențe active în evidență',counts.all)}</p></div><button className="ep-primary" onClick={()=>setCreating(true)}><Plus size={16}/>{tr('Adaugă termen')}</button></header>
  {creating&&<RecordForm clientId={params.get('client')||undefined} onDone={()=>{setCreating(false);if(params.has('nou'))history.replaceState(null,'','/business/app/termene')}}/>}
  <section className="du-biz-card du-biz-filters">
   <div className="du-biz-tabs" role="tablist" aria-label={tr('Perioadă')}>{periods.map(([value,label])=><button type="button" role="tab" key={value} aria-selected={!range&&period===value} onClick={()=>{setRange(null);setPeriod(value)}}>{tr(label)}<span>{counts[value]}</span></button>)}</div>
   <div className="du-biz-filter-row">
    <label className="du-biz-search"><Search size={16}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr('Caută client, număr auto, telefon sau notă')} aria-label={tr('Caută termene')}/></label>
    <select value={status} onChange={e=>setStatus(e.target.value as typeof status)} aria-label={tr('Stare')}><option value="active">{tr('Toate stările active')}</option>{statusCodes.map(s=><option key={s} value={s}>{statusName(s,store.profile.activity)}</option>)}<option value="all">{tr('Inclusiv pierdute')}</option></select>
    <select value={kind} onChange={e=>setKind(e.target.value as typeof kind)} aria-label={tr('Tip termen')}><option value="all">{tr('Toate tipurile')}</option>{kindsFor(store.profile.activity,records.map(r=>r.kind)).map(k=><option key={k} value={k}>{kindName(k,store.profile.activity)}</option>)}</select>
   </div>
   {(range||filtered)&&<div className="du-biz-active-filters">{range&&<button type="button" onClick={()=>setRange(null)}>{range.from?formatDate(range.from,{day:'numeric',month:'short'})+' – '+formatDate(range.to,{day:'numeric',month:'short'}):tr('Până la {0}',formatDate(range.to,{day:'numeric',month:'short'}))}<X size={13}/></button>}<span>{tr('{0} rezultate',visible.length)}</span><button type="button" className="du-biz-link" onClick={()=>{setRange(null);setPeriod('all');setStatus('active');setKind('all');setQuery('')}}>{tr('Resetează filtrele')}</button></div>}
  </section>
  <RecordList items={visible} empty={records.length?tr('Niciun termen pentru filtrele alese.'):tr('Încă nu ai termene. Adaugă primul termen sau importă o listă CSV.')}/>
 </div>;
}
