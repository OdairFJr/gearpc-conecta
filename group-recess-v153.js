(() => {
 const $=id=>document.getElementById(id),key='gearpc-recesso-v153';
 let config=null,pending=null,loaded=false;
 try{config=JSON.parse(localStorage.getItem(key)||'null');}catch(_){}
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
 const isDate=date=>!!config?.ativo&&!!date&&date>=config.inicio&&(!config.retorno||date<config.retorno);
 async function ready(force=false){
   if(loaded&&!force)return config;
   if(pending)return pending;
   pending=(async()=>{
     let rt;
     for(let i=0;i<150;i++){rt=window.GEARPC_RUNTIME;if(rt?.client&&rt.state?.profile)break;await new Promise(r=>setTimeout(r,100));}
     if(!rt?.state?.profile)return config;
     const {data,error}=await rt.client.from('recesso_grupo_v153').select('ativo,inicio,retorno,atualizado_em').eq('id',true).maybeSingle();
     if(!error){config=data;loaded=true;try{localStorage.setItem(key,JSON.stringify(config));}catch(_){}}
     render();return config;
   })().finally(()=>pending=null);return pending;
 }
 function render(){
   const dashboard=$('dashboardView');if(!dashboard)return;
   let box=$('groupRecessV153');
   if(!box){box=document.createElement('section');box.id='groupRecessV153';box.className='release-card';dashboard.querySelector('.launch-header')?.insertAdjacentElement('afterend',box);}
   const admin=window.GEARPC_RUNTIME?.state?.profile?.tipo==='administrador';
   const active=isDate(today());
   box.hidden=!active&&!admin;
   box.innerHTML='<h3>'+(active?'Grupo em recesso':'Recesso do grupo')+'</h3><p>'+(active?(config.retorno?'Retorno em '+config.retorno.split('-').reverse().join('/')+'.':'Sem data de retorno definida.')+' As cobranças de programação e os ramos de serviço estão suspensos.':'Atividades regulares em funcionamento.')+'</p>'+(admin?'<button type="button" id="manageRecessV153" class="secondary-action-button">Gerenciar recesso</button>':'');
   if($('manageRecessV153'))$('manageRecessV153').onclick=manage;
 }
 function manage(){
   let dialog=$('recessDialogV153');if(dialog)dialog.remove();
   dialog=document.createElement('dialog');dialog.id='recessDialogV153';dialog.className='member-dialog';
   const active=isDate(today());
   dialog.innerHTML='<div class="member-form"><h2>Recesso do grupo</h2><p>Durante o recesso, não haverá cobranças de programação nem exigência de ramo de serviço. As programações e escalas já registradas são preservadas.</p><label>Data de retorno (opcional)<input id="recessReturnV153" type="date"></label><p>Deixe em branco para manter o recesso até encerrá-lo manualmente. Na data de retorno, as cobranças voltam ao normal.</p><div class="dialog-actions"><button type="button" id="recessCancelV153">Fechar</button><button type="button" id="recessSaveV153">'+(active?'Salvar recesso':'Iniciar recesso')+'</button>'+(active?'<button type="button" id="recessEndV153">Encerrar recesso</button>':'')+'</div><p id="recessMessageV153" role="status"></p></div>';
   document.body.appendChild(dialog);$('recessReturnV153').min=today();$('recessReturnV153').value=config?.retorno||'';
   $('recessCancelV153').onclick=()=>dialog.close();
   const save=async ativo=>{
     if(!ativo&&!confirm('Encerrar o recesso e retomar o funcionamento normal?'))return;
     dialog.querySelectorAll('button').forEach(b=>b.disabled=true);
     try{const {error}=await window.GEARPC_RUNTIME.client.rpc('configurar_recesso_v153',{p_ativo:ativo,p_retorno:ativo?$('recessReturnV153').value||null:null});if(error)throw error;
       await ready(true);location.reload();
     }catch(e){$('recessMessageV153').textContent='Não foi possível salvar: '+e.message;dialog.querySelectorAll('button').forEach(b=>b.disabled=false);}
   };
   $('recessSaveV153').onclick=()=>save(true);if($('recessEndV153'))$('recessEndV153').onclick=()=>save(false);
   dialog.showModal();
 }
 window.GEARPC_RECESS={ready,isDate,today,render};
 const prepare=async()=>{await ready();render();};
 window.GEARPC_DASHBOARD_PREPARE_TASKS=window.GEARPC_DASHBOARD_PREPARE_TASKS||[];
 window.GEARPC_DASHBOARD_PREPARE_TASKS.push(prepare);
 window.addEventListener('gearpc:profile-ready',prepare);
 window.addEventListener('focus',()=>{loaded=false;void ready(true);});
})();