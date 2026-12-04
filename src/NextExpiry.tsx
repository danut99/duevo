import {getLanguage,tr} from './i18n.ts';
import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import type {Doc} from './supabase';
import {ValidityArc,docType,metrics,shortDate} from './PocketUI';
import {packetCode} from './renewal-packet-config';
import {resolveGuide} from './renewal-guides';
export default function NextExpiry({docs,open}:{docs:Doc[];open:(url:string)=>void}){
 const romanian=getLanguage()==='ro';
 const sorted=[...docs].sort((a,b)=>a.expires.localeCompare(b.expires)),urgent=sorted.filter(d=>metrics(d).status!=='valid'),items=urgent.length?urgent:sorted.slice(0,1);
 const overdue=urgent.filter(doc=>metrics(doc).status==='expired').length;
 const soon=urgent.length-overdue;
 const summary=[
  overdue? `${overdue} ${overdue===1?'termen depășit':'termene depășite'}` : '',
  soon? `${soon} în următoarele 30 de zile` : '',
 ].filter(Boolean).join(' · ');
 const touchStart=useRef<number|null>(null),[index,setIndex]=useState(0);const key=items.map(d=>d.id).join(',');
 useEffect(()=>setIndex(0),[key]);
 function move(to:number){setIndex(Math.max(0,Math.min(items.length-1,to)))}
 if(!items.length)return null;
 return <section className="ep-documents-priority" aria-label={tr("Termene de urmărit")}><div className="ep-section-heading"><div><h2>{urgent.length?tr("De urmărit acum"):romanian?'Următorul termen':tr("Următoarea expirare")}</h2>{(urgent.length>0||!romanian)&&<p>{urgent.length?romanian?summary:tr("{0} {1} atenție",urgent.length,urgent.length===1?tr("act necesită"):tr("acte necesită")):tr("Actele tale sunt în regulă")}</p>}</div><div className="ep-priority-controls">{items.length>1&&<><span aria-live="polite">{index+1} / {items.length}</span><button className="ep-priority-arrow" aria-label={tr("Expirarea anterioară")} disabled={index===0} onClick={()=>move(index-1)}><ChevronLeft size={18}/></button><button className="ep-priority-arrow" aria-label={tr("Expirarea următoare")} disabled={index>=items.length-1} onClick={()=>move(index+1)}><ChevronRight size={18}/></button></>}</div></div>
 <div className="ep-expiry-track" onTouchStart={e=>{touchStart.current=e.touches.length===1?e.touches[0].clientX:null}} onTouchEnd={e=>{if(touchStart.current===null)return;const delta=e.changedTouches[0].clientX-touchStart.current;touchStart.current=null;if(Math.abs(delta)>40)move(index+(delta<0?1:-1))}} onTouchCancel={()=>{touchStart.current=null}} onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==='ArrowRight'&&index<items.length-1){e.preventDefault();move(index+1)}if(e.key==='ArrowLeft'&&index>0){e.preventDefault();move(index-1)}}} tabIndex={items.length>1?0:undefined} role="region" aria-roledescription="carusel" aria-label={romanian?'Termene în ordine cronologică':tr("Acte ordonate după expirare")}><div className="ep-expiry-strip" style={{transform:`translateX(calc(-${index} * (100% + 16px)))`}}>
 {items.map((doc,i)=>{const m=metrics(doc),{Icon}=docType(doc);return <article className={'ep-card ep-next ep-expiry-slide '+m.status+(romanian?' ep-expiry-compact':'')} key={doc.id} inert={i!==index?true:undefined} aria-hidden={i!==index} role="group" aria-roledescription="slide" aria-label={`${i+1} din ${items.length}: ${doc.name}`}><div className="ep-between">{!romanian&&doc.entryType==='other'&&<em className="ep-type-chip">{doc.eventTime?tr("Programare"):tr("Termen")}</em>}<div className="ep-priority-name"><span><Icon size={22}/></span><div><small>{romanian?(doc.entryType==='other'?(doc.eventTime?'Programare':'Termen'):(doc.category==='Vehicles'?'Act auto':'Act personal')):(doc.category==='Vehicles'?tr("Auto & Vehicul"):tr("Personal & ID"))}</small><strong>{doc.name}</strong>{doc.reference&&<p>{doc.reference}</p>}</div></div><div className="ep-right"><small>{m.days<0?(doc.entryType==='other'?tr("Termen depășit"):tr("A expirat pe")):tr("Termen")}</small><strong><time dateTime={doc.expires}>{shortDate(doc.expires)}{doc.eventTime?` · ${doc.eventTime}`:null}</time></strong></div></div>{!romanian&&<ValidityArc doc={doc}/>}<div className="ep-between"><div>{!romanian&&<small>{tr("Status termen")}</small>}<strong className="ep-state-text">{m.countdown}</strong></div><button className="ep-primary" onClick={()=>open(`/documents/${doc.id}`)}>{!romanian&&m.days<=30&&packetCode(doc,resolveGuide)?tr("Pregătește actele"):doc.entryType==='other'?tr("Vezi termenul"):tr("Vezi actul")}</button></div></article>})}
 </div></div>{items.length>1&&<div className="ep-priority-pagination" role="group" aria-label={tr("Alege expirarea")}>{items.map((d,i)=><button key={d.id} aria-label={tr("Arată {0}",d.name)} aria-pressed={index===i} onClick={()=>move(i)}><span/></button>)}</div>}
 </section>;
}
