/* ═══════════════════════════════════════════
   PersonaCraft — Desenho do estudo (T18)
   Pergunta → objetivo → recorte → roteiro.
   O plano é declarado, não validado: nunca vira medida de representatividade.
   ═══════════════════════════════════════════ */

export const GUIDE_MAX = 10;
export const GUIDE_STEP_MAX = 160;

const str = (value) => (typeof value === 'string' ? value.trim() : '');

/** Remove acentos/caixa só para comparar itens do roteiro. */
function fold(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Normaliza o roteiro: uma pergunta por item, sem marcadores, sem duplicatas,
 * limitado a GUIDE_MAX itens de GUIDE_STEP_MAX caracteres.
 * @param {string[]|string|undefined} input
 * @returns {string[]}
 */
export function normalizeGuide(input) {
  const raw = Array.isArray(input)
    ? input
    : String(input ?? '').split(/\r?\n/);

  const guide = [];
  for (const entry of raw) {
    let text = str(String(entry ?? ''))
      .replace(/^\s*(?:[-*•–]|\d+[.)])\s*/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    if (text.length > GUIDE_STEP_MAX) text = `${text.slice(0, GUIDE_STEP_MAX).trimEnd()}…`;

    const key = fold(text);
    if (guide.some(item => fold(item) === key)) continue;

    guide.push(text);
    if (guide.length >= GUIDE_MAX) break;
  }
  return guide;
}

/** Roteiro como texto editável (uma pergunta por linha). */
export function guideToText(guide) {
  return normalizeGuide(guide).join('\n');
}

/**
 * @param {object} [raw]
 * @returns {{ question: string, objective: string, guide: string[] }}
 */
export function normalizeStudy(raw) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  return {
    question: str(src.question ?? src.pergunta),
    objective: str(src.objective ?? src.objetivo ?? src.research_goal),
    guide: normalizeGuide(src.guide ?? src.roteiro ?? src.script),
  };
}

/** O estudo tem algum conteúdo declarado? */
export function hasStudy(study) {
  const s = normalizeStudy(study);
  return Boolean(s.question || s.objective || s.guide.length);
}

/**
 * Avisos mostrados antes de gerar. Não bloqueiam: o pesquisador pode seguir
 * só com o objetivo, mas o app registra o que falta no plano.
 * @param {object} study
 * @returns {string[]}
 */
export function studyWarnings(study) {
  const s = normalizeStudy(study);
  const warnings = [];
  if (!s.question) warnings.push('Sem pergunta de pesquisa — o estudo não tem um critério declarado para avaliar o resultado.');
  if (!s.guide.length) warnings.push('Sem roteiro — a entrevista usará perguntas genéricas.');
  return warnings;
}

/** Valida a resposta do modelo ao sugerir roteiro. */
export function validateGuideResponse(data) {
  const guide = normalizeGuide(data?.guide ?? data?.roteiro ?? data?.questions ?? data);
  if (guide.length < 3) throw new Error('roteiro com menos de 3 perguntas');
  return { guide };
}

/** Bloco do plano sem o recorte (usado onde o recorte já tem seção própria). */
export function studyPlanMarkdown(studyRaw) {
  const s = normalizeStudy(studyRaw);
  if (!hasStudy(s)) return '';
  const lines = [
    '### Estudo',
    `**Pergunta:** ${s.question || 'Não declarada.'}`,
  ];
  if (s.objective) lines.push(`**Objetivo:** ${s.objective}`);
  lines.push('', '**Roteiro:**');
  lines.push(...(s.guide.length ? s.guide.map((item, i) => `${i + 1}. ${item}`) : ['Não definido.']));
  lines.push('', '_Plano declarado pelo pesquisador; não é evidência._');
  return lines.join('\n');
}

/**
 * Bloco Markdown do desenho do estudo, usado no export da entrevista e da persona.
 * Sempre declara o que falta em vez de inventar.
 * @param {object} studyRaw
 * @param {{region?:string, income?:string, accessibility?:string}} [frameRaw]
 * @returns {string}
 */
export function studyMarkdown(studyRaw, frameRaw) {
  const study = normalizeStudy(studyRaw);
  const frame = (frameRaw && typeof frameRaw === 'object') ? frameRaw : {};
  const frameEntries = [
    ['Região', str(frame.region)],
    ['Faixa de renda', str(frame.income)],
    ['Acessibilidade', str(frame.accessibility)],
  ].filter(([, value]) => value);

  const guide = study.guide.length
    ? study.guide.map((item, i) => `${i + 1}. ${item}`).join('\n')
    : 'Não definido.';

  return `### Desenho do estudo

**Pergunta de pesquisa:** ${study.question || 'Não declarada.'}
**Objetivo:** ${study.objective || 'Não declarado.'}
**Recorte:** ${frameEntries.length ? frameEntries.map(([label, value]) => `${label}: ${value}`).join(' · ') : 'Não declarado.'}

**Roteiro:**
${guide}

_Plano declarado pelo pesquisador. Um perfil sintético não representa a população._`;
}
