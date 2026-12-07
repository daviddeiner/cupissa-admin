/* CUPISSA | Suscripción de notificaciones operativas por dispositivo. */
window.CupissaOperationalPush=({db,app,worker,button,onOpen})=>{
 const btn=document.getElementById(button);
 const supported=()=>('serviceWorker'in navigator)&&('PushManager'in window)&&('Notification'in window)&&window.isSecureContext;
 const invoke=async(action,args={})=>{const {data,error}=await db.functions.invoke('cupissa-push-operativo',{body:{app,action,...args}});if(error||!data?.ok)throw new Error(data?.error||error?.message||'No se pudo activar el aviso');return data;};
 let registered,active=false,busy=false;
 const registration=()=>registered||(registered=navigator.serviceWorker.register(worker,{scope:'./'}).then(()=>navigator.serviceWorker.ready).catch(e=>{registered=null;throw e;}));
 function label(text){if(btn){btn.textContent=text;btn.setAttribute('aria-label',text);}}
 async function sync(prompt=false){
  if(!supported()){label('🔕 Avisos no compatibles');return;}
  if(busy)return;busy=true;
  try{
   let permission=Notification.permission;
   if(prompt&&permission==='default')permission=await Notification.requestPermission();
   if(permission!=='granted'){active=false;label(permission==='denied'?'🔕 Avisos bloqueados':'🔔 Activar avisos');if(prompt&&permission==='denied')alert('Habilita las notificaciones de CUPISSA en los permisos de tu navegador o celular.');return;}
   const config=await invoke('config'),reg=await registration();
   let sub=await reg.pushManager.getSubscription();
   const raw=atob(config.vapidPublicKey.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(config.vapidPublicKey.length/4)*4,'='));
   const k=Uint8Array.from(raw,c=>c.charCodeAt(0));
   if(sub?.options?.applicationServerKey&&String(new Uint8Array(sub.options.applicationServerKey))!==String(k)){await sub.unsubscribe();sub=null;}
   if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k});
   await invoke('subscribe',{subscription:sub.toJSON()});active=true;label('🔔 Avisos activos');
  }catch(e){active=false;label('🔔 Activar avisos');if(prompt)alert('No se pudieron activar los avisos: '+e.message);else console.warn('CUPISSA avisos',e);}
  finally{busy=false;}
 }
 async function logout(){
  active=false;
  if(!supported())return;
  try{const reg=await registration(),sub=await reg.pushManager.getSubscription();if(sub){try{await invoke('unsubscribe',{endpoint:sub.endpoint});}finally{await sub.unsubscribe();}}}catch(e){console.warn('CUPISSA desactivar avisos',e);}
  label('🔔 Activar avisos');
 }
 btn?.addEventListener('click',()=>sync(true));
 function open(){
  const id=new URL(location.href).searchParams.get('pedido');
  if(id&&id.length<=128)onOpen(id);
 }
 navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='CUPISSA_OPERATIVE_OPEN'&&typeof e.data.pedido==='string')onOpen(e.data.pedido);});
 return {sync,logout,open};
};
