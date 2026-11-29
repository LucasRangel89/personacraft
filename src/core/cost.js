/* ═══════════════════════════════════════════
   PersonaCraft — Estimativa de tokens e custo (F5)
   É um teto, não uma fatura: usa ~4 caracteres por token, o prompt que será
   enviado e o máximo de tokens de saída. O valor real depende do provedor.
   Sem preço no catálogo, não inventamos número.
   ═══════════════════════════════════════════ */

import { readCache, FALLBACK_MODELS } from './models.js';

const CHARS_PER_TOKEN = 4;
const MESSAGE_OVERHEAD = 4;

/** Preços por token do modelo atual (USD), quando o catálogo informa. */
export function findModelPricing(modelId) {
  const fromCache = (readCache()?.models || []).find(model => model?.value === modelId);
  const model = fromCache || FALLBACK_MODELS.find(item => item.value === modelId);
  return model?.pricing || null;
}

export function estimateTokens(text) {
  const value = String(text ?? '');
  if (!value) return 0;
  return Math.ceil(value.length / CHARS_PER_TOKEN);
}

/**
 * @param {{modelId?:string, system?:string, messages?:Array<{content?:string}>, maxTokens?:number}} options
 * @returns {{promptTokens:number, completionTokens:number, totalTokens:number, usd:number, free:boolean, pricing:object}|null}
 *   `null` quando o catálogo não traz preço — melhor ausência do que precisão falsa.
 */
export function estimateCost({ modelId = '', system = '', messages = [], maxTokens = 0 } = {}) {
  const pricing = findModelPricing(modelId);
  if (!pricing) return null;

  const messageTokens = (Array.isArray(messages) ? messages : [])
    .reduce((sum, message) => sum + estimateTokens(message?.content) + MESSAGE_OVERHEAD, 0);
  const promptTokens = estimateTokens(system) + messageTokens;
  const completionTokens = Math.max(0, Math.floor(Number(maxTokens) || 0));

  const usd = promptTokens * Number(pricing.prompt || 0) + completionTokens * Number(pricing.completion || 0);

  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    usd,
    free: usd === 0,
    pricing,
  };
}

export function formatUsd(usd) {
  const value = Number(usd);
  if (!Number.isFinite(value) || value < 0) return '';
  if (value === 0) return 'grátis (modelo free)';
  if (value < 0.01) return `≤ US$ ${value.toFixed(4)}`;
  return `≤ US$ ${value.toFixed(2)}`;
}

export function formatTokens(tokens) {
  const n = Number(tokens);
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace('.', ',')}k`;
  return String(Math.round(n));
}

/** Frase curta para loader/streaming. String vazia quando não há preço. */
export function estimateLabel(options) {
  const estimate = estimateCost(options);
  if (!estimate) return '';
  return `teto estimado: ${formatUsd(estimate.usd)} · ~${formatTokens(estimate.totalTokens)} tokens`;
}

/** Junta a estimativa ao texto de carregamento, sem esconder o estado. */
export function withEstimate(label, options) {
  const cost = estimateLabel(options);
  return cost ? `${label} · ${cost}` : label;
}
