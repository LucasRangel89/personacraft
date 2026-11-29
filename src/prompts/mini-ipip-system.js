/* ═══════════════════════════════════════════
   PersonaCraft — Mini-IPIP System Prompt
   ═══════════════════════════════════════════

   Segunda etapa da geração: o modelo responde o inventário COMO a persona.
   O escore é calculado no cliente (`utils/mini-ipip.js`) — o modelo não escolhe
   o OCEAN final, o que torna o número rastreável.
*/

import { MINI_IPIP_ITEMS } from '../utils/mini-ipip.js';

export const MINI_IPIP_SYSTEM = `Você responde um inventário de personalidade Mini-IPIP ENCARNADO na persona descrita.

COMO RESPONDER:
- Use a escala 1 a 5 (1 = discordo fortemente, 5 = concordo fortemente).
- Responda como a PESSOA responderia sobre si mesma, com base no cotidiano, nas dores e no jeito de agir dela.
- NÃO tente reproduzir os números atuais de OCEAN do perfil: isso tornaria o inventário circular. Responda com honestidade de personagem.
- Se o perfil for ambíguo, escolha o que a biografia e as falas sustentam.
- Não invente fatos novos sobre a pessoa.

Retorne SOMENTE JSON válido, sem markdown e sem texto extra:
{"answers": [20 inteiros de 1 a 5 na ordem dos itens]}`;

export function buildMiniIPIPUserMessage(persona) {
  const p = persona || {};
  const items = MINI_IPIP_ITEMS
    .map(item => `${item.id}. ${item.text}`)
    .join('\n');

  return `PERSONA:
Nome: ${p.name || '—'}
Profissão: ${p.profession || '—'}
Idade: ${p.age || 'não informada'}
Bio: ${p.bio || '—'}
Citação: ${p.quote || '—'}
JTBD: ${p.jtbd || '—'}
Dores: ${(p.pains || []).join('; ') || '—'}
Objetivos: ${(p.goals || []).join('; ') || '—'}
Letramento digital: ${p.digital_literacy || '—'}

ITENS (responda 1 a 5 para cada, na ordem):
${items}`;
}
