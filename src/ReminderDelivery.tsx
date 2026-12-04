import {tr} from './i18n';
import {useReminderDelivery} from './reminder-delivery';

export default function ReminderDelivery({enabled=true}:{enabled?:boolean}) {
 const delivery = useReminderDelivery(enabled);
 const label = {active:'Activ',off:'Oprit',unconfirmed:'Neconfirmat'};
 return <div className="ep-reminder-delivery">
  <p role="status">{!enabled?tr('Reamintirile sunt oprite pentru acest abonament.')
   :delivery?tr('Email: {0} · Notificări pe dispozitive: {1}',tr(label[delivery.email]),tr(label[delivery.push]))
   :tr('Verificăm cum vei primi reamintirile…')}</p>
  {enabled&&delivery&&(delivery.email!=='active'||delivery.push!=='active')&&
   <a href="/reminders?settings=1" target="_blank" rel="noopener">{tr('Setări de reamintiri')}</a>}
 </div>;
}
