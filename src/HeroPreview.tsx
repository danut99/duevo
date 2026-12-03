import {tr} from './i18n.ts';
import {Bell,Car,Check,CreditCard,IdCard,ShieldCheck} from 'lucide-react';
const examples=[{name:'Asigurare RCA',code:'RCA',meta:'Dacia · B 123 ABC',label:'Expiră în 7 zile',days:7,Icon:ShieldCheck},{name:'Carte de identitate',code:'CI',meta:'Act personal',label:'Valid',days:240,Icon:IdCard},{name:'Inspecție tehnică',code:'ITP',meta:'Dacia · B 123 ABC',label:'Expiră în 30 zile',days:30,Icon:Car}];
const internationalExamples = [
  {name:'Vehicle inspection',code:'Vehicle',meta:'Annual inspection',label:'Due in 7 days',days:7,Icon:Car},
  {name:'Music subscription',code:'Subscription',meta:'9.99 USD / month',label:'Payment in 21 days',days:21,Icon:CreditCard},
  {name:'Passport',code:'Passport',meta:'Personal document',label:'Expires in 14 days',days:14,Icon:IdCard},
];

export default function HeroPreview({ international = false }: { international?: boolean }) {
  const cards = international ? internationalExamples : examples;
  const localize = international ? (value: string) => value : tr;

  return (
    <div className="ep-hero-preview">
      <div className="ep-status-stack" aria-label={international ? 'Example dates in Rivse' : tr('Exemple de acte cu statusuri')}>
        {cards.map(({ name, code, meta, label, days, Icon }, index) => (
          <div className={`ep-sample-card ep-sample-${index}`} key={code}>
            <div className="ep-sample-top">
              <span className="ep-sample-icon"><Icon size={23}/></span>
              <span className={'ep-sample-badge ' + (days > 30 ? 'good' : '')}>
                {days > 30 && <Check size={12}/>} {localize(label)}
              </span>
            </div>
            <small>{code} · {localize(meta)}</small>
            <strong>{localize(name)}</strong>
            <div className="ep-sample-track"><i style={{width: days > 30 ? '85%' : days === 7 ? '18%' : '42%'}}/></div>
          </div>
        ))}
        <div className="ep-sample-notice">
          <Bell size={17}/>
          <span>
            {international ? 'Vehicle inspection due in 7 days' : tr('RCA expiră în 7 zile')}
            <small>{international ? 'You still have time to book an inspection.' : tr('Ai timp să pregătești reînnoirea.')}</small>
          </span>
        </div>
      </div>
    </div>
  );
}
