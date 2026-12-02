import {useMemo} from 'react';
import {AlertTriangle,ArrowRight,BellRing,CalendarClock,Car,CheckCircle2,Clock,FileUp,Plus,TrendingUp,Users,Wallet} from 'lucide-react';
import {locale,tr} from './i18n';
import {activities,addDays,channelName,dashboardStats,dayDiff,isActionable,kindName,kindsFor,recordTitle,statusCodes,statusName,weekBuckets} from './business-logic';
import {formatDate,formatMoney,useBusiness} from './business-context';
import {RecordRow} from './BusinessRecord';

const actionText:Record<string,string>={created:'a fost adăugat',contacted:'contactat',confirmed:'confirmat',lost:'marcat pierdut',reopened:'redeschis',renewed:'reînnoit'};
export default function BusinessDashboard(){
 const store=useBusiness(),{records,events,today,clients,vehicles,profile,clientById,vehicleById}=store;
 const stats=useMemo(()=>dashboardStats(records,events,today),[records,events,today]);
 const weeks=useMemo(()=>weekBuckets(records,today),[records,today]);
 const priority=useMemo(()=>records.filter(r=>isActionable(r)&&dayDiff(r.due_date,today)<=7).sort((a,b)=>a.due_date.localeCompare(b.due_date)),[records,today]);
 const byKind=kindsFor(profile.activity,records.map(r=>r.kind)).map(code=>({code,count:records.filter(r=>r.kind===code&&r.status!=='lost'&&dayDiff(r.due_date,today)>=0&&dayDiff(r.due_date,today)<=90).length})).filter(k=>k.count);
 const pipelineTotal=statusCodes.reduce((sum,s)=>sum+stats.pipeline[s],0),peak=Math.max(1,...weeks.map(w=>w.count)),kindPeak=Math.max(1,...byKind.map(k=>k.count));
 const value=Object.entries(stats.value30);
 const hour=new Date().getHours(),greeting=hour<12?tr('Bună dimineața'):hour<18?tr('Bună ziua'):tr('Bună seara');
 if(!records.length)return <div className="du-biz-page">
  <header className="du-biz-hero"><div><span className="du-biz-eyebrow">{formatDate(today,{weekday:'long',day:'numeric',month:'long'})}</span><h1>{greeting}, {profile.name}.</h1><p>{tr('Spațiul tău Business este gata. Trei pași și ai toate scadențele clienților într-un singur loc.')}</p></div></header>
  <section className="du-biz-card du-biz-onboarding"><ol>
   <li><span><Users size={20}/></span><div><strong>{tr('Adaugă primul client și termenul lui')}</strong><p>{tr('Nume, telefon, număr auto și data scadenței. Durează sub un minut.')}</p></div><button className="ep-primary" onClick={()=>store.go('/business/app/termene?nou=1')}><Plus size={15}/>{tr('Adaugă termen')}</button></li>
   <li><span><FileUp size={20}/></span><div><strong>{tr('Sau importă lista existentă')}</strong><p>{tr('Ai deja un Excel cu clienți? Salvează-l ca CSV și importă-l.')}</p></div><button className="ep-secondary" onClick={()=>store.go('/business/app/setari#import')}>{tr('Importă CSV')}</button></li>
   <li><span><BellRing size={20}/></span><div><strong>{tr('Primește lista zilnică pe email')}</strong><p>{tr('În fiecare dimineață, scadențele care cer atenție, la ora aleasă de tine.')}</p></div><button className="ep-secondary" onClick={()=>store.go('/business/app/setari#notificari')}>{tr('Setează')}</button></li>
  </ol></section>
 </div>;
 return <div className="du-biz-page">
  <header className="du-biz-hero"><div><span className="du-biz-eyebrow">{formatDate(today,{weekday:'long',day:'numeric',month:'long'})}</span><h1>{greeting}, {profile.name}.</h1><p>{stats.overdue?tr('Ai {0} scadențe depășite și {1} în următoarele 7 zile.',stats.overdue,stats.week):stats.week?tr('Ai {0} scadențe în următoarele 7 zile. Contactează clienții din timp.',stats.week):tr('Nimic urgent săptămâna aceasta. Planifică următoarele 30 de zile.')}</p></div><div className="du-biz-hero-actions"><button className="ep-primary" onClick={()=>store.go('/business/app/termene?nou=1')}><Plus size={16}/>{tr('Adaugă termen')}</button></div></header>

  <section className="du-biz-kpis" aria-label={tr('Indicatori')}>
   <button type="button" className="du-biz-kpi tone-danger" onClick={()=>store.go('/business/app/termene?perioada=overdue')}><span><AlertTriangle size={17}/>{tr('Depășite')}</span><strong>{stats.overdue}</strong><small>{tr('nerezolvate')}</small></button>
   <button type="button" className="du-biz-kpi tone-warn" onClick={()=>store.go('/business/app/termene?perioada=week')}><span><Clock size={17}/>{tr('În 7 zile')}</span><strong>{stats.week}</strong><small>{tr('de contactat sau în lucru')}</small></button>
   <button type="button" className="du-biz-kpi" onClick={()=>store.go(`/business/app/termene?de=${today}&pana=${addDays(today,30)}`)}><span><CalendarClock size={17}/>{tr('În 30 de zile')}</span><strong>{stats.month}</strong><small>{tr('scadențe active')}</small></button>
   <div className="du-biz-kpi tone-accent"><span><Wallet size={17}/>{tr(activities[profile.activity].valueLabel)}</span><strong className={value.length>1?'is-small':''}>{value.length?value.map(([c,a])=>formatMoney(a,c)).join(' · '):'—'}</strong><small>{tr('din valorile introduse')}</small></div>
  </section>
  <section className="du-biz-minis" aria-label={tr('Activitate')}>
   <div><CheckCircle2 size={16}/><span>{tr('Reînnoite luna aceasta')}</span><strong>{stats.renewedThisMonth}</strong></div>
   <div><TrendingUp size={16}/><span>{tr('Rată de reînnoire (90 de zile)')}</span><strong>{stats.conversion===null?'—':stats.conversion+'%'}</strong></div>
   <button type="button" onClick={()=>store.go('/business/app/clienti')}><Users size={16}/><span>{tr('Clienți')}</span><strong>{clients.length}</strong></button>
   <div><Car size={16}/><span>{tr('Vehicule')}</span><strong>{vehicles.length}</strong></div>
  </section>

  <div className="du-biz-grid">
   <section className="du-biz-card du-biz-priority" aria-labelledby="biz-priority"><div className="du-biz-section-head"><div><span className="du-biz-eyebrow">{tr('ÎNCEPE DE AICI')}</span><h2 id="biz-priority">{tr('De făcut acum')}</h2></div>{priority.length>0&&<span className="du-biz-count">{priority.length}</span>}</div>
    {priority.length?<div className="du-biz-records">{priority.slice(0,6).map(r=><RecordRow key={r.id} item={r} compact/>)}</div>:<div className="du-biz-empty"><CheckCircle2 size={24}/><p>{tr('Nicio scadență depășită sau în următoarele 7 zile. Ești la zi.')}</p></div>}
    {priority.length>6&&<button type="button" className="du-biz-see-all" onClick={()=>store.go(`/business/app/termene?pana=${addDays(today,7)}`)}>{tr('Vezi toate cele {0}',priority.length)}<ArrowRight size={15}/></button>}
   </section>
   <div className="du-biz-side">
    <section className="du-biz-card" aria-labelledby="biz-pipeline"><div className="du-biz-section-head"><div><span className="du-biz-eyebrow">{tr('URMĂTOARELE 30 DE ZILE')}</span><h2 id="biz-pipeline">{tr('Stadiul clienților')}</h2></div></div>
     <div className="du-biz-pipeline">{statusCodes.map(s=><button type="button" key={s} className={'status-'+s} onClick={()=>store.go(`/business/app/termene?pana=${addDays(today,30)}&stare=${s}`)}><span>{statusName(s,profile.activity)}</span><strong>{stats.pipeline[s]}</strong><i><b style={{width:(pipelineTotal?stats.pipeline[s]/pipelineTotal*100:0)+'%'}}/></i></button>)}</div>
    </section>
    {byKind.length>0&&<section className="du-biz-card" aria-labelledby="biz-kinds"><div className="du-biz-section-head"><div><span className="du-biz-eyebrow">{tr('URMĂTOARELE 90 DE ZILE')}</span><h2 id="biz-kinds">{tr('Pe tipuri')}</h2></div></div>
     <div className="du-biz-bars">{byKind.map(k=><button type="button" key={k.code} onClick={()=>store.go('/business/app/termene?tip='+k.code)}><span>{kindName(k.code,profile.activity)}</span><i><b className={'kind-'+k.code.toLowerCase()} style={{width:k.count/kindPeak*100+'%'}}/></i><strong>{k.count}</strong></button>)}</div>
    </section>}
   </div>
  </div>

  <section className="du-biz-card" aria-labelledby="biz-weeks"><div className="du-biz-section-head"><div><span className="du-biz-eyebrow">{tr('PLANIFICARE')}</span><h2 id="biz-weeks">{tr('Scadențe în următoarele 12 săptămâni')}</h2></div><small className="du-biz-muted">{tr('Atinge o săptămână pentru detalii')}</small></div>
   <div className="du-biz-chart" role="list">{weeks.map((w,i)=><button type="button" role="listitem" key={w.start} className={i===0?'is-current':''} aria-label={tr('{0} scadențe, {1} – {2}',w.count,formatDate(w.start,{day:'numeric',month:'short'}),formatDate(w.end,{day:'numeric',month:'short'}))} onClick={()=>store.go(`/business/app/termene?de=${w.start}&pana=${w.end}`)}><strong>{w.count||''}</strong><i style={{height:Math.max(4,w.count/peak*100)+'%'}}/><small>{formatDate(w.start,{day:'numeric',month:'short'})}</small></button>)}</div>
  </section>

  <div className="du-biz-grid">
   <section className="du-biz-card" aria-labelledby="biz-activity"><div className="du-biz-section-head"><div><span className="du-biz-eyebrow">{tr('ISTORIC')}</span><h2 id="biz-activity">{tr('Activitate recentă')}</h2></div></div>
    {events.length?<ol className="du-biz-feed">{events.slice(0,8).map(e=>{const r=records.find(x=>x.id===e.record_id),c=r&&clientById.get(r.client_id),v=r?.vehicle_id?vehicleById.get(r.vehicle_id):undefined;return <li key={e.id} className={'ev-'+e.action}><span/><div><p><strong>{c?.name||tr('Client')}</strong> · {r?recordTitle(r):''}{v&&<> · <span className="du-biz-plate">{v.plate}</span></>} — {tr(actionText[e.action])}{e.channel&&<> ({channelName(e.channel)})</>}</p><small>{new Date(e.created_at).toLocaleDateString(locale(),{day:'numeric',month:'short'})}{e.action==='renewed'&&e.next_due&&<> · {tr('nou: {0}',formatDate(e.next_due))}</>}</small></div></li>})}</ol>:<p className="du-biz-hint">{tr('Activitatea va apărea aici după primele contactări și reînnoiri.')}</p>}
   </section>
   {!profile.digest_enabled?<section className="du-biz-card du-biz-cta-card"><span className="du-biz-cta-icon"><BellRing size={22}/></span><h2>{tr('Lista zilei, direct pe email')}</h2><p>{tr('Activează digestul zilnic și primești dimineața scadențele care ajung la 30, 14, 7 sau 1 zi.')}</p><button className="ep-primary" onClick={()=>store.go('/business/app/setari#notificari')}>{tr('Activează notificările')}</button></section>
   :<section className="du-biz-card du-biz-cta-card"><span className="du-biz-cta-icon"><FileUp size={22}/></span><h2>{tr('Export și calendar')}</h2><p>{tr('Descarcă lista în CSV sau adaugă scadențele în calendarul tău.')}</p><button className="ep-secondary" onClick={()=>store.go('/business/app/setari#export')}>{tr('Deschide exportul')}</button></section>}
  </div>
 </div>;
}
