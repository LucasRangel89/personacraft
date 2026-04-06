/* ═══════════════════════════════════════════
   PersonaCraft — OpenRouter Exclusive Provider
   ═══════════════════════════════════════════ */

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

/** Get the currently active API key */
export function getApiKey() {
  const keys = store.getKey('apiKeys') || {};
  const key = keys.openrouter || '';
  
  if (!key || key.trim().length < 10) {
    throw new Error('Configure sua chave de API do OpenRouter na barra lateral.');
  }
  return key.trim();
}

/** 
 * Centralized AI Caller via OpenRouter
 * @param {string} system - The system prompt
 * @param {Array} messages - Array of {role, content} objects
 * @param {number} maxTokens - Max output tokens
 */
export async function callAI(system, messages, maxTokens = 2500) {
  const model = store.getKey('model');
  const key = getApiKey();

  console.log(`[AI] Calling OpenRouter with model ${model}...`);

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`,
        'X-Title': 'PersonaCraft',
      },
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
      } catch (e) { detail = res.statusText; }

      if (res.status === 401) throw new Error('OpenRouter: Chave de API inválida ou expirada.');
      if (res.status === 429) throw new Error('OpenRouter: Limite de requisições atingido ou créditos insuficientes.');
      
      throw new Error(`OpenRouter Error (${res.status}): ${detail}`);
    }

    const data = await res.json();
    return data.choices[0].message.content;

  } catch (err) {
    console.error('[AI] Request Failed:', err);
    if (err.name === 'TypeError' && err.message.includes('fetch')) {
      throw new Error('Erro de Conexão: O navegador bloqueou a requisição. Certifique-se de que não há extensões bloqueando o OpenRouter.');
    }
    throw err;
  }
}

/** Utility to clean and parse AI JSON responses */
export function parseJSON(text) {
  try {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end === -1) throw new Error('JSON não localizado na resposta da IA.');
    const jsonStr = text.substring(start, end + 1);
    return JSON.parse(jsonStr);
  } catch (e) {
    console.error('[AI] Text to Parse:', text);
    throw new Error('Falha ao processar dados da IA: ' + e.message);
  }
}
