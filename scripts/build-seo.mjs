import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { defaultLegalHtml, englishGuideBase, englishGuideRedirects, englishGuideSources, guideBase, guideSources, legacyGuideBase, legalSources, localizeGuideHtml, localizeLegalHtml } from './public-routes.mjs';

const publicContent = JSON.parse(await readFile(new URL('../src/public-landing-content.json', import.meta.url), 'utf8'));

const site = new URL(process.env.VITE_PUBLIC_SITE_URL || 'https://rivse.com');
if (site.protocol !== 'https:' || site.pathname !== '/' || site.search || site.hash || site.username || site.password) {
  throw new Error('VITE_PUBLIC_SITE_URL must be an HTTPS origin');
}
const origin = site.origin;
const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const outputFile = path => join('dist', path.slice(1), 'index.html');
const organization = {
  '@type': 'Organization',
  '@id': origin + '/#organization',
  name: 'Rivse',
  url: origin + '/',
  logo: origin + '/rivse-icon-512.png',
};

async function writePage(path, html) {
  const file = outputFile(path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html, 'utf8');
}

const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8'));
const headerKey = 'src/public-header.tsx';
const styles = new Set();
const visited = new Set();
function collectStyles(key) {
  if (visited.has(key)) return;
  visited.add(key);
  const entry = manifest[key];
  if (!entry) throw new Error(`Missing build manifest entry: ${key}`);
  for (const dependency of entry.imports || []) collectStyles(dependency);
  for (const css of entry.css || []) styles.add(css);
}
collectStyles(headerKey);
const headerAssets = [...styles].map(css => `<link rel="stylesheet" href="/${escape(css)}">`).join('')
  + `<script type="module" src="/${escape(manifest[headerKey].file)}"></script>`;

function compileHeader(html) {
  const placeholder = '<script type="module" src="/src/public-header.tsx"></script>';
  if (!html.includes(placeholder)) throw new Error('Missing public header placeholder');
  return html.replace(placeholder, headerAssets);
}

function structuredData(data) {
  const json = JSON.stringify({ '@context': 'https://schema.org', ...data }).replaceAll('<', '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

function descriptionOf(html) {
  return html.match(/<meta name="description" content="([^"]*)"/i)?.[1];
}

function addMetadata(html, path, extra = '') {
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1];
  const description = descriptionOf(html);
  const keywords = html.match(/<meta name="keywords" content="([^"]*)"/i)?.[1];
  if (!title || !description || !keywords) throw new Error(`Missing title, description or keywords: ${path}`);
  const url = escape(origin + path);
  const metadata = `<link rel="canonical" href="${url}"><meta property="og:type" content="website"><meta property="og:site_name" content="Rivse"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${url}"><meta property="og:image" content="${escape(origin + '/rivse-icon-512.png')}"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}"><meta name="twitter:image" content="${escape(organization.logo)}">`;
  return html.replace('</head>', metadata + extra + '</head>');
}

const languageLinks = '<nav aria-label="Language"><a href="/ro/" lang="ro" hreflang="ro">Română</a> · <a href="/en/" lang="en" hreflang="en">English</a></nav>';
function alternateLinks(paths) {
  return Object.entries(paths)
    .map(([language, path]) => `<link rel="alternate" hreflang="${language}" href="${escape(origin + path)}">`).join('');
}
const landingPaths = { ro: '/ro/', en: '/en/' };
const alternates = alternateLinks({ ...landingPaths, 'x-default': '/' });
const app = await readFile(outputFile('/'), 'utf8');

function renderLanding(path, { language, title, heading, description, keywords, action }, extra, navigation, body = '') {
  const actionLink = action ? `<a href="/register">${escape(action)}</a>` : '';
  const content = `<main>${navigation}<h1>${escape(heading)}</h1><p>${escape(description)}</p>${actionLink}${body}</main>`;
  const html = app.replace('<html lang="ro">', `<html lang="${language}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${escape(description)}"><meta name="keywords" content="${escape(keywords.join(', '))}">`)
    .replace(/<noscript>[\s\S]*?<\/noscript>/, '')
    .replace('<div id="root"></div>', `<div id="root">${content}</div>`);
  return addMetadata(html, path, extra);
}

for (const [language, path] of Object.entries(landingPaths)) {
  const { title, heading, description, keywords, action, guidesHeading, guidesPath, guidesLabel, checks = {}, guides } = publicContent[language];
  const guideItems = [...Object.values(checks), ...guides].map(({ path, title, description }) =>
    `<li><a href="${escape(path)}">${escape(title)}</a><p>${escape(description)}</p></li>`).join('');
  const body = `<section><h2>${escape(guidesHeading)}</h2><ul>${guideItems}</ul><a href="${escape(guidesPath)}">${escape(guidesLabel)}</a></section>`;
  const content = { language, title, heading: heading.join(' · '), description, keywords, action };
  const application = structuredData({
    '@type': 'WebApplication', name: 'Rivse', url: origin + path, description, inLanguage: language,
    applicationCategory: 'UtilitiesApplication', publisher: { '@id': organization['@id'] },
  });
  await writePage(path, renderLanding(path, content, alternates + application, languageLinks, body));
}
const website = structuredData({
  '@type': 'WebSite', name: 'Rivse', url: origin + '/', publisher: { '@id': organization['@id'] },
});
await writePage('/', renderLanding('/', { language: 'en', ...publicContent.root },
  alternates + website + structuredData(organization), languageLinks, '<p><a href="/privacy/">Privacy policy</a></p>'));

