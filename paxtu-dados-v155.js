(() => {
 const titles={pessoal:'Dados pessoais',responsavel:'Responsável',conquistas:'Conquistas',progressoes:'Progressões registradas',cursos:'Cursos',condecoracoes:'Condecorações'};
 window.GEARPC_PAXTU_DATA_V155=(host,registro)=>{
   const rt=window.GEARPC_RUNTIME;
   if(!host||!registro||rt?.state?.profile?.tipo!=='administrador')return;
   const details=document.createElement('details');details.className='detail-card';
   const summary=document.createElement('summary');summary.textContent='Dados do PAXTU';summary.style.cssText='cursor:pointer;font-weight:800;color:#0a376c;padding:8px 0';
   const body=document.createElement('div');body.setAttribute('aria-live','polite');
   details.append(summary,body);host.appendChild(details);
   let loaded=false,busy=false;
   details.addEventListener('toggle',async()=>{
     if(!details.open||loaded||busy)return;
     busy=true;body.textContent='Consultando dados...';
     try{
       const {data,error}=await rt.client.from('associados_dados_paxtu_v155').select('dados,importado_em').eq('registro',String(registro).split('-')[0]).maybeSingle();
       if(error)throw error;
       if(!host.contains(details))return;
       body.replaceChildren();
       if(!data){body.textContent='Nenhum relatório do PAXTU disponível para este cadastro.';loaded=true;return;}
       const note=document.createElement('p');note.className='medical-note';note.textContent='Informações do relatório fornecido pela administração. Consulta restrita aos administradores.';body.appendChild(note);
       for(const [key,title]of Object.entries(titles)){
         const entries=Object.entries(data.dados?.[key]||{}).filter(([,v])=>v&&v!=='Não se aplica'&&v!=='/');
         if(!entries.length)continue;
         const section=document.createElement('section'),heading=document.createElement('h4'),grid=document.createElement('div');
         heading.textContent=title;grid.className='detail-grid';section.append(heading,grid);
         for(const [label,value]of entries){const cell=document.createElement('div'),name=document.createElement('span'),text=document.createElement('strong');cell.className='detail-value wide';name.textContent=label;text.textContent=String(value);text.style.overflowWrap='anywhere';cell.append(name,text);grid.appendChild(cell);}
         body.appendChild(section);
       }
       loaded=true;
     }catch(_){if(host.contains(details))body.textContent='Não foi possível consultar. Feche e abra esta seção para tentar novamente.';}
     finally{busy=false;}
   });
 };
})();