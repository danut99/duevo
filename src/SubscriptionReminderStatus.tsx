import {BellRing,BellOff} from 'lucide-react';
import {locale,tr} from './i18n';
import {nextReminder} from './next-reminder';
import type {ReminderItem} from './next-reminder';
import type {ReminderDelivery} from './reminder-delivery';
import './subscription-reminder-status.css';

function nextReminderLabel(item:ReminderItem,delivery?:ReminderDelivery){
 if(!delivery)return tr('Se verifică programarea reamintirilor…');
 if(delivery.email==='off'&&delivery.push==='off')return tr('Activează emailul sau notificările push ca să primești reamintirea.');
 const now=Date.now();
 try{
  const next=nextReminder(item,delivery.schedules,now);
  if(next){
   const via=next.channels.size>1?tr('prin email și notificare push'):next.channels.has('email')?tr('prin email'):tr('prin notificare push');
   if(next.at===now)return tr('Reamintire pentru astăzi, {0}.',via);
   const date=new Intl.DateTimeFormat(locale(),{
    day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZoneName:'short',timeZone:next.timezone,
   }).format(next.at);
   return tr('Următoarea reamintire: {0}, {1}.',date,via);
  }
 }catch{return tr('Nu am putut confirma programarea alertelor. Verifică setările de reamintiri.');}
 return delivery.email==='unconfirmed'||delivery.push==='unconfirmed'
  ?tr('Nu am putut confirma programarea alertelor. Verifică setările de reamintiri.')
  :tr('Nicio reamintire viitoare. Verifică data și zilele alese.');
}

export default function SubscriptionReminderStatus({item,delivery}:{item:ReminderItem|null;delivery?:ReminderDelivery}){
 if(!item)return <div className="du-sub-reminder"><BellOff size={16} aria-hidden="true"/><span>{tr('Reamintiri oprite')}</span></div>;
 const days=new Intl.ListFormat(locale(),{type:'conjunction'}).format((item.reminderDays||[item.days])
  .map(day=>`${day} ${tr(day===1?'zi':'zile')}`));
 return <div className="du-sub-reminder">
  <BellRing size={16} aria-hidden="true"/>
  <div>
   <strong>{tr('Reamintire setată')} · {tr('Cu {0} înainte',days)}</strong>
   <span>{nextReminderLabel(item,delivery)}</span>
  </div>
 </div>;
}
