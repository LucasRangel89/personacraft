/* ═══════════════════════════════════════════
   PersonaCraft — OpenRouter Exclusive Provider
   ═══════════════════════════════════════════

   Responsabilidades:
   - chamada única (fetch) com timeout via AbortController;
   - retries com backoff exponencial para falhas transitórias;
   - leitura tolerante de JSON gerado pelo modelo (fences, texto ao redor,
     vírgulas sobrando, aspas "inteligentes");
   - `callAIJSON`: parse + validação + uma segunda tentativa pedindo correção.
*/

import { store } from './store.js';

/** OpenRouter configuration */
export const PROVIDERS = {
  openrouter: {
    label: 'OpenRouter (Recomendado)',
    pillClass: 'active-openrouter',
    link: 'https://openrouter.ai/keys',
    linkLabel: 'openrouter.ai/keys',
    placeholder: 'sk-or-v1-...',
    models: [
      { value: 'google/gemini-2.0-flash-001', label: 'Gemini 2.0 Flash (FREE ✨)' },
      { value: 'deepseek/deepseek-chat', label: 'DeepSeek Chat (SOTA Free)' },
      { value: 'meta-llama/llama-3.3-70b-instruct', label: 'Llama 3.3 70B (Pro logic)' },
      { value: 'meta-llama/llama-3.1-8b-instruct:free', label: 'Llama 3.1 8B (Fast Free)' },
      { value: 'qwen/qwen-2-72b-instruct:free', label: 'Qwen 72B (Versatile Free)' },
      { value: 'mistralai/mistral-7b-instruct:free', label: 'Mistral 7B (Lightweight Free)' },
      { value: 'microsoft/phi-3-mini-128k-instruct:free', label: 'Phi-3 Mini (Speed Free)' },
    ],
  },
};

const API_URL = 'https://openrouter.ai/api/v1/chat/completions';

/** Ajustes padrão de resiliência (sobrescrevíveis por chamada). */
export const AI_DEFAULTS = {
  timeoutMs: 60000,
  retries: 2,          // tentativas extras após a primeira
  retryDelayMs: 800,   // base do backoff exponencial
};

/** Erro de IA com metadados úteis para a UI decidir o que fazer. */
export class AIError extends Error {
  constructor(message, { status = 0, retryable = false, raw = null, cause = null } = {}) {
    super(message);
    this.name = 'AIError';
    this.status = status;
    this.retryable = retryable;
    this.raw = raw;
    if (cause) this.cause = cause;
  }
}

/** Get the currently active API key */
export function getApiKey() {
  const keys = store.getKey('apiKeys') || {};
  const key = keys.openrouter || '';

  if (!key || key.trim().length < 10) {
    throw new AIError('Configure sua chave de API do OpenRouter na barra lateral.', { status: 401 });
  }
  return key.trim();
}

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) return reject(new AIError('Requisição cancelada.', { retryable: false }));
  const timer = setTimeout(() => {
    signal?.removeEventListener('abort', onAbort);
    resolve();
  }, ms);
  function onAbort() {
    clearTimeout(timer);
    reject(new AIError('Requisição cancelada.', { retryable: false }));
  }
  signal?.addEventListener('abort', onAbort, { once: true });
});

function backoffDelay(attempt, base) {
  const exponential = base * 2 ** attempt;
  // jitter de até 30% evita rajadas sincronizadas
  return Math.round(exponential * (0.7 + Math.random() * 0.3));
}

function isRetryableStatus(status) {
  return status === 408 || status === 409 || status === 425 || status === 429 || status >= 500;
}

