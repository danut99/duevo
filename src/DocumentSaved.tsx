import {CheckCircle2} from 'lucide-react';
import {locale,tr} from './i18n';
import {nextReminder} from './next-reminder';
import type {ReminderItem} from './next-reminder';
import {useReminderDelivery} from './reminder-delivery';
import type {ReminderDelivery} from './reminder-delivery';
import './document-saved.css';

export default function DocumentSaved({doc,openSettings,firstItem=false,subscription=false,delivery:subscriptionDelivery}:{doc:ReminderItem;openSettings:()=>void;firstItem?:boolean;subscription?:boolean;delivery?:ReminderDelivery}) {
 const documentDelivery = useReminderDelivery(!subscription);
 const delivery = subscription?subscriptionDelivery:documentDelivery;
 let uncertain = delivery?.email==='unconfirmed' || delivery?.push==='unconfirmed';
 let next: ReturnType<typeof nextReminder> = null;
 if (delivery) {
  try { next = nextReminder(doc,delivery.schedules); }
  catch { uncertain = true; }
 }
 const off = delivery?.email==='off' && delivery?.push==='off';

 let detail: string;
 if (next) {
  const {at,timezone,channels} = next;
  const date = new Intl.DateTimeFormat(locale(), {
   day:'numeric',month:'long',year:'numeric',timeZone:timezone,
   ...(subscription?{hour:'2-digit',minute:'2-digit',timeZoneName:'short'} as const:{}),
  }).format(at);
  const via = channels.size > 1 ? tr('prin email și notificare push') : channels.has('email') ? tr('prin email') : tr('prin notificare push');
  detail = uncertain ? tr('Reamintire programată: {0}, {1}.',date,via) : tr('Prima reamintire: {0}, {1}.',date,via);
 } else if (off) detail = tr('Activează emailul sau notificările push ca să primești reamintirea.');
 else if (uncertain) detail = tr('Nu am putut confirma programarea alertelor. Verifică setările de reamintiri.');
 else if (delivery) detail = tr(subscription?'Nicio reamintire viitoare. Verifică data și zilele alese.':'Nu mai există o reamintire programată pentru acest termen. Poți modifica datele reamintirilor din detaliile actului.');
 else detail = tr('Se verifică programarea reamintirilor…');

 return <section className="ep-toast ep-document-saved">
  <CheckCircle2 size={20} aria-hidden="true"/>
  <div role="status" aria-atomic="true">
   <strong>{tr('„{0}” a fost salvat.',doc.name)}</strong>
   <p>{detail}</p>
  </div>
  {(firstItem||off||(!next&&uncertain))&&
   <button type="button" onClick={openSettings}>{tr('Setări de reamintiri')}</button>}
 </section>;
}
