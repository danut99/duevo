import {tr,locale,getCountry} from './i18n.ts';
import {useState} from 'react';
import {Check,ChevronDown,ExternalLink,FileCheck2,MapPin} from 'lucide-react';
import AddressHelp from './AddressHelp';
import type {Doc} from './supabase';
import {guides,mapSearch,resolveGuide} from './renewal-guides';
import {packetCode,packetConfigs} from './renewal-packet-config';

export default function RenewalHelp({doc}:{doc:Doc}){
 const inferred=packetCode(doc,resolveGuide),[choice,setChoice]=useState(''),[city,setCity]=useState('');
 const code=choice||inferred,guide=code?guides[code]:null,supported=!!code&&!!packetConfigs[code];
 if(getCountry()!=='RO')return <section className="ep-card ep-renewal-help du-generic-preparation" aria-labelledby="generic-preparation-title"><div className="ep-help-heading"><span className="ep-help-icon"><FileCheck2 size={20}/></span><div><small>{tr('PREGĂTIRE DOCUMENTE')}</small><h2 id="generic-preparation-title">{tr('Documentele pentru următorul pas')}</h2></div></div><p>{tr('Cerințele diferă în funcție de țară și emitent. Aceasta este o listă orientativă, nu o listă oficială de acte necesare.')}</p><ul>{['Actul actual și data lui de expirare.','Documentele suplimentare solicitate de emitent sau furnizor.','Confirmarea programării sau dovada plății, doar dacă sunt cerute.'].map(item=><li key={item}><Check size={15}/><span>{tr(item)}</span></li>)}</ul><p>{tr('Verifică cerințele cu emitentul înainte să pregătești sau să trimiți documente.')}</p></section>;
 return <>
 <section className="ep-card ep-renewal-help"><div className="ep-help-heading"><span className="ep-help-icon"><FileCheck2 size={20} strokeWidth={1.5}/></span><div><small>{tr("URMĂTORUL PAS")}</small><h2>{tr("Rezolvă actul")}</h2></div><span className="ep-help-country">{tr("România")}</span></div>
 {!guide?supported?<p>{tr("Pregătește documentele și informațiile pentru service sau operatorul ales.")}</p>:<><p>{tr("Alege tipul actului pentru linkurile potrivite.")}</p><label className="ep-help-select">{tr("Tipul actului")}<select value={choice} onChange={e=>setChoice(e.target.value)}><option value="">{tr("Alege un tip")}</option>{(doc.category==='Vehicles'?["RCA","ITP","ROV","CAS"]:["CI","PER","PAS","SAN"]).map(key=><option key={key} value={key}>{tr(guides[key].title)}</option>)}</select></label></>:<><h3>{tr(guide.title)}</h3><p>{tr(guide.description)}</p><a className="ep-primary ep-help-action" href={guide.mapQuery?mapSearch(guide.mapQuery,city):guide.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{guide.mapQuery?<MapPin size={18}/>:<ExternalLink size={17}/>}<span>{tr(guide.action)}</span><ExternalLink size={14}/></a>
 {guide.mapQuery&&<details className="ep-help-location"><summary>{tr("Preferi să cauți într-un oraș?")}<ChevronDown size={16}/></summary><label htmlFor={'help-city-'+doc.id}>{tr("Oraș sau localitate")}<input id={'help-city-'+doc.id} value={city} maxLength={80} onChange={e=>setCity(e.target.value)} placeholder={tr("De exemplu: Brașov")}/></label><p>{tr("Maps folosește propria permisiune de locație. Nu cerem locația aici.")}</p></details>}
 <details className="ep-help-checklist" open><summary>{tr("Ce pregătesc?")}<ChevronDown size={17}/></summary><ul>{guide.items.map(item=><li key={tr(item)}><Check size={15}/><span>{tr(item)}</span></li>)}</ul><p>{tr(guide.note)}</p>{guide.extra&&<a href={guide.extra.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{tr(guide.extra.label)}<ExternalLink size={13}/></a>}</details><div className="ep-help-source"><a href={guide.sourceUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{tr(guide.source)}<ExternalLink size={12}/></a><span>{tr("Verificat: 21.11.2026")}</span></div><small className="ep-help-footnote">{tr("Se deschide un site extern. Programarea sau plata se face acolo.")}</small></>}
 </section>
 {code==='CI'&&<AddressHelp/>}
 </>;
}
