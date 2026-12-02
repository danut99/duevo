import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// This is the currently documented public deployment. Override at build time for a custom domain.
const parsed=new URL(process.env.VITE_PUBLIC_SITE_URL||'https://duevo.pages.dev');
if(parsed.protocol!=='https:'||parsed.pathname!=='/'||parsed.search||parsed.hash||parsed.username||parsed.password)throw new Error('VITE_PUBLIC_SITE_URL must be an HTTPS origin, e.g. https://example.com');
const origin=parsed.origin;
const pages=[['/','Acasă'],['/ghiduri/','Ghiduri'],['/ghiduri/dovada-adresei/','Dovada adresei'],['/ghiduri/verificare-rca/','Verificare RCA'],['/ghiduri/verificare-rovinieta/','Verificare rovinietă'],['/ghiduri/reinnoire-buletin/','Reînnoire buletin'],['/ghiduri/reinnoire-permis/','Reînnoire permis'],['/ghiduri/reinnoire-pasaport/','Pașaport'],['/ghiduri/pregatire-itp/','Pregătire ITP'],['/ghiduri/reinnoire-rca/','Reînnoire RCA'],['/ghiduri/cumpara-rovinieta/','Cumpărare rovinietă'],['/ghiduri/reinnoire-casco/','Reînnoire CASCO'],['/ghiduri/card-sanatate/','Card de sănătate']];
const esc=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for(const [path,label] of pages){
 const file=path==='/'?'dist/index.html':join('dist',path.slice(1),'index.html');
 let html=await readFile(file,'utf8');
 const title=html.match(/<title>([^<]+)<\/title>/i)?.[1],description=html.match(/<meta\s+name="description"\s+content="([^"]*)"\s*\/?\s*>/i)?.[1];
 if(!title||!description)throw new Error(`Missing title or description: ${file}`);
 const url=origin+path;
 const data=path==='/'?{'@context':'https://schema.org','@type':'WebSite',name:'Duevo',url:origin+'/'}:{'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Duevo',item:origin+'/'},...(path==='/ghiduri/'?[]:[{'@type':'ListItem',position:2,name:'Ghiduri',item:origin+'/ghiduri/'}]),{'@type':'ListItem',position:path==='/ghiduri/'?2:3,name:label,item:url}]};
 const metadata=`<link rel="canonical" href="${esc(url)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Duevo"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(origin+'/icon-512.png')}"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}"><script type="application/ld+json">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>`;
 html=html.replace('</head>',metadata+'</head>');
 if(path.startsWith('/ghiduri/')&&path!=='/ghiduri/'){
  const related=pages.filter(([p])=>p.startsWith('/ghiduri/')&&p!==path&&p!=='/ghiduri/').slice(0,4).map(([p,n])=>`<a href="${p}">${esc(n)}</a>`).join(' · ');
  html=html.replace('</main>',`<nav aria-label="Alte ghiduri" class="guide-related"><h2>Alte ghiduri utile</h2><p>${related} · <a href="/ghiduri/">Toate ghidurile</a></p></nav></main>`);
 }
 await writeFile(file,html,'utf8');
}
const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.map(([path])=>`  <url><loc>${esc(origin+path)}</loc></url>`).join('\n')+'\n</urlset>\n';
await writeFile('dist/sitemap.xml',sitemap,'utf8');
await writeFile('dist/robots.txt',`User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,'utf8');
console.log(`SEO: ${pages.length} public pages, sitemap and robots.txt for ${origin}`);
