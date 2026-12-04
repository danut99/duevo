import {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import {getLanguage, subscribeLanguage} from './i18n';
import {landingLanguage, publicContentPage} from './public-language';
import './public-analytics.css';

const measurementId = 'G-35MHR279L8';
const consentKey = 'rivse-analytics-consent-v2';
const isProductionSite = ['https://rivse.com', 'https://www.rivse.com'].includes(location.origin);
const disableKey = `ga-disable-${measurementId}` as const;
const analyticsWindow = window as Window & {
  dataLayer?: IArguments[];
  [disableKey]?: boolean;
};

type Choice = 'accepted' | 'declined';
let trackingEnabled = false;
let tagInitialized = false;

function isPublicPage(path: string) {
  return path === '/' || landingLanguage(path) !== null || publicContentPage(path) !== null
    || /^\/(?:ro\/ghiduri|en\/guides)(?:\/[a-z0-9-]+)?\/?$/.test(path);
}

function readChoice(): Choice | null {
  try {
    const stored = localStorage.getItem(consentKey);
    return stored === 'accepted' || stored === 'declined' ? stored : null;
  } catch {
    return null;
  }
}

// Google reads command arguments from the data layer once the tag loads.
function gtag(..._command: unknown[]) {
  (analyticsWindow.dataLayer ??= []).push(arguments);
}

function pageReferrer() {
  if (!document.referrer) return '';
  const referrer = new URL(document.referrer);
  if (referrer.origin !== location.origin) return referrer.origin;
  return isPublicPage(referrer.pathname) ? referrer.origin + referrer.pathname : '';
}

function clearAnalyticsCookies() {
  for (const name of ['_ga', `_ga_${measurementId.slice(2)}`]) {
    const expired = `${name}=; Max-Age=0; Path=/; Secure`;
    document.cookie = expired;
    document.cookie = `${expired}; Domain=rivse.com`;
  }
}

function applyChoice(choice: Choice | null) {
  if (!isProductionSite) return;
  const accepted = choice === 'accepted';
  analyticsWindow[disableKey] = !accepted;
  if (!accepted) clearAnalyticsCookies();
  if (trackingEnabled === accepted) return;
  trackingEnabled = accepted;

  if (tagInitialized) {
    gtag('consent', 'update', {analytics_storage: accepted ? 'granted' : 'denied'});
    return;
  }

  gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('consent', 'update', {analytics_storage: 'granted'});
  gtag('set', {
    ads_data_redaction: true,
    page_location: location.origin + location.pathname,
    page_referrer: pageReferrer(),
  });
  gtag('js', new Date());
  gtag('config', measurementId, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const tag = document.createElement('script');
  tag.async = true;
  tag.referrerPolicy = 'origin';
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.append(tag);
  tagInitialized = true;
}

function trackRegistrationClick(event: MouseEvent) {
  if (!trackingEnabled || !(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href]');
  if (link?.origin === location.origin && link.pathname === '/register') {
    gtag('event', 'registration_click', {send_to: measurementId});
  }
}

function AnalyticsPreferences({footerLinks}: {footerLinks?: Element}) {
  const language = useSyncExternalStore(subscribeLanguage, getLanguage);
  const [choice, setChoice] = useState(readChoice);
  const [editing, setEditing] = useState(false);
  const settings = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const open = choice === null || editing;
  const ro = language === 'ro';

  useEffect(() => {
    applyChoice(readChoice());
    const syncChoice = (event: StorageEvent) => {
      if (event.key !== consentKey && event.key !== null) return;
      const saved = readChoice();
      applyChoice(saved);
      setChoice(saved);
    };
    const restoreChoice = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const saved = readChoice();
      applyChoice(saved);
      setChoice(saved);
    };
    window.addEventListener('storage', syncChoice);
    window.addEventListener('pageshow', restoreChoice);
    document.addEventListener('click', trackRegistrationClick, true);
    return () => {
      window.removeEventListener('storage', syncChoice);
      window.removeEventListener('pageshow', restoreChoice);
      document.removeEventListener('click', trackRegistrationClick, true);
    };
  }, []);

  useEffect(() => {
    if (editing) title.current?.focus();
  }, [editing]);

  function choose(next: Choice) {
    try { localStorage.setItem(consentKey, next); } catch { /* Keep the choice for this page. */ }
    applyChoice(next);
    setChoice(next);
    closeSettings();
  }

  function closeSettings() {
    setEditing(false);
    if (editing) settings.current?.focus();
  }

  const button = (
    <button ref={settings} className="rivse-analytics-settings" type="button" aria-expanded={open}
      aria-controls={open ? 'rivse-analytics-preferences' : undefined} onClick={() => setEditing(true)}>
      {ro ? 'Preferințe de analiză' : 'Analytics preferences'}
    </button>
  );
  return <>
    {footerLinks ? createPortal(button, footerLinks) : button}
    {open && createPortal(
      <section id="rivse-analytics-preferences" className="rivse-analytics-preferences" aria-labelledby="rivse-analytics-title">
        <h2 id="rivse-analytics-title" ref={title} tabIndex={-1}>{ro ? 'Analiza vizitelor' : 'Website analytics'}</h2>
        <p>{ro
          ? 'Cu acordul tău, folosim Google Analytics și cookie-uri ca să înțelegem cum sunt folosite paginile publice Rivse.'
          : 'With your permission, we use Google Analytics and cookies to understand how visitors use the public Rivse pages.'}</p>
        <div className="rivse-analytics-actions">
          <button type="button" onClick={() => choose('accepted')}>{ro ? 'Accept analiza' : 'Accept analytics'}</button>
          <button type="button" onClick={() => choose('declined')}>{ro ? 'Refuz analiza' : 'Decline analytics'}</button>
        </div>
        <div className="rivse-analytics-links">
          <a href={`/${language}/privacy/`}>{ro ? 'Politica de confidențialitate' : 'Privacy policy'}</a>
          {editing && choice !== null &&
            <button type="button" className="rivse-analytics-settings" onClick={closeSettings}>{ro ? 'Închide' : 'Close'}</button>}
        </div>
      </section>,
      document.body,
    )}
  </>;
}

export default function PublicAnalytics({footerLinks}: {footerLinks?: Element}) {
  const isLocalPreview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if ((!isProductionSite && !isLocalPreview) || !isPublicPage(location.pathname)) return null;
  return <AnalyticsPreferences footerLinks={footerLinks}/>;
}
