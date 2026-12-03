import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const publicPaths=new Set(['/privacy/','/terms/','/ghiduri/','/ghiduri/dovada-adresei/','/ghiduri/verificare-rca/','/ghiduri/verificare-rovinieta/',...['reinnoire-buletin','reinnoire-permis','reinnoire-pasaport','pregatire-itp','reinnoire-rca','cumpara-rovinieta','reinnoire-casco','card-sanatate'].map(slug=>`/ghiduri/${slug}/`)]);
export default defineConfig({plugins:[react(),{name:'public-static-pages',configureServer(server){server.middlewares.use(async(req,res,next)=>{const pathname=new URL(req.url||'/', 'http://localhost').pathname;const normalized=pathname.endsWith('/')?pathname:pathname+'/';if(!publicPaths.has(normalized))return next();try{const source=await readFile(resolve(process.cwd(),'public',normalized.slice(1),'index.html'),'utf8');const html=await server.transformIndexHtml(normalized,source);res.statusCode=200;res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)}catch{next()}})}}],build:{manifest:true,rollupOptions:{input:{app:resolve(process.cwd(),'index.html'),publicHeader:resolve(process.cwd(),'src/public-header.tsx')}}},server:{host:'127.0.0.1'}});
