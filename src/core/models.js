/* ═══════════════════════════════════════════
   PersonaCraft — Catálogo de modelos da OpenRouter
   ═══════════════════════════════════════════

   A lista de modelos é pública (não exige chave) e muda com frequência:
   em vez de manter IDs no código (que saem do ar), buscamos em
   https://openrouter.ai/api/v1/models e guardamos em cache por 24 h.
   Se a rede falhar, usamos o cache antigo e, sem cache, um fallback mínimo.
*/

const CACHE_KEY = 'personacraft_models_v1';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MODELS_URL = 'https://openrouter.ai/api/v1/models';
const MAX_OPTIONS = 250;

/** Lista mínima usada apenas quando não há cache nem rede. */
export const FALLBACK_MODELS = [
  { value: 'google/gemini-2.0-flash-001', label: 'Gemini 2.0 Flash', free: false },
  { value: 'deepseek/deepseek-chat', label: 'DeepSeek Chat', free: false },
  { value: 'meta-llama/llama-3.3-70b-instruct', label: 'Llama 3.3 70B Instruct', free: false },
  { value: 'meta-llama/llama-3.1-8b-instruct:free', label: 'Llama 3.1 8B Instruct · FREE', free: true },
];

/** IDs antigos que só existiam na lista fixa anterior. */
export const LEGACY_DEFAULT_MODELS = new Set([
  '', 'claude-3-5-sonnet-latest', 'gpt-4o-mini',
]);

const isFreeModel = (model) => {
  const pricing = model?.pricing || {};
  const zero = (v) => v === 0 || v === '0' || v === '0.0' || v === '0.00';
  return zero(pricing.prompt) && zero(pricing.completion);
};

function formatContext(contextLength) {
  const n = Number(contextLength);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 1000) return `${Math.round(n / 1000)}k ctx`;
  return `${n} ctx`;
}

/** Converte um item da API em opção de <select>. */
export function toOption(model) {
  const free = isFreeModel(model);
  const name = String(model?.name || model?.id || '').trim();
  const context = formatContext(model?.context_length);
  const cleanName = name.replace(/\s*\(free\)\s*$/i, '').trim();

  const hasPricing = Boolean(model?.pricing)
    && model.pricing.prompt != null
    && model.pricing.completion != null;
  const promptPrice = Number(model?.pricing?.prompt);
  const completionPrice = Number(model?.pricing?.completion);
  const pricing = hasPricing && Number.isFinite(promptPrice) && Number.isFinite(completionPrice)
    ? { prompt: promptPrice, completion: completionPrice }
    : null;

  return {
    value: String(model?.id || '').trim(),
    label: [cleanName, context, free ? 'FREE' : ''].filter(Boolean).join(' · '),
    free,
    contextLength: Number(model?.context_length) || 0,
    // preços por token, como a OpenRouter devolve (USD). Null quando o catálogo não informa.
    pricing,
  };
}

/** Normaliza o payload da API e ordena: gratuitos primeiro, depois A-Z. */
export function mapApiModels(payload) {
  const list = Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload) ? payload : [];

  const seen = new Set();
  const options = list
    .filter(model => model && typeof model.id === 'string' && model.id.trim())
    .map(toOption)
    .filter(option => {
      if (!option.value || seen.has(option.value)) return false;
      seen.add(option.value);
      return true;
    })
    .sort((a, b) => (Number(b.free) - Number(a.free)) || a.label.localeCompare(b.label, 'pt-BR'));

  return options.slice(0, MAX_OPTIONS);
}

export function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.models) || !parsed.models.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCache(models) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ models, fetchedAt: Date.now() }));
  } catch { /* quota cheia: seguimos sem cache */ }
}

export function isCacheFresh(cache) {
  return !!cache && Number.isFinite(cache.fetchedAt) && (Date.now() - cache.fetchedAt) < CACHE_TTL_MS;
}

/**
 * Busca o catálogo de modelos.
 * @returns {Promise<{models: Array, source: 'cache'|'network'|'cache-stale'|'fallback', fetchedAt: number|null, error?: Error}>}
 */
export async function fetchModels({ force = false, signal, timeoutMs = 10000 } = {}) {
  const cache = readCache();
  if (!force && isCacheFresh(cache)) {
    return { models: cache.models, source: 'cache', fetchedAt: cache.fetchedAt };
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch(MODELS_URL, {
      signal: controller.signal,
      headers: { 'X-Title': 'PersonaCraft' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const models = mapApiModels(await res.json());
    if (!models.length) throw new Error('catálogo vazio');

    writeCache(models);
    return { models, source: 'network', fetchedAt: Date.now() };
  } catch (err) {
    const error = timedOut ? new Error('tempo esgotado ao buscar modelos') : err;
    if (cache?.models?.length) {
      return { models: cache.models, source: 'cache-stale', fetchedAt: cache.fetchedAt, error };
    }
    return { models: FALLBACK_MODELS, source: 'fallback', fetchedAt: null, error };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
