/* CUPISSA | PWA ONLINE. Sin caché offline de páginas, pedidos, productos ni credenciales. */
const ONLINE_VERSION='cupissa-online-20261112-v3';
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key => /^(cupissa-shell-|cupissa-data-|cupissa-media-)/.test(key)).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{if(event.data?.type==='CUPISSA_SKIP_WAITING')self.skipWaiting();});
// No interceptamos fetch: la web utiliza la red y Supabase directamente.


// CUPISSA | Avisos operativos y apertura segura dentro de la aplicación.
self.addEventListener('push',event=>{
 let d;try{d=event.data?.json();}catch{return;}
 if(!d?.pedido||!d?.tag?.startsWith('cupissa-operativo-'))return;
 event.waitUntil(self.registration.showNotification(d.title,{
  body:d.body,icon:new URL('admin-icon-192.png',self.registration.scope).href,
  badge:new URL('admin-icon-192.png',self.registration.scope).href,tag:d.tag,
  vibrate:[120,70,120],renotify:false,data:{pedido:String(d.pedido)},
  actions:[{action:'open',title:'Ver pedido'}]
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const id=event.notification.data?.pedido;
 if(!id)return;
 const target=new URL('./',self.registration.scope);target.searchParams.set('pedido',id);
 event.waitUntil((async()=>{
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const c=clients.find(c=>c.url.startsWith(self.registration.scope)&&new URL(c.url).pathname===target.pathname);
  if(c){try{await c.navigate(target.href);await c.focus();return;}catch{}}
  await self.clients.openWindow(target.href);
 })());
});
