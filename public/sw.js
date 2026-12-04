self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
const notificationPath=value=>typeof value==='string'&&(
 value==='/reminders'||/^\/documents\/[a-zA-Z0-9-]+$/.test(value)||
 /^\/documents\?category=Subscriptions&subscription=[a-f0-9-]{36}$/i.test(value)
)?value:'/reminders';
// No private documents are cached. Push messages show the document name and reminder interval.
self.addEventListener('push',event=>{
 let payload={};try{payload=event.data?event.data.json():{}}catch{}
 const safeUrl=notificationPath(payload.url);
 event.waitUntil(self.registration.showNotification('Rivse',{body:typeof payload.body==='string'?payload.body:'Ai acte de verificat. Deschide aplicația pentru detalii.',icon:'/rivse-icon-192.png',tag:typeof payload.tag==='string'?payload.tag:'expiry-reminder',data:{url:safeUrl}}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const path=event.notification.data?.url;
 const safe=notificationPath(path);
 const url=new URL(safe,self.location.origin).href;
 event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const client of windows){if(new URL(client.url).origin===self.location.origin){await client.navigate(url);await client.focus();return}}await self.clients.openWindow(url)})());
});
