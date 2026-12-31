(() => {
  if (window.__GEARPC_INSTALL_V154__) return;
  window.__GEARPC_INSTALL_V154__ = true;
  let deferredPrompt = null, busy = false, installed = false;
  const displayMode = window.matchMedia('(display-mode: standalone)');
  const standalone = () => installed || displayMode.matches || navigator.standalone === true;
  const $ = id => document.getElementById(id);

  function sync() {
    document.querySelectorAll('[data-install-card-v154]').forEach(card => { card.hidden = standalone(); });
    document.querySelectorAll('[data-install-button-v154]').forEach(button => { button.disabled = busy; });
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    sync();
  });
  window.addEventListener('appinstalled', () => {
    installed = true; deferredPrompt = null;
    if ($('installHelpV154')?.open) $('installHelpV154').close();
    sync();
  });
  displayMode.addEventListener?.('change', sync);

  function help(message = '') {
    let dialog = $('installHelpV154');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'installHelpV154';
      dialog.className = 'gearpc-install-dialog-v154';
      dialog.setAttribute('aria-labelledby', 'installTitleV154');
      dialog.innerHTML = '<h2 id="installTitleV154">Instalar GEArPC Conecta</h2>' +
        '<div id="installStepsV154"></div><p id="installHintV154" role="status"></p>' +
        '<p>Depois de instalar, abra pelo ícone GEArPC na tela inicial. Use o e-mail e a senha cadastrados pelo grupo para entrar.</p>' +
        '<button type="button" id="installCloseV154">Entendi</button>';
      document.body.appendChild(dialog);
      $('installCloseV154').onclick = () => dialog.close();
      dialog.addEventListener('click', event => { if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
      }});
    }
    const ua = navigator.userAgent || '';
    const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const embedded = /Instagram|FBAN|FBAV|WhatsApp|;\s*wv\)/i.test(ua);
    let steps;
    if (embedded) {
      steps = '<p>Abra este link no navegador do celular para instalar:</p><ol><li>No menu desta tela, escolha <strong>Abrir no navegador</strong> ou <strong>Abrir no Chrome/Safari</strong>.</li><li>No navegador, toque novamente em <strong>Instalar no celular</strong>.</li></ol>';
    } else if (ios) {
      steps = '<ol><li>Abra o Conecta no <strong>Safari</strong>.</li><li>Toque em <strong>Compartilhar</strong> (quadrado com seta para cima).</li><li>Escolha <strong>Adicionar à Tela de Início</strong> e confirme em <strong>Adicionar</strong>.</li></ol>';
    } else if (/Android/i.test(ua)) {
      steps = '<ol><li>Abra o Conecta no <strong>Chrome</strong>.</li><li>Toque no menu <strong>⋮</strong> do navegador.</li><li>Escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong> e confirme.</li></ol><p>Se a opção ainda não aparecer, aguarde o carregamento e tente novamente. Se já instalou, procure o ícone GEArPC no celular.</p>';
    } else {
      steps = '<p>No computador, use o ícone de instalação da barra de endereço ou a opção <strong>Instalar aplicativo</strong> do menu do Chrome ou Edge. No celular, abra este mesmo link para instalar.</p>';
    }
    $('installStepsV154').innerHTML = steps;
    $('installHintV154').textContent = message;
    if (!dialog.open) dialog.showModal();
  }

  async function install() {
    if (busy || standalone()) return;
    if (!deferredPrompt) { help(); return; }
    busy = true; sync();
    const prompt = deferredPrompt; deferredPrompt = null;
    try {
      const response = await prompt.prompt();
      const choice = response?.outcome ? response : await prompt.userChoice;
      if (choice?.outcome !== 'accepted') help('A instalação não foi confirmada. Você pode tentar novamente quando quiser.');
    } catch (_) {
      help('Não foi possível abrir a instalação automática. Siga as instruções abaixo.');
    } finally { busy = false; sync(); }
  }
  function mount() {
    if (!$('installStylesV154')) {
      const style = document.createElement('style'); style.id = 'installStylesV154';
      style.textContent = '.gearpc-install-card-v154{box-sizing:border-box;border:1px solid #c5d7e8;border-radius:14px;padding:16px;margin:16px 0;background:#f2f7fc;color:#173f65;text-align:center}.gearpc-install-card-v154[hidden]{display:none!important}.gearpc-install-card-v154 p{font-size:14px;margin:10px 0 0;line-height:1.45}.gearpc-install-card-v154 button,.gearpc-install-dialog-v154 button{border:0;border-radius:10px;background:#0a376c;color:white;padding:13px 20px;font:inherit;font-weight:750;cursor:pointer;min-height:46px}.gearpc-install-card-v154 button{width:100%}.gearpc-install-card-v154 button:disabled{opacity:.6;cursor:wait}.gearpc-install-dialog-v154{box-sizing:border-box;width:min(92vw,470px);max-height:85vh;overflow:auto;border:0;border-radius:18px;padding:24px;color:#243d55;box-shadow:0 18px 60px #0005}.gearpc-install-dialog-v154::backdrop{background:#071b33a6}.gearpc-install-dialog-v154 h2{font-size:21px;color:#0a376c;margin-top:0}.gearpc-install-dialog-v154 p,.gearpc-install-dialog-v154 li{line-height:1.55}.gearpc-install-dialog-v154 li{margin:10px 0}.gearpc-install-dialog-v154 button{width:100%}';
      document.head.appendChild(style);
    }
    for (const [id, target, position] of [
      ['installLoginV154', $('loginForm'), 'afterend'],
      ['installDashboardV154', document.querySelector('#dashboardView .launch-header'), 'afterend']
    ]) {
      if (!target || $(id)) continue;
      const card = document.createElement('section'); card.id = id; card.className = 'gearpc-install-card-v154';
      card.setAttribute('data-install-card-v154', '');
      card.innerHTML = '<button type="button" data-install-button-v154>Instalar no celular</button><p>Adicione o Conecta à tela inicial para acessar com mais facilidade.</p>';
      card.querySelector('button').addEventListener('click', install);
      target.insertAdjacentElement(position, card);
    }
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
  window.addEventListener('pageshow', sync);
})();