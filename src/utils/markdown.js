/* ═══════════════════════════════════════════
   PersonaCraft — Markdown → HTML Renderer
   ═══════════════════════════════════════════

   Todo o texto analisado aqui vem da IA e é tratado como não confiável:
   escapamos o conteúdo, geramos apenas marcações conhecidas e, no fim,
   passamos o resultado pelo sanitizador (defesa em profundidade).
*/

import { escapeHtml, inlineMarkdown, sanitizeHtml } from './safe-html.js';

const SECTION_COLORS = {
  'resumo executivo': 'var(--text-secondary)',
  'o que emergiu na entrevista': 'var(--violet-400)',
  'dores e fricções identificadas': 'var(--danger)',
  'oportunidades de design': 'var(--amber-400)',
  'hipóteses para validar com usuários reais': 'var(--violet-400)',
  'alertas: onde o dado sintético pode estar distorcido': 'var(--amber-500)',
  // trend-specific
  'resumo especulativo': 'var(--teal-400)',
  'mapa de consenso': 'var(--success)',
  'linhas de fratura': 'var(--violet-400)',
  'fricções estruturais': 'var(--amber-400)',
  'condições de mercado necessárias': 'var(--teal-400)',
  'hipóteses especulativas': 'var(--teal-400)',
  'onde este método tem pontos cegos': 'var(--text-muted)',
};

/** Normaliza "alta"/"média"/"baixa" para as classes CSS existentes. */
function normalizeConfidence(value) {
  const v = String(value || '').toLowerCase();
  if (v.startsWith('alta') || v.startsWith('high')) return 'alta';
  if (v.startsWith('baixa') || v.startsWith('low')) return 'baixa';
  return 'media';
}

/** Parágrafos, tópicos (`.insight-card`) e subtítulos de uma seção. */
function renderSectionBody(content, color) {
  return content
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const bullet = line.match(/^[-*•]\s+(.*)$/);
      if (bullet) {
        return `<div class="insight-card" style="border-left-color:${color}">${inlineMarkdown(bullet[1])}</div>`;
      }
      const subtitle = line.match(/^#{3,6}\s+(.*)$/);
      if (subtitle) return `<h4>${inlineMarkdown(subtitle[1])}</h4>`;
      return `<p class="report-text">${inlineMarkdown(line)}</p>`;
    })
    .join('');
}

/**
 * Cards de hipótese com badge de convergência (T1).
 * Relatórios antigos usavam "confiança" para contar personas; o parser aceita as
 * duas grafias, mas o rótulo exibido em tendências é sempre "Convergência".
 */
function renderHypotheses(content, { label = 'Convergência' } = {}) {
  return content
    .split(/\n(?=\d+\.|\*\*|-\s)/)
    .filter(chunk => chunk.trim())
    .map(chunk => {
      const marker = /(?:converg[eê]ncia|confian[çc]a)\s*[:\-–]?\s*(alta|m[ée]dia|baixa)/i;
      const match = chunk.match(marker);
      const level = normalizeConfidence(match?.[1]);
      const text = (match ? chunk.replace(match[0], '') : chunk)
        .replace(/^\s*\d+[.)]\s*/, '')
        .replace(/^[\s—–:,-]+/, '')
        .trim();
      const levelLabel = level === 'media' ? 'média' : level;
      return `<div class="hypothesis-card">
        <span class="hyp-confidence ${level}">${label} ${levelLabel}</span>
        <div class="hyp-text">${inlineMarkdown(text).replace(/\n/g, '<br>')}</div>
      </div>`;
    })
    .join('');
}

/** Renderiza um relatório em Markdown com as seções estilizadas. */
export function renderMarkdownReport(md, { personaName, type = 'entrevista', config } = {}) {
  const isTrend = type === 'trend';
  const date = new Date().toLocaleDateString('pt-BR');
  const source = String(md ?? '');

  // Conteúdo antes do primeiro "## " não é seção — renderiza como texto solto
  let preamble = '';
  const parts = source.split(/^##\s+/m);
  if (!/^\s*##\s+/.test(source)) preamble = parts.shift() || '';
  const sections = parts.filter(section => section.trim());

  let html = `<div style="margin-bottom:22px">
    <div class="card-title" style="font-size:var(--text-xl)">${isTrend ? 'Mapa de Tendências Especulativas' : 'Relatório de Insights Sintéticos'}</div>
    <div style="font-size:var(--text-sm);color:var(--text-muted);margin-top:4px">`;

  if (isTrend && config) {
    html += `${escapeHtml(config.domain)} · Horizonte ${escapeHtml(config.year)} · ${date}</div>
      <div style="font-size:var(--text-sm);color:var(--text-muted);margin-top:2px;font-style:italic">"${escapeHtml(config.hypothesis)}"</div>`;
  } else {
    html += `Entrevista com: ${escapeHtml(personaName || 'Persona')} · ${date}</div>`;
  }

  html += `</div>
  <div class="banner ${isTrend ? 'banner-teal' : 'banner-warning'}">${isTrend
    ? '🔭 Especulação sintética — use como ponto de partida para validação com mercado real, não como previsão.'
    : '⚠️ Dados sintéticos — trate como hipóteses a validar com usuários reais, não como achados definitivos.'
  }</div>`;

  if (preamble.trim()) {
    html += `<div class="report-section">${renderSectionBody(preamble.trim(), 'var(--text-secondary)')}</div>`;
  }

  for (const section of sections) {
    const lines = section.split('\n');
    const title = lines[0].trim();
    const content = lines.slice(1).join('\n').trim();
    const color = SECTION_COLORS[title.toLowerCase()] || 'var(--amber-400)';
    const isHypotheses = title.toLowerCase().includes('hipóteses');

    const body = isHypotheses
      ? renderHypotheses(content, { label: isTrend ? 'Convergência' : 'Confiança' })
        + (isTrend
          ? '<p class="report-note" style="font-size:var(--text-xs);color:var(--text-muted);margin-top:8px">Convergência entre perfis sintéticos é concordância interna do painel — não é probabilidade.</p>'
          : '')
      : renderSectionBody(content, color);

    html += `<div class="report-section"><h3 style="color:${color}">${escapeHtml(title)}</h3>${body}</div>`;
  }

  return sanitizeHtml(html);
}
