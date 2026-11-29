/* ═══════════════════════════════════════════
   PersonaCraft — Codificação e síntese entre entrevistas (T19)
   O pesquisador marca trechos com temas e uma posição declarada. A síntese
   agrupa os temas por perfil e separa o que converge do que diverge — sem
   tratar frequência como saturação estatística.
   ═══════════════════════════════════════════ */

export const CODE_MAX = 50;
export const QUOTE_MAX = 320;
export const THEME_MAX = 80;

export const STANCES = ['neutra', 'apoia', 'contraria'];

export const STANCE_LABELS = {
  neutra: 'Sem posição',
  apoia: 'A favor',
  contraria: 'Contra',
};

export const CONVERGENCE_LABELS = {
  convergente: 'Convergente entre perfis',
  divergente: 'Divergente entre perfis',
  isolado: 'Só neste perfil',
};

const str = (value) => (typeof value === 'string' ? value.trim() : '');

function clip(value, max) {
  const text = str(value).replace(/\s+/g, ' ');
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

function fold(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function normalizeStance(value) {
  return STANCES.includes(value) ? value : 'neutra';
}

/** @returns {{id:string,turnIndex:number|null,role:string,speaker:string,quote:string,theme:string,stance:string}|null} */
export function normalizeCode(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const quote = clip(raw.quote ?? raw.fala, QUOTE_MAX);
  const theme = clip(raw.theme ?? raw.tema, THEME_MAX);
  if (!quote || !theme) return null;

  const turn = Number(raw.turnIndex ?? raw.turn);
  return {
    id: str(raw.id) || `code-${index + 1}`,
    turnIndex: Number.isFinite(turn) && turn >= 0 ? Math.floor(turn) : null,
    role: str(raw.role) || 'persona',
    speaker: clip(raw.speaker ?? raw.autor, THEME_MAX),
    quote,
    theme,
    stance: normalizeStance(raw.stance ?? raw.posicao),
    codedAt: str(raw.codedAt ?? raw.codificadoEm),
  };
}

/** Códigos de uma entrevista, sem duplicatas e com ids únicos. */
export function normalizeCoding(raw) {
  if (!Array.isArray(raw)) return [];
  const codes = [];
  const seen = new Set();

  for (const entry of raw) {
    const code = normalizeCode(entry, codes.length);
    if (!code) continue;
    const key = `${code.turnIndex}|${fold(code.theme)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    let id = code.id;
    let n = 2;
    while (codes.some(c => c.id === id)) id = `${code.id}-${n++}`;
    codes.push({ ...code, id });

    if (codes.length >= CODE_MAX) break;
  }
  return codes;
}

/**
 * Adiciona um código ao trecho. O mesmo tema no mesmo trecho não duplica.
 * Devolve a lista normalizada (não muta a original).
 */
export function addCode(codingRaw, entry) {
  const coding = normalizeCoding(codingRaw);
  const code = normalizeCode(entry, coding.length);
  if (!code) return coding;

  const duplicate = coding.some(item => item.turnIndex === code.turnIndex && fold(item.theme) === fold(code.theme));
  if (duplicate) return coding;

  let id = code.id;
  let n = 2;
  while (coding.some(item => item.id === id)) id = `${code.id}-${n++}`;

  return [...coding, { ...code, id, codedAt: code.codedAt || new Date().toISOString() }].slice(-CODE_MAX);
}

export function removeCode(codingRaw, id) {
  return normalizeCoding(codingRaw).filter(code => code.id !== id);
}

/** Nome legível da entrevista, sem depender do formato salvo. */
export function interviewLabel(interview) {
  const name = str(interview?.persona?.name) || str(interview?.name).replace(/^Entrevista com /i, '');
  return name ? `Entrevista · ${name}` : 'Entrevista sem nome';
}

/**
 * Agrupa códigos por tema e classifica:
 * - `divergente`: 2+ perfis e posições opostas (a favor × contra);
 * - `convergente`: 2+ perfis com posições compatíveis;
 * - `isolado`: aparece em um só perfil.
 * Isso é leitura do pesquisador, não medida de saturação.
 */
export function buildSynthesis(interviewsRaw) {
  const interviews = (Array.isArray(interviewsRaw) ? interviewsRaw : [])
    .filter(item => item && typeof item === 'object')
    .map(item => ({
      id: str(item.id),
      label: interviewLabel(item),
      personaName: str(item.persona?.name),
      studyQuestion: str(item.study?.question),
      studyFrame: item.persona?.study_frame || item.study_frame || {},
      codes: normalizeCoding(item.coding),
    }));

  const codedInterviews = interviews.filter(item => item.codes.length);
  const groups = new Map();

  for (const interview of codedInterviews) {
    for (const code of interview.codes) {
      const key = fold(code.theme);
      if (!groups.has(key)) groups.set(key, { key, label: code.theme, codes: [] });
      groups.get(key).codes.push({ ...code, interviewId: interview.id, interviewLabel: interview.label });
    }
  }

  const themes = [...groups.values()].map((group) => {
    const profiles = new Set(group.codes.map(code => code.interviewId || code.interviewLabel));
    const stances = new Set(group.codes.map(code => code.stance));
    const divergent = profiles.size >= 2 && stances.has('apoia') && stances.has('contraria');
    const convergence = divergent ? 'divergente' : profiles.size >= 2 ? 'convergente' : 'isolado';

    return {
      key: group.key,
      theme: group.label,
      convergence,
      profileCount: profiles.size,
      codeCount: group.codes.length,
      stances: STANCES.filter(stance => stances.has(stance)),
      codes: group.codes,
    };
  }).sort((a, b) => (
    b.profileCount - a.profileCount
    || b.codeCount - a.codeCount
    || a.theme.localeCompare(b.theme, 'pt-BR')
  ));

  return {
    interviews,
    codedInterviews,
    counts: {
      interviews: interviews.length,
      coded: codedInterviews.length,
      codes: codedInterviews.reduce((sum, item) => sum + item.codes.length, 0),
      themes: themes.length,
      convergente: themes.filter(t => t.convergence === 'convergente').length,
      divergente: themes.filter(t => t.convergence === 'divergente').length,
      isolado: themes.filter(t => t.convergence === 'isolado').length,
    },
    themes,
  };
}

function quoteLine(code, formatDate = (iso) => iso) {
  const stance = STANCE_LABELS[code.stance] || STANCE_LABELS.neutra;
  return `- “${code.quote}” — ${code.interviewLabel} · ${stance}${code.speaker ? ` (${code.speaker})` : ''}${code.codedAt ? ` · ${formatDate(code.codedAt)}` : ''}`;
}

/** Markdown da síntese, separando convergência, divergência e temas isolados. */
export function synthesisMarkdown(interviewsRaw, formatDate = (iso) => iso) {
  const synthesis = buildSynthesis(interviewsRaw);
  const { counts } = synthesis;

  if (!counts.codes) {
    return `# Síntese entre entrevistas\n\nNenhuma fala codificada ainda. Abra uma entrevista salva, use “🏷️ Codificar” e atribua temas aos trechos.`;
  }

  const section = (title, description, list) => {
    if (!list.length) return '';
    const lines = [`## ${title}`, '', `_${description}_`, ''];
    for (const theme of list) {
      lines.push(`### ${theme.theme} — ${theme.profileCount} ${theme.profileCount === 1 ? 'perfil' : 'perfis'} · ${theme.codeCount} ${theme.codeCount === 1 ? 'fala' : 'falas'}`);
      lines.push('');
      lines.push(...theme.codes.map(code => quoteLine(code, formatDate)));
      lines.push('');
    }
    return lines.join('\n');
  };

  const convergent = synthesis.themes.filter(t => t.convergence === 'convergente');
  const divergent = synthesis.themes.filter(t => t.convergence === 'divergente');
  const isolated = synthesis.themes.filter(t => t.convergence === 'isolado');

  const coverage = synthesis.codedInterviews.map((interview) => {
    const question = interview.studyQuestion ? ` — pergunta: ${interview.studyQuestion}` : '';
    return `- ${interview.label}: ${interview.codes.length} ${interview.codes.length === 1 ? 'código' : 'códigos'}${question}`;
  });

  return [
    '# Síntese entre entrevistas',
    '',
    `**Entrevistas codificadas:** ${counts.coded} de ${counts.interviews} · **Códigos:** ${counts.codes} · **Temas:** ${counts.themes}`,
    `**Convergência:** ${counts.convergente} · **Divergência:** ${counts.divergente} · **Um só perfil:** ${counts.isolado}`,
    '',
    '_Codificação feita pelo pesquisador. Frequência aqui é organização de falas, não saturação estatística nem representatividade._',
    '',
    section('Convergências', 'Temas presentes em 2 ou mais perfis, sem posições opostas declaradas.', convergent),
    section('Divergências', 'Temas presentes em 2 ou mais perfis com posições opostas (a favor × contra).', divergent),
    section('Temas de um só perfil', 'Aparecem em um único perfil; não são generalizáveis.', isolated),
    '## Cobertura',
    '',
    ...coverage,
    '',
    '_Um perfil sintético não representa a população. A síntese organiza hipóteses para validação com usuários reais._',
  ].filter(Boolean).join('\n');
}

/** Bloco de codificação de uma entrevista, para o export individual. */
export function codingMarkdown(codingRaw, formatDate = (iso) => iso) {
  const codes = normalizeCoding(codingRaw);
  if (!codes.length) return '';
  const lines = ['### Codificação (temas e posições)', ''];
  for (const code of codes) {
    lines.push(`- **${code.theme}** · ${STANCE_LABELS[code.stance]}: “${code.quote}”${code.codedAt ? ` · ${formatDate(code.codedAt)}` : ''}`);
  }
  lines.push('', '_Códigos atribuídos pelo pesquisador; não são medida de saturação._');
  return lines.join('\n');
}

/**
 * Pacote de estudo: síntese + plano de cada entrevista + codificação.
 * É o entregável para levar à validação, não um relatório de certezas.
 */
export function studyPackageMarkdown(interviewsRaw, formatDate = (iso) => iso) {
  const interviews = (Array.isArray(interviewsRaw) ? interviewsRaw : []).filter(i => i && typeof i === 'object');
  const parts = [synthesisMarkdown(interviews, formatDate)];

  const plans = interviews
    .filter(interview => interview.study?.question || interview.study?.guide?.length)
    .map((interview) => {
      const lines = [`### ${interviewLabel(interview)}`];
      if (interview.study?.question) lines.push(`**Pergunta:** ${interview.study.question}`);
      if (interview.study?.objective) lines.push(`**Objetivo:** ${interview.study.objective}`);
      mapsFrame(interview).forEach(line => lines.push(line));
      if (interview.study?.guide?.length) {
        lines.push('', '**Roteiro:**');
        lines.push(...interview.study.guide.map((item, i) => `${i + 1}. ${item}`));
      }
      return lines.join('\n');
    });

  if (plans.length) parts.push('## Planos das entrevistas', '', ...plans.join('\n\n').split('\n'));

  const codings = interviews
    .filter(interview => normalizeCoding(interview.coding).length)
    .map(interview => `### ${interviewLabel(interview)}\n\n${codingMarkdown(interview.coding, formatDate)}`);

  if (codings.length) parts.push('## Codificação por entrevista', '', ...codings.join('\n\n').split('\n'));

  return parts.join('\n\n---\n\n');
}

function mapsFrame(interview) {
  const frame = interview.persona?.study_frame || interview.study_frame || {};
  const entries = [
    ['Região', frame.region],
    ['Faixa de renda', frame.income],
    ['Acessibilidade', frame.accessibility],
  ].filter(([, value]) => str(value));
  return entries.length ? [`**Recorte:** ${entries.map(([label, value]) => `${label}: ${value}`).join(' · ')}`] : [];
}
