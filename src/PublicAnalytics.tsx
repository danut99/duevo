import {landingLanguage, publicContentPage} from './public-language';

const measurementId = 'G-35MHR279L8';
const productionOrigins = ['https://rivse.com', 'https://www.rivse.com'];
const analyticsWindow = window as Window & {dataLayer?: IArguments[]};

function isPublicPage(path: string) {
  return path === '/' || landingLanguage(path) !== null || publicContentPage(path) !== null
    || /^\/(?:ro\/ghiduri|en\/guides)(?:\/[a-z0-9-]+)?\/?$/.test(path);
}

function clearAnalyticsCookies() {
  for (const name of ['_ga', `_ga_${measurementId.slice(2)}`]) {
    const expired = `${name}=; Max-Age=0; Path=/; Secure`;
    document.cookie = expired;
    document.cookie = `${expired}; Domain=rivse.com`;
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

function trackRegistrationClick(event: MouseEvent) {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href]');
  if (link?.origin === location.origin && link.pathname === '/register') {
    gtag('event', 'registration_click', {send_to: measurementId});
  }
}

function startAnalytics() {
  gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('set', {
    ads_data_redaction: true,
    page_location: location.origin + location.pathname,
    page_referrer: pageReferrer(),
  });
  gtag('js', new Date());
  gtag('config', measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  gtag('event', 'page_view', {send_to: measurementId});

  const tag = document.createElement('script');
  tag.async = true;
  tag.referrerPolicy = 'origin';
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.append(tag);
  document.addEventListener('click', trackRegistrationClick, true);
}

if (productionOrigins.includes(location.origin)) {
  clearAnalyticsCookies();
  if (isPublicPage(location.pathname)) startAnalytics();
}
