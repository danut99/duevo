import ReactGA from 'react-ga4';
import {landingLanguage, publicContentPage} from './public-language';

const measurementId = 'G-35MHR279L8';
const productionOrigins = ['https://rivse.com', 'https://www.rivse.com'];

function isPublicPage(path: string) {
  return path === '/' || landingLanguage(path) !== null || publicContentPage(path) !== null
    || /^\/(?:ro\/ghiduri|en\/guides)(?:\/[a-z0-9-]+)?\/?$/.test(path);
}

function analyticsDeclined() {
  try {
    const choice = localStorage.getItem('rivse-analytics-consent-v2')
      ?? localStorage.getItem('rivse-analytics-consent');
    return choice === 'declined';
  } catch {
    return false;
  }
}

function clearAnalyticsCookies() {
  for (const name of ['_ga', `_ga_${measurementId.slice(2)}`]) {
    const expired = `${name}=; Max-Age=0; Path=/; Secure`;
    document.cookie = expired;
    document.cookie = `${expired}; Domain=rivse.com`;
  }
}

function pageReferrer() {
  if (!document.referrer) return '';
  const referrer = new URL(document.referrer);
  if (referrer.origin !== location.origin) return referrer.origin;
  return isPublicPage(referrer.pathname) ? referrer.origin + referrer.pathname : '';
}

function socialCampaign() {
  const params = new URLSearchParams(location.search);
  const source = params.get('utm_source');
  if ((source === 'instagram' || source === 'tiktok') && params.get('utm_medium') === 'social') {
    // Attribute our public social links without sending the URL query to Analytics.
    return {campaign_source: source, campaign_medium: 'social'};
  }
  return {};
}

function trackRegistrationClick(event: MouseEvent) {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href]');
  if (link?.origin === location.origin && link.pathname === '/register') {
    ReactGA.event('registration_click', {send_to: measurementId});
  }
}

function startAnalytics() {
  ReactGA.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  ReactGA.gtag('set', {
    ads_data_redaction: true,
    page_location: location.origin + location.pathname,
    page_referrer: pageReferrer(),
    ...socialCampaign(),
  });
  ReactGA.initialize(measurementId, {
    gtagOptions: {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    },
  });
  document.addEventListener('click', trackRegistrationClick, true);
}

if (productionOrigins.includes(location.origin) && isPublicPage(location.pathname)) {
  if (analyticsDeclined()) clearAnalyticsCookies();
  else startAnalytics();
}