/** Executa UMA requisição, com timeout e cancelamento externo. */
async function requestOnce({ key, model, system, messages, maxTokens, timeoutMs, signal }) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`,
        'X-Title': 'PersonaCraft',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        messages: [{ role: 'system', content: system }, ...messages],
      }),
    });

    if (!res.ok) {
      let detail = '';
      try {
        const json = await res.json();
        detail = json.error?.message || json.error || JSON.stringify(json);
      } catch { detail = res.statusText; }

      if (res.status === 401) {
        throw new AIError('OpenRouter: chave de API inválida ou expirada.', { status: 401 });
      }
      if (res.status === 403) {
        throw new AIError(`OpenRouter: acesso negado para o modelo "${model}". ${detail}`.trim(), { status: 403 });
      }
      if (res.status === 402) {
        throw new AIError('OpenRouter: créditos insuficientes para este modelo. Troque o modelo ou adicione créditos.', { status: 402 });
      }
      if (res.status === 429) {
        throw new AIError('OpenRouter: limite de requisições atingido. Aguarde alguns segundos e tente de novo.', { status: 429, retryable: true });
      }

      throw new AIError(`OpenRouter (${res.status}): ${detail || 'erro inesperado'}`, {
        status: res.status,
        retryable: isRetryableStatus(res.status),
      });
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new AIError('O modelo devolveu uma resposta vazia. Tente novamente ou troque de modelo.', { retryable: true });
    }
    return content;
  } catch (err) {
    if (err instanceof AIError) throw err;
    if (err?.name === 'AbortError') {
      if (timedOut) {
        throw new AIError(`Tempo esgotado (${Math.round(timeoutMs / 1000)}s) sem resposta do modelo. Tente novamente ou troque de modelo.`, { retryable: true });
      }
      throw new AIError('Requisição cancelada.', { retryable: false });
    }
    throw new AIError('Erro de conexão com a OpenRouter. Verifique sua rede e se alguma extensão está bloqueando a requisição.', {
      retryable: true,
      cause: err,
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Centralized AI Caller via OpenRouter.
 * @param {string} system - The system prompt
 * @param {Array} messages - Array of {role, content} objects
 * @param {number} maxTokens - Max output tokens
 * @param {{timeoutMs?:number, retries?:number, retryDelayMs?:number, signal?:AbortSignal}} [options]
 */
export async function callAI(system, messages, maxTokens = 2500, options = {}) {
  const {
    timeoutMs = AI_DEFAULTS.timeoutMs,
    retries = AI_DEFAULTS.retries,
    retryDelayMs = AI_DEFAULTS.retryDelayMs,
    signal,
  } = options;

  const model = store.getKey('model');
  const key = getApiKey();
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      if (attempt > 0) console.info(`[AI] tentativa ${attempt + 1}/${retries + 1} · ${model}`);
      return await requestOnce({ key, model, system, messages, maxTokens, timeoutMs, signal });
    } catch (err) {
      lastError = err instanceof AIError
        ? err
        : new AIError('Erro inesperado ao chamar a IA.', { cause: err });

      const canRetry = lastError.retryable && attempt < retries && !signal?.aborted;
      if (!canRetry) break;
      await sleep(backoffDelay(attempt, retryDelayMs), signal);
    }
  }

  console.error('[AI] Falha definitiva:', lastError);
  throw lastError;
}

/* ── Leitura tolerante de JSON ─────────────────────────────── */

/** Extrai o primeiro objeto/array balanceado, respeitando strings e escapes. */
function extractJSON(text) {
  const start = text.search(/[{[]/);
  if (start === -1) return null;

  const open = text[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return text.slice(start); // truncado — a reparação ainda pode salvar
}

/** Correções seguras para JSON "quase válido" produzido por modelos. */
function repairJSON(json) {
  return json
    .replace(/^\uFEFF/, '')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/,\s*([}\]])/g, '$1');
}

/**
 * Parse tolerante da resposta da IA.
 * Tenta: texto direto → blocos ```json``` → trecho balanceado → reparos.
 */
export function parseJSON(text) {
  const raw = String(text ?? '').trim();
  if (!raw) throw new AIError('A IA retornou uma resposta vazia.', { retryable: true, raw: text });

  const fenced = [...raw.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map(m => m[1]);
  const candidates = [...fenced, raw];

  for (const candidate of candidates) {
    for (const variant of [candidate.trim(), repairJSON(candidate.trim())]) {
      if (!variant) continue;
      try {
        return JSON.parse(variant);
      } catch { /* segue para a extração */ }
    }

    const extracted = extractJSON(candidate);
    if (!extracted) continue;
    for (const variant of [extracted, repairJSON(extracted)]) {
      try {
        return JSON.parse(variant);
      } catch { /* tenta a próxima estratégia */ }
    }
  }

  console.error('[AI] Texto não parseável:', raw.slice(0, 1500));
  throw new AIError('A IA não retornou um JSON válido. Tente novamente.', { retryable: true, raw: text });
}

/**
 * Chamada de IA que já valida o JSON e tenta de novo pedindo correção.
 * @param {string} system
 * @param {Array} messages
 * @param {number} maxTokens
 * @param {{validate?:(data:any)=>any, schemaHint?:string, jsonRetries?:number} & object} [options]
 */
export async function callAIJSON(system, messages, maxTokens = 2500, options = {}) {
  const { validate, schemaHint, jsonRetries = 1, ...callOptions } = options;

  let attempt = 0;
  let lastError;
  let conversation = [...messages];

  while (attempt <= jsonRetries) {
    const raw = await callAI(system, conversation, maxTokens, callOptions);
    try {
      const data = parseJSON(raw);
      return validate ? validate(data) : data;
    } catch (err) {
      lastError = err instanceof AIError
        ? err
        : new AIError(`Resposta fora do formato esperado: ${err.message}`, { retryable: true, raw });

      if (attempt === jsonRetries) break;

      console.info('[AI] Resposta inválida — pedindo correção ao modelo…');
      conversation = [
        ...messages,
        { role: 'assistant', content: String(raw).slice(0, 4000) },
        {
          role: 'user',
          content: `Sua resposta anterior não pôde ser usada (${lastError.message}).`
            + (schemaHint ? ` O formato esperado é: ${schemaHint}.` : '')
            + ' Responda NOVAMENTE apenas com um JSON válido, completo, sem comentários, sem markdown e sem texto fora do JSON.',
        },
      ];
    }
    attempt++;
  }

  throw lastError;
}
