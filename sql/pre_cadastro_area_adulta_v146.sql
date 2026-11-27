alter table public.pre_cadastros_v141
  add column area_adulta text,
  add constraint pre_cadastro_area_adulta check (
    area_adulta is null or (tipo = 'adulto' and secao_id is null and area_adulta in ('Comissão Fiscal', 'Diretoria'))
  );

create function public.criar_pre_cadastro_adulto_v146(p_nome text, p_email text, p_secao bigint, p_area text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare convite jsonb;
begin
  if auth.uid() is null or not private.sou_admin() then
    raise exception 'Acesso reservado à administração' using errcode='42501';
  end if;
  if p_area is not null and (p_secao is not null or p_area not in ('Comissão Fiscal','Diretoria')) then
    raise exception 'Selecione uma área válida ou uma seção ativa';
  end if;
  convite:=public.criar_pre_cadastro_adulto_v145(p_nome,p_email,p_secao);
  if p_area is not null then
    update public.pre_cadastros_v141 set area_adulta=p_area where id=(convite->>'id')::uuid;
  end if;
  return convite;
end;
$$;
revoke all on function public.criar_pre_cadastro_adulto_v146(text,text,bigint,text) from public,anon;
grant execute on function public.criar_pre_cadastro_adulto_v146(text,text,bigint,text) to authenticated;

CREATE OR REPLACE FUNCTION public.ler_pre_cadastro_v141(p_sessao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid:=private.pre_cadastro_da_sessao_v141(p_sessao);
begin
 return(select jsonb_build_object('id',c.id,'nome_responsavel',c.nome_responsavel,'email',c.email,'tipo',c.tipo,'secao',coalesce(c.area_adulta,s.nome),'status',c.status,'dados',c.dados,'orientacao',c.orientacao,'atualizado_em',c.atualizado_em) from public.pre_cadastros_v141 c left join public.secoes s on s.id=c.secao_id where c.id=v_id);
end $function$;

CREATE OR REPLACE FUNCTION public.admin_pre_cadastro_v141(p_id uuid, p_acao text, p_versao timestamp with time zone, p_motivo text DEFAULT NULL::text, p_registro text DEFAULT NULL::text, p_validade date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c public.pre_cadastros_v141%rowtype;v_ramo bigint;v_resp bigint;v_jovem bigint;v_chefe bigint;j jsonb;r jsonb;m jsonb;v_med jsonb;v_pair record;v_summary text;v_existing public.responsaveis%rowtype;
begin
 if auth.uid() is null or not private.sou_admin() then raise exception 'Acesso reservado à administração' using errcode='42501';end if;
 select * into c from public.pre_cadastros_v141 where id=p_id for update;
 if not found then raise exception 'Pré-cadastro não encontrado';end if;
 if c.atualizado_em is distinct from p_versao then raise exception 'O cadastro foi atualizado. Reabra antes de continuar';end if;
 if c.status in('cancelado','liberado') then raise exception 'Este cadastro já foi concluído ou cancelado';end if;
 if p_acao='novo_link' then raise exception 'Para substituir um link, cancele este cadastro e gere outro';end if;
 if p_acao='cancelar' then update public.pre_cadastros_v141 set status='cancelado',atualizado_em=clock_timestamp() where id=p_id;
 elsif p_acao='ajustes' then
   if c.status not in('enviado','conferido') or length(btrim(coalesce(p_motivo,'')))<3 then raise exception 'Informe a correção após receber o cadastro';end if;
   update public.pre_cadastros_v141 set status='ajustes',orientacao=btrim(p_motivo),atualizado_em=clock_timestamp() where id=p_id;
 elsif p_acao in('conferido','paxtu','boleto','aguardando_ueb') then
   if not ((p_acao='conferido' and c.status='enviado') or(p_acao='paxtu' and c.status='conferido') or(p_acao='boleto' and c.status='paxtu') or(p_acao='aguardando_ueb' and c.status in('paxtu','boleto'))) then raise exception 'Conclua a etapa anterior primeiro';end if;
   update public.pre_cadastros_v141 set status=p_acao,atualizado_em=clock_timestamp() where id=p_id;
 elsif p_acao='liberar' then
   if c.status<>'aguardando_ueb' or btrim(coalesce(p_registro,'')) !~ '^[0-9]{4,12}([-/][0-9])?$' or p_validade is null or p_validade<current_date then raise exception 'Confirme o registro UEB e informe número e validade vigentes';end if;
   j:=c.dados->'jovem';r:=c.dados->'responsavel';m:=c.dados->'medica';
   if c.tipo='adulto' then
     perform private.validar_pre_cadastro_adulto_v145(c.dados,c.email);
     perform pg_advisory_xact_lock(hashtextextended('gearpc-chefe-registro:'||btrim(p_registro),0));
     if exists(select 1 from public.chefes where not eh_teste and (registro_paxtu=btrim(p_registro) or (lower(btrim(nome_completo))=lower(btrim(j->>'nome')) and data_nascimento=(j->>'nascimento')::date))) then
       raise exception 'Já existe um adulto com esse registro ou com o mesmo nome e data de nascimento. Confira na lista de chefia';
     end if;
     if c.secao_id is not null and not exists(select 1 from public.secoes where id=c.secao_id and ativo) then
       raise exception 'A seção selecionada não está ativa';
     end if;
     insert into public.chefes(nome_completo,data_nascimento,registro_paxtu,validade_registro,telefone,ativo)
     values(btrim(j->>'nome'),(j->>'nascimento')::date,btrim(p_registro),p_validade,j->>'celular',true)
     returning id into v_chefe;
     if c.area_adulta is not null then
       insert into public.chefe_funcoes(chefe_id,funcao) values(v_chefe,c.area_adulta);
     end if;
     if c.secao_id is not null then
       insert into public.chefe_secoes(chefe_id,secao_id) values(v_chefe,c.secao_id);
     end if;
   else
   perform private.validar_pre_cadastro_v141(c.dados);
   if exists(select 1 from public.jovens where registro_paxtu=btrim(p_registro) or dados_cadastrais->>'cpf'=j->>'cpf' or (lower(btrim(nome_completo))=lower(btrim(j->>'nome')) and data_nascimento=(j->>'nascimento')::date and not eh_teste)) then raise exception 'Já existe um jovem com esses dados ou registro. Confira antes de duplicar';end if;
   if (select count(*) from public.responsaveis where lower(btrim(email))=lower(c.email) and not eh_teste)>1 then raise exception 'Há responsáveis duplicados com esse e-mail. Corrija antes de liberar';end if;
   select * into v_existing from public.responsaveis where lower(btrim(email))=lower(c.email) and not eh_teste;
   if found then
     if lower(btrim(v_existing.nome_completo))<>lower(btrim(r->>'nome')) then raise exception 'O e-mail já pertence a outro cadastro. Confira a identidade antes de vincular';end if;
     if coalesce(v_existing.dados_cadastrais->>'cpf','')<>'' and regexp_replace(v_existing.dados_cadastrais->>'cpf','[^0-9]','','g')<>regexp_replace(r->>'cpf','[^0-9]','','g') then raise exception 'CPF diverge do responsável existente';end if;
     v_resp:=v_existing.id;
     update public.responsaveis set dados_cadastrais=r where id=v_resp;
   else
     if exists(select 1 from auth.users where lower(email)=lower(c.email)) then raise exception 'Este e-mail já possui outra conta no Conecta. A administração precisa conferir o vínculo';end if;
     insert into public.responsaveis(nome_completo,email,telefone,dados_cadastrais) values(btrim(r->>'nome'),lower(c.email),r->>'celular',r) returning id into v_resp;
   end if;
   select ramo_id into v_ramo from public.secoes where id=c.secao_id and ativo;
   if v_ramo is null then raise exception 'A seção selecionada não está ativa';end if;
   insert into public.jovens(nome_completo,data_nascimento,secao_id,ramo_id,registro_paxtu,validade_registro,ativo,dados_cadastrais)
   values(btrim(j->>'nome'),(j->>'nascimento')::date,c.secao_id,v_ramo,btrim(p_registro),p_validade,true,j) returning id into v_jovem;
   insert into public.jovem_responsaveis(jovem_id,responsavel_id,parentesco,responsavel_principal) values(v_jovem,v_resp,r->>'parentesco',true);
   end if;
   v_med:=jsonb_build_object('altura',m->>'altura','peso',m->>'peso','tipo_sanguineo',m->>'sangue','fator_rh',m->>'rh','restricao_alimentar_marcado',m->>'restricao_alimentar'='Sim','restricao_alimentar',m->>'restricao_descricao','sonambulo_marcado',m->>'sonambulo'='Sim','sabe_nadar',case m->>'sabe_nadar' when 'Sim' then 'sim' when 'Não' then 'nao' else '' end,'medicamentos',coalesce(m->'medicamentos','[]'),'pre_cadastro_original',m);
   for v_pair in select * from jsonb_each_text($mapping${"equip_oculos": "equipamento_oculos", "equip_lentes": "equipamento_lentes_contato", "equip_aparelho_dentario": "equipamento_aparelho_dentario", "equip_sonda": "equipamento_sonda", "equip_marca_passos": "equipamento_marcapasso", "equip_aparelho_auditivo": "equipamento_aparelho_audicao", "equip_bomba_insulina": "equipamento_bomba_insulina", "equip_outro_equipamento": "equipamento_outros", "alergia_acaro": "alergia_acaros", "alergia_alimentos": "alergia_alimentos", "alergia_fungos": "alergia_fungos", "alergia_insetos": "alergia_picada_inseto", "alergia_plantas": "alergia_plantas", "alergia_medicamentos": "alergia_medicamentos", "alergia_outros": "alergia_outro", "condicao_fisica": "deficiencia_fisica", "condicao_visual": "deficiencia_visual", "condicao_auditiva": "deficiencia_auditiva", "condicao_intelectual": "deficiencia_intelectual", "condicao_autismo": "deficiencia_autismo", "comportamento_instrucoes": "comp_instrucao_verbal", "comportamento_alimentares": "comp_alimentares", "comportamento_autoagressao": "comp_autoagressao", "comportamento_sono": "comp_sono", "comportamento_agressao": "comp_agressao_outros", "comportamento_fugas": "comp_fugas", "comportamento_comunicacao": "comp_comunicacao", "comportamento_ansiedade": "comp_ansiedade_panico", "comportamento_autodestrutivo": "comp_autodestrutivo", "comportamento_agitacao": "comp_agitacao", "cronico_hipertensao": "saude_hipertensao", "cronico_diabetes": "saude_diabetes", "cronico_epilepsia": "saude_convulsoes_epilepsia", "cronico_dermatologicos": "saude_dermatologicos", "cronico_cardiacos": "saude_cardiacos", "cronico_reumatologicos": "saude_reumatologicos", "cronico_hematologicos": "saude_hematologicos", "cronico_outros": "saude_outros"}$mapping$::jsonb) loop
     v_med:=v_med||jsonb_build_object(v_pair.value||'_marcado',coalesce(m->v_pair.key,'false'::jsonb),v_pair.value,coalesce(m->>(v_pair.key||'_descricao'),case when v_pair.key like 'cronico_%' then m->>'cronico_descricao' when v_pair.key like 'equip_%' then m->>'equipamento_descricao' else '' end));
   end loop;
   v_med:=v_med||jsonb_build_object('saude_asma_bronquite_marcado',m->>'cronico_asma'='true' or m->>'cronico_bronquite'='true','saude_rinite_sinusite_marcado',m->>'cronico_sinusite'='true','mental_transtorno_marcado',m->>'transtorno'='Sim','mental_transtorno',m->>'transtorno_descricao','mental_medicacao_marcado',m->>'medicacao_transtorno'='Sim','mental_medicacao',m->>'medicacao_transtorno_descricao','mental_outro_profissional_marcado',m->>'acompanhamento_profissional'='Sim','mental_outro_profissional',m->>'acompanhamento_profissional_descricao','impedimento_fisico_marcado',m->>'impedimento_fisico'='Sim','impedimento_fisico',m->>'impedimento_descricao','sabe_nadar_marcado',m->>'sabe_nadar'='Sim','medico_preferencia',m->>'medico','emergencia_conduta',case when m->>'conduta_emergencia'='Aguardar acompanhamento do responsável' then 'aguardar_pais' else 'aceita_decisoes_medicas' end,'avisar_emergencia',case when m->>'contato_emergencia'='Outro' then 'outro' else 'pais' end,'emergencia_outro',m->>'contato_nome','telefone_emergencia',case when m->>'contato_emergencia'='Outro' then m->>'contato_telefone' else r->>'celular' end);
   select string_agg((f->>'label')||': '||(m->>(f->>'key')),E'\n') into v_summary from jsonb_array_elements(private.pre_cadastro_schema_v141()->'sections') s cross join lateral jsonb_array_elements(s->'fields') f where s->>'key'='medica' and f->>'type'<>'checkbox' and coalesce(m->>(f->>'key'),'')<>'';
   if c.tipo='adulto' then
     v_med:=v_med||jsonb_build_object(
       'emergencia_conduta',case when m->>'conduta_emergencia'='Aceitar decisões médicas' then 'aceita_decisoes_medicas' else null end,
       'avisar_emergencia','outro','emergencia_outro',m->>'contato_nome','telefone_emergencia',m->>'contato_telefone');
     insert into public.fichas_medicas_chefes(chefe_id,tipo_sanguineo,restricoes_alimentares,condicoes_relevantes,plano_saude,numero_carteirinha,contato_emergencia_nome,contato_emergencia_telefone,observacoes,dados_completos)
     values(v_chefe,concat(nullif(m->>'sangue','Não sei'),nullif(m->>'rh','Não sei')),m->>'restricao_descricao',v_summary,m->>'convenio',m->>'carteirinha',m->>'contato_nome',m->>'contato_telefone',m->>'observacoes',v_med);
   else
   insert into public.fichas_medicas(jovem_id,tipo_sanguineo,alergias,medicamentos_uso_continuo,restricoes_alimentares,condicoes_relevantes,plano_saude,numero_carteirinha,contato_emergencia_nome,contato_emergencia_telefone,observacoes,dados_completos,responsavel_confirmou,confirmado_em)
   values(v_jovem,concat(nullif(m->>'sangue','Não sei'),nullif(m->>'rh','Não sei')),null,null,m->>'restricao_descricao',v_summary,m->>'convenio',m->>'carteirinha',case when m->>'contato_emergencia'='Responsável principal' then r->>'nome' else m->>'contato_nome' end,case when m->>'contato_emergencia'='Responsável principal' then r->>'celular' else m->>'contato_telefone' end,m->>'observacoes',v_med,true,c.enviado_em);
   end if;
   update public.pre_cadastros_v141 set status='liberado',jovem_id=v_jovem,responsavel_id=v_resp,chefe_id=v_chefe,registro_ueb=btrim(p_registro),validade_registro=p_validade,atualizado_em=clock_timestamp() where id=p_id;
 else raise exception 'Ação inválida';end if;
 return(select jsonb_build_object('id',id,'status',status,'responsavel_id',responsavel_id,'jovem_id',jovem_id,'chefe_id',chefe_id) from public.pre_cadastros_v141 where id=p_id);
end $function$;
