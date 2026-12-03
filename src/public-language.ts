import publicContent from './public-landing-content.json';

export function landingLanguage(path: string): 'ro' | 'en' | null {
  if (path === '/ro' || path === '/ro/') return 'ro';
  if (path === '/en' || path === '/en/') return 'en';
  return null;
}

export function isRomanianGuide(path: string): boolean {
  return /^\/(?:ro\/)?ghiduri(?:\/|$)/.test(path);
}

export function isEnglishGuide(path: string): boolean {
  return /^\/en\/guides(?:\/|$)/.test(path);
}

export function publicContentPage(path: string): string | null {
  return path.match(/^\/(?:ro\/|en\/)?(privacy|terms|contact|business)\/?$/)?.[1] ?? null;
}

export function publicPageLanguage(path: string): 'ro' | 'en' | null {
  if (isRomanianGuide(path)) return 'ro';
  if (isEnglishGuide(path)) return 'en';
  if (publicContentPage(path)) {
    if (path.startsWith('/ro/')) return 'ro';
    if (path.startsWith('/en/')) return 'en';
  }
  return landingLanguage(path);
}

export function publicLanguageDestination(path: string, language: 'ro' | 'en'): string | null {
  const page = publicContentPage(path);
  if (page) return `/${language}/${page}/`;
  const guidePath = path.endsWith('/') ? path : path + '/';
  const translations = Object.values(publicContent.guideTranslations).find(variants => Object.values(variants).includes(guidePath));
  if (translations) return translations[language] === guidePath ? null : translations[language];
  if (isRomanianGuide(path)) return language === 'en' ? '/en/guides/' : null;
  if (isEnglishGuide(path)) return language === 'ro' ? '/ro/ghiduri/' : null;
  return path === '/' || landingLanguage(path) ? `/${language}/` : null;
}

