import { useEffect } from 'react';

type SeoMetadata = {
  title: string;
  description: string;
  keywords: readonly string[];
  noIndex?: boolean;
};

function setMeta(attribute: 'name' | 'property', key: string, value: string | null) {
  const existing = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (value === null) {
    existing?.remove();
    return;
  }
  const meta = existing ?? document.createElement('meta');
  meta.setAttribute(attribute, key);
  meta.content = value;
  if (!existing) document.head.append(meta);
}

export default function useSeo({ title, description, keywords, noIndex }: SeoMetadata) {
  const keywordList = keywords.join(', ');
  useEffect(() => {
    document.title = title;
    setMeta('name', 'description', description);
    setMeta('name', 'keywords', keywordList);
    setMeta('name', 'robots', noIndex ? 'noindex, nofollow' : null);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);
  }, [title, description, keywordList, noIndex]);
}
