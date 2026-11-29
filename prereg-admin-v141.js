(() => {
 const $=id=>document.getElementById(id),ui=window.GEARPC_PREREG_FORM;let rt,busy=false,rows=[],sections=[],current=null;
 const info=(s,error=false)=>{const n=$('pcAdminStatus');if(n){n.textContent=s;n.classList.toggle('pc-error',error);}};

 const paxtuUrl = 'https://paxtu100.escoteiros.org.br/associado/novo';
 const paxtuPersonal = {
   nome:'associate-name', nome_social:'associate-short-name', nascimento:'birth-date',
   etnia:'skin-color', sexo:'gender', estrangeiro:['isForeigner','isNotForeigner'],
   pais_nascimento:'birth-country', uf_nascimento:'birth-district-code', cidade_nascimento:'birth-city',
   rg:'rg', orgao_expedidor:'rg-dispatcher', cpf:'cpf', estado_civil:'marital-status',
   religiao:'religion', denominacao:'denomination', escolaridade:'education',
   profissao:'select-occupation', local_trabalho:'workplace', uf:'address-district-code',
   cep:'address-cep', cidade:'address-city', endereco:'address',
   numero:'address-number', complemento:'address-addon', bairro:'address-neighborhood',
   email:'email', email_escoteiros:'scout-id', celular:'cellphone-number', telefone_secundario:'secondary-phone'
 };
 const paxtuResponsible = {
   parentesco:'primary-responsible-kinship', nome:'responsible-name', nascimento:'responsible-birth-date',
   sexo:'primary-responsible-gender', estrangeiro:['responsibleIsForeigner','responsibleIsNotForeigner'],
   pais_nascimento:'responsible-birth-country', uf_nascimento:'responsible-birth-district-code',
   cidade_nascimento:'responsible-birth-city', estado_civil:'responsible-marital-status',
   cpf:'responsible-cpf', rg:'responsible-rg', orgao_expedidor:'responsible-rg-dispatcher',
   email:'responsible-email', celular:'responsible-cellphone-number', telefone_secundario:'responsible-secondary-phone',
   uf:'responsible-address-district', cep:'responsible-address-cep', cidade:'responsible-address-city',
   endereco:'responsible-address', bairro:'responsible-address-neighborhood', numero:'responsible-address-number',
   complemento:'responsible-address-addon', escolaridade:'responsible-education',
   profissao:'select-responsible-occupation', local_trabalho:'responsible-workplace'
 };
 const paxtuMedical = {
   altura:'associate-height', peso:'associate-weight', sangue:'associate-bloodtype', rh:'associate-rh-factor',
   usa_equipamento:['need-equipment','not-need-equipment'],
   equip_oculos:'equipment-glasses', equip_lentes:'equipment-contact-lenses',
   equip_aparelho_dentario:'equipment-braces', equip_sonda:'equipment-probes',
   equip_marca_passos:'equipment-pacemaker', equip_aparelho_auditivo:'equipment-audition-equipment',
   equip_bomba_insulina:'equipment-insulin-pump', equip_outro_equipamento:'equipment-other',
   equipamento_descricao:'other-equipment-description',
   acompanhamento_medico:['yes-medical-monitoring','no-medical-monitoring'],
   acompanhamento_descricao:'medical-monitoring-info',
   problema_cronico:['chronic-illnes','not-chronic-illnes'],
   cronico_asma:'chronic-disease-asthma', cronico_bronquite:'chronic-disease-bronchitis',
   cronico_sinusite:'chronic-disease-sinusitis', cronico_hipertensao:'chronic-disease-hypertension',
   cronico_diabetes:'chronic-disease-diabetes', cronico_epilepsia:'chronic-disease-epilepsy',
   cronico_dermatologicos:'chronic-disease-skin-diseases', cronico_cardiacos:'chronic-disease-heart-diseases',
   cronico_outros:'chronic-disease-other', cronico_descricao:'cronical-disease-description',
   transtorno:['mental-disorder-yes','mental-disorder-no'], transtorno_descricao:'mental-disorder-description',
   medicacao_transtorno:['mental-disorder-medication-yes','mental-disorder-medication-no'],
   medicacao_transtorno_descricao:'mental-disorder-medication-description',
   acompanhamento_profissional:['mental-disorder-medical-treatment-yes','mental-disorder-medical-treatment-no'],
   acompanhamento_profissional_descricao:'mental-disorder-medical-treatment-description',
   usa_medicamento:['medicine-use-yes','medicine-use-no'],
   impedimento_fisico:['physical-impediment-yes','physical-impediment-no'], impedimento_descricao:'physical-impediment-description',
   restricao_alimentar:['food-restriction-yes','food-restriction-no'], restricao_descricao:'food-restriction-description',
   sabe_nadar:['can-swim-yes','can-swim-no'], sonambulo:['is-sleepwalker-yes','is-sleepwalker-no'],
   plano_saude:['health-insurance','not-health-insurance'], convenio:'health-insurance-list',
   carteirinha:'health-insurance-number', medico:'doctor-name', medico_telefone:'doctor-phone',
   contato_nome:'contact-name', contato_telefone:'contact-phone-number', observacoes:'other-observations'
 };
 const medicalDetails = {
   alergia_acaro:'mite-allergy', alergia_alimentos:'foods-allergy', alergia_fungos:'fungus-allergy',
   alergia_insetos:'bug-bite-allergy', alergia_plantas:'plants-allergy', alergia_medicamentos:'medicines-allergy',
   alergia_outros:'other-allergy', condicao_fisica:'physical-deficiency', condicao_visual:'visual-deficiency',
   condicao_auditiva:'auditory-deficiency', condicao_intelectual:'intellectual-deficiency', condicao_autismo:'autism-deficiency',
   comportamento_instrucoes:'verbal-disobedience-behavior', comportamento_alimentares:'feeding-difficulty-behavior',
   comportamento_autoagressao:'self-harming-behavior', comportamento_sono:'sleeping-difficulty-behavior',
   comportamento_agressao:'others-harming-behavior', comportamento_fugas:'escape-tendency-behavior',
   comportamento_comunicacao:'hard-communication-behavior', comportamento_ansiedade:'panic-anxiety-behavior',
   comportamento_autodestrutivo:'self-destructing-behavior', comportamento_agitacao:'psychomotor-agitation-behavior'
 };
 for (const [key, id] of Object.entries(medicalDetails)) {
   paxtuMedical[key] = id;
   paxtuMedical[key + '_descricao'] = id + '-description';
 }

 function paxtuPayload(row) {
   const groups = [
     ['jovem', paxtuPersonal, 'general_info_tab'],
     ...(row.tipo === 'jovem' ? [['responsavel', paxtuResponsible, 'responsible_tab']] : []),
     ['medica', paxtuMedical, 'medical_record_tab']
   ];
   const fields = [];
   const pending = [];
   for (const [group, map, tab] of groups) {
     const data = row.dados?.[group] || {};
     const schemaFields = ui.schema.sections.filter(section => section.key === group).flatMap(section => section.fields);
     const labels = new Map(schemaFields.map(field => [field.key, field.label]));
     for (const [key, target] of Object.entries(map)) {
       const value = data[key];
       if (value == null || value === '' || value === false) continue;
       const label = group === 'responsavel' ? 'Responsável: ' + labels.get(key) : labels.get(key);
       if (Array.isArray(target)) {
         if (value === 'Sim' || value === 'Não') fields.push({tab, id:target[value === 'Sim' ? 0 : 1], value:true, label});
       } else {
         fields.push({tab, id:target, value, label});
       }
     }
     for (const field of schemaFields) {
       if (!map[field.key] && data[field.key] && !['ciente_emergencia'].includes(field.key)) {
         pending.push((group === 'responsavel' ? 'Responsável: ' : '') + field.label);
       }
     }
   }
   if (row.dados?.medica?.medicamentos?.length) pending.push('Lista e detalhes dos medicamentos');
   if (row.tipo === 'jovem') pending.push('Segundo responsável, quando houver');
   if (row.tipo === 'adulto') pending.push('Documentos, se exigidos pelo PAXTU');
   return {format:'gearpc-associado-v1', expires:Date.now() + 300000, tipo:row.tipo, fields, pending};
 }

 async function fillPaxtuRegistration(allowedIds) {
   const byId = id => document.getElementById(id);
   const tabs = ['general_info_tab','responsible_tab','medical_record_tab'];
   if (location.origin !== 'https://paxtu100.escoteiros.org.br' || location.pathname.replace(/\/$/, '') !== '/associado/novo' || !byId('associate-name')) {
     alert('Abra Novo Associado → Registro Definitivo no PAXTU100 e clique novamente no favorito.');
     return;
   }
   let payload;
   let clipboard;
   try {
     clipboard = await navigator.clipboard.readText();
     payload = JSON.parse(clipboard);
   } catch {
     alert('Copie a ficha pelo Conecta. Se o navegador pedir permissão para ler a área de transferência, permita e tente novamente.');
     return;
   }
   const allowed = new Set(allowedIds);
   if (payload?.format !== 'gearpc-associado-v1' || !(payload.expires > Date.now()) ||
       !['jovem','adulto'].includes(payload.tipo) || !Array.isArray(payload.fields) ||
       !Array.isArray(payload.pending) || payload.fields.some(field => !allowed.has(field?.id) ||
       !tabs.includes(field.tab) || !['string','number','boolean'].includes(typeof field.value))) {
     alert('Copie novamente os dados do cadastro no Conecta. A cópia expira após cinco minutos.');
     return;
   }
   const person = payload.fields.find(field => field.id === 'associate-name')?.value;
   if (!person || byId('associate-name').value.trim()) {
     alert('Abra uma ficha nova e em branco antes de transferir.');
     return;
   }
   if (!confirm('Preencher a ficha de ' + person + '? Confira os campos antes de salvar no PAXTU.')) return;

   const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
     .replace(/\(a\)/gi, '').replace(/[^a-zA-Z0-9+-]/g, '').toLowerCase();
   const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
   function findOption(element, value) {
     const normalized = normalize(value);
     return [...element.options].find(option => option.value && !option.disabled &&
       (normalize(option.textContent) === normalized || normalize(option.value) === normalized ||
        (element.id.endsWith('address-city') && normalize(option.textContent.replace(/\s*[-–/]\s*[A-Z]{2}\s*$/, '')) === normalized) ||
       (normalized.length === 2 && normalize(option.textContent.split(' - ')[0]) === normalized)));
   }
   async function fillPostalCode(element, value) {
     const digits = String(value).replace(/\D/g, '');
     if (digits.length !== 8) return false;
     const masked = digits.slice(0, 5) + '-' + digits.slice(5);
     const target = element.maxLength === 8 ? digits : masked;
     element.value = target;
     element.dispatchEvent(new Event('input', {bubbles:true}));
     element.dispatchEvent(new KeyboardEvent('keyup', {bubbles:true, key:digits.at(-1)}));
     element.dispatchEvent(new Event('change', {bubbles:true}));
     element.dispatchEvent(new FocusEvent('blur'));
     element.dispatchEvent(new FocusEvent('focusout', {bubbles:true}));
     return element.value.replace(/\D/g, '') === digits;
   }

   const pending = [...payload.pending];
   let filled = 0;
   for (const tab of tabs) {
     const fields = payload.fields.filter(field => field.tab === tab);
     if (!fields.length) continue;
     const tabButton = byId(tab);
     if (tabButton && !tabButton.disabled && tabButton.getClientRects().length) tabButton.click();
     for (const {id, value, label} of fields) {
       let element = byId(id);
       const cityOfResidence = id.endsWith('address-city');
       const attempts = cityOfResidence ? 36 : 8;
       for (let attempt = 0; attempt < attempts && (!element || element.disabled ||
           (element.tagName === 'SELECT' && !findOption(element, value))); attempt++) {
         await wait(125);
         element = byId(id);
       }
       if (!element || element.disabled || element.readOnly ||
           !element.matches('input:not([type=hidden],[type=file],[type=submit],[type=button]), select, textarea')) {
         pending.push(label);
         continue;
       }
       if (element.type === 'radio' || element.type === 'checkbox') {
         if (!element.checked) element.click();
         if (element.checked) filled++; else pending.push(label);
         continue;
       }
       if (id.endsWith('-cep')) {
         if (await fillPostalCode(element, value)) filled++; else pending.push(label);
         continue;
       }
       const option = element.tagName === 'SELECT' ? findOption(element, value) : null;
       if (element.tagName === 'SELECT' && !option) {
         pending.push(label);
         continue;
       }
       const targetValue = option ? option.value : String(value);
       if (element.value !== targetValue) {
         element.value = targetValue;
         element.dispatchEvent(new Event('input', {bubbles:true}));
         element.dispatchEvent(new Event('change', {bubbles:true}));
       }
       const matches = option ? element.value === option.value :
         (/cpf|cep|phone/.test(id) ? element.value.replace(/\D/g,'') === String(value).replace(/\D/g,'') : element.value === String(value));
       if (matches) filled++; else pending.push(label);
     }
   }
   byId('general_info_tab')?.click();
   try {
     if (await navigator.clipboard.readText() === clipboard) await navigator.clipboard.writeText('');
   } catch {
     // Clipboard permissions may change after the user closes the confirmation.
   }
   alert(filled + ' campo(s) preenchido(s). Confira a ficha antes de salvar.' +
     (pending.length ? '\n\nConfira ou complete manualmente:\n• ' + [...new Set(pending)].join('\n• ') : ''));
 }

 function showPaxtuTransfer(row) {
   const dialog = document.createElement('dialog');
   dialog.className = 'member-dialog attendance-paxtu-dialog';
   dialog.innerHTML = '<div class="dialog-title-row sticky-dialog-header"><h2>Transferir para o PAXTU</h2><button type="button" class="dialog-close" aria-label="Fechar">×</button></div>' +
     '<div class="attendance-paxtu-content"><ol><li>Para usar a correção de CEP e cidade, substitua o favorito anterior pelo atalho abaixo (Ctrl+Shift+B no Chrome).</li>' +
     '<li>Copie os dados da ficha e abra Novo Associado no PAXTU.</li><li>Na ficha em branco, clique no favorito e confira os campos antes de salvar.</li></ol>' +
     '<p><a class="attendance-paxtu-bookmark">GEArPC → Cadastro PAXTU (CEP e cidade)</a></p>' +
     '<div class="pc-actions"><button type="button" class="primary">Copiar dados da ficha</button><a target="_blank" rel="noopener">Abrir Novo Associado</a></div>' +
     '<p role="status"></p></div>';
   const [bookmark, openLink] = dialog.querySelectorAll('a');
   const allowedIds = Object.values(paxtuPersonal).concat(Object.values(paxtuResponsible), Object.values(paxtuMedical)).flat();
   bookmark.href = 'javascript:' + encodeURIComponent('void (' + fillPaxtuRegistration.toString() + ')(' + JSON.stringify(allowedIds) + ')');
   bookmark.addEventListener('click', event => event.preventDefault());
   openLink.href = paxtuUrl;
   const [close, copy] = dialog.querySelectorAll('button');
   close.onclick = () => dialog.close();
   dialog.addEventListener('close', () => dialog.remove(), {once:true});
   copy.onclick = async () => {
     const status = dialog.querySelector('[role=status]');
     try {
       await navigator.clipboard.writeText(JSON.stringify(paxtuPayload(row)));
       status.textContent = 'Ficha copiada por até cinco minutos. Abra o PAXTU e clique no favorito.';
     } catch {
       status.textContent = 'O navegador bloqueou a cópia. Permita o acesso à área de transferência e tente novamente.';
     }
   };
   document.body.append(dialog);
   dialog.showModal();
 }

 async function rpc(name,args){const {data,error}=await rt.client.rpc(name,args);if(error)throw error;return data;}
 function panel(){if($('pcAdminPanel'))return;const p=document.createElement('section');p.id='pcAdminPanel';p.className='pc-panel';p.hidden=true;p.innerHTML='<div class="pc-shell"><header class="pc-head"><h1>Novos cadastros de jovens e adultos</h1><p>Gere o link para preenchimento, confira os dados e acompanhe o registro UEB antes de liberar o acesso ao grupo.</p><div class="pc-actions"><button type="button" id="pcAdminClose">Voltar ao início</button></div></header><div class="pc-card"><details><summary><strong>Gerar link individual para novo cadastro</strong></summary><form id="pcNew"><div class="pc-grid" style="margin-top:18px"><label class="pc-field">Tipo de cadastro *<select name="tipo" required><option value="jovem">Jovem</option><option value="adulto">Adulto voluntário</option></select></label><label class="pc-field"><span id="pcNewNameLabel">Nome do responsável *</span><input name="nome" required minlength="3"></label><label class="pc-field"><span id="pcNewEmailLabel">E-mail do responsável *</span><input name="email" type="email" required></label><label class="pc-field"><span id="pcNewSectionLabel">Seção pretendida *</span><select name="secao" required id="pcNewSection"></select></label></div><div class="pc-actions"><button type="submit" class="primary">Gerar link para encaminhar</button></div><p class="pc-small">O link pode ser encaminhado por WhatsApp ou e-mail. Gerar o link não envia mensagem e não consome a cota de convites por e-mail.</p></form></details><div id="pcGenerated" hidden></div></div><p id="pcAdminStatus" class="pc-status" role="status"></p><div class="pc-actions"><button type="button" id="pcAdminRefresh">Atualizar lista</button></div><div id="pcAdminList"></div><div id="pcAdminDetail" hidden></div></div>';document.body.appendChild(p);$('pcAdminClose').onclick=()=>p.hidden=true;$('pcAdminRefresh').onclick=load;$('pcNew').onsubmit=create;$('pcNew').elements.tipo.onchange=updateInviteFields;$('pcAdminList').onclick=e=>{const b=e.target.closest('[data-open-prereg]');if(b)void open(b.dataset.openPrereg);};}
 const adultAreas=new Map([['comissao_fiscal','Comissão Fiscal']]);
 function updateInviteFields(){
   const form=$('pcNew'),adult=form.elements.tipo.value==='adulto';
   const field=form.elements.secao,previous=field.value;
   $('pcNewNameLabel').textContent=adult?'Nome do adulto *':'Nome do responsável *';
   $('pcNewEmailLabel').textContent=adult?'E-mail do adulto *':'E-mail do responsável *';
   $('pcNewSectionLabel').textContent=adult?'Função (opcional)':'Seção pretendida *';
   field.required=!adult;
   const sectionsOptions=adult?[]:sections.map(s=>new Option(s.nome,String(s.id)));
   const areasOptions=adult?[...adultAreas].map(([key,name])=>new Option(name,key)):[];
   field.replaceChildren(new Option(adult?'Sem vínculo definido':'Selecione',''),...sectionsOptions,...areasOptions);
   if([...field.options].some(option=>option.value===previous))field.value=previous;
 }
 function showLink(token,email,adult=false){const link=new URL('cadastro.html',location.href);link.hash=new URLSearchParams({convite:token}).toString();const box=$('pcGenerated');box.hidden=false;box.innerHTML='<h3>Link individual pronto para encaminhar</h3><p>Copie e envie somente à pessoa destinatária. O link não é exibido novamente após fechar esta tela; se necessário, use “Gerar novo link”.</p><textarea id="pcInviteLink" class="pc-link" readonly></textarea><div class="pc-actions"><button id="pcCopyInvite" type="button">Copiar link para WhatsApp</button><a id="pcEmailInvite" class="pc-btn">Abrir e-mail com o link</a></div>';$('pcInviteLink').value=link.href;$('pcCopyInvite').onclick=async()=>{try{await navigator.clipboard.writeText(link.href);info('Link copiado. Encaminhe pelo WhatsApp à pessoa destinatária.');}catch(_){$('pcInviteLink').select();info('Selecione e copie o link acima.');}};$('pcEmailInvite').href='mailto:'+encodeURIComponent(email)+'?subject='+encodeURIComponent(adult?'Cadastro de adulto — GEArPC Conecta':'Cadastro de novo jovem — GEArPC Conecta')+'&body='+encodeURIComponent((adult?'Olá! Preencha seu cadastro e sua ficha médica por este link individual:':'Olá! Preencha o cadastro do jovem e a ficha médica por este link individual:')+ '\n\n'+link.href+'\n\nNo primeiro acesso, crie uma senha. Ao concluir, toque em Enviar para conferência. O acesso ao grupo será liberado após a confirmação do registro UEB pela administração.');box.scrollIntoView({behavior:'smooth',block:'nearest'});}
 async function create(e){e.preventDefault();if(busy)return;busy=true;const f=e.target,b=f.querySelector('button');b.disabled=true;info('Criando acesso ao formulário...');try{const adult=f.elements.tipo.value==='adulto';const selected=f.elements.secao.value;const area=adult?adultAreas.get(selected)||null:null;const args={p_nome:f.elements.nome.value.trim(),p_email:f.elements.email.value.trim(),p_secao:!adult&&selected?Number(selected):null};if(adult)args.p_area=area;const r=await rpc(adult?'criar_pre_cadastro_adulto_v146':'criar_pre_cadastro_v141',args);showLink(r.token,f.elements.email.value.trim(),adult);f.reset();updateInviteFields();await load();info('Pré-cadastro criado. O link permite acesso apenas ao formulário e ao andamento.');}catch(e){info(e.message,true);}finally{busy=false;b.disabled=false;}}
 async function load(){if(!rt||rt.state.profile?.tipo!=='administrador')return;info('Consultando cadastros...');try{const [a,b]=await Promise.all([rt.client.from('pre_cadastros_v141').select('id,tipo,nome_responsavel,email,secao_id,area_adulta,status,atualizado_em,enviado_em,responsavel_id').order('criado_em',{ascending:false}).limit(200),rt.client.from('secoes').select('id,nome').eq('ativo',true).order('id')]);if(a.error)throw a.error;if(b.error)throw b.error;rows=a.data||[];sections=b.data||[];updateInviteFields();$('pcAdminList').innerHTML=rows.map(r=>'<article class="pc-card"><h3>'+ui.esc(r.nome_responsavel)+'</h3><p>'+ui.esc(r.email)+' · '+(r.tipo==='adulto'?'Adulto voluntário':'Jovem')+' · '+ui.esc(r.area_adulta||sections.find(s=>s.id===r.secao_id)?.nome||'Sem seção ou área definida')+'</p><span class="pc-badge">'+ui.esc(ui.labels[r.status])+'</span><div class="pc-actions"><button type="button" data-open-prereg="'+r.id+'">Abrir cadastro</button></div></article>').join('')||'<div class="pc-card">Nenhum pré-cadastro. Gere o primeiro link acima.</div>';const count=rows.filter(r=>r.status==='enviado').length;const badge=$('pcAdminCount');if(badge)badge.textContent=count?' ('+count+' aguardando)':'';info(rows.length+' cadastro(s); '+count+' aguardando conferência.');}catch(e){info('Não foi possível carregar: '+e.message,true);}}
 async function open(id){try{const {data,error}=await rt.client.from('pre_cadastros_v141').select('*').eq('id',id).single();if(error)throw error;current=data;const adult=data.tipo==='adulto';current.secao=data.area_adulta||sections.find(s=>s.id===data.secao_id)?.nome||'';const d=$('pcAdminDetail');d.hidden=false;const transitions={enviado:['conferido','Marcar como conferido'],conferido:['paxtu','Marcar transferência ao Paxtu'],paxtu:['boleto','Marcar boleto emitido'],boleto:['aguardando_ueb','Pagamento informado — aguardar UEB']};const next=transitions[data.status];d.innerHTML='<article class="pc-card"><h2>Conferência — '+ui.esc(data.dados?.jovem?.nome||data.nome_responsavel)+'</h2><p>Situação: <strong>'+ui.esc(ui.labels[data.status])+'</strong></p><div class="pc-actions">'+(['enviado','conferido'].includes(data.status)&&data.dados?.jovem?.nome?'<button type="button" class="primary" id="pcTransferPaxtu">Transferir para o PAXTU</button>':'')+'<button type="button" id="pcDownload">Baixar ficha para transferência</button><button type="button" id="pcViewForm">Ver todos os campos</button>'+(!['liberado','cancelado'].includes(data.status)?'<button type="button" id="pcRenew">Gerar novo link</button>':'')+'</div><div id="pcAdminForm" hidden></div><pre class="pc-preview" id="pcText"></pre>'+(!['liberado','cancelado'].includes(data.status)?'<label class="pc-field">Orientação para correção<textarea id="pcCorrection" maxlength="2000"></textarea></label><div class="pc-actions">'+(['enviado','conferido'].includes(data.status)?'<button type="button" data-action="ajustes">Devolver para correção</button>':'')+(next?'<button type="button" class="primary" data-action="'+next[0]+'">'+next[1]+'</button>':'')+(data.status==='paxtu'?'<button type="button" data-action="aguardando_ueb">Pagamento informado — aguardar UEB</button>':'')+'<button type="button" class="pc-danger" data-action="cancelar">Cancelar pré-cadastro</button></div>':'')+(data.status==='aguardando_ueb'?'<div class="pc-note">Informe os dados somente após conferir o registro confirmado pela UEB. O cadastro preenchido ou o comprovante de pagamento, isoladamente, não liberam o acesso.</div><div class="pc-grid"><label class="pc-field">Número do registro UEB<input id="pcUEB" inputmode="numeric" maxlength="15"></label><label class="pc-field">Validade do registro<input id="pcValidity" type="date"></label></div><label class="pc-field check" style="margin-top:16px"><input type="checkbox" id="pcVerifiedUEB"><span>Conferi o registro vigente na UEB e autorizo a inclusão no grupo.</span></label><div class="pc-actions"><button type="button" class="primary" data-action="liberar">Confirmar registro e liberar</button></div>':'')+(data.status==='liberado'?(adult?'<p>Adulto incluído na lista de chefia. A conta de acesso ao app é criada separadamente pela administração.</p>':'<p>Jovem incluído com um responsável principal. Se ele ainda não tem conta, envie o convite de acesso abaixo; esse e-mail respeita o limite do serviço.</p><div class="pc-actions"><button id="pcFinalInvite" type="button">Enviar convite de acesso ao grupo</button></div>'):'')+'<p id="pcDetailStatus" class="pc-status" role="status"></p></article>';
 if($('pcTransferPaxtu'))$('pcTransferPaxtu').onclick=()=>showPaxtuTransfer(data);
 $('pcText').textContent=ui.printable(current);$('pcViewForm').onclick=()=>{const f=$('pcAdminForm');f.hidden=!f.hidden;if(!f.hidden)ui.mount(f,current.dados,true,adult);};$('pcDownload').onclick=()=>{const blob=new Blob([ui.printable(current)],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Ficha_pre_cadastro_'+current.id.slice(0,8)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);};if($('pcRenew'))$('pcRenew').onclick=async()=>{if(!confirm('Gerar novo link? O link, a sessão e a senha anteriores serão invalidados. Os dados já salvos serão mantidos.'))return;try{const token=await rpc('renovar_link_pre_cadastro_v141',{p_id:current.id});showLink(token,current.email,adult);}catch(e){info(e.message,true);}};d.onclick=e=>{const b=e.target.closest('[data-action]');if(b)void action(b.dataset.action);};if($('pcFinalInvite'))$('pcFinalInvite').onclick=invite;d.scrollIntoView({behavior:'smooth',block:'start'});
 }catch(e){info(e.message,true);}}
 async function invite(){if(busy||!current?.responsavel_id)return;busy=true;const b=$('pcFinalInvite');b.disabled=true;const msg=$('pcDetailStatus');try{const p=await rt.client.from('perfis_usuarios').select('user_id,ativo').eq('responsavel_id',current.responsavel_id).eq('ativo',true);if(p.error)throw p.error;if(p.data?.length){msg.textContent='Este responsável já tem acesso. O novo jovem ficará disponível nessa conta.';return;}const {data,error}=await rt.client.functions.invoke('admin-invite-responsavel',{body:{id:current.responsavel_id}});if(error||!data?.ok)throw Error(data?.error||'O serviço não confirmou o envio. Confira o limite de e-mails e a área de Acessos antes de tentar novamente.');msg.textContent='Convite de acesso enviado. O adulto poderá criar a senha do acesso normal ao grupo.';}catch(e){msg.textContent=e.message;}finally{busy=false;b.disabled=false;}}
 async function action(op){if(busy||!current)return;if(op==='liberar'&&!$('pcVerifiedUEB')?.checked){$('pcDetailStatus').textContent='Confirme a conferência do registro vigente na UEB.';return;}if(op==='cancelar'&&!confirm('Cancelar este pré-cadastro e bloquear o link? Os dados serão preservados para a administração.'))return;busy=true;const id=current.id;$('pcDetailStatus').textContent='Salvando etapa...';try{await rpc('admin_pre_cadastro_v141',{p_id:id,p_acao:op,p_versao:current.atualizado_em,p_motivo:$('pcCorrection')?.value.trim()||null,p_registro:$('pcUEB')?.value.trim()||null,p_validade:$('pcValidity')?.value||null});await load();await open(id);if(op==='liberar')$('pcDetailStatus').textContent=current.tipo==='adulto'?'Registro confirmado e adulto incluído na chefia.':'Registro confirmado e jovem incluído. Envie o convite de acesso, se ele ainda não possui conta.';}catch(e){$('pcDetailStatus').textContent='Não foi possível concluir: '+e.message;}finally{busy=false;}}
 function prepare(){rt=window.GEARPC_RUNTIME;if(!rt?.client||rt.state.profile?.tipo!=='administrador')return;panel();if($('preCadastroButtonV141'))return;const modules=document.querySelector('#dashboardView .launch-modules');if(!modules)return;const b=document.createElement('button');b.id='preCadastroButtonV141';b.className='launch-module';b.type='button';b.innerHTML='<span class="launch-module-icon">📝</span><span class="launch-module-copy"><strong>Novos cadastros<span id="pcAdminCount"></span></strong><small>Gerar links e conferir jovens e adultos.</small></span><span class="launch-module-arrow">›</span>';b.onclick=()=>{$('pcAdminPanel').hidden=false;void load();};modules.appendChild(b);void load();}
 window.GEARPC_DASHBOARD_PREPARE_TASKS=window.GEARPC_DASHBOARD_PREPARE_TASKS||[];window.GEARPC_DASHBOARD_PREPARE_TASKS.push(prepare);window.addEventListener('gearpc:profile-ready',prepare);prepare();
})();
