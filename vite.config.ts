import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const guidePaths=new Set(['/ghiduri/','/ghiduri/dovada-adresei/','/ghiduri/verificare-rca/','/ghiduri/verificare-rovinieta/',...['reinnoire-buletin','reinnoire-permis','reinnoire-pasaport','pregatire-itp','reinnoire-rca','cumpara-rovinieta','reinnoire-casco','card-sanatate'].map(slug=>`/ghiduri/${slug}/`)]);
export default defineConfig({plugins:[react(),{name:'public-guide-pages',configureServer(server){server.middlewares.use(async(req,res,next)=>{const pathname=new URL(req.url||'/', 'http://localhost').pathname;if(!guidePaths.has(pathname))return next();try{const html=await readFile(resolve(process.cwd(),'public',pathname.slice(1),'index.html'),'utf8');res.statusCode=200;res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)}catch{next()}})}}],server:{host:'127.0.0.1'}});
