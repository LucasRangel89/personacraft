/* ═══════════════════════════════════════════
   PersonaCraft — Leitura dos traços OCEAN
   ═══════════════════════════════════════════

   O OCEAN é gerado pelo modelo, não medido por um inventário validado.
   Por isso a interface mostra **faixas** ("alta", "média", "baixa") como
   informação principal e o número apenas como detalhe técnico.

   Os cortes (≤40 baixa, ≥70 alta) são os mesmos usados para traduzir os
   traços em comportamento no prompt da entrevista — assim card e entrevista
   nunca discordam sobre o que é "alta abertura".
*/

export const OCEAN_TRAITS = ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'];

export const OCEAN_LABELS = {
  openness: 'Abertura',
  conscientiousness: 'Conscienciosidade',
  extraversion: 'Extroversão',
  agreeableness: 'Amabilidade',
  neuroticism: 'Neuroticismo',
};

/** Faixa de um traço: baixa (≤40), média (41–69) ou alta (≥70). */
/** Origem declarada do OCEAN (T4) — exibida no card e no export. */
export const OCEAN_METHOD_LABELS = {
  'mini-ipip': 'Derivado do mini-IPIP (20 itens respondidos em personagem).',
  declarado: 'Valores informados pela pessoa no wizard.',
  estimado: 'Estimado pelo modelo a partir do perfil — não é instrumento psicométrico.',
};

export function oceanBand(value) {
  if (value === null || value === undefined || value === '') {
    return { key: 'indefinida', label: 'não informada' };
  }
  const n = Number(value);
  if (!Number.isFinite(n)) return { key: 'indefinida', label: 'não informada' };
  if (n <= 40) return { key: 'baixa', label: 'baixa' };
  if (n >= 70) return { key: 'alta', label: 'alta' };
  return { key: 'media', label: 'média' };
}

/**
 * Lista os cinco traços com valor limitado a 0–100 e sua faixa.
 * @param {object} ocean
 * @returns {Array<{ key: string, label: string, value: number|null, band: {key:string,label:string} }>}
 */
export function describeOcean(ocean) {
  const source = (ocean && typeof ocean === 'object') ? ocean : {};
  return OCEAN_TRAITS.map((key) => {
    const raw = Number(source[key]);
    const value = Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : null;
    return {
      key,
      label: OCEAN_LABELS[key],
      value,
      band: oceanBand(value),
    };
  });
}

/** Resumo em uma linha (usado em rótulos acessíveis e exportação). */
export function oceanSummary(ocean) {
  return describeOcean(ocean)
    .map(t => `${t.label}: ${t.band.label}${t.value === null ? '' : ` (${t.value})`}`)
    .join(' · ');
}
