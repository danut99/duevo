import {useEffect,useRef,useState} from 'react';
import {Car,Check,CheckCircle2,ChevronLeft,FileText,UserCheck} from 'lucide-react';
import {getCountry,getLanguage,locale,tr} from './i18n';
import VehiclePicker from './VehiclePicker';
import type {Doc,Vehicle} from './supabase';
import {normalizeReminders,reminderLabel,validReminder,MAX_REMINDERS} from './reminder-utils';
import CustomReminder from './CustomReminder';
import ReminderDelivery from './ReminderDelivery';
import {docType,shortDate,types} from './PocketUI';

const reminderOptions=[30,14,7,1,0];
const descriptions:Record<string,string>={
 RCA:'Poliță obligatorie',ITP:'Verificare tehnică',ROV:'Taxă de drum',CAS:'Asigurare facultativă',
 CI:'Buletin / CI',PER:'Categorie auto',PAS:'Călătorii externe',SAN:'Asigurare medicală',
 REV:'Ulei, filtre și întreținere',KIT:'Termenele trusei și stingătorului',PARK:'Abonament sau autorizație',
 AUTO_OTHER:'Programări service și alte termene',OTHER:'O programare sau o altă dată importantă.',
};
const isDeadline=(code:string)=>code==='OTHER'||code==='AUTO_OTHER';

function defaultReminders(days:number,multiple:boolean,deadline:boolean) {
 if(!multiple||deadline)return [days];
 try {
  const values=JSON.parse(localStorage.getItem('ep-default-reminders')||'null');
  if(Array.isArray(values)&&values.length&&values.length<=MAX_REMINDERS&&values.every(validReminder))return values as number[];
 }catch{}
 return [30,14,7,1];
}

function addMonths(base:string,months:number) {
 const [year,month,day]=base.split('-').map(Number);
 const value=new Date(year,month-1+months,1);
 value.setDate(Math.min(day,new Date(year,month+months,0).getDate()));
 return value.toLocaleDateString('sv-SE');
}

