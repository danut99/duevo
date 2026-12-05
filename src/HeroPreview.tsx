import {useState} from 'react';
import {Check,Pause,Play} from 'lucide-react';
import {SubscriptionIllustration,TravelIllustration,VehicleIllustration} from './HeroIllustrations';
import './hero-preview.css';

const copy = {
  ro: {
    label: 'Exemple de reamintiri Rivse',
    pause: 'Pune animația pe pauză',
    play: 'Pornește animația',
    reminder: 'Cu Rivse',
    scenes: [
      {label: 'Auto', title: 'Rovinietă', status: 'Expirată de 2 zile', reminder: 'Reamintire cu 7 zile înainte de expirare.'},
      {label: 'Călătorii', title: 'Pașaport', status: 'Expirat', reminder: 'Reamintire cu 30 de zile înainte de expirare.'},
      {label: 'Abonamente', title: 'Abonament', status: 'Reînnoit automat azi', reminder: 'Reamintire cu 3 zile înainte de plată.'},
    ],
  },
  en: {
    label: 'Rivse reminder examples',
    pause: 'Pause animation',
    play: 'Play animation',
    reminder: 'With Rivse',
    scenes: [
      {label: 'Vehicles', title: 'Vehicle inspection', status: 'Overdue by 2 days', reminder: 'A reminder 7 days before the due date.'},
      {label: 'Travel', title: 'Passport', status: 'Expired', reminder: 'A reminder 30 days before expiry.'},
      {label: 'Subscriptions', title: 'Subscription', status: 'Auto-renewed today', reminder: 'A reminder 3 days before payment.'},
    ],
  },
};

const illustrations = [VehicleIllustration, TravelIllustration, SubscriptionIllustration];

export default function HeroPreview({international = false}: {international?: boolean}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const content = international ? copy.en : copy.ro;
  const {scenes} = content;
  const PlaybackIcon = paused ? Play : Pause;

  return (
    <div className="ep-hero-preview">
      <div className="rivse-hero-scenes" role="group" aria-label={content.label} data-paused={paused}>
        <div className="rivse-hero-scene-header">
          <span>{scenes[active].label}</span>
          <div className="rivse-hero-scene-controls">
            {scenes.map(({label}, index) => (
              <button
                className="rivse-hero-scene-selector"
                key={label}
                type="button"
                aria-label={label}
                aria-current={index === active ? 'true' : undefined}
                data-complete={index < active}
                onClick={() => setActive(index)}
              >
                <span className="rivse-hero-scene-track">
                  {index === active && (
                    <span
                      className="rivse-hero-scene-progress"
                      onAnimationEnd={() => setActive((index + 1) % scenes.length)}
                    />
                  )}
                </span>
              </button>
            ))}
            <button
              className="rivse-hero-playback"
              type="button"
              aria-label={paused ? content.play : content.pause}
              onClick={() => setPaused(value => !value)}
            >
              <PlaybackIcon size={15} aria-hidden="true"/>
            </button>
          </div>
        </div>
        <div className="rivse-hero-stage">
          {scenes.map((scene, index) => {
            const Illustration = illustrations[index];
            return (
              <div
                className="rivse-hero-scene"
                key={scene.label}
                data-active={index === active}
                aria-hidden={index !== active}
              >
                <div className="rivse-hero-scene-status">
                  <span>{scene.title}</span><span>{scene.status}</span>
                </div>
                <Illustration international={international}/>
                <div className="rivse-hero-scene-note">
                  <span className="rivse-hero-scene-check"><Check size={14} aria-hidden="true"/></span>
                  <span><strong>{content.reminder}</strong> {scene.reminder}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
