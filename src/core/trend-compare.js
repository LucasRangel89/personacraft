/* ═══════════════════════════════════════════
   PersonaCraft — Comparação entre estudos de tendências (F4)
   Lê só o que o próprio mapa declarou (rótulos "Convergência: alta|média|baixa").
   Não recalcula nada e não transforma contagem em probabilidade.
   ═══════════════════════════════════════════ */

const CONVERGENCE_RX = /Convergência\s*:\s*(alta|m[ée]dia|baixa)/gi;

/** Conta os rótulos de convergência escritos no relatório. */
export function convergenceCounts(reportText) {
  const counts = { alta: 0, media: 0, baixa: 0, total: 0 };
  const text = String(reportText || '');
  let match;
  CONVERGENCE_RX.lastIndex = 0;
  while ((match = CONVERGENCE_RX.exec(text)) !== null) {
    const label = match[1].toLowerCase();
    if (label === 'alta') counts.alta++;
    else if (label === 'baixa') counts.baixa++;
    else counts.media++;
    counts.total++;
  }
  return counts;
}

/** Texto curto e honesto para a tabela. */
export function convergenceLabel(counts) {
  const c = counts || {};
  if (!c.total) return 'sem rótulo no mapa';
  const parts = [];
  if (c.alta) parts.push(`${c.alta}× alta`);
  if (c.media) parts.push(`${c.media}× média`);
  if (c.baixa) parts.push(`${c.baixa}× baixa`);
  return parts.join(' · ');
}

/**
 * Prepara uma linha por estudo salvo, sem alterar o dado original.
 * @param {Array} trends
 * @returns {Array<{id,hypothesis,year,domain,profiles,signals,convergence,label,reusedFrom}>}
 */
export function compareTrendStudies(trends) {
  return (Array.isArray(trends) ? trends : [])
    .filter(study => study && typeof study === 'object')
    .map(study => {
      const convergence = convergenceCounts(study.reportText);
      return {
        id: study.id || '',
        hypothesis: String(study.hypothesis || study.name || 'Sem hipótese'),
        year: Number(study.year) || null,
        domain: String(study.domain || ''),
        profiles: Array.isArray(study.panel) ? study.panel.length : 0,
        signals: Array.isArray(study.signals) ? study.signals.length : 0,
        convergence,
        label: convergenceLabel(convergence),
        reusedFrom: study.panelSource?.hypothesis || '',
      };
    });
}
