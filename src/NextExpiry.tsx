import {getLanguage,tr} from './i18n.ts';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import type {Doc} from './supabase';
import {ValidityArc,daysUntil,docType,metrics,shortDate} from './PocketUI';
import {resolveDocumentGuide} from './renewal-guides';
import TrialAttentionCard from './TrialAttentionCard';
import type {ReminderDelivery} from './reminder-delivery';
import type {TrialDeadline} from './subscription-data';

export default function NextExpiry({docs,trials=[],delivery,open}:{docs:Doc[];trials?:TrialDeadline[];delivery?:ReminderDelivery;open:(url:string)=>void}){
 const romanian=getLanguage()==='ro';
 const sorted=[...docs].sort((a,b)=>a.expires.localeCompare(b.expires));
 const documentItems=sorted.map(doc=>({kind:'document' as const,id:doc.id,name:doc.name,date:doc.expires,doc}));
 const urgent=[
  ...documentItems.filter(item=>metrics(item.doc).status!=='valid'),
  ...trials.map(trial=>({kind:'trial' as const,...trial})),
 ].sort((a,b)=>a.date.localeCompare(b.date));
 const items=urgent.length?urgent:documentItems.slice(0,1);
 const overdue=urgent.filter(item=>daysUntil(item.date)<0).length;
 const soon=urgent.length-overdue;
 const summary=[
  overdue? `${overdue} ${overdue===1?'termen depășit':'termene depășite'}` : '',
  soon? `${soon} în următoarele 30 de zile` : '',
 ].filter(Boolean).join(' · ');
 const trackRef=useRef<HTMLDivElement>(null);
 const touchStart=useRef<number|null>(null),[index,setIndex]=useState(0);const key=items.map(d=>d.id).join(',');
 useEffect(()=>setIndex(0),[key]);
 useLayoutEffect(()=>{
  const track=trackRef.current;
  const slide=track?.querySelector<HTMLElement>('.ep-expiry-slide[aria-hidden=false]');
  if(!track||!slide)return;
  const fitSlide=()=>{track.style.height=`${slide.offsetHeight}px`};
  fitSlide();
  const observer=new ResizeObserver(fitSlide);
  observer.observe(slide);
  return ()=>observer.disconnect();
 },[index,key]);
 function move(to:number){setIndex(Math.max(0,Math.min(items.length-1,to)))}
 if(!items.length)return null;
 return <section className="ep-documents-priority" aria-label={tr("Termene de urmărit")}><div className="ep-section-heading"><div><h2>{urgent.length?tr("De urmărit acum"):romanian?'Următorul termen':tr("Următoarea expirare")}</h2>{(urgent.length>0||!romanian)&&<p>{urgent.length?romanian?summary:tr("{0} {1} atenție",urgent.length,tr(trials.length?(urgent.length===1?"termen necesită":"termene necesită"):(urgent.length===1?"act necesită":"acte necesită"))):tr("Actele tale sunt în regulă")}</p>}</div><div className="ep-priority-controls">{items.length>1&&<><span aria-live="polite">{index+1} / {items.length}</span><button className="ep-priority-arrow" aria-label={tr("Expirarea anterioară")} disabled={index===0} onClick={()=>move(index-1)}><ChevronLeft size={18}/></button><button className="ep-priority-arrow" aria-label={tr("Expirarea următoare")} disabled={index>=items.length-1} onClick={()=>move(index+1)}><ChevronRight size={18}/></button></>}</div></div>
 <div ref={trackRef} className="ep-expiry-track" onTouchStart={e=>{touchStart.current=e.touches.length===1?e.touches[0].clientX:null}} onTouchEnd={e=>{if(touchStart.current===null)return;const delta=e.changedTouches[0].clientX-touchStart.current;touchStart.current=null;if(Math.abs(delta)>40)move(index+(delta<0?1:-1))}} onTouchCancel={()=>{touchStart.current=null}} onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==='ArrowRight'&&index<items.length-1){e.preventDefault();move(index+1)}if(e.key==='ArrowLeft'&&index>0){e.preventDefault();move(index-1)}}} tabIndex={items.length>1?0:undefined} role="region" aria-roledescription="carusel" aria-label={romanian?'Termene în ordine cronologică':tr("Acte ordonate după expirare")}><div className="ep-expiry-strip" style={{transform:`translateX(calc(-${index} * (100% + 16px)))`}}>
 {items.map((item,i)=>{
  const slideProps={inert:i!==index, 'aria-hidden':i!==index, role:'group', 'aria-roledescription':'slide', 'aria-label':`${i+1} / ${items.length}: ${item.name}`};
  if(item.kind==='trial')return <TrialAttentionCard key={'trial-'+item.id} trial={item} delivery={delivery} open={open} className="ep-expiry-slide" {...slideProps}/>;
  const {doc}=item,m=metrics(doc),{Icon}=docType(doc);
  const isTerm=doc.entryType==='other';
  return <article className={'ep-card ep-next ep-expiry-slide '+m.status} key={doc.id} {...slideProps}>
   <div className="ep-between ep-priority-header">
    {isTerm&&<em className="ep-type-chip">{tr(doc.eventTime?"Programare":"Termen")}</em>}
    <div className="ep-priority-name">
     <span><Icon size={22} aria-hidden="true"/></span>
     <div>
      <small>{tr(doc.category==='Vehicles'?"Auto & Vehicul":"Personal & ID")}</small>
      <strong>{doc.name}</strong>
      {doc.reference&&<p>{doc.reference}</p>}
     </div>
    </div>
    <div className="ep-right">
     <small>{m.days<0?tr(isTerm?"Termen depășit":"A expirat pe"):tr("Termen")}</small>
     <strong><time dateTime={doc.expires}>{shortDate(doc.expires)}{doc.eventTime&&<span className="ep-priority-hour"> · {doc.eventTime}</span>}</time></strong>
    </div>
   </div>
   <ValidityArc doc={doc}/>
   <div className="ep-between ep-priority-footer">
    <div>
     <small>{tr("Status termen")}</small>
     <strong className="ep-state-text">{m.countdown}</strong>
    </div>
    <button type="button" className="ep-primary" onClick={()=>open(`/documents/${doc.id}`)}>
     {m.days<=30&&resolveDocumentGuide(doc)?tr("Pregătește actele"):tr(isTerm?"Vezi termenul":"Vezi actul")}
     <ChevronRight size={16} aria-hidden="true"/>
    </button>
   </div>
  </article>;
 })}
 </div></div>{items.length>1&&<div className="ep-priority-pagination" role="group" aria-label={tr("Alege expirarea")}>{items.map((d,i)=><button key={d.id} aria-label={tr("Arată {0}",d.name)} aria-pressed={index===i} onClick={()=>move(i)}><span/></button>)}</div>}
 </section>;
}
