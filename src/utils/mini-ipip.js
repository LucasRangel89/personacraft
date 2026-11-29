/* ═══════════════════════════════════════════
   PersonaCraft — Mini-IPIP (Donnellan et al., 2006)
   ═══════════════════════════════════════════

   Inventário curto de 20 itens (4 por traço, 2 invertidos por traço) usado para
   derivar o OCEAN de forma auditável: o modelo responde em personagem e a nota
   é calculada aqui — não escolhida por ele.

   Escala Likert 1-5; escore por traço soma 4-20 e é convertido para 0-100
   (`(soma - 4) / 16 * 100`). Não é avaliação clínica.
*/

import { OCEAN_KEYS } from '../core/schemas.js';

export const MINI_IPIP_ITEMS = [
  { id: 1, trait: 'extraversion', reverse: false, text: 'Sou a alma da festa.' },
  { id: 2, trait: 'agreeableness', reverse: false, text: 'Tenho compaixão pelos sentimentos dos outros.' },
  { id: 3, trait: 'conscientiousness', reverse: false, text: 'Faço as tarefas domésticas logo, sem procrastinar.' },
  { id: 4, trait: 'neuroticism', reverse: false, text: 'Tenho mudanças de humor frequentes.' },
  { id: 5, trait: 'openness', reverse: false, text: 'Tenho uma imaginação vívida.' },
  { id: 6, trait: 'extraversion', reverse: true, text: 'Falo pouco com as outras pessoas.' },
  { id: 7, trait: 'agreeableness', reverse: true, text: 'Tenho pouco interesse nos problemas dos outros.' },
  { id: 8, trait: 'conscientiousness', reverse: true, text: 'Esqueço de colocar as coisas de volta no lugar.' },
  { id: 9, trait: 'neuroticism', reverse: true, text: 'Fico relaxado(a) a maior parte do tempo.' },
  { id: 10, trait: 'openness', reverse: true, text: 'Tenho dificuldade em entender ideias abstratas.' },
  { id: 11, trait: 'extraversion', reverse: false, text: 'Gosto de chamar atenção.' },
  { id: 12, trait: 'agreeableness', reverse: false, text: 'Tenho um coração mole.' },
  { id: 13, trait: 'conscientiousness', reverse: false, text: 'Gosto de ordem.' },
  { id: 14, trait: 'neuroticism', reverse: false, text: 'Fico irritado(a) facilmente.' },
  { id: 15, trait: 'openness', reverse: false, text: 'Sou cheio(a) de ideias.' },
  { id: 16, trait: 'extraversion', reverse: true, text: 'Fico quieto(a) quando estou com estranhos.' },
  { id: 17, trait: 'agreeableness', reverse: true, text: 'Não me interesso muito pelas outras pessoas.' },
  { id: 18, trait: 'conscientiousness', reverse: true, text: 'Deixo minhas coisas espalhadas.' },
  { id: 19, trait: 'neuroticism', reverse: true, text: 'Raramente me sinto deprimido(a).' },
  { id: 20, trait: 'openness', reverse: true, text: 'Não me interesso por ideias abstratas.' },
];

export const MINI_IPIP_TRAIT_LABELS = {
  openness: 'Abertura',
  conscientiousness: 'Conscienciosidade',
  extraversion: 'Extroversão',
  agreeableness: 'Amabilidade',
  neuroticism: 'Neuroticismo',
};

const LIKERT_MIN = 1;
const LIKERT_MAX = 5;

/**
 * Calcula o escore OCEAN (0-100) a partir das 20 respostas.
 * @param {number[]} answers 20 inteiros de 1 a 5, na ordem de MINI_IPIP_ITEMS
 * @returns {{ openness: number, conscientiousness: number, extraversion: number, agreeableness: number, neuroticism: number }}
 */
export function scoreMiniIPIP(answers) {
  if (!Array.isArray(answers) || answers.length !== MINI_IPIP_ITEMS.length) {
    throw new Error(`mini-IPIP espera 20 respostas, recebeu ${Array.isArray(answers) ? answers.length : 'nenhuma'}`);
  }

  const values = answers.map((value) => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < LIKERT_MIN || n > LIKERT_MAX) {
      throw new Error('cada resposta do mini-IPIP deve ser um inteiro de 1 a 5');
    }
    return n;
  });

  const sums = Object.fromEntries(OCEAN_KEYS.map(trait => [trait, 0]));
  MINI_IPIP_ITEMS.forEach((item, index) => {
    const value = item.reverse ? (LIKERT_MAX + LIKERT_MIN) - values[index] : values[index];
    sums[item.trait] += value;
  });

  return Object.fromEntries(OCEAN_KEYS.map((trait) => {
    const raw = sums[trait];
    const score = ((raw - 4) / 16) * 100;
    return [trait, Math.max(0, Math.min(100, Math.round(score)))];
  }));
}
