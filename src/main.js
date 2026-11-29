/* ═══════════════════════════════════════════
   PersonaCraft — Main Entry Point
   ═══════════════════════════════════════════ */

import './styles/index.css';
import { router } from './core/router.js';
import { store } from './core/store.js';
import { PROVIDERS } from './core/ai-provider.js';
import { fetchModels, readCache, isCacheFresh, FALLBACK_MODELS, LEGACY_DEFAULT_MODELS } from './core/models.js';
import { escapeHtml } from './utils/safe-html.js';
import { showToast } from './utils/helpers.js';
import { renderDashboard } from './pages/dashboard.js';
import { renderPersonaGenerator } from './pages/persona-generator.js';
import { renderInterview } from './pages/interview.js';
import { renderTrend } from './pages/trend.js';
import { renderLibrary } from './pages/library.js';
import { renderSynthesis } from './pages/synthesis.js';

/* ── Initialize App ── */
function init() {
  renderShell();
  setupTheme();
  setupProviderBar();
  setupRouter();
  setupMobileMenu();
  setupPersistenceWarnings();
}

/* ── Aviso de armazenamento cheio ── */
function setupPersistenceWarnings() {
  let warned = false;
  store.onPersistError(() => {
    if (warned) return; // evita uma enxurrada de toasts
    warned = true;
    showToast(
      'Armazenamento do navegador cheio: as últimas alterações não foram salvas. Exporte um backup na Biblioteca e remova itens antigos.',
      'error',
      15000
    );
    setTimeout(() => { warned = false; }, 30000);
  });
}

