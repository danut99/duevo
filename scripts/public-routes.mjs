import { existsSync, readdirSync, readFileSync } from 'node:fs';

const { legalPages } = JSON.parse(readFileSync(new URL('../src/public-landing-content.json', import.meta.url), 'utf8'));

export const legacyGuideBase = '/ghiduri/';
export const guideBase = '/ro/ghiduri/';
export const englishGuideBase = '/en/guides/';
export const englishGuideRedirects = new Map([
  ...['passport-expiry-reminder', 'vehicle-renewal-reminders', 'check-mot-expiry', 'check-romanian-vignette']
    .map(slug => [`${englishGuideBase}${slug}/`, englishGuideBase]),
  [`${englishGuideBase}cancel-subscription-free-trial/`, `${englishGuideBase}subscription-tracker/`],
]);
export const legalSources = ['/privacy/', '/terms/'];
export const guideSources = [
  legacyGuideBase,
  ...readdirSync(new URL('../public/ghiduri/', import.meta.url), { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => `${legacyGuideBase}${entry.name}/`),
];
export const englishGuideSources = [
  englishGuideBase,
  ...readdirSync(new URL('../public/en/guides/', import.meta.url), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && existsSync(new URL(`../public/en/guides/${entry.name}/index.html`, import.meta.url)))
    .map(entry => `${englishGuideBase}${entry.name}/`),
];

export function localizeGuideHtml(html) {
  return html
    .replaceAll(/href="\/ghiduri\/([^".]*\/)?"/g, 'href="/ro/ghiduri/$1"')
    .replaceAll('href="/"', 'href="/ro/"')
    .replaceAll(/href="\/(privacy|terms|contact|business)\/?"/g, 'href="/ro/$1/"')
    .replace('<script defer src="/legal-language.js"></script>', '');
}

function addLegalMetadata(html, path, language, isDefault = false) {
  const page = legalPages[path.split('/')[1]];
  const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  const tags = ['description', 'keywords'].map(name => {
    const value = code => escape(name === 'keywords' ? page[code][name].join(', ') : page[code][name]);
    const alternate = isDefault ? ` data-ro="${value('ro')}" data-en="${value('en')}"` : '';
    return `<meta name="${name}" content="${value(language)}"${alternate}>`;
  }).join('');
  return html.replace('</head>', tags + '</head>');
}

export function localizeLegalHtml(html, language, path) {
  const localized = html
    .replace(/<html lang="ro">/, `<html lang="${language}">`)
    .replace('<script defer src="/legal-language.js"></script>', '')
    .replace(/<(section|p|span) data-language="(ro|en)"[^>]*>([\s\S]*?)<\/\1>/g,
      (match, tag, code, body) => code === language ? `<${tag}>${body}</${tag}>` : '')
    .replaceAll('href="/"', `href="/${language}/"`)
    .replaceAll('href="/ghiduri/"', `href="${language === 'ro' ? guideBase : englishGuideBase}"`)
    .replaceAll(/href="\/(privacy|terms|contact|business)\/?"/g, `href="/${language}/$1/"`);
  const heading = localized.match(/<h1>([^<]+)<\/h1>/)?.[1];
  if (!heading) throw new Error(`Missing legal page heading for ${language}`);
  return addLegalMetadata(localized.replace(/<title>[^<]+<\/title>/, `<title>${heading} | Rivse</title>`), path, language);
}

export function defaultLegalHtml(html, path) {
  const heading = html.match(/<section data-language="en"[^>]*>\s*<h1>([^<]+)<\/h1>/)?.[1];
  if (!heading) throw new Error('Missing English legal page heading');
  const localized = html
    .replace('<html lang="ro">', '<html lang="en">')
    .replace(/<title>[^<]+<\/title>/, `<title>${heading} | Rivse</title>`)
    .replaceAll(/<(section|p|span) data-language="(ro|en)"([^>]*?)>/g, (match, tag, language, attributes) =>
      `<${tag} data-language="${language}"${attributes.replace(/\s+hidden\b/g, '')}${language === 'ro' ? ' hidden' : ''}>`)
    .replace('href="/ghiduri/"', 'href="/en/guides/" data-guides-link');
  return addLegalMetadata(localized, path, 'en', true);
}
