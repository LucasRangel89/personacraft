/* ═══════════════════════════════════════════
   PersonaCraft — Calibração do OCEAN (T4)
   ═══════════════════════════════════════════

   A persona é gerada primeiro; depois o modelo responde o mini-IPIP em
   personagem e o escore é calculado localmente. Se a segunda chamada falhar,
   o perfil continua utilizável com o OCEAN estimado e o método fica registrado
   (`ocean_method`), para o card e o export não prometerem medição que não houve.
*/

import { callAIJSON } from './ai-provider.js';
import { validateMiniIPIPAnswers, SCHEMA_HINTS } from './schemas.js';
import { MINI_IPIP_SYSTEM, buildMiniIPIPUserMessage } from '../prompts/mini-ipip-system.js';
import { scoreMiniIPIP } from '../utils/mini-ipip.js';

/**
 * @param {object} persona perfil já validado (com bio, dores, etc.)
 * @param {{ ask?: Function, maxTokens?: number }} [options] `ask` injetável nos testes
 * @returns {Promise<object>} persona com `ocean` recalculado e `ocean_method`
 */
export async function calibrateOceanWithMiniIPIP(persona, { ask = callAIJSON, maxTokens = 700 } = {}) {
  try {
    const { answers } = await ask(
      MINI_IPIP_SYSTEM,
      [{ role: 'user', content: buildMiniIPIPUserMessage(persona) }],
      maxTokens,
      { validate: validateMiniIPIPAnswers, schemaHint: SCHEMA_HINTS.miniIPIP },
    );
    return { ...persona, ocean: scoreMiniIPIP(answers), ocean_method: 'mini-ipip' };
  } catch (error) {
    console.warn('[OCEAN] mini-IPIP indisponível; mantendo OCEAN estimado:', error?.message || error);
    return { ...persona, ocean_method: persona?.ocean_method === 'declarado' ? 'declarado' : 'estimado' };
  }
}
