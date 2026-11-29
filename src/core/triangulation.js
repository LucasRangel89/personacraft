/* ═══════════════════════════════════════════
   PersonaCraft — Triangulação externa em tendências (T13)
   O painel sintético produz hipóteses; sinais externos e condições de mundo
   real são declarados pelo pesquisador. O app não coleta nem verifica esses
   sinais — só registra a origem para que o relatório não misture as camadas.
   ═══════════════════════════════════════════ */

export const SIGNAL_MAX = 8;
export const CHECK_MAX = 8;
export const SIGNAL_TITLE_MAX = 120;
export const SIGNAL_NOTE_MAX = 400;
export const CHECK_TEXT_MAX = 220;

const str = (value) => (typeof value === 'string' ? value.trim() : '');

function clip(value, max) {
  const text = str(value).replace(/\s+/g, ' ');
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

function fold(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Só http(s). Link inválido não vira link: fica de fora em vez de quebrar. */
export function normalizeUrl(value) {
  const raw = str(value);
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
}

function hostLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** @returns {{id:string,title:string,url:string,note:string,addedAt:string}|null} */
export function normalizeSignal(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null;

  const url = normalizeUrl(raw.url);
  const title = clip(raw.title ?? raw.titulo, SIGNAL_TITLE_MAX) || hostLabel(url);
  const note = clip(raw.note ?? raw.nota, SIGNAL_NOTE_MAX);
  if (!title && !note) return null;

  return {
    id: str(raw.id) || `signal-${index + 1}`,
    title,
    url,
    note,
    addedAt: str(raw.addedAt ?? raw.adicionadoEm),
  };
}

export function normalizeSignals(raw) {
  if (!Array.isArray(raw)) return [];
  const signals = [];
  const seen = new Set();

  for (const entry of raw) {
    const signal = normalizeSignal(entry, signals.length);
    if (!signal) continue;
    const key = `${fold(signal.title)}|${signal.url}`;
    if (seen.has(key)) continue;
    seen.add(key);

    let id = signal.id;
    let n = 2;
    while (signals.some(item => item.id === id)) id = `${signal.id}-${n++}`;
    signals.push({ ...signal, id });

    if (signals.length >= SIGNAL_MAX) break;
  }
  return signals;
}

export function addSignal(signalsRaw, entry) {
  const signals = normalizeSignals(signalsRaw);
  const signal = normalizeSignal(entry, signals.length);
  if (!signal) return signals;

  const duplicate = signals.some(item => fold(item.title) === fold(signal.title) && item.url === signal.url);
  if (duplicate) return signals;

  let id = signal.id;
  let n = 2;
  while (signals.some(item => item.id === id)) id = `${signal.id}-${n++}`;

  return [...signals, { ...signal, id, addedAt: signal.addedAt || new Date().toISOString() }].slice(-SIGNAL_MAX);
}

export function removeSignal(signalsRaw, id) {
  return normalizeSignals(signalsRaw).filter(signal => signal.id !== id);
}

/** Lista “o que precisaria ser verdade no mundo real”. */
export function normalizeChecks(raw) {
  const list = Array.isArray(raw) ? raw : String(raw ?? '').split(/\r?\n/);
  const checks = [];
  const seen = new Set();

  for (const entry of list) {
    let text = clip(String(entry ?? '').replace(/^\s*(?:[-*•]|\d+[.)]|\[[ xX]\])\s*/, ''), CHECK_TEXT_MAX);
    if (!text) continue;
    const key = fold(text);
    if (seen.has(key)) continue;
    seen.add(key);
    checks.push(text);
    if (checks.length >= CHECK_MAX) break;
  }
  return checks;
}

export function checksToText(checks) {
  return normalizeChecks(checks).join('\n');
}

export function hasTriangulation(signals, checks) {
  return normalizeSignals(signals).length > 0 || normalizeChecks(checks).length > 0;
}

/**
 * Bloco Markdown com a origem explícita: o que veio do pesquisador, fora do
 * painel sintético. Não afirma que os sinais foram verificados.
 */
export function triangulationMarkdown(signalsRaw, checksRaw, formatDate = (iso) => iso) {
  const signals = normalizeSignals(signalsRaw);
  const checks = normalizeChecks(checksRaw);
  if (!signals.length && !checks.length) return '';

  const lines = [
    '### Triangulação externa (origem: fora do painel sintético)',
    '',
    '_Sinais e condições declarados pelo pesquisador. O app não coleta nem verifica esses dados._',
    '',
  ];

  lines.push('**Sinais externos:**');
  if (signals.length) {
    for (const signal of signals) {
      const parts = [`- ${signal.title}`];
      if (signal.url) parts.push(`<${signal.url}>`);
      if (signal.note) parts.push(`— ${signal.note}`);
      if (signal.addedAt) parts.push(`(${formatDate(signal.addedAt)})`);
      lines.push(parts.join(' '));
    }
  } else {
    lines.push('- Nenhum sinal registrado.');
  }

  lines.push('', '**O que precisaria ser verdade no mundo real:**');
  if (checks.length) {
    lines.push(...checks.map(check => `- [ ] ${check}`));
  } else {
    lines.push('- Não declarado.');
  }

  return lines.join('\n');
}

/**
 * Pacote do estudo de tendências: mapa do painel e triangulação em seções
 * separadas, para não confundir simulação com sinal externo.
 */
export function trendStudyMarkdown(studyRaw, formatDate = (iso) => iso) {
  const study = (studyRaw && typeof studyRaw === 'object') ? studyRaw : {};
  const hypothesis = str(study.hypothesis) || str(study.name) || 'Sem hipótese';
  const domain = str(study.domain);
  const year = Number(study.year) || null;

  const meta = [
    domain ? `**Domínio:** ${domain}` : '',
    year ? `**Ano futuro:** ${year}` : '',
    study.savedAt ? `**Salvo em:** ${formatDate(study.savedAt)}` : '',
  ].filter(Boolean).join(' · ');

  const source = study.panelSource
    ? `## Origem do painel

Painel reaproveitado do estudo “${str(study.panelSource.hypothesis) || 'anterior'}”${study.panelSource.year ? ` (${Number(study.panelSource.year)})` : ''}. Os perfis não foram gerados para a hipótese atual.`
    : '';

  const panel = `## Mapa do painel sintético (origem: personas simuladas)

${study.reportText || '_Relatório do painel não gerado._'}`;

  const external = triangulationMarkdown(study.signals, study.checks, formatDate);

  return [
    `# Estudo de tendências: ${hypothesis}`,
    meta || '',
    source,
    panel,
    external || '## Triangulação externa\n\nNenhum sinal externo registrado.',
    '_O painel sintético gera hipóteses; os sinais externos são declarados pelo pesquisador. Nenhuma das camadas é previsão._',
  ].filter(Boolean).join('\n\n');
}
