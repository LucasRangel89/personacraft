/* ═══════════════════════════════════════════
   PersonaCraft — Memória da entrevista (T3)
   ═══════════════════════════════════════════

   Lista curta de fatos que a persona já declarou, injetada no system prompt
   para evitar contradições em conversas longas. A extração roda em uma chamada
   curta e separada; se falhar, a entrevista continua sem memória nova.
*/

import { callAIJSON } from './ai-provider.js';
import { validateFactList, SCHEMA_HINTS } from './schemas.js';
import { MEMORY_SYSTEM, buildMemoryUserMessage } from '../prompts/memory-system.js';

export const MEMORY_LIMIT = 15;
const FACT_MAX_LENGTH = 160;

const normalizeFact = (value) => String(value ?? '')
  .replace(/^[-•*]\s*/, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, FACT_MAX_LENGTH);

/**
 * Acrescenta fatos sem duplicar (comparação sem caixa/acentos) e mantém os
 * mais recentes até MEMORY_LIMIT.
 * @param {string[]} memory
 * @param {string[]} facts
 * @returns {string[]} nova lista (não muta a anterior)
 */
export function addFacts(memory, facts) {
  const current = Array.isArray(memory) ? memory.map(normalizeFact).filter(Boolean) : [];
  const key = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const seen = new Set(current.map(key));
  const next = [...current];

  for (const fact of Array.isArray(facts) ? facts : []) {
    const text = normalizeFact(fact);
    if (!text || seen.has(key(text))) continue;
    seen.add(key(text));
    next.push(text);
  }

  return next.slice(-MEMORY_LIMIT);
}

/** Bloco legível (usado no system prompt e em testes). */
export function formatMemory(memory) {
  const facts = Array.isArray(memory) ? memory.filter(Boolean) : [];
  if (!facts.length) return '';
  return facts.map(fact => `- ${fact}`).join('\n');
}

/**
 * Extrai fatos novos de um turno. Erros são silenciosos: memória é melhoria,
 * não pré-requisito para continuar a conversa.
 * @param {{ question?: string, answer?: string }} turn
 * @param {{ ask?: Function }} [options] `ask` injetável nos testes
 * @returns {Promise<string[]>}
 */
export async function extractFacts({ question = '', answer = '' } = {}, { ask = callAIJSON } = {}) {
  try {
    const { facts } = await ask(
      MEMORY_SYSTEM,
      [{ role: 'user', content: buildMemoryUserMessage({ question, answer }) }],
      300,
      { validate: validateFactList, schemaHint: SCHEMA_HINTS.facts },
    );
    return addFacts([], facts);
  } catch (error) {
    console.info('[memória] extração ignorada:', error?.message || error);
    return [];
  }
}
