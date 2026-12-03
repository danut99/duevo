const {chromium}=require('C:/Users/Danut/.codex/dragon-preview-tools/node_modules/playwright');
const {readFileSync}=require('node:fs');

(async()=>{
 const image='data:image/png;base64,'+readFileSync('public/rivse-icon.png').toString('base64');
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({deviceScaleFactor:1});
  for(const size of [192,512]){
   await page.setViewportSize({width:size,height:size});
   await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;background:transparent}img{display:block;width:100%;height:100%;border-radius:20%}</style><img src="${image}">`);
   await page.screenshot({path:`public/rivse-icon-${size}.png`,omitBackground:true});
  }
  console.log('Generated rounded Rivse app icons.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
