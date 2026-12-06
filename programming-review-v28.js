(() => {
  const runtime = window.GEARPC_RUNTIME;
  if (!runtime?.client || !runtime?.state) return;

  const { client, state } = runtime;
  const $ = (id) => document.getElementById(id);
  const REMINDER_TYPE = 'lembrete_programacao';
  const FEEDBACK_TYPE = 'retorno_programacao';
  const REVIEW_STATES = {
    autorizada: { label: 'Programação revisada — tudo certo', cls: 'ok' },
    nao_autorizada: { label: 'Programação revisada — sugestões de ajuste', cls: 'no' },
    cancelada_sem_programacao: { label: 'Atividade cancelada por falta de programação', cls: 'cancel' },
    sem_atividade: { label: 'Sem atividade neste sábado', cls: 'noactivity' }
  };

  let refreshTimer = null;
  let authTimer = null;

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function isAdmin() {
    return state.profile?.tipo === 'administrador';
  }

  function isChief() {
    return state.profile?.tipo === 'chefia';
  }

  async function ownChiefSectionIds() {
    if (!isChief() || !state.profile?.chefe_id) return [];
    const { data, error } = await client.from('chefe_secoes')
      .select('secao_id')
      .eq('chefe_id', Number(state.profile.chefe_id));
    if (error) throw error;
    return [...new Set((data || []).map((row) => Number(row.secao_id)).filter(Boolean))];
  }

  async function setNoActivity(sectionId, date, enabled) {
    if (!state.user?.id || (!isAdmin() && !isChief())) return;
    const question = enabled
      ? 'Confirmar que esta seção não terá atividade neste sábado? O sistema deixará de cobrar a programação desta data.'
      : 'Desfazer o registro de sem atividade? A programação desta data voltará a ser considerada pendente.';
    if (!window.confirm(question)) return;

    const { error } = await client.rpc('registrar_sem_atividade_programacao', {
      p_secao_id: Number(sectionId),
      p_data: date,
      p_sem_atividade: Boolean(enabled)
    });

    if (error) {
      console.error(error);
      window.alert(error.message || 'Não foi possível atualizar a situação desta atividade.');
      return;
    }

    await loadReminders();
    await refreshWeeklyPanel();
    document.dispatchEvent(new CustomEvent('gearpc:no-activity-changed', {
      detail: { sectionId: Number(sectionId), date, enabled: Boolean(enabled) }
    }));
  }

  function saoPauloDateParts(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(date);
    const get = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
    return { year: get('year'), month: get('month'), day: get('day') };
  }

  function localTodayDate() {
    const p = saoPauloDateParts();
    return new Date(Date.UTC(p.year, p.month - 1, p.day, 12, 0, 0));
  }

  function formatYmd(date) {
    return date.toISOString().slice(0, 10);
  }

  function nextSaturdayYmd() {
    const base = localTodayDate();
    const dow = base.getUTCDay();
    const diff = (6 - dow + 7) % 7;
    base.setUTCDate(base.getUTCDate() + diff);
    return formatYmd(base);
  }

  function formatDate(iso) {
    if (!iso) return '';
    const [y, m, d] = String(iso).split('-');
    return y && m && d ? `${d}/${m}/${y}` : String(iso);
  }

  function injectStyles() {
    if ($('programReviewV28Styles')) return;
    const style = document.createElement('style');
    style.id = 'programReviewV28Styles';
    style.textContent = `
      .weekly-program-reminders{margin:14px 0 18px;display:grid;gap:10px}.weekly-program-reminder{background:#fff7d6;border:1px solid #e7c96a;border-radius:14px;padding:14px 16px;display:flex;gap:12px;align-items:flex-start;justify-content:space-between;box-shadow:0 4px 14px rgba(0,0,0,.05)}.weekly-program-reminder strong{display:block;color:#6d5200;margin-bottom:4px}.weekly-program-reminder p{margin:0;color:#5f532d;line-height:1.4}.weekly-program-reminder button{border:0;border-radius:10px;padding:9px 12px;background:#0a376c;color:#fff;font-weight:700;cursor:pointer;white-space:nowrap}
      .program-weekly-review{margin:16px 0 20px;background:#fff;border:1px solid #d7e0eb;border-radius:18px;padding:16px;box-shadow:0 5px 18px rgba(10,55,108,.06)}.program-weekly-review h3{margin:0 0 5px;color:#0a376c}.program-weekly-review .review-intro{margin:0 0 14px;color:#546579}.program-weekly-grid{display:grid;gap:12px}.program-review-card{border:1px solid #dfe6ee;border-radius:14px;padding:14px;background:#fbfcfe}.program-review-card-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:9px}.program-review-card-head strong{font-size:1rem}.program-review-card-head small{display:block;color:#66788b;margin-top:3px}.program-review-state{font-size:.78rem;font-weight:800;border-radius:999px;padding:5px 9px;background:#eef2f6;color:#556575}.program-review-state.ok{background:#e6f6ec;color:#176b38}.program-review-state.no{background:#ffe9e7;color:#9d2c24}.program-review-state.cancel{background:#f4ece7;color:#7a4930}.program-review-state.noactivity{background:#e8f2ff;color:#174f86}.program-review-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.program-review-actions button{border:0;border-radius:10px;padding:9px 11px;font-weight:700;cursor:pointer}.review-authorize{background:#1f7a45;color:#fff}.review-deny{background:#a5322a;color:#fff}.review-cancel{background:#6b4b38;color:#fff}.review-no-activity{background:#0a376c;color:#fff}.review-clear{background:#e9eef4;color:#31475e}.program-review-note{margin:8px 0 0;color:#77443e;font-size:.9rem}.program-deadline-note{margin:14px 0;padding:12px 14px;border-radius:12px;background:#eef5ff;border:1px solid #c8dcf7;color:#173f70;font-weight:700}.program-editor-review-status{margin:12px 0 4px;padding:12px 14px;border-radius:12px;border:1px solid #d9e1ea;background:#f7f9fb}.program-editor-review-status.ok{border-color:#b8dfc6;background:#edf8f1;color:#176b38}.program-editor-review-status.no{border-color:#f0c3bf;background:#fff0ee;color:#8f2d25}.program-editor-review-status.cancel{border-color:#d9c7bb;background:#f8f1ec;color:#724631}.program-editor-review-status.pending{color:#4f6173}
      .program-dme-feedback{margin:12px 0;border:1px solid #c9d8ea;background:#f4f8ff;border-radius:11px;padding:10px 12px}
      .program-dme-feedback summary{font-size:.9rem;font-weight:800;color:#173f70;cursor:pointer}
      .program-dme-messages{display:grid;gap:8px;margin-top:9px}
      .program-dme-item{padding:10px 12px;border-radius:9px;background:white;border:1px solid #dce5ef}
      .program-dme-item small{display:block;color:#526b80;margin-bottom:5px;font-size:.73rem}
      .program-dme-item p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;color:#273d52;font-size:.88rem;line-height:1.5}
      .program-dme-editor{display:grid;gap:7px;margin-top:10px}
      .program-dme-editor label{font-size:.85rem;font-weight:800;color:#173f70}
      .program-dme-editor textarea{box-sizing:border-box;width:100%;min-height:76px;border-radius:9px;padding:10px;border:1px solid #b9cbdc;font:inherit;color:#263d53;background:white;resize:vertical}
      .program-dme-editor button{justify-self:start;border:0;border-radius:9px;padding:9px 12px;background:#0a376c;color:white;font-weight:800;cursor:pointer}
      .program-dme-editor button:disabled{opacity:.55}
      .program-dme-status{font-size:.78rem;color:#8d3931;min-height:1em}
      .program-feedbacks{margin:14px 0 18px;display:grid;gap:10px}.program-feedback{border:1px solid #b8dfc6;background:#edf8f1;border-radius:14px;padding:14px 16px;display:flex;gap:12px;align-items:flex-start;justify-content:space-between}.program-feedback.adjust{border-color:#edcf82;background:#fff9e8}.program-feedback strong{display:block;color:#176b38;margin-bottom:4px}.program-feedback.adjust strong{color:#76570b}.program-feedback p{margin:0;color:#435a4c;line-height:1.4}.program-feedback.adjust p{color:#635522}.program-feedback button{border:0;border-radius:10px;padding:9px 12px;background:#0a376c;color:#fff;font-weight:700;cursor:pointer;white-space:nowrap}
      @media(max-width:640px){.weekly-program-reminder,.program-feedback{flex-direction:column}.weekly-program-reminder button,.program-feedback button{width:100%}.program-review-card-head{flex-direction:column}.program-review-actions button{flex:1 1 100%}}
    `;
    document.head.appendChild(style);
  }

  function dashboardReminderHost() {
    const dashboard = $('dashboardView');
    if (!dashboard) return null;
    let host = $('weeklyProgrammingReminders');
    if (!host) {
      host = document.createElement('section');
      host.id = 'weeklyProgrammingReminders';
      host.className = 'weekly-program-reminders';
      const header = dashboard.querySelector('.launch-header');
      header?.insertAdjacentElement('afterend', host);
    }
    return host;
  }

  async function loadReminders() {
    await window.GEARPC_RECESS?.ready();
    if (!state.user?.id || !isChief()) {
      const host = $('weeklyProgrammingReminders');
      if (host) host.innerHTML = '';
      return;
    }

    const { data: notices, error } = await client
      .from('notificacoes')
      .select('id,titulo,mensagem,secao_id,data_referencia,lida,criado_em')
      .eq('user_id', state.user.id)
      .eq('tipo', REMINDER_TYPE)
      .eq('lida', false)
      .order('criado_em', { ascending: false });
    if(notices)notices.splice(0,notices.length,...notices.filter(n=>!window.GEARPC_RECESS?.isDate(n.data_referencia)));
    if (error || !notices?.length) {
      const host = $('weeklyProgrammingReminders');
      if (host) host.innerHTML = '';
      return;
    }

    const currentSectionIds = new Set(await ownChiefSectionIds());
    const sectionIds = [...new Set(notices.map((n) => Number(n.secao_id)).filter(Boolean))];
    const dates = [...new Set(notices.map((n) => n.data_referencia).filter(Boolean))];
    let launched = [];
    let noActivity = [];
    let globalNoActivity = [];
    if (sectionIds.length && dates.length) {
      const [programRes, reviewRes, exceptionRes] = await Promise.all([
        client.from('programacoes')
          .select('secao_id,data_atividade')
          .in('secao_id', sectionIds)
          .in('data_atividade', dates),
        client.from('programacao_revisoes')
          .select('secao_id,data_atividade,status')
          .in('secao_id', sectionIds)
          .in('data_atividade', dates)
          .eq('status', 'sem_atividade'),
        client.from('ramo_servico_excecoes')
          .select('data,situacao')
          .in('data', dates)
          .eq('situacao', 'nenhuma_secao_sede')
      ]);
      launched = programRes.data || [];
      noActivity = reviewRes.data || [];
      globalNoActivity = exceptionRes.data || [];
    }

    const obsolete = [];
    const active = notices.filter((notice) => {
      const sectionId = Number(notice.secao_id);
      const stillLinked = currentSectionIds.has(sectionId);
      const alreadyDone = launched.some((p) => Number(p.secao_id) === sectionId && p.data_atividade === notice.data_referencia);
      const markedNoActivity = noActivity.some((r) => Number(r.secao_id) === sectionId && r.data_atividade === notice.data_referencia);
      const markedGlobalNoActivity = globalNoActivity.some((r) => r.data === notice.data_referencia && r.situacao === 'nenhuma_secao_sede');
      if (!stillLinked || alreadyDone || markedNoActivity || markedGlobalNoActivity) obsolete.push(notice.id);
      return stillLinked && !alreadyDone && !markedNoActivity && !markedGlobalNoActivity;
    });

    if (obsolete.length) {
      await client.from('notificacoes').update({ lida: true }).in('id', obsolete).eq('user_id', state.user.id);
    }

    const host = dashboardReminderHost();
    if (!host) return;
    host.innerHTML = active.map((notice) => `
      <article class="weekly-program-reminder" data-notice-id="${Number(notice.id)}">
        <div><strong>⏰ ${escapeHtml(notice.titulo || 'Programação pendente')}</strong><p>${escapeHtml(notice.mensagem || '')}</p></div>
        <button type="button" data-dismiss-notice="${Number(notice.id)}">Entendi</button>
      </article>
    `).join('');
  }

  async function dismissReminder(id) {
    if (!state.user?.id) return;
    await client.from('notificacoes').update({ lida: true }).eq('id', Number(id)).eq('user_id', state.user.id);
    document.querySelector(`[data-notice-id="${Number(id)}"]`)?.remove();
  }

  function feedbackHost() {
    const dashboard = $('dashboardView');
    if (!dashboard) return null;
    let host = $('programFeedbackNotices');
    if (!host) {
      host = document.createElement('section');
      host.id = 'programFeedbackNotices';
      host.className = 'program-feedbacks';
      const reminders = dashboardReminderHost();
      if (reminders) reminders.insertAdjacentElement('afterend', host);
      else dashboard.querySelector('.launch-header')?.insertAdjacentElement('afterend', host);
    }
    return host;
  }

  async function loadFeedbackNotices() {
    const host = feedbackHost();
    if (!host) return;
    if (!state.user?.id || !isChief()) { host.innerHTML = ''; return; }
    const { data, error } = await client.from('notificacoes')
      .select('id,titulo,mensagem,secao_id,data_referencia,lida,criado_em')
      .eq('user_id', state.user.id).in('tipo', [FEEDBACK_TYPE,'orientacao_dme']).eq('lida', false)
      .order('criado_em', { ascending: false });
    if (error || !data?.length) { host.innerHTML = ''; return; }
    host.innerHTML = data.map((notice) => {
      const adjust = String(notice.titulo || '').toLowerCase().includes('sugest');
      return `<article class="program-feedback ${adjust ? 'adjust' : ''}" data-feedback-id="${Number(notice.id)}"><div><strong>📋 ${escapeHtml(notice.titulo || 'Retorno sobre a programação')}</strong><p>${escapeHtml(notice.mensagem || '')}</p></div><button type="button" data-open-program-feedback="${Number(notice.id)}" data-section-id="${Number(notice.secao_id)}" data-date="${escapeHtml(notice.data_referencia || '')}">Ver programação</button></article>`;
    }).join('');
  }

  async function notifySectionChiefs(sectionId, date, status, observation) {
    if (!isAdmin() || !['autorizada', 'nao_autorizada'].includes(status)) return true;
    const { data: links, error: linksError } = await client.from('chefe_secoes').select('chefe_id').eq('secao_id', Number(sectionId));
    if (linksError) return false;
    const chiefIds = [...new Set((links || []).map((row) => Number(row.chefe_id)).filter(Boolean))];
    if (!chiefIds.length) return true;
    const { data: profiles, error: profilesError } = await client.from('perfis_usuarios')
      .select('user_id,chefe_id,tipo,ativo').in('chefe_id', chiefIds).eq('tipo', 'chefia').eq('ativo', true);
    if (profilesError) return false;
    if (!profiles?.length) return true;
    await client.from('notificacoes').delete().eq('tipo', FEEDBACK_TYPE).eq('secao_id', Number(sectionId)).eq('data_referencia', date).eq('lida', false);
    const adjust = status === 'nao_autorizada';
    const title = adjust ? 'Retorno sobre a programação — sugestões de ajuste' : 'Retorno sobre a programação — tudo certo';
    const message = adjust
      ? `A programação de ${formatDate(date)} foi revisada e possui sugestões para aprimorar seu alinhamento ao Método Escoteiro e ao Programa Educativo.${observation ? ` Observação: ${observation}` : ''}`
      : `A programação de ${formatDate(date)} foi revisada e está alinhada ao Método Escoteiro e ao Programa Educativo.`;
    const { error: insertError } = await client.from('notificacoes').insert(profiles.map((profile) => ({ user_id: profile.user_id, tipo: FEEDBACK_TYPE, titulo: title, mensagem: message, secao_id: Number(sectionId), data_referencia: date, lida: false })));
    return !insertError;
  }

  function renderDmeComments(rows) {
    if (!rows?.length) return '<p class="review-intro">Nenhuma orientação registrada pelo DME para esta programação.</p>';
    return '<div class="program-dme-messages">' + rows.map((row) => {
      const when = row.criado_em ? new Date(row.criado_em).toLocaleString('pt-BR',
        { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }) : '';
      return '<article class="program-dme-item"><small>DME • ' + escapeHtml(when)
        + '</small><p>' + escapeHtml(row.mensagem || '') + '</p></article>';
    }).join('') + '</div>';
  }

  function dmePanel(sectionId,date,notes,canPost) {
    const list = renderDmeComments(notes);
    const count = notes?.length || 0;
    const editor = canPost
      ? '<div class="program-dme-editor"><label for="dmeText_' + sectionId
        + '">Nova orientação ou comentário</label><textarea id="dmeText_'
        + sectionId + '" data-dme-note maxlength="2000" placeholder="Ex.: Programação aprovada. Na atividade externa, confirmar o local e o transporte com os responsáveis."></textarea>'
        + '<button type="button" data-dme-post data-section-id="' + sectionId
        + '" data-date="' + escapeHtml(date) + '">Publicar orientação</button>'
        + '<span class="program-dme-status" data-dme-status role="status"></span></div>'
      : '';
    return '<section class="program-dme-feedback"><details ' + (count && !canPost ? 'open' : '')
      + '><summary>Orientações e comentários do DME (' + count + ')</summary>'
      + list + editor + '</details></section>';
  }

  async function notifyDmeComments(sectionId,date,message) {
    const { data: links,error:linkError } = await client.from('chefe_secoes')
      .select('chefe_id').eq('secao_id',Number(sectionId));
    if (linkError) throw linkError;
    const ids=[...new Set((links||[]).map(row=>Number(row.chefe_id)).filter(Boolean))];
    if(!ids.length) return;
    const { data: profiles,error:profileError } = await client.from('perfis_usuarios')
      .select('user_id').in('chefe_id',ids).eq('tipo','chefia').eq('ativo',true);
    if(profileError) throw profileError;
    if(!profiles?.length) return;
    const payload=profiles.map(profile=>({
      user_id:profile.user_id,tipo:'orientacao_dme',
      titulo:'Nova orientação do DME',
      mensagem:'Programação de '+formatDate(date)+': '+message.slice(0,360),
      secao_id:Number(sectionId),data_referencia:date,lida:false
    }));
    const {error}=await client.from('notificacoes').insert(payload);
    if(error) throw error;
  }

  async function publishDmeComment(sectionId,date,message) {
    if(!isAdmin() || !state.user?.id) return false;
    const text=String(message||'').trim();
    if(!text || text.length>2000) {
      window.alert('Escreva uma orientação de até 2.000 caracteres.');
      return false;
    }
    const {error}=await client.from('programacao_orientacoes_dme').insert({
      secao_id:Number(sectionId),data_atividade:date,
      mensagem:text,autor_id:state.user.id
    });
    if(error) {
      console.error('Falha ao registrar orientação do DME:',error);
      window.alert('A orientação não foi salva: '+(error.message||'erro desconhecido'));
      return false;
    }
    try {await notifyDmeComments(sectionId,date,text);}
    catch(error){
      console.error('Orientação registrada, mas houve falha no aviso:',error);
      window.alert('Orientação salva. Não foi possível enviar todos os avisos; a chefia poderá consultar o texto na programação.');
    }
    document.dispatchEvent(new CustomEvent('gearpc:dme-guidance-updated',{
      detail:{sectionId:Number(sectionId),date}
    }));
    await refreshWeeklyPanel();
    await refreshEditorReviewStatus();
    return true;
  }

  runtime.publishDmeComment = publishDmeComment;

  function ensureProgrammingPanel() {
    const view = $('programmingView');
    if (!view) return null;
    let panel = $('programWeeklyReviewPanel');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'programWeeklyReviewPanel';
      const roleNote = $('programmingRoleNote');
      roleNote?.insertAdjacentElement('afterend', panel);
    }
    return panel;
  }

  async function fetchWeeklyData(date) {
    const [sectionsRes, programsRes, reviewsRes, exceptionRes, dmeRes] = await Promise.all([
      client.from('secoes').select('id,nome,ramo_id,ativo').eq('ativo', true).order('id'),
      client.from('programacoes').select('id,secao_id,data_atividade,horario_inicio,horario_termino,atualizado_em').eq('data_atividade', date),
      client.from('programacao_revisoes').select('id,secao_id,data_atividade,status,observacao,revisado_por,revisado_em,atualizado_em').eq('data_atividade', date),
      client.from('ramo_servico_excecoes').select('data,situacao').eq('data', date).maybeSingle(),
      client.from('programacao_orientacoes_dme').select('id,secao_id,data_atividade,mensagem,criado_em').eq('data_atividade',date).order('criado_em',{ascending:true})
    ]);
    const firstError = [sectionsRes, programsRes, reviewsRes, exceptionRes, dmeRes].find((r) => r.error)?.error;
    if (firstError) throw firstError;
    return {
      sections: sectionsRes.data || [],
      programs: programsRes.data || [],
      reviews: reviewsRes.data || [],
      orientacoes: dmeRes.data || [],
      noHeadquartersActivity: exceptionRes.data?.situacao === 'nenhuma_secao_sede'
    };
  }

  async function refreshWeeklyPanel() {
    const panel = ensureProgrammingPanel();
    if (!panel || !state.profile) return;
    const saturday = nextSaturdayYmd();
    await window.GEARPC_RECESS?.ready();
    if(window.GEARPC_RECESS?.isDate(saturday)){panel.className='program-weekly-review';panel.innerHTML='<h3>Grupo em recesso</h3><p>Não há cobrança de programação durante o recesso.</p>';return;}

    if (!isAdmin() && !isChief()) {
      panel.className = 'program-deadline-note';
      panel.innerHTML = 'Programações das atividades regulares de sábado devem ser lançadas até <strong>sexta-feira, às 14:00</strong>.';
      return;
    }

    panel.className = 'program-weekly-review';

    try {
      const { sections, programs, reviews, orientacoes, noHeadquartersActivity } = await fetchWeeklyData(saturday);

      if (noHeadquartersActivity) {
        panel.innerHTML = `<h3>Próximo sábado</h3>
          <div class="program-deadline-note"><strong>🏕️ Nenhuma seção na sede em ${escapeHtml(formatDate(saturday))}.</strong><br>
          Nenhuma programação será cobrada das seções para esta data.</div>`;
        return;
      }

      if (isChief()) {
        const ownIds = new Set(await ownChiefSectionIds());
        const ownSections = sections.filter((section) => ownIds.has(Number(section.id)));
        panel.innerHTML = `<h3>Próximo sábado</h3><p class="review-intro">${escapeHtml(formatDate(saturday))} • lance a programação até sexta-feira às 14:00 ou registre quando a seção não tiver atividade.</p><div class="program-weekly-grid"></div>`;
        const grid = panel.querySelector('.program-weekly-grid');

        if (!ownSections.length) {
          grid.innerHTML = '<div>Não há seção vinculada ao seu perfil.</div>';
          return;
        }

        grid.innerHTML = ownSections.map((section) => {
          const program = programs.find((p) => Number(p.secao_id) === Number(section.id));
          const review = reviews.find((r) => Number(r.secao_id) === Number(section.id));
          const noActivity = review?.status === 'sem_atividade';
          const notes = orientacoes.filter((r)=>Number(r.secao_id)===Number(section.id));
          const stateInfo = review ? REVIEW_STATES[review.status] : null;
          const stateHtml = noActivity
            ? `<span class="program-review-state noactivity">Sem atividade neste sábado</span>`
            : program && stateInfo
              ? `<span class="program-review-state ${stateInfo.cls}">${escapeHtml(stateInfo.label)}</span>`
              : '';
          const meta = noActivity
            ? 'Nenhuma programação será aguardada para esta data.'
            : program
              ? `Programação lançada • ${String(program.horario_inicio || '').slice(0,5)}–${String(program.horario_termino || '').slice(0,5)}`
              : 'Programação ainda não lançada';
          const actions = noActivity
            ? `<button class="review-clear" data-no-activity-action="clear" data-section-id="${section.id}" data-date="${saturday}">Desfazer</button>`
            : program
              ? ''
              : `<button class="review-no-activity" data-no-activity-action="mark" data-section-id="${section.id}" data-date="${saturday}">Sem atividade neste sábado</button>`;

          return `<article class="program-review-card">
            <div class="program-review-card-head"><div><strong>${escapeHtml(section.nome)}</strong><small>${escapeHtml(meta)}</small></div>${stateHtml}</div>
            ${notes.length ? dmePanel(section.id,saturday,notes,false) : ''}
            <div class="program-review-actions">${actions}</div>
          </article>`;
        }).join('');
        return;
      }

      panel.innerHTML = `<h3>Conferência semanal</h3><p class="review-intro">Atividades regulares de sábado ${escapeHtml(formatDate(saturday))}. Confira as programações antes da reunião.</p><div class="program-weekly-grid"></div>`;
      const grid = panel.querySelector('.program-weekly-grid');
      grid.innerHTML = sections.map((section) => {
        const program = programs.find((p) => Number(p.secao_id) === Number(section.id));
        const review = reviews.find((r) => Number(r.secao_id) === Number(section.id));
        const noActivity = review?.status === 'sem_atividade';
        const notes = orientacoes.filter((r)=>Number(r.secao_id)===Number(section.id));
        const reviewState = review ? REVIEW_STATES[review.status] : null;
        const stateHtml = reviewState
          ? `<span class="program-review-state ${reviewState.cls}">${escapeHtml(reviewState.label)}</span>`
          : `<span class="program-review-state">Aguardando conferência</span>`;
        const meta = noActivity
          ? 'Sem atividade registrada para este sábado'
          : program
            ? `Programação lançada • ${String(program.horario_inicio || '').slice(0,5)}–${String(program.horario_termino || '').slice(0,5)}`
            : 'Programação ainda não lançada';
        const actions = program
          ? `<button class="review-authorize" data-review-action="authorize" data-section-id="${section.id}" data-date="${saturday}">✓ Revisada — tudo certo</button>
             <button class="review-deny" data-review-action="deny" data-section-id="${section.id}" data-date="${saturday}">✎ Revisada — sugerir ajustes</button>`
          : noActivity
            ? ''
            : `<button class="review-no-activity" data-no-activity-action="mark" data-section-id="${section.id}" data-date="${saturday}">Sem atividade neste sábado</button>
               <button class="review-cancel" data-review-action="cancel" data-section-id="${section.id}" data-date="${saturday}">Cancelar por falta de programação</button>`;
        const clear = review
          ? noActivity
            ? `<button class="review-clear" data-no-activity-action="clear" data-section-id="${section.id}" data-date="${saturday}">Desfazer</button>`
            : `<button class="review-clear" data-review-action="clear" data-section-id="${section.id}" data-date="${saturday}">Desfazer decisão</button>`
          : '';
        const note = review?.observacao && !noActivity ? `<p class="program-review-note"><strong>Observação:</strong> ${escapeHtml(review.observacao)}</p>` : '';
        return `<article class="program-review-card">
          <div class="program-review-card-head"><div><strong>${escapeHtml(section.nome)}</strong><small>${escapeHtml(meta)}</small></div>${stateHtml}</div>
          ${note}
          ${program ? dmePanel(section.id,saturday,notes,true) : ''}
          <div class="program-review-actions">${actions}${clear}</div>
        </article>`;
      }).join('');
      sections.forEach((section, index) => {
        const review = reviews.find(r => Number(r.secao_id) === Number(section.id));
        if (review?.status !== 'autorizada') return;
        const card = grid.children[index];
        if (!card) return;
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = `${section.nome} — aprovada pelo DME`;
        summary.style.cssText = 'cursor:pointer;font-weight:700;padding:12px';
        card.replaceWith(details);
        details.append(summary, card);
      });
    } catch (error) {
      console.error('Falha na conferência semanal:', error);
      panel.innerHTML = '<div class="program-deadline-note">Não foi possível carregar a situação das programações deste sábado.</div>';
    }
  }

  async function saveReview(sectionId, date, status, observation = null) {
    if (!isAdmin() || !state.user?.id) return;
    const payload = {
      secao_id: Number(sectionId),
      data_atividade: date,
      status,
      observacao: observation || null,
      revisado_por: state.user.id,
      revisado_em: new Date().toISOString(),
      atualizado_em: new Date().toISOString()
    };
    const { error } = await client.from('programacao_revisoes').upsert(payload, { onConflict: 'secao_id,data_atividade' });
    if (error) {
      window.alert('Não foi possível salvar a conferência da atividade.');
      console.error(error);
      return false;
    }
    const notified = await notifySectionChiefs(sectionId, date, status, observation);
    if (!notified) window.alert('O retorno foi salvo, mas não foi possível criar o aviso para a chefia.');
    await refreshWeeklyPanel();
    await refreshEditorReviewStatus();
    return true;
  }

  async function clearReview(sectionId, date) {
    if (!isAdmin()) return;
    const ok = window.confirm('Desfazer esta decisão e deixar a atividade aguardando conferência novamente?');
    if (!ok) return;
    const { error } = await client.from('programacao_revisoes').delete().eq('secao_id', Number(sectionId)).eq('data_atividade', date);
    if (error) {
      window.alert('Não foi possível desfazer a decisão.');
      return;
    }
    await client.from('notificacoes').delete().eq('tipo', FEEDBACK_TYPE).eq('secao_id', Number(sectionId)).eq('data_referencia', date).eq('lida', false);
    await refreshWeeklyPanel();
    await refreshEditorReviewStatus();
  }

  async function handleReviewAction(button) {
    const action = button.dataset.reviewAction;
    const sectionId = Number(button.dataset.sectionId);
    const date = button.dataset.date;
    if (!action || !sectionId || !date) return;
    if (action === 'authorize') {
      const optional = button.closest('.program-review-card')
        ?.querySelector('[data-dme-note]')?.value?.trim() || '';
      const approved = await saveReview(sectionId, date, 'autorizada');
      if (approved && optional) await publishDmeComment(sectionId,date,optional);
      return;
    }
    if (action === 'deny') {
      const reason = window.prompt('Informe suas sugestões para aprimorar o alinhamento da programação ao Método Escoteiro e ao Programa Educativo:');
      if (reason === null) return;
      if (!reason.trim()) {
        window.alert('Informe as sugestões de ajuste antes de salvar o retorno.');
        return;
      }
      await saveReview(sectionId, date, 'nao_autorizada', reason.trim());
      return;
    }
    if (action === 'cancel') {
      const ok = window.confirm('Confirmar o cancelamento desta atividade por falta de programação?');
      if (!ok) return;
      await saveReview(sectionId, date, 'cancelada_sem_programacao', 'Atividade cancelada por falta de programação dentro do prazo.');
      return;
    }
    if (action === 'clear') {
      await clearReview(sectionId, date);
    }
  }

  function ensureEditorStatus() {
    const card = $('programEditorView')?.querySelector('.program-editor-card');
    if (!card) return null;
    let box = $('programEditorReviewStatus');
    if (!box) {
      box = document.createElement('div');
      box.id = 'programEditorReviewStatus';
      box.className = 'program-editor-review-status pending';
      const titleRow = card.querySelector('.program-editor-title-row');
      titleRow?.insertAdjacentElement('afterend', box);
    }
    return box;
  }

  async function refreshEditorReviewStatus() {
    const view = $('programEditorView');
    if (!view || view.classList.contains('hidden')) return;
    const box = ensureEditorStatus();
    const sectionId = Number($('programEditorSection')?.value || 0);
    const date = $('programEditorDate')?.value || '';
    if (!box || !sectionId || !date) return;

    const { data, error } = await client.from('programacao_revisoes')
      .select('status,observacao,revisado_em')
      .eq('secao_id', sectionId)
      .eq('data_atividade', date)
      .maybeSingle();
    if (error || !data) {
      box.className = 'program-editor-review-status pending';
      box.innerHTML = '<strong>Status da conferência:</strong> aguardando revisão da administração.';
      return;
    }
    const info = REVIEW_STATES[data.status] || { label: data.status, cls: 'pending' };
    box.className = `program-editor-review-status ${info.cls}`;
    box.innerHTML = `<strong>Status da conferência:</strong> ${escapeHtml(info.label)}${data.observacao ? `<br><span>${escapeHtml(data.observacao)}</span>` : ''}`;
    const {data: notes,error:notesError}=await client.from('programacao_orientacoes_dme')
      .select('mensagem,criado_em').eq('secao_id',sectionId)
      .eq('data_atividade',date).order('criado_em',{ascending:true});
    if(!notesError && notes?.length)
      box.insertAdjacentHTML('beforeend',dmePanel(sectionId,date,notes,false));
  }

  function scheduleProgrammingRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      await refreshWeeklyPanel();
      await refreshEditorReviewStatus();
    }, 350);
  }

  function bindEvents() {
    document.addEventListener('click', async (event) => {
      const post = event.target.closest('[data-dme-post]');
      if(post){
        const card=post.closest('.program-review-card');
        const text=card?.querySelector('[data-dme-note]')?.value || '';
        const status=card?.querySelector('[data-dme-status]');
        if(!text.trim()){if(status)status.textContent='Escreva a orientação antes de publicar.';return;}
        post.disabled=true;
        try { await publishDmeComment(post.dataset.sectionId,post.dataset.date,text); }
        finally {if(post.isConnected)post.disabled=false;}
        return;
      }
      const dismiss = event.target.closest('[data-dismiss-notice]');
      if (dismiss) {
        await dismissReminder(dismiss.dataset.dismissNotice);
        return;
      }
      const feedback = event.target.closest('[data-open-program-feedback]');
      if (feedback) {
        const id = Number(feedback.dataset.openProgramFeedback || 0);
        const sectionId = Number(feedback.dataset.sectionId || 0);
        const date = feedback.dataset.date || '';
        await client.from('notificacoes').update({ lida: true }).eq('id', id).eq('user_id', state.user.id);
        document.querySelector(`[data-feedback-id="${id}"]`)?.remove();
        const { data: programs } = await client.from('programacoes').select('id').eq('secao_id', sectionId).eq('data_atividade', date).limit(1);
        if (programs?.[0] && typeof runtime.openProgramPreview === 'function') await runtime.openProgramPreview(programs[0].id);
        return;
      }
      const noActivity = event.target.closest('[data-no-activity-action]');
      if (noActivity) {
        const sectionId = Number(noActivity.dataset.sectionId || 0);
        const date = noActivity.dataset.date || '';
        const enabled = noActivity.dataset.noActivityAction === 'mark';
        if (sectionId && date) {
          noActivity.disabled = true;
          try { await setNoActivity(sectionId, date, enabled); } finally { noActivity.disabled = false; }
        }
        return;
      }
      const review = event.target.closest('[data-review-action]');
      if (review) {
        review.disabled = true;
        try { await handleReviewAction(review); } finally { review.disabled = false; }
        return;
      }
      if (event.target.closest('#programmingButton, #programmingRefreshButton, #programEditorBackButton, .program-list-card')) {
        scheduleProgrammingRefresh();
      }
    });

    $('programEditorSection')?.addEventListener('change', scheduleProgrammingRefresh);
    $('programEditorDate')?.addEventListener('change', scheduleProgrammingRefresh);

    document.addEventListener('gearpc:no-activity-changed', async () => {
      await loadReminders();
      scheduleProgrammingRefresh();
    });

    const programmingView = $('programmingView');
    const editorView = $('programEditorView');
    if (programmingView || editorView) {
      const observer = new MutationObserver(() => scheduleProgrammingRefresh());
      if (programmingView) observer.observe(programmingView, { attributes: true, attributeFilter: ['class'] });
      if (editorView) observer.observe(editorView, { attributes: true, attributeFilter: ['class'] });
    }
  }

  async function initializeForSession() {
    clearTimeout(authTimer);
    authTimer = setTimeout(async () => {
      injectStyles();
      await loadReminders();
      await loadFeedbackNotices();
      scheduleProgrammingRefresh();
    }, 900);
  }

  injectStyles();
  bindEvents();
  client.auth.onAuthStateChange((_event, session) => {
    if (session) initializeForSession();
    else {
      const host = $('weeklyProgrammingReminders');
      if (host) host.innerHTML = '';
      const feedbacks = $('programFeedbackNotices');
      if (feedbacks) feedbacks.innerHTML = '';
    }
  });

  client.auth.getSession().then(({ data }) => {
    if (data?.session) initializeForSession();
  }).catch(() => {});
})();