const publicAppPaths = [];
for (const [page, content] of Object.entries(publicContent.appPages)) {
  const variants = ['ro', 'en'];
  const links = alternateLinks(Object.fromEntries(variants.map(language => [language, `/${language}/${page}/`])));
  const navigation = `<nav aria-label="Language"><a href="/ro/${page}/" lang="ro">Română</a> · <a href="/en/${page}/" lang="en">English</a></nav>`;
  for (const language of variants) {
    const path = `/${language}/${page}/`;
    const metadata = content[language];
    const pageData = structuredData({
      '@type': page === 'contact' ? 'ContactPage' : 'WebPage',
      name: metadata.heading, description: metadata.description, url: origin + path, inLanguage: language,
    });
    await writePage(path, renderLanding(path, { language, ...metadata }, links + pageData, navigation));
    publicAppPaths.push(path);
  }
}

const guidePaths = [];
const redirects = [];

function guideMetadata(path, html, home, hub, hubTitle, language) {
  const heading = html.match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1];
  const crumbs = [{ name: 'Rivse', item: home }, { name: hubTitle, item: hub }];
  if (path !== hub && heading) crumbs.push({ name: heading, item: path });
  const breadcrumbs = structuredData({
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(({ name, item }, index) => ({
      '@type': 'ListItem', position: index + 1, name, item: origin + item,
    })),
  });
  const translations = Object.values(publicContent.guideTranslations).find(variants => Object.values(variants).includes(path));
  const url = origin + path;
  const description = descriptionOf(html);
  const page = path === hub
    ? { '@type': 'CollectionPage', name: heading, description, url, inLanguage: language }
    : {
      '@type': 'Article', headline: heading, description, url, inLanguage: language,
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      author: { '@type': 'Organization', name: organization.name, url: organization.url },
      publisher: { '@id': organization['@id'] },
    };
  return breadcrumbs + structuredData(page) + (translations ? alternateLinks(translations) : '');
}

const guides = await Promise.all(guideSources.map(async oldPath => {
  const path = guideBase + oldPath.slice(legacyGuideBase.length);
  const html = await readFile(join('public', oldPath.slice(1), 'index.html'), 'utf8');
  const heading = html.match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1] || '';
  return { oldPath, path, html, heading };
}));
for (const { oldPath, path, html } of guides) {
  let localized = compileHeader(localizeGuideHtml(html));
  if (path !== guideBase && !localized.includes('class="guide-related"')) {
    const related = guides.filter(guide => guide.path !== guideBase && guide.path !== path && guide.heading).slice(0, 4)
      .map(guide => `<a href="${guide.path}">${escape(guide.heading)}</a>`).join(' · ');
    localized = localized.replace('</main>', `<nav class="guide-related" aria-label="Alte ghiduri"><h2>Alte ghiduri utile</h2><p>${related} · <a href="${guideBase}">Toate ghidurile</a></p></nav></main>`);
  }
  await writePage(path, addMetadata(localized, path, guideMetadata(path, html, '/ro/', guideBase, 'Ghiduri', 'ro')));
  // Keep a redirect page for static hosts without _redirects support.
  await writePage(oldPath, `<!doctype html><html lang="ro"><head><meta charset="utf-8"><title>Ghidul s-a mutat | Rivse</title><link rel="canonical" href="${escape(origin + path)}"><meta http-equiv="refresh" content="0;url=${path}"></head><body><a href="${path}">Continuă la ghid</a></body></html>`);
  redirects.push(`${oldPath.slice(0, -1)} ${path} 301`, `${oldPath} ${path} 301`);
  guidePaths.push(path);
}
for (const path of englishGuideSources) redirects.push(`${path.slice(0, -1)} ${path} 301`);
for (const [path, destination] of englishGuideRedirects) {
  redirects.push(`${path.slice(0, -1)} ${destination} 301`, `${path} ${destination} 301`);
  await writePage(path, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Guide moved | Rivse</title><link rel="canonical" href="${escape(origin + destination)}"><meta http-equiv="refresh" content="0;url=${destination}"></head><body><a href="${destination}">Continue to the guide</a></body></html>`);
}
await writeFile('dist/_redirects', redirects.join('\n') + '\n', 'utf8');

for (const path of legalSources) {
  const html = await readFile(outputFile(path), 'utf8');
  await writePage(path, compileHeader(defaultLegalHtml(html, path)));
  for (const language of ['ro', 'en']) {
    await writePage(`/${language}${path}`, compileHeader(localizeLegalHtml(html, language, path)));
  }
}

for (const path of englishGuideSources) {
  const html = await readFile(outputFile(path), 'utf8');
  await writePage(path, addMetadata(compileHeader(html), path, guideMetadata(path, html, '/en/', englishGuideBase, 'Guides', 'en')));
}

const paths = ['/', ...Object.values(landingPaths), ...publicAppPaths, ...guidePaths, ...englishGuideSources];
const pageSet = new Set(paths);
for (const language of ['ro', 'en']) {
  const { checks = {}, guides, guidesPath } = publicContent[language];
  for (const path of [guidesPath, ...[...Object.values(checks), ...guides].map(guide => guide.path)]) {
    if (!pageSet.has(path)) throw new Error(`Missing guide target: ${path}`);
  }
}
for (const variants of Object.values(publicContent.guideTranslations)) {
  for (const path of Object.values(variants)) {
    if (!pageSet.has(path)) throw new Error(`Missing hreflang target: ${path}`);
  }
}
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + paths.map(path => `  <url><loc>${escape(origin + path)}</loc></url>`).join('\n') + '\n</urlset>\n';
await writeFile('dist/sitemap.xml', sitemap, 'utf8');
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`, 'utf8');
console.log(`SEO: ${paths.length} public pages, ${guidePaths.length} migrated guides for ${origin}`);
