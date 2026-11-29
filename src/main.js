/* ═══════════════════════════════════════════
   PersonaCraft — Main Entry Point
   ═══════════════════════════════════════════ */

import './styles/index.css';
import { router } from './core/router.js';
import { store } from './core/store.js';
import { PROVIDERS } from './core/ai-provider.js';
import { renderDashboard } from './pages/dashboard.js';
import { renderPersonaGenerator } from './pages/persona-generator.js';
import { renderInterview } from './pages/interview.js';
import { renderTrend } from './pages/trend.js';
import { renderLibrary } from './pages/library.js';

/* ── Initialize App ── */
function init() {
  renderShell();
  setupTheme();
  setupProviderBar();
  setupRouter();
  setupMobileMenu();
}

/* ── App Shell ── */
function renderShell() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="aurora"></div>
    <div class="grain"></div>
    <button class="mobile-toggle" id="mobile-toggle">☰</button>
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-header">
          <div class="sidebar-logo">Persona<span>Craft</span></div>
          <button class="theme-toggle" id="theme-toggle" title="Alternar tema">🌙</button>
        </div>
        <nav class="sidebar-nav">
          <div class="sidebar-section">
            <div class="sidebar-section-title">Menu</div>
            <a href="#/" class="sidebar-link" data-route="/">
              <span class="sidebar-icon">🏠</span> Dashboard
            </a>
            <a href="#/persona" class="sidebar-link" data-route="/persona">
              <span class="sidebar-icon">✨</span> Nova Persona
            </a>
            <a href="#/interview" class="sidebar-link" data-route="/interview">
              <span class="sidebar-icon">💬</span> Entrevista Sintética
            </a>
            <a href="#/trends" class="sidebar-link" data-route="/trends">
              <span class="sidebar-icon">🔭</span> Tendências
            </a>
          </div>
          <div class="sidebar-section">
            <div class="sidebar-section-title">Acervo</div>
            <a href="#/library" class="sidebar-link" data-route="/library">
              <span class="sidebar-icon">📚</span> Biblioteca
            </a>
          </div>
        </nav>
        <div class="sidebar-footer" id="sidebar-provider">
          <div style="margin-bottom:8px">
            <div class="provider-label" style="margin-bottom:6px">Provedor de IA</div>
            <div class="provider-pills" id="provider-pills"></div>
          </div>
          <select id="model-select" class="provider-model-select" style="width:100%;margin-bottom:8px"></select>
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

  // Hide pills since only OpenRouter is used
  if (pillsEl) pillsEl.style.display = 'none';

  function updateKeyInput() {
    const s = store.get();
    keyInput.value = s.apiKeys.openrouter || '';
    updateKeyStatus();
  }

  function initProvider() {
    const cfg = PROVIDERS.openrouter;
    store.set({ provider: 'openrouter' });

    // Update models
    selectEl.innerHTML = cfg.models.map(m => `<option value="${m.value}">${m.label}</option>`).join('');
    const currentModel = store.getKey('model');
    
    if (cfg.models.some(m => m.value === currentModel)) {
      selectEl.value = currentModel;
    } else {
      const defaultModel = cfg.models[0].value;
      store.set({ model: defaultModel });
      selectEl.value = defaultModel;
    }

    // Update hints
    keyInput.placeholder = cfg.placeholder;
    hintEl.innerHTML = `Obtenha em: <a href="${cfg.link}" target="_blank" rel="noopener noreferrer">${cfg.linkLabel}</a>`
      + `<br>🔒 A chave fica só neste navegador (localStorage). Use uma chave com limite de crédito.`;
    
    updateKeyInput();
  }

  function updateKeyStatus() {
    const val = keyInput.value.trim();
    const ok = val.length > 30; // OR keys are long
    statusEl.textContent = ok ? '✓ Chave configurada' : '🔑 Sem chave';
    statusEl.className = 'provider-status ' + (ok ? 'ok' : 'empty');
  }

  selectEl.addEventListener('change', () => store.set({ model: selectEl.value }));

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

  router.start();
}

/* ── Mobile Menu ── */
function setupMobileMenu() {
  document.getElementById('mobile-toggle')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.toggle('open');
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
  if (btn) btn.textContent = theme === 'light' ? '☀️' : '🌙';
}

/* ── Boot ── */
document.addEventListener('DOMContentLoaded', init);
