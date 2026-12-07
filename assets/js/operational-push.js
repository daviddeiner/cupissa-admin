/* CUPISSA | Control permanente de notificaciones de este dispositivo. */
window.CupissaOperationalPush=({db,app,worker,button,onOpen})=>{
 const btn=document.getElementById(button),pref='cupissa-operational-push-v2:'+app;
 const supported=()=>('serviceWorker'in navigator)&&('PushManager'in window)&&('Notification'in window)&&window.isSecureContext;
 const getPref=()=>{try{return localStorage.getItem(pref)}catch{return null}};
 const setPref=v=>{try{localStorage.setItem(pref,v)}catch{}};
 let regPromise,active=false,busy=false,loggedIn=false,endpoint=null;
 const invoke=async(action,args={})=>{
  const {data,error}=await db.functions.invoke('cupissa-push-operativo',{body:{app,action,...args}});
  if(error){let detail;try{detail=await error.context?.clone?.().json()}catch{}throw new Error(detail?.error||error.message||'No fue posible conectar con Supabase');}
  if(!data?.ok)throw new Error(data?.error||'El servidor no confirmó la operación');return data;
 };
 const registration=()=>regPromise||(regPromise=(async()=>{
  const reg=await navigator.serviceWorker.register(worker,{scope:'./',updateViaCache:'none'});
  await reg.update().catch(()=>{});
  if(!reg.active||reg.installing||reg.waiting){await new Promise((resolve,reject)=>{const timer=setInterval(()=>{if(reg.active?.state==='activated'&&!reg.installing&&!reg.waiting){clearInterval(timer);clearTimeout(timeout);resolve();}},150);const timeout=setTimeout(()=>{clearInterval(timer);reject(new Error('El servicio de notificaciones no se activó. Cierra y vuelve a abrir la app.'));},15000);});}
  return reg;
 })().catch(e=>{regPromise=null;throw e;}));
 const panel=document.createElement('div');panel.hidden=true;panel.style.display='none';
 panel.style.cssText='position:fixed;inset:0;z-index:99999;background:#160d20aa;display:grid;place-items:center;padding:16px;backdrop-filter:blur(5px)';
 panel.innerHTML='<section role="dialog" aria-modal="true" aria-label="Notificaciones CUPISSA" style="width:min(100%,420px);background:#fff;color:#262034;border:1px solid #f5d3e5;border-radius:25px;padding:24px;box-shadow:0 20px 65px #350d3640;font:14px system-ui;box-sizing:border-box"><div style="display:flex;align-items:center;gap:13px"><span style="background:#fce7f3;border-radius:16px;padding:12px;font-size:25px">🔔</span><div style="flex:1"><strong style="font-size:20px;font-weight:900">Mis notificaciones</strong><p style="margin:3px 0;color:#86748a;font-size:12px">CUPISSA · Este dispositivo</p></div><button type="button" data-close aria-label="Cerrar" style="border:0;background:#f6eef4;color:#8d3366;border-radius:50%;width:35px;height:35px;font-size:20px">×</button></div><div style="margin:20px 0 12px;background:#fff5fa;border:1px solid #f8d9e9;border-radius:15px;padding:14px;display:flex;align-items:center;gap:12px"><div style="flex:1"><strong>Recibir avisos</strong><p style="font-size:12px;margin:4px 0;color:#866f80">Pedidos y asignaciones en tiempo real.</p></div><button type="button" role="switch" aria-checked="false" data-toggle style="min-width:58px;height:34px;border-radius:99px;border:0;background:#d1c6d0;color:white;font-weight:800;cursor:pointer">OFF</button></div><div data-state style="font-size:12px;line-height:1.5;padding:12px;background:#f8f6fa;border-radius:12px;overflow-wrap:anywhere" role="status">Comprobando este dispositivo…</div><button type="button" data-test style="margin-top:14px;width:100%;border:0;border-radius:12px;background:#df2379;color:white;padding:13px;font-weight:900">Enviar notificación de prueba</button><button type="button" data-refresh style="margin-top:8px;width:100%;border:1px solid #f4c7de;border-radius:12px;background:#fff;color:#b91c68;padding:12px;font-weight:800">Comprobar / reparar conexión</button><p style="color:#796b7c;font-size:11px;line-height:1.5;margin:14px 0 0">Si los permisos están bloqueados, abre los ajustes de notificaciones de la app o de Chrome y permite los avisos de CUPISSA. Después usa Comprobar / reparar.</p></section>';
 document.body.append(panel);panel.style.display='none';
 const state=panel.querySelector('[data-state]'),toggle=panel.querySelector('[data-toggle]'),test=panel.querySelector('[data-test]'),refresh=panel.querySelector('[data-refresh]');
 function paint(text,isActive=active){
  active=isActive;state.textContent=text;toggle.textContent=active?'ON':'OFF';toggle.style.background=active?'#e62983':'#a69aa7';toggle.setAttribute('aria-checked',String(active));test.disabled=!active||busy;
  if(btn){btn.textContent=active?'🔔 Avisos activos':'🔔 Notificaciones';btn.setAttribute('aria-label','Administrar notificaciones');}
 }
 function locks(v){busy=v;toggle.disabled=v;refresh.disabled=v;test.disabled=v||!active;}
 async function sync(prompt=false,repair=false){
  if(!loggedIn)return;
  if(!supported()){paint('Este navegador no admite Web Push. Abre la app instalada desde Chrome o un navegador compatible.',false);return;}
  if(busy)return;locks(true);
  try{
   if(!prompt&&getPref()==='off'){paint('Notificaciones desactivadas por ti. Puedes activarlas cuando quieras.',false);return;}
   let permission=Notification.permission;
   if(prompt&&permission==='default')permission=await Notification.requestPermission();
   if(permission!=='granted'){paint(permission==='denied'?'Permisos bloqueados por el celular o navegador. Actívalos en Ajustes y vuelve a comprobar.':'Activa el interruptor y pulsa Permitir cuando el celular lo solicite.',false);return;}
   const config=await invoke('config'),reg=await registration();
   let sub=await reg.pushManager.getSubscription();
   const raw=atob(config.vapidPublicKey.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(config.vapidPublicKey.length/4)*4,'='));
   const k=Uint8Array.from(raw,c=>c.charCodeAt(0));
   if(sub&&(repair||(sub.options?.applicationServerKey&&String(new Uint8Array(sub.options.applicationServerKey))!==String(k)))){
    try{await invoke('unsubscribe',{endpoint:sub.endpoint})}catch{}await sub.unsubscribe();sub=null;
   }
   if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k});
   if(!loggedIn){await sub.unsubscribe();return;}
   await invoke('subscribe',{subscription:sub.toJSON()});endpoint=sub.endpoint;
   if(!loggedIn){try{await invoke('unsubscribe',{endpoint});}finally{await sub.unsubscribe();}return;}
   const result=await invoke('status',{endpoint});
   if(!result.registered)throw new Error('La suscripción no quedó registrada en Supabase.');
   setPref('on');paint('✅ Dispositivo registrado correctamente. Envía una prueba para confirmar que los avisos llegan.',true);
  }catch(e){paint('No se pudo conectar: '+e.message,false);}
  finally{locks(false);}
 }
 async function disable(preserve=false){
  if(busy)return;locks(true);
  if(!preserve)setPref('off');
  try{
   if(supported()){
    const reg=await registration(),sub=await reg.pushManager.getSubscription();
    if(sub){try{await invoke('unsubscribe',{endpoint:sub.endpoint})}finally{await sub.unsubscribe();}}
   }
   endpoint=null;paint('Notificaciones desactivadas en este dispositivo.',false);
  }catch(e){paint('No se pudo confirmar la desactivación completa: '+e.message,false);}
  finally{locks(false);}
 }
 async function logout(){loggedIn=false;for(let i=0;i<100&&busy;i++)await new Promise(r=>setTimeout(r,100));await disable(true);panel.hidden=true;panel.style.display='none';}
 toggle.onclick=()=>active?disable():sync(true);
 refresh.onclick=()=>sync(true,true);
 test.onclick=async()=>{if(!active||busy||!endpoint)return;locks(true);try{const r=await invoke('test',{endpoint});paint(r.message||'✅ El servicio push aceptó la prueba. Revisa la barra de notificaciones.',true);}catch(e){paint('La prueba falló: '+e.message,active);}finally{locks(false);}};
 panel.querySelector('[data-close]').onclick=()=>{panel.hidden=true;panel.style.display='none';};
 panel.addEventListener('click',e=>{if(e.target===panel){panel.hidden=true;panel.style.display='none';}});
 btn?.addEventListener('click',()=>{panel.hidden=false;panel.style.display='grid';if(!busy)sync();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&loggedIn&&!busy)sync();});
 function open(){loggedIn=true;const id=new URL(location.href).searchParams.get('pedido');if(id&&id.length<=128)onOpen(id);}
 navigator.serviceWorker?.addEventListener('message',e=>{if(loggedIn&&e.data?.type==='CUPISSA_OPERATIVE_OPEN'&&typeof e.data.pedido==='string')onOpen(e.data.pedido);});
 return {sync:(prompt=false)=>{loggedIn=true;return sync(prompt)},logout,open};
};