export default function DocumentEditor({doc,multiple,termActions=false,initialCategory,initialVehicleId,initialKind,onboarding=false,vehicles,onCreateVehicle,onSave,onCancel}:{
 doc?:Doc;multiple:boolean;termActions?:boolean;initialCategory?:string;initialVehicleId?:string;initialKind?:string;onboarding?:boolean;
 vehicles?:Vehicle[];onCreateVehicle?:(plate:string,name:string,vin?:string)=>Promise<Vehicle>;
 onSave:(form:FormData)=>Promise<void>;onCancel:()=>void;
}){
 const internationalVehicles=getLanguage()==='en'&&getCountry()!=='RO';
 const typeName=(type:typeof types[number])=>internationalVehicles&&type.internationalName?type.internationalName:tr(type.name);
 const savedType=doc&&docType(doc);
 const initial=types.find(type=>type.code===initialKind)
  ||types.find(type=>type.category===(initialCategory==='Personal'?'Personal':'Vehicles'))!;
 const firstEntry=onboarding&&!doc;
 const directDeadline=firstEntry&&initialKind==='OTHER';
 const [choosingType,setChoosingType]=useState(!doc&&!initialKind);
 const [category,setCategory]=useState(doc?.category||initial.category);
 const [typeCategory,setTypeCategory]=useState(category==='Vehicles'?'Vehicles':'Personal');
 const [code,setCode]=useState(savedType?.code||initial.code);
 const [name,setName]=useState(doc?.name||(isDeadline(initial.code)?'':typeName(initial)));
 const [issued,setIssued]=useState(doc?.issuedOn||'');
 const [expires,setExpires]=useState(doc?.expires||'');
 const [reference,setReference]=useState(doc?.category==='Vehicles'?doc.reference.split(' • ').slice(1).join(' • '):doc?.reference||'');
 const [plate,setPlate]=useState(doc?.category==='Vehicles'?doc.reference.split(' • ')[0]:'');
 const [leads,setLeads]=useState(()=>doc?normalizeReminders(doc.reminderDays,doc.days):defaultReminders(initial.days,multiple,isDeadline(initial.code)));
 const [eventTime,setEventTime]=useState(doc?.eventTime||'');
 const [eventMinutes,setEventMinutes]=useState<number[]>(doc?.eventReminderMinutes||[]);
 const [notes,setNotes]=useState(doc?.notes||'');
 const [vehicleId,setVehicleId]=useState(doc?.vehicleId||(!doc&&vehicles?.some(vehicle=>vehicle.id===initialVehicleId)?initialVehicleId!:!doc&&!firstEntry&&vehicles?.length===1?vehicles[0].id:''));
 const [detailsOpen,setDetailsOpen]=useState(Boolean(doc?.issuedOn||doc?.reference||doc?.notes||doc?.eventTime));
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus({preventScroll:true})},[choosingType]);
 const preset=types.find(type=>type.code===code);
 const Icon=preset?.Icon||savedType?.Icon||FileText;
 const other=isDeadline(code);
 const autoKind=['REV','KIT','PARK','AUTO_OTHER'].includes(code);
 const dateLabel=tr(other?'Data termenului':code==='REV'?'Data următoarei revizii':'Data expirării');
 const timezone=doc?.eventTimezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Bucharest';
 const vehiclePicker=vehicles&&onCreateVehicle&&<VehiclePicker vehicles={vehicles} value={vehicleId}
  onChange={vehicle=>{setVehicleId(vehicle?.id||'');setPlate(vehicle?.plate||'')}} onCreate={onCreateVehicle}/>;
 const vehicleCategory=category==='Vehicles';
 const durationOptions=vehicleCategory?[[6,'6 luni'],[12,'1 an'],[24,'2 ani']] as const:[[24,'2 ani'],[60,'5 ani'],[120,'10 ani']] as const;
 const leadDays=leads.filter(days=>days>0).sort((a,b)=>b-a);
 const leadSummary=leadDays.length?tr('Cu {0} înainte',new Intl.ListFormat(locale()).format(
  leadDays.map(days=>`${days} ${tr(days===1?'zi':'zile')}`))):'';
 const sameDay=other?tr('În ziua termenului'):tr('În ziua expirării');

 function chooseType(){
  setTypeCategory(category==='Vehicles'?'Vehicles':'Personal');
  setChoosingType(true);
 }

 function goBack(){
  if(choosingType&&doc){setChoosingType(false);return;}
  if(!choosingType&&!doc&&!directDeadline){chooseType();return;}
  onCancel();
 }

 function selectType(type:typeof initial){
  if(!doc&&type.code!==code){
   setName(isDeadline(type.code)?'':typeName(type));
   setExpires('');
   if(!multiple||isDeadline(type.code)||isDeadline(code))setLeads(defaultReminders(type.days,multiple,isDeadline(type.code)));
  }
  setCode(type.code);
  setCategory(type.category);
  setChoosingType(false);
  setError('');
  window.scrollTo(0,0);
 }

 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  setError('');
  if(!name.trim()){setDetailsOpen(true);setError(tr('Scrie un nume înainte de salvare.'));return;}
  if(!leads.length){setError(tr('Alege cel puțin o dată de reamintire.'));return;}
  const form=new FormData(event.currentTarget);
  form.set('name',name);
  if(vehicles)form.set('vehicle_id',vehicleCategory?vehicleId:'');
  form.set('document_kind',preset?.code||'');
  form.set('entry_type',other?'other':'document');
  if(other)form.set('issued_on','');
  form.set('reference',vehicleCategory?[vehicles?.find(vehicle=>vehicle.id===vehicleId)?.plate||plate.trim().toUpperCase(),reference.trim()].filter(Boolean).join(' • '):reference.trim());
  setBusy(true);
  try{await onSave(form)}
  catch(error){setError((error as Error).message||tr('Nu am putut salva actul. Încearcă din nou.'))}
  finally{setBusy(false)}
 }

 const title=doc?tr(other?'Editează termen':'Editează document'):tr(!choosingType&&other?'Adaugă termen':'Adaugă document');
 const nameField=<div className="ep-editor-field">
  <label htmlFor="inp-title">{tr(other?'Nume':'Numele actului')}</label>
  <input id="inp-title" required={other} maxLength={120} value={name} onChange={event=>setName(event.target.value)}
   placeholder={other?tr(vehicleCategory?'Ex: Programare service':'Ex: Programare dentist'):preset?typeName(preset):undefined}/>
 </div>;

 return <div className="ep-screen ep-editor">
  <div className="ep-screen-heading ep-centered-heading">
   <button type="button" className="ep-icon-button" aria-label={tr('Înapoi')} onClick={goBack}><ChevronLeft size={18}/></button>
   <h1 ref={heading} tabIndex={-1}>{title}</h1>
   <span/>
  </div>
  {choosingType?<><div className="ep-card ep-category-toggle">
   <button type="button" aria-pressed={typeCategory==='Vehicles'} onClick={()=>setTypeCategory('Vehicles')}><Car size={17}/>{tr('Auto & Vehicul')}</button>
   <button type="button" aria-pressed={typeCategory==='Personal'} onClick={()=>setTypeCategory('Personal')}><UserCheck size={17}/>{tr('Personal & ID')}</button>
  </div>
  <div className="ep-section-heading"><h2>{tr('Alege tipul documentului')}</h2></div>
  <div className="ep-type-grid">{types.filter(type=>type.category===typeCategory).map(type=><button type="button" key={type.code} className="ep-card ep-type" onClick={()=>selectType(type)}>
   <span className="ep-type-icon"><type.Icon size={18}/></span><strong>{isDeadline(type.code)?tr('Termen sau programare'):typeName(type)}</strong><span>{tr(descriptions[type.code])}</span>
  </button>)}</div></>:<form className="ep-editor-form" onSubmit={submit}>
   <fieldset disabled={busy}>
    <input type="hidden" name="category" value={category}/>
    {leads.map(days=><input key={days} type="hidden" name={multiple?'reminder_days':'days'} value={days}/>)}
    {!directDeadline&&<div className="ep-card ep-selected-type">
     <span className="ep-type-icon"><Icon size={18}/></span><div><strong>{other?tr('Termen sau programare'):preset?typeName(preset):tr('Tip de document nespecificat')}</strong></div>
     <button type="button" className="ep-pill" onClick={chooseType}>{tr(preset?'Schimbă':'Alege tipul')}</button>
    </div>}
    <section className="ep-card ep-form-card">
     {other&&nameField}
     <div className="ep-editor-field">
      <label htmlFor="inp-expiry">{dateLabel}</label>
      <input id="inp-expiry" required name="expires" type="date" value={expires} onChange={event=>setExpires(event.target.value)}/>
      {expires&&<p className="ep-rule-help"><time dateTime={expires}>{shortDate(expires)}</time></p>}
     </div>
     {code==='KIT'&&<p className="ep-rule-help">{tr('Trusa și stingătorul pot avea date diferite. Alege termenul cel mai apropiat sau adaugă două intrări.')}</p>}
     {vehicleCategory&&vehiclePicker}
     <details className="ep-form-disclosure" open={detailsOpen} onToggle={event=>setDetailsOpen(event.currentTarget.open)}>
      <summary>{tr('Detalii opționale')}</summary>
      <div className="ep-form-disclosure-content">
       {!other&&nameField}
       {vehicleCategory&&!vehicleId&&<div className="ep-editor-field">
        <label htmlFor="inp-vehicle">{tr('Nr. auto (opțional)')}</label>
        <input id="inp-vehicle" value={plate} maxLength={30} onChange={event=>setPlate(event.target.value)} placeholder={tr('BN 24 EXP')}/>
       </div>}
       {!other&&<div className="ep-editor-field">
        <label htmlFor="inp-issue">{tr(code==='REV'?'Ultima revizie':'Data emiterii (opțional)')}</label>
        <input id="inp-issue" name="issued_on" type="date" value={issued} onChange={event=>setIssued(event.target.value)}/>
        {!autoKind&&issued&&<div className="ep-duration"><span>{tr('Durată rapidă:')}</span><div>
         {durationOptions.map(([months,label])=><button type="button" className="ep-pill" key={months} onClick={()=>setExpires(addMonths(issued,months))}>{tr(label)}</button>)}
        </div></div>}
       </div>}
       {(!other||vehicleCategory)&&<div className="ep-editor-field">
        <label htmlFor="inp-series">{tr(vehicleCategory?'Serie poliță / act (opțional)':'Serie și număr (opțional)')}</label>
        <input id="inp-series" value={reference} maxLength={vehicleCategory?85:120} onChange={event=>setReference(event.target.value)}
         placeholder={tr(vehicleCategory?'Ex: RO/24/884129':'Ex: XB 482910')}/>
       </div>}
       {other&&<div className="ep-editor-field">
        <label htmlFor="inp-time">{tr('Ora (opțional)')}</label>
        <input id="inp-time" name="event_time" type="time" value={eventTime} onChange={event=>{setEventTime(event.target.value);if(!event.target.value)setEventMinutes([])}}/>
        {termActions&&eventTime&&<>
         <input type="hidden" name="event_timezone" value={timezone}/>
         <p className="ep-rule-help">{tr('Reamintește-mi și înainte de programare:')}</p>
         <div className="ep-relative-options">{[15,30,60,120].map(minutes=><button type="button" className="ep-pill" role="checkbox" aria-checked={eventMinutes.includes(minutes)} key={minutes}
          onClick={()=>setEventMinutes(previous=>previous.includes(minutes)?previous.filter(value=>value!==minutes):[...previous,minutes])}>
          {tr('Cu')} {minutes<60?tr('{0} minute',minutes):minutes===60?tr('o oră'):tr('2 ore')}
         </button>)}</div>
         {eventMinutes.map(minutes=><input key={minutes} type="hidden" name="event_reminder_minutes" value={minutes}/>)}
         <p className="ep-rule-help">{tr('Ora programării folosește fusul')} {timezone}{tr('. Trimiterea poate întârzia până la 15 minute.')}</p>
        </>}
       </div>}
       <div className="ep-editor-field">
        <label htmlFor="inp-notes">{tr('Mențiuni (opțional)')}</label>
        <textarea id="inp-notes" name="notes" maxLength={2000} rows={3} value={notes} onChange={event=>setNotes(event.target.value)}/>
       </div>
      </div>
     </details>
     <details className="ep-form-disclosure">
      <summary>{tr('Reamintiri')}{leads.length>0&&<small>{[leadSummary,leads.includes(0)?sameDay:''].filter(Boolean).join(' · ')}</small>}</summary>
      <div className="ep-form-disclosure-content">
        <div className="ep-reminder-chips">{reminderOptions.filter(days=>multiple||days!==0).map(days=><button type="button" role={multiple?'checkbox':'radio'} aria-checked={leads.includes(days)} aria-label={days===0?sameDay:reminderLabel(days)} key={days}
        onClick={()=>setLeads(previous=>multiple?(previous.includes(days)?previous.filter(value=>value!==days):[...previous,days]):[days])}>
         {days===0?sameDay:`${days} ${tr(days===1?'zi':'zile')}`}
       </button>)}</div>
       {leads.some(days=>!reminderOptions.includes(days))&&<div className="ep-custom-reminder-list">{leads.filter(days=>!reminderOptions.includes(days)).sort((a,b)=>b-a).map(days=><button type="button" className="ep-pill" key={days} role="checkbox" aria-checked="true"
        onClick={()=>setLeads(previous=>previous.filter(value=>value!==days))}>{reminderLabel(days)} <Check size={13}/></button>)}</div>}
       {multiple&&<CustomReminder values={leads} onAdd={days=>setLeads(previous=>[...previous,days])}/>}
       <ReminderDelivery/>
      </div>
     </details>
    </section>
    {error&&<p className="ep-error" role="alert">{error}</p>}
    <button className="ep-primary ep-wide ep-save" disabled={busy}><CheckCircle2 size={17}/>{busy?tr('Se salvează…'):doc?tr('Salvează modificările'):firstEntry?tr(other?'Salvează termenul':'Salvează actul'):tr('Salvează în dosar')}</button>
   </fieldset>
  </form>}
 </div>;
}
