(() => {
  const element = (id) => document.getElementById(id);
  const runtime = window.GEARPC_RUNTIME;
  if (!runtime) return;
  const { client, state, showDashboard, doLogout } = runtime;
  const dashboard = element('dashboardView');
  const page = element('adultActivitiesView');
  const button = element('adultActivitiesButton');
  const form = element('adultActivityForm');
  const steps = element('adultActivitySteps');
  const list = element('adultActivityList');
  const message = element('adultActivityMessage');
  const listMessage = element('adultActivityListMessage');
  const activities = () => client.from('atividades_adultos_pioneiros_v1');
  const evaluations = () => client.from('avaliacoes_atividades_adultos_v1');
  const questions = [
    ['organizacao', 'Organização'],
    ['conteudo', 'Conteúdo'],
    ['formadores', 'Clareza dos formadores'],
    ['aproveitamento', 'Aproveitamento'],
    ['estrutura', 'Local e estrutura'],
  ];
  const dateTime = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'medium',
  });
  let request = 0;

  let managerUserId = null;
  let editingActivityId = null;
  let editingBaseline = null;
  let activityId = crypto.randomUUID();
  const submit = form.querySelector('[type="submit"]');
  // Também funciona quando o navegador ainda estiver com o HTML antigo em cache.
  const cancelEdit = element('adultActivityCancelEdit') || (() => {
    const btn = document.createElement('button');
    btn.id = 'adultActivityCancelEdit';
    btn.type = 'button';
    btn.className = 'cancel-button hidden';
    btn.textContent = 'Cancelar edição';
    submit.after(btn);
    return btn;
  })();
  const formTitle = element('adultActivityFormTitle') || form.querySelector('legend');

  function canManageActivities() {
    return canViewActivities() && managerUserId === state.user.id;
  }

  function canViewActivities() {
    return state.user && state.profile?.ativo &&
      ['administrador', 'chefia'].includes(state.profile.tipo);
  }

  function isPioneer() {
    return Boolean(state.user && state.profile?.ativo && state.profile.tipo === 'pioneiro');
  }

  function append(parent, tag, content) {
    const child = document.createElement(tag);
    child.textContent = content;
    parent.append(child);
    return child;
  }

  function mapsLink(value) {
    try {
      const url = new URL(value);
      const isGoogle = /^(?:www\.)?google\.(?:com|com\.br)$/.test(url.hostname);
      const shortLink = url.hostname === 'maps.app.goo.gl' ||
        (url.hostname === 'goo.gl' && url.pathname.startsWith('/maps/'));
      const mapsHost = /^maps\.google\.(?:com|com\.br)$/.test(url.hostname);
      if (url.protocol === 'https:' && !url.username && !url.password &&
          (shortLink || mapsHost || (isGoogle && /^\/maps(?:\/|$)/.test(url.pathname)))) {
        return url.href;
      }
    } catch {
      // Um campo vazio ou inválido não produz um link.
    }
    return null;
  }

  function directionsLink(activity, locationLink) {
    const route = new URL('https://www.google.com/maps/dir/');
    route.searchParams.set('api', '1');
    route.searchParams.set('dir_action', 'navigate');

    let destination = activity.local;
    if (locationLink) {
      const map = new URL(locationLink);
      const pinnedCoordinates = map.pathname.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
      const place = map.pathname.match(/\/maps\/place\/([^/]+)/);
      const query = map.searchParams.get('destination') || map.searchParams.get('query') ||
        map.searchParams.get('q');
      if (pinnedCoordinates) {
        destination = `${pinnedCoordinates[1]},${pinnedCoordinates[2]}`;
      } else if (query) {
        destination = query;
      } else if (place) {
        try {
          destination = decodeURIComponent(place[1].replace(/\+/g, ' '));
        } catch {
          // Se o link não pode ser interpretado, use o endereço cadastrado.
        }
      }
      const placeId = map.searchParams.get('destination_place_id') || map.searchParams.get('query_place_id');
      if (placeId) route.searchParams.set('destination_place_id', placeId);
    }
    route.searchParams.set('destination', destination);
    return route.href;
  }

  function addEvaluation(activity, card) {
    if (dateTime.format(new Date()) < `${activity.data} ${activity.fim}`) {
      append(card, 'p', 'A avaliação estará disponível após o horário de término.');
      return;
    }
    const details = append(card, 'details', '');
    append(details, 'summary', 'Registrar avaliação sem identificação');
    const evaluationForm = append(details, 'form', '');
    for (const [name, title] of questions) {
      const label = append(evaluationForm, 'label', title);
      const select = append(label, 'select', '');
      select.name = name;
      select.required = true;
      select.append(new Option('Selecione de 1 a 5', ''));
      for (let score = 1; score <= 5; score += 1) select.append(new Option(score, score));
    }
    for (const [name, title] of [['positivo', 'O que mais gostou?'], ['melhorias', 'O que melhorar?']]) {
      const textarea = append(append(evaluationForm, 'label', title), 'textarea', '');
      textarea.name = name;
      textarea.maxLength = 2000;
      textarea.rows = 2;
    }
    const submit = append(evaluationForm, 'button', 'Salvar avaliação');
    submit.className = 'save-button';
    const status = append(evaluationForm, 'p', '');
    status.setAttribute('role', 'status');
    let responseId = crypto.randomUUID();

    evaluationForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submit.disabled || !canManageActivities()) return;
      const values = Object.fromEntries(new FormData(evaluationForm));
      for (const [name] of questions) values[name] = Number(values[name]);
      submit.disabled = true;
      status.textContent = 'Salvando avaliação…';
      try {
        const { error } = await evaluations().insert({ ...values, id: responseId, atividade_id: activity.id });
        if (error && error.code !== '23505') throw error;
        responseId = crypto.randomUUID();
        evaluationForm.reset();
        status.textContent = 'Avaliação registrada.';
        if (responses.open) await loadResponses();
      } catch {
        status.textContent = 'Não foi possível salvar a avaliação. Verifique a conexão e tente novamente.';
      } finally {
        submit.disabled = false;
      }
    });

    const responses = append(card, 'details', '');
    append(responses, 'summary', 'Consultar avaliações');
    const results = append(responses, 'div', '');
    let resultRequest = 0;
    async function loadResponses() {
      const current = ++resultRequest;
      results.textContent = 'Carregando avaliações…';
      try {
        const { data, error } = await evaluations()
          .select('organizacao,conteudo,formadores,aproveitamento,estrutura,positivo,melhorias')
          .eq('atividade_id', activity.id);
        if (error) throw error;
        if (current !== resultRequest || !canManageActivities()) return;
        results.textContent = data.length === 1 ? '1 avaliação' : `${data.length} avaliações`;
        for (const response of data) {
          const item = append(results, 'article', '');
          append(item, 'p', questions.map(([name, title]) => `${title}: ${response[name]}/5`).join('\n'));
          if (response.positivo) append(item, 'p', `Pontos positivos: ${response.positivo}`);
          if (response.melhorias) append(item, 'p', `Sugestões: ${response.melhorias}`);
        }
      } catch {
        if (current === resultRequest) results.textContent = 'Não foi possível carregar as avaliações.';
      }
    }
    responses.addEventListener('toggle', () => {
      if (responses.open) void loadResponses();
    });
  }

  function renderActivity(activity) {
    const card = append(list, 'article', '');
    append(card, 'h3', activity.nome);
    const date = activity.data.split('-').reverse().join('/');
    append(card, 'p', `${activity.tipo} · ${date} · ${activity.inicio.slice(0, 5)} às ${activity.fim.slice(0, 5)}`);
    const local = append(card, 'p', 'Local: ');
    const url = mapsLink(activity.maps_url);
    const route = directionsLink(activity, url);
    const location = append(local, 'a', activity.local);
    location.href = route;
    append(card, 'p', `Responsável: ${activity.responsavel}`);
    const navigate = append(card, 'a', 'Traçar rota no Google Maps');
    navigate.className = 'mini-primary adult-activity-route';
    navigate.href = route;
    if (url) {
      const pin = append(card, 'p', '');
      append(pin, 'a', 'Abrir ponto cadastrado no Google Maps').href = url;
    }
    if (activity.observacoes) append(card, 'p', activity.observacoes);
    append(card, 'h4', 'Programação completa');
    if (activity.etapas?.length) {
      const items = append(card, 'ol', '');
      for (const step of activity.etapas) {
        const time = step.inicio && step.fim ? `${step.inicio} às ${step.fim}`
          : step.inicio ? `Início às ${step.inicio}`
          : step.fim ? `Fim às ${step.fim}` : '';
        const trainer = step.formador ? `Formador: ${step.formador}` : '';
        append(items, 'li', [time, step.nome || step.etapa, trainer].filter(Boolean).join(' · '));
      }
    } else {
      append(card, 'p', 'Nenhuma etapa cadastrada.');
    }
    if (activity.participantes?.length) {
      const participants = append(card, 'details', '');
      append(participants, 'summary', 'Participantes');
      append(participants, 'p', activity.participantes.join('\n'));
    }
    if (canManageActivities()) {
      const edit = append(card, 'button', 'Editar');
      edit.type = 'button';
      edit.className = 'mini-primary';
      edit.addEventListener('click', () => startEditing(activity));
      addEvaluation(activity, card);
    }
  }

  async function refresh() {
    const current = ++request;
    const userId = state.user?.id;
    listMessage.textContent = 'Carregando atividades…';
    try {
      const fields = 'id,nome,tipo,data,inicio,fim,local,responsavel,maps_url,etapas';
      const query = isPioneer()
        ? client.from('atividades_consulta_pioneiros_v1').select(fields)
        : activities().select(`${fields},observacoes,participantes`);
      const { data, error } = await query
        .order('data', { ascending: false }).order('inicio', { ascending: false });
      if (error) throw error;
      if (current !== request || state.user?.id !== userId || !(canViewActivities() || isPioneer())) return;
      list.replaceChildren();
      for (const activity of data) renderActivity(activity);
      listMessage.textContent = data.length ? '' : 'Nenhuma atividade registrada.';
    } catch {
      if (current === request) listMessage.textContent = 'Não foi possível carregar as atividades. Abra o aplicativo novamente para tentar de novo.';
    }
  }

  const observer = new MutationObserver(() => {
    if (!dashboard.classList.contains('hidden')) button.classList.toggle('hidden', !canViewActivities());
    if (!canViewActivities() && !isPioneer()) {
      managerUserId = null;
      request += 1;
      resetEditor();
      list.replaceChildren();
      message.textContent = '';
      listMessage.textContent = '';
    }
  });
  observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] });
  observer.observe(element('loginView'), { attributes: true, attributeFilter: ['class'] });

  const back = element('adultActivitiesBackButton');
  function configureView() {
    const pioneer = isPioneer();
    form.classList.toggle('hidden', !canManageActivities());
    back.textContent = pioneer ? 'Sair' : '←';
    back.setAttribute('aria-label', pioneer ? 'Sair' : 'Voltar');
  }

  page.addEventListener('pioneer-activities-open', () => {
    configureView();
    window.scrollTo(0, 0);
    void refresh();
  });
  button.addEventListener('click', async () => {
    if (!canViewActivities() || dashboard.classList.contains('hidden')) return;
    const userId = state.user.id;
    managerUserId = null;
    configureView();
    dashboard.classList.add('hidden');
    page.classList.remove('hidden');
    window.scrollTo(0, 0);

    try {
      const { data, error } = await client.rpc('pode_gerenciar_formacoes_eventos_internos');
      if (state.user?.id !== userId || page.classList.contains('hidden')) return;
      if (!error && data === true) managerUserId = userId;
    } catch {
      // A consulta continua disponível se a permissão de lançamento não puder ser confirmada.
    }
    if (state.user?.id !== userId || page.classList.contains('hidden')) return;
    configureView();
    void refresh();
  });
  back.addEventListener('click', () => {
    if (isPioneer()) {
      void doLogout();
      return;
    }
    showDashboard();
    window.scrollTo(0, 0);
  });

  function addStep(existing = null, focus = false) {
    const step = element('adultActivityStepTemplate').content.firstElementChild.cloneNode(true);
    step.querySelector('button').addEventListener('click', () => step.remove());
    if (existing) {
      step.querySelector('[name="etapa_nome"]').value = existing.nome || existing.etapa || '';
      step.querySelector('[name="etapa_formador"]').value = existing.formador || '';
      step.querySelector('[name="etapa_inicio"]').value = (existing.inicio || '').slice(0, 5);
      step.querySelector('[name="etapa_fim"]').value = (existing.fim || '').slice(0, 5);
    }
    steps.append(step);
    if (focus) step.querySelector('input').focus();
    return step;
  }

  function readActivityValues() {
    const fields = new FormData(form);
    const values = {};
    for (const name of ['nome', 'tipo', 'responsavel', 'local', 'maps_url', 'data', 'inicio', 'fim', 'observacoes']) {
      values[name] = String(fields.get(name) ?? '').trim();
    }
    values.maps_url ||= null;
    values.participantes = String(fields.get('participantes') ?? '').split('\n').map((name) => name.trim()).filter(Boolean);
    values.etapas = [...steps.children].map((step) => ({
      nome: step.querySelector('[name="etapa_nome"]').value.trim(),
      formador: step.querySelector('[name="etapa_formador"]').value.trim(),
      inicio: step.querySelector('[name="etapa_inicio"]').value,
      fim: step.querySelector('[name="etapa_fim"]').value,
    }));
    return values;
  }

  function resetEditor() {
    editingActivityId = null;
    editingBaseline = null;
    activityId = crypto.randomUUID();
    form.reset();
    steps.replaceChildren();
    formTitle.textContent = 'Nova atividade';
    submit.textContent = 'Salvar atividade';
    cancelEdit.classList.add('hidden');
  }

  function startEditing(activity) {
    if (!canManageActivities() || submit.disabled || !activity?.id) return;
    resetEditor();
    editingActivityId = activity.id;
    for (const name of ['nome','tipo','responsavel','local','maps_url','data','inicio','fim','observacoes']) {
      const field = form.elements.namedItem(name);
      if (!field) continue;
      const value = String(activity[name] ?? '');
      if (name === 'tipo' && value && ![...field.options].some((option) => option.value === value)) field.add(new Option(value, value));
      field.value = ['inicio','fim'].includes(name) ? value.slice(0,5) : value;
    }
    form.elements.namedItem('participantes').value = Array.isArray(activity.participantes) ? activity.participantes.join('\n') : '';
    for (const step of Array.isArray(activity.etapas) ? activity.etapas : []) addStep(step);
    // Guardamos uma cópia dos valores exibidos; somente os campos alterados serão enviados na edição.
    editingBaseline = readActivityValues();
    formTitle.textContent = 'Editar atividade';
    submit.textContent = 'Salvar alterações';
    cancelEdit.classList.remove('hidden');
    message.textContent = '';
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    form.elements.namedItem('nome')?.focus({ preventScroll: true });
  }

  element('adultActivityAddStep').addEventListener('click', () => addStep(null, true));
  cancelEdit.addEventListener('click', () => {
    if (submit.disabled) return;
    resetEditor();
    message.textContent = 'Edição cancelada. Nenhum registro foi alterado.';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled || !canManageActivities()) return;
    const values = readActivityValues();
    if (!values.nome || !values.responsavel || !values.local) {
      message.textContent = 'Preencha o nome, o responsável e o local.';
      return;
    }
    if (values.fim <= values.inicio) {
      message.textContent = 'O horário de fim deve ser posterior ao horário de início.';
      return;
    }
    if (values.maps_url && !mapsLink(values.maps_url)) {
      message.textContent = 'Informe um link válido do Google Maps.';
      return;
    }
    if (values.etapas.some((step) => !step.nome || (step.inicio && step.fim && step.fim <= step.inicio))) {
      message.textContent = 'Revise o nome e os horários das etapas da programação.';
      return;
    }

    const userId = state.user.id;
    const editId = editingActivityId;
    const patch = editId
      ? Object.fromEntries(Object.entries(values).filter(([key,value]) => JSON.stringify(value) !== JSON.stringify(editingBaseline?.[key])))
      : values;
    if (editId && !Object.keys(patch).length) {
      message.textContent = 'Nenhuma alteração para salvar.';
      return;
    }
    submit.disabled = true;
    cancelEdit.disabled = true;
    message.textContent = editId ? 'Salvando alterações…' : 'Salvando atividade…';
    try {
      if (editId) {
        const { error } = await activities().update(patch).eq('id', editId).select('id').single();
        if (error) throw error;
      } else {
        const { error } = await activities().insert({ ...patch, id: activityId, criado_por: userId });
        if (error && error.code !== '23505') throw error;
      }
      if (state.user?.id !== userId) return;
      resetEditor();
      message.textContent = editId ? 'Alterações salvas.' : 'Atividade salva.';
      await refresh();
    } catch (error) {
      if (state.user?.id === userId) message.textContent = 'Não foi possível salvar. ' + (error?.message || 'Verifique a conexão e tente novamente.');
    } finally {
      submit.disabled = false;
      cancelEdit.disabled = false;
    }
  });
})();
