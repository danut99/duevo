import {CalendarDays,ChevronRight,CreditCard} from 'lucide-react';
import type {ComponentPropsWithoutRef} from 'react';
import {tr,locale} from './i18n';
import {daysUntil} from './PocketUI';
import {subscriptionPath} from './subscription-data';
import type {TrialDeadline} from './subscription-data';
import SubscriptionReminderStatus from './SubscriptionReminderStatus';
import type {ReminderDelivery} from './reminder-delivery';
import './trial-attention-card.css';

type Props=ComponentPropsWithoutRef<'article'>&{
 trial:TrialDeadline;
 delivery?:ReminderDelivery;
 open:(path:string)=>void;
};

export default function TrialAttentionCard({trial,open,delivery,className='',...articleProps}:Props){
 const days=daysUntil(trial.date);
 const date=new Date(trial.date+'T00:00:00').toLocaleDateString(locale(),{day:'numeric',month:'short',year:'numeric'});
 const status=days<0?tr('Termen depășit'):days===0?tr('Astăzi'):days===1?tr('Mai ai o zi'):tr('Mai ai {0} zile',days);

 return <article {...articleProps} className={`ep-card du-trial-card du-trial-accent ${className}`} data-timing={days<0?'overdue':days===0?'today':'upcoming'}>
  <div className="du-trial-heading">
   <span className="du-trial-icon"><CreditCard size={22} aria-hidden="true"/></span>
   <div className="du-trial-title">
    <span>{tr('Perioadă de probă')}</span>
    <h3>{trial.name}</h3>
   </div>
   <span className="du-trial-status">{status}</span>
  </div>
  <div className="du-trial-detail">
   <div className="du-trial-date">
    <CalendarDays size={18} aria-hidden="true"/>
    <div><span>{tr(trial.hasCancellationDeadline?'Anulează până la':'Sfârșitul perioadei de probă')}</span><time dateTime={trial.date}>{date}</time></div>
   </div>
   <button type="button" className="ep-secondary du-trial-open" onClick={()=>open(subscriptionPath(trial.id))}>
    {tr('Vezi abonamentul')}<ChevronRight size={16} aria-hidden="true"/>
   </button>
  </div>
  <SubscriptionReminderStatus item={trial.reminder} delivery={delivery}/>
 </article>;
}
