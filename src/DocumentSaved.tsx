import {useEffect,useState} from 'react';
import {CheckCircle2} from 'lucide-react';
import {locale,tr} from './i18n';
import {getEmailConfig} from './email';
import {getPushConfig} from './push';
import {supabase} from './supabase';
import type {Doc} from './supabase';
import {nextReminder} from './next-reminder';
import type {ReminderSchedule} from './next-reminder';
import './document-saved.css';

const isRecent = (lastRun?: string | null) => !!lastRun && Date.now() - Date.parse(lastRun) < 45 * 60_000;

async function reminderSchedules() {
 if (!supabase) throw new Error('Missing database connection');
 const [email,push,devices] = await Promise.allSettled([
  getEmailConfig(),
  getPushConfig(),
  supabase.from('push_subscriptions').select('hour,hours,timezone').eq('enabled',true),
 ]);
 const schedules: ReminderSchedule[] = [];
 let uncertain = false;
 if (email.status === 'rejected') uncertain = true;
 else if (email.value.preferences?.enabled && email.value.verified && email.value.email) {
  if (email.value.configured && isRecent(email.value.lastRun)) {
   const {timezone,hour} = email.value.preferences;
   schedules.push({channel:'email',timezone,hours:[hour]});
  } else uncertain = true;
 }
 if (devices.status === 'rejected' || devices.value.error) uncertain = true;
 else if (devices.value.data?.length) {
  if (push.status === 'fulfilled' && push.value.configured && push.value.scheduleReady && isRecent(push.value.lastRun)) {
   for (const device of devices.value.data) {
    schedules.push({channel:'push',timezone:device.timezone,hours:device.hours?.length?device.hours:[device.hour]});
   }
  } else uncertain = true;
 }
 return {schedules,uncertain};
}

type Status = {kind:'checking'|'off'|'unknown'|'none'} | {kind:'scheduled'; next: NonNullable<ReturnType<typeof nextReminder>>; uncertain:boolean};

export default function DocumentSaved({doc,openSettings,firstItem=false}:{doc:Doc;openSettings:()=>void;firstItem?:boolean}) {
 const [status,setStatus] = useState<Status>({kind:'checking'});
 useEffect(()=>{
  let live = true;
  void reminderSchedules().then(({schedules,uncertain})=>{
   if (!live) return;
   const next = nextReminder(doc,schedules);
   if (next) setStatus({kind:'scheduled',next,uncertain});
   else setStatus({kind:uncertain?'unknown':schedules.length?'none':'off'});
  }).catch(()=>{if(live)setStatus({kind:'unknown'})});
  return ()=>{live=false};
 },[doc]);

 let detail: string;
 if (status.kind === 'scheduled') {
  const {at,timezone,channels} = status.next;
  const date = new Intl.DateTimeFormat(locale(), {day:'numeric',month:'long',year:'numeric',timeZone:timezone}).format(at);
  const via = channels.size > 1 ? tr('prin email și notificare push') : channels.has('email') ? tr('prin email') : tr('prin notificare push');
  detail = status.uncertain ? tr('Reamintire programată: {0}, {1}.',date,via) : tr('Prima reamintire: {0}, {1}.',date,via);
 } else if (status.kind === 'off') detail = tr('Activează emailul sau notificările push ca să primești reamintirea.');
 else if (status.kind === 'none') detail = tr('Nu mai există o reamintire programată pentru acest termen. Poți modifica datele reamintirilor din detaliile actului.');
 else if (status.kind === 'unknown') detail = tr('Nu am putut confirma programarea alertelor. Verifică setările de reamintiri.');
 else detail = tr('Se verifică programarea reamintirilor…');

 return <section className="ep-toast ep-document-saved">
  <CheckCircle2 size={20} aria-hidden="true"/>
  <div role="status" aria-atomic="true">
   <strong>{tr('„{0}” a fost salvat.',doc.name)}</strong>
   <p>{detail}</p>
  </div>
  {(firstItem||status.kind==='off'||status.kind==='unknown')&&
   <button type="button" onClick={openSettings}>{tr('Setări de reamintiri')}</button>}
 </section>;
}
