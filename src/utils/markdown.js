/* ═══════════════════════════════════════════
   PersonaCraft — Markdown → HTML Renderer
   ═══════════════════════════════════════════ */

/** Render a markdown report to HTML with styled sections */
export function renderMarkdownReport(md, { personaName, type = 'entrevista', config } = {}) {
  const sectionColors = {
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

  const sections = md.split(/^## /m).filter(Boolean);
  const isTrend = type === 'trend';
  const date = new Date().toLocaleDateString('pt-BR');

  let html = `<div style="margin-bottom:22px">
    <div class="card-title" style="font-size:var(--text-xl)">${isTrend ? 'Mapa de Tendências Especulativas' : 'Relatório de Insights Sintéticos'}</div>
    <div style="font-size:var(--text-sm);color:var(--text-muted);margin-top:4px">`;

  if (isTrend && config) {
    html += `${config.domain} · Horizonte ${config.year} · ${date}</div>
      <div style="font-size:var(--text-sm);color:var(--text-muted);margin-top:2px;font-style:italic">"${config.hypothesis}"</div>`;
  } else {
    html += `Entrevista com: ${personaName || 'Persona'} · ${date}</div>`;
  }

  html += `</div>
  <div class="banner ${isTrend ? 'banner-teal' : 'banner-warning'}">${isTrend
    ? '🔭 Especulação sintética — use como ponto de partida para validação com mercado real, não como previsão.'
    : '⚠️ Dados sintéticos — trate como hipóteses a validar com usuários reais, não como achados definitivos.'
  }</div>`;

  for (const sec of sections) {
    const lines = sec.split('\n');
    const title = lines[0].trim();
    const content = lines.slice(1).join('\n').trim();
    const color = sectionColors[title.toLowerCase()] || 'var(--amber-400)';
    const isHypotheses = title.toLowerCase().includes('hipóteses');

    let body = '';
    if (isHypotheses) {
      const hyps = content.split(/\n(?=\d+\.|\*\*|- )/).filter(h => h.trim());
      body = hyps.map(h => {
        const confMatch = h.match(/confiança[:\s]*(alta|média|baixa)/i);
        const conf = confMatch ? confMatch[1].toLowerCase() : 'media';
        const text = h.replace(/\n?confiança[^.]*/gi, '').replace(/^\d+\.\s*/, '').replace(/^\*\*/g, '').replace(/\*\*/g, '').trim();
        return `<div class="hypothesis-card">
          <span class="hyp-confidence ${conf}">${conf.charAt(0).toUpperCase() + conf.slice(1)}</span>
          <div class="hyp-text">${text.replace(/\n/g, '<br>')}</div>
        </div>`;
      }).join('');
    } else {
      body = content.split('\n').map(l => {
        if (l.startsWith('- ') || l.startsWith('* '))
          return `<div class="insight-card" style="border-left-color:${color}">${l.substring(2)}</div>`;
        if (l.trim()) return `<p class="report-text">${l}</p>`;
        return '';
      }).join('');
    }

    html += `<div class="report-section"><h3 style="color:${color}">${title}</h3>${body}</div>`;
  }

  return html;
}