/* ── App Shell ── */
function renderShell() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="aurora"></div>
    <div class="grain"></div>
    <button class="mobile-toggle" id="mobile-toggle" aria-label="Abrir menu de navegação" aria-controls="sidebar" aria-expanded="false">☰</button>
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-header">
          <div class="sidebar-logo">Persona<span>Craft</span></div>
          <button class="theme-toggle" id="theme-toggle" title="Alternar tema" aria-label="Alternar tema">🌙</button>
        </div>
        <nav class="sidebar-nav">
          <div class="sidebar-section">
            <div class="sidebar-section-title">Menu</div>
            <a href="#/" class="sidebar-link" data-route="/">
              <span class="sidebar-icon" aria-hidden="true">🏠</span> Dashboard
            </a>
            <a href="#/persona" class="sidebar-link" data-route="/persona">
              <span class="sidebar-icon" aria-hidden="true">✨</span> Nova Persona
            </a>
            <a href="#/interview" class="sidebar-link" data-route="/interview">
              <span class="sidebar-icon" aria-hidden="true">💬</span> Entrevista Sintética
            </a>
            <a href="#/trends" class="sidebar-link" data-route="/trends">
              <span class="sidebar-icon" aria-hidden="true">🔭</span> Tendências
            </a>
          </div>
          <div class="sidebar-section">
            <div class="sidebar-section-title">Acervo</div>
            <a href="#/library" class="sidebar-link" data-route="/library">
              <span class="sidebar-icon" aria-hidden="true">📚</span> Biblioteca
            </a>
            <a href="#/synthesis" class="sidebar-link" data-route="/synthesis">
              <span class="sidebar-icon" aria-hidden="true">🧩</span> Síntese
            </a>
          </div>
        </nav>
        <div class="sidebar-footer" id="sidebar-provider">
          <div style="margin-bottom:8px">
            <div class="provider-label" style="margin-bottom:6px">Provedor de IA</div>
            <div class="provider-pills" id="provider-pills"></div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
            <select id="model-select" class="provider-model-select" style="flex:1;min-width:0"></select>
            <button type="button" id="model-refresh" class="btn btn-ghost btn-sm" title="Atualizar catálogo de modelos" style="padding:6px 8px;flex-shrink:0">↻</button>
          </div>
          <div class="key-hint" id="models-status" style="margin-bottom:6px"></div>
          <div class="key-hint" id="cost-hint" style="margin-bottom:6px">Custo exibido durante a geração = teto estimado (~4 caracteres/token), não medição real.</div>
          <input type="password" id="api-key-input" placeholder="Cole sua API key..." autocomplete="off" style="font-size:12px;padding:8px 10px;margin-bottom:4px">
          <div class="provider-status empty" id="provider-status">🔑 Sem chave</div>
          <div class="key-hint" id="key-hint"></div>
        </div>
      </aside>
      <main class="main-content">
        <div class="page-container" id="page-content"></div>
      </main>
    </div>
  `;
}

/* ── Provider Configuration (OpenRouter Only) ── */
function setupProviderBar() {
  const pillsEl = document.getElementById('provider-pills');
  const selectEl = document.getElementById('model-select');
  const keyInput = document.getElementById('api-key-input');
  const statusEl = document.getElementById('provider-status');
  const hintEl = document.getElementById('key-hint');
  const modelsStatusEl = document.getElementById('models-status');
  const refreshBtn = document.getElementById('model-refresh');

  // Hide pills since only OpenRouter is used
  if (pillsEl) pillsEl.style.display = 'none';

  // Catálogo de modelos: cache local → rede → fallback
  let models = FALLBACK_MODELS;
  // Guarda o modelo escolhido automaticamente (fallback/cache) para poder
  // trocá-lo quando o catálogo real chegar — sem sobrescrever escolha do usuário
  let autoSelectedModel = null;
  const optionHtml = (m) => `<option value="${escapeHtml(m.value)}">${escapeHtml(m.label)}</option>`;

  function renderModelOptions({ source = 'fallback' } = {}) {
    if (!models.length) return;

    const stored = store.getKey('model') || '';
    const isUnset = !stored || LEGACY_DEFAULT_MODELS.has(stored) || stored === autoSelectedModel;
    const firstFree = models.find(m => m.free) || models[0];

    let options = models;
    if (!isUnset && !models.some(m => m.value === stored)) {
      // Modelo escolhido fora do catálogo (id customizado): mantém disponível
      options = [{ value: stored, label: `${stored} · atual`, free: false }, ...models];
    }

    const free = options.filter(m => m.free);
    const paid = options.filter(m => !m.free);
    selectEl.innerHTML = [
      free.length ? `<optgroup label="Gratuitos (${free.length})">${free.map(optionHtml).join('')}</optgroup>` : '',
      paid.length ? `<optgroup label="Pagos (${paid.length})">${paid.map(optionHtml).join('')}</optgroup>` : '',
    ].join('');

    const target = isUnset || !options.some(m => m.value === stored) ? firstFree.value : stored;
    selectEl.value = target;
    if (isUnset) autoSelectedModel = target;
    if (store.getKey('model') !== target) store.set({ model: target });

    if (modelsStatusEl) {
      const totalFree = models.filter(m => m.free).length;
      const totalPaid = models.length - totalFree;
      modelsStatusEl.textContent = source === 'fallback'
        ? '⚠️ Catálogo offline — usando lista padrão'
        : `${totalFree} gratuitos · ${totalPaid} pagos`;
    }
  }

  async function refreshModels({ force = false, notify = false } = {}) {
    if (refreshBtn) refreshBtn.disabled = true;
    try {
      const result = await fetchModels({ force });
      models = result.models;
      renderModelOptions({ source: result.source });
      if (notify) {
        if (result.source === 'network') showToast('Catálogo de modelos atualizado', 'success');
        else if (result.source === 'fallback') showToast('Sem conexão — usando lista padrão de modelos', 'warning');
        else showToast('Não foi possível atualizar agora — usando a lista em cache', 'warning');
      }
    } catch (e) {
      if (notify) showToast('Falha ao atualizar modelos: ' + e.message, 'error', 6000, {
        label: 'Tentar de novo',
        onClick: () => refreshModels({ force: true, notify: true }),
      });
    } finally {
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  function updateKeyInput() {
    const s = store.get();
    keyInput.value = s.apiKeys.openrouter || '';
    updateKeyStatus();
  }

  function initProvider() {
    const cfg = PROVIDERS.openrouter;
    store.set({ provider: 'openrouter' });

    keyInput.placeholder = cfg.placeholder;
    hintEl.innerHTML = `Obtenha em: <a href="${cfg.link}" target="_blank" rel="noopener noreferrer">${cfg.linkLabel}</a>`
      + `<br>🔒 A chave fica só neste navegador (localStorage). Use uma chave com limite de crédito.`;

    // Pinta com o cache (se houver) antes de qualquer requisição
    const cache = readCache();
    if (cache?.models?.length) {
      models = cache.models;
      renderModelOptions({ source: 'cache' });
    } else {
      renderModelOptions({ source: 'fallback' });
    }

    // Atualiza em segundo plano só se o cache estiver vencido/ausente
    if (!isCacheFresh(cache)) refreshModels();

    updateKeyInput();
  }

  function updateKeyStatus() {
    const val = keyInput.value.trim();
    const ok = val.length > 30; // OR keys are long
    statusEl.textContent = ok ? '✓ Chave configurada' : '🔑 Sem chave';
    statusEl.className = 'provider-status ' + (ok ? 'ok' : 'empty');
  }

  selectEl.addEventListener('change', () => {
    autoSelectedModel = null; // escolha explícita do usuário
    store.set({ model: selectEl.value });
  });
  refreshBtn?.addEventListener('click', () => refreshModels({ force: true, notify: true }));

  keyInput.addEventListener('input', () => {
    const s = store.get();
    const newKeys = { ...s.apiKeys, openrouter: keyInput.value.trim() };
    store.set({ apiKeys: newKeys });
    updateKeyStatus();
  });

  initProvider();
}

/* ── Router ── */
function setupRouter() {
  const content = document.getElementById('page-content');

  router.before((path) => {
    // Update active sidebar link
    document.querySelectorAll('.sidebar-link').forEach(link => {
      link.classList.toggle('active', link.dataset.route === path);
    });
    // Close mobile sidebar
    document.getElementById('sidebar')?.classList.remove('open');
    return true;
  });

  router.on('/', () => renderDashboard(content));
  router.on('/persona', () => renderPersonaGenerator(content));
  router.on('/interview', () => renderInterview(content));
  router.on('/trends', () => renderTrend(content));
  router.on('/library', () => renderLibrary(content));
  router.on('/synthesis', () => renderSynthesis(content));

  router.start();
}

/* ── Mobile Menu ── */
function setupMobileMenu() {
  document.getElementById('mobile-toggle')?.addEventListener('click', (e) => {
    const sidebar = document.getElementById('sidebar');
    const open = sidebar?.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(Boolean(open)));
  });
}

/* ── Theme Toggle ── */
function setupTheme() {
  const saved = localStorage.getItem('personacraft_theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'dark'); // default dark
  applyTheme(theme);

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'light' ? 'dark' : 'light';
    applyTheme(next);
    localStorage.setItem('personacraft_theme', next);
  });
}

function applyTheme(theme) {
  if (theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.textContent = theme === 'light' ? '☀️' : '🌙';
    btn.setAttribute(
      'aria-label',
      theme === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro',
    );
  }
}

/* ── Boot ── */
document.addEventListener('DOMContentLoaded', init);
