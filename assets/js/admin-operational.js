/* Abre el detalle de pedidos únicamente después de autenticar al administrador. */
(()=>{
 if(typeof supabaseClient==='undefined'||!supabaseClient)return;
 let ready=false;
 async function open(id){
  if(!ready)return;
  try{
   const {data:permission,error}=await supabaseClient.rpc('is_cupissa_admin');
   if(error||permission!==true)return;
   window.switchTab('web-pedidos');
   await window.loadWebAdminData();
   document.getElementById('admin-web-modal-root')?.replaceChildren();
   window.viewWebOrder(id);
   if(!document.getElementById('admin-web-modal'))alert('No encontramos este pedido. Puede haber sido eliminado.');
   const u=new URL(location.href);u.searchParams.delete('pedido');history.replaceState(null,'',u);
  }catch(e){console.warn('CUPISSA abrir pedido',e);}
 }
 const p=window.CupissaOperationalPush({db:supabaseClient,app:'admin',worker:'./service-worker.js',button:'admin-operational-notices',onOpen:open});
 window.cupissaAdminOperationalReady=()=>{ready=true;p.sync();p.open();};
 window.cupissaAdminOperationalLogout=async()=>{ready=false;await p.logout();};
})();
