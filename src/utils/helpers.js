/* ═══════════════════════════════════════════
   PersonaCraft — Helper Utilities
   ═══════════════════════════════════════════ */

/** Create an element from an HTML string */
export function html(strings, ...vals) {
  const str = strings.reduce((acc, s, i) => acc + s + (vals[i] ?? ''), '');
  const template = document.createElement('template');
  template.innerHTML = str.trim();
  return template.content.firstChild;
}

/** Mount HTML content into a container */
export function mount(container, htmlContent) {
  if (typeof container === 'string') {
    container = document.querySelector(container);
  }
  if (!container) return;
  container.innerHTML = typeof htmlContent === 'string' ? htmlContent : '';
}

/** Idade é opcional: devolve "34 anos" / "34a" ou '' quando ausente. */
export function ageLabel(age, { short = false } = {}) {
  const n = Number(age);
  if (!Number.isFinite(n) || n <= 0) return '';
  const value = Math.round(n);
  return short ? `${value}a` : `${value} anos`;
}

/** Format date as locale string */
export function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Format relative time */
export function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes}min atrás`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h atrás`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d atrás`;
  return formatDate(dateStr);
}

/** Debounce a function */
export function debounce(fn, ms = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

/** Show a toast notification */
/**
 * Toast de notificação.
 * @param {string} message
 * @param {'success'|'error'|'info'|'warning'} type
 * @param {number} duration
 * @param {{label: string, onClick: () => void}} [action] botão de ação (ex.: "Tentar de novo")
 */
export function showToast(message, type = 'success', duration = 3000, action = null) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.style.cssText = 'position:fixed;top:20px;right:20px;z-index:400;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
    document.body.appendChild(container);
  }

  const colors = {
    success: { bg: 'var(--success-dim)', border: 'rgba(16,185,129,0.3)', color: 'var(--success)', icon: '✓' },
    error: { bg: 'var(--danger-dim)', border: 'rgba(239,68,68,0.3)', color: 'var(--danger)', icon: '✕' },
    info: { bg: 'var(--info-dim)', border: 'rgba(59,130,246,0.3)', color: '#93C5FD', icon: 'ℹ' },
    warning: { bg: 'var(--warning-dim)', border: 'rgba(245,158,11,0.3)', color: 'var(--amber-400)', icon: '⚠' },
  };

  const c = colors[type] || colors.info;
  const toast = document.createElement('div');
  toast.style.cssText = `
    background:${c.bg};border:1px solid ${c.border};color:${c.color};
    padding:10px 16px;border-radius:var(--radius-sm);font-size:13px;
    font-family:var(--font-body);pointer-events:auto;
    animation:toast-in 0.3s var(--ease-out) both;
    display:flex;align-items:center;gap:8px;
    backdrop-filter:blur(12px);
  `;
  const icon = document.createElement('span');
  icon.textContent = c.icon;
  const text = document.createElement('span');
  text.textContent = message; // sempre texto: mensagens de erro podem conter conteúdo da IA
  toast.appendChild(icon);
  toast.appendChild(text);

  if (action?.label && typeof action.onClick === 'function') {
    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'btn btn-ghost btn-sm';
    actionBtn.style.cssText = 'margin-left:6px;white-space:nowrap;pointer-events:auto;';
    actionBtn.textContent = action.label;
    actionBtn.addEventListener('click', () => {
      toast.remove();
      action.onClick();
    });
    toast.appendChild(actionBtn);
  }

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toast-out 0.3s var(--ease-out) both';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

/**
 * Mensagem de erro persistente com botão opcional de nova tentativa.
 * Usada nos painéis onde o erro precisa ficar visível (e não só num toast).
 */
export function showInlineError(element, message, onRetry = null) {
  if (!element) return;
  element.textContent = '';
  element.style.display = 'block';

  const text = document.createElement('span');
  text.textContent = message;
  element.appendChild(text);

  if (typeof onRetry === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-ghost btn-sm';
    btn.style.cssText = 'margin-left:10px;';
    btn.textContent = 'Tentar de novo';
    btn.addEventListener('click', () => {
      element.style.display = 'none';
      onRetry();
    });
    element.appendChild(btn);
  }
}

/** Literacy map */
export const LITERACY_MAP = {
  iniciante: '🟡 Iniciante',
  intermediário: '🟠 Intermediário',
  avançado: '🟢 Avançado',
};

/** OCEAN labels */
export const OCEAN_KEYS = ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'];
export const OCEAN_SHORT = { openness: 'O', conscientiousness: 'C', extraversion: 'E', agreeableness: 'A', neuroticism: 'N' };
export const OCEAN_FULL = { openness: 'Abertura', conscientiousness: 'Conscienciosidade', extraversion: 'Extroversão', agreeableness: 'Amabilidade', neuroticism: 'Neuroticismo' };
