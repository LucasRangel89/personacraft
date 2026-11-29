/* ═══════════════════════════════════════════
   PersonaCraft — Visualização de streaming
   ═══════════════════════════════════════════

   Mostra um texto que ainda está sendo gerado, com cursor, contador de
   caracteres e botão "Parar". Usado pelo relatório da entrevista e pelo
   relatório de tendências.

   O texto vem da IA: entra sempre escapado (nunca como HTML).
*/

import { escapeHtml } from '../utils/safe-html.js';

const raf = (fn) => (typeof requestAnimationFrame === 'function'
  ? requestAnimationFrame(fn)
  : setTimeout(fn, 16));

const cancelRaf = (id) => {
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id);
  else clearTimeout(id);
};

/**
 * Prepara um card para receber texto em streaming.
 * @param {HTMLElement} cardEl
 * @param {{ label?: string, stopLabel?: string }} [options]
 * @returns {{
 *   onStop: (fn: () => void) => void,
 *   update: (text: string) => void,
 *   finish: () => void,
 *   aborted: boolean,
 * } | null}
 */
export function createStreamingView(cardEl, { label = 'Gerando…', stopLabel = '⏹ Parar' } = {}) {
  if (!cardEl) return null;

  cardEl.classList.add('streaming-card');
  cardEl.innerHTML = `
    <div class="stream-status" role="status">
      <span class="stream-dot" aria-hidden="true"></span>
      <span class="stream-label">${escapeHtml(label)}</span>
      <button type="button" class="btn btn-ghost btn-sm stream-stop">${escapeHtml(stopLabel)}</button>
    </div>
    <div class="stream-body">
      <span class="stream-text"></span><span class="stream-caret" aria-hidden="true">▍</span>
    </div>
    <div class="stream-meta" aria-hidden="true"></div>
  `;

  const textEl = cardEl.querySelector('.stream-text');
  const metaEl = cardEl.querySelector('.stream-meta');
  const statusEl = cardEl.querySelector('.stream-status');
  const stopBtn = cardEl.querySelector('.stream-stop');

  let pending = null;
  let frame = 0;
  let aborted = false;

  const render = (text) => {
    textEl.innerHTML = escapeHtml(text).replace(/\n/g, '<br>');
    metaEl.textContent = `${text.length.toLocaleString('pt-BR')} caracteres recebidos`;
  };

  const flush = () => {
    frame = 0;
    if (pending === null) return;
    render(pending);
    pending = null;
  };

  stopBtn.addEventListener('click', () => {
    if (aborted) return;
    aborted = true;
    stopBtn.disabled = true;
    stopBtn.textContent = 'Interrompendo…';
    statusEl.classList.add('stream-stopping');
    cardEl.dispatchEvent(new CustomEvent('stream:stop', { bubbles: true }));
  });

  return {
    onStop(fn) {
      if (typeof fn === 'function') cardEl.addEventListener('stream:stop', fn, { once: true });
    },
    update(text) {
      pending = String(text ?? '');
      if (!frame) frame = raf(flush);
    },
    finish() {
      if (frame) cancelRaf(frame);
      frame = 0;
      if (pending !== null) render(pending);
      pending = null;
      statusEl?.remove();
      cardEl.querySelector('.stream-caret')?.remove();
      metaEl?.remove();
      cardEl.classList.remove('streaming-card');
    },
    get aborted() { return aborted; },
  };
}
