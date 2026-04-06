/* ═══════════════════════════════════════════
   PersonaCraft — OCEAN Radar Chart (SVG)
   ═══════════════════════════════════════════ */

/**
 * Generates an SVG radar chart for OCEAN values.
 * Values should be from 0 to 100.
 */
export function renderOceanRadar(oceanValues) {
  const size = 200;
  const center = size / 2;
  const maxRadius = 70;
  const traits = ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'];
  const labels = ['Open', 'Cons', 'Extra', 'Agree', 'Neuro'];
  
  // Calculate polygon points
  function getPoint(value, index, count) {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (value / 100) * maxRadius;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle)
    };
  }

  // Draw background concentric polygons
  const bgPolygons = [20, 40, 60, 80, 100].map(level => {
    const pts = traits.map((_, i) => {
      const p = getPoint(level, i, traits.length);
      return `${p.x},${p.y}`;
    }).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="var(--border-default)" stroke-width="1" />`;
  }).join('');

  // Draw axes
  const axes = traits.map((_, i) => {
    const p = getPoint(100, i, traits.length);
    return `<line x1="${center}" y1="${center}" x2="${p.x}" y2="${p.y}" stroke="var(--border-default)" stroke-width="1" />`;
  }).join('');

  // Draw labels
  const svgLabels = traits.map((_, i) => {
    // slightly further out for labels
    const angle = (Math.PI * 2 * i) / traits.length - Math.PI / 2;
    const r = maxRadius + 15;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    
    // adjust anchor based on position
    let anchor = 'middle';
    if (Math.abs(Math.cos(angle)) > 0.1) {
      anchor = Math.cos(angle) > 0 ? 'start' : 'end';
    }
    
    // Vertical adjust
    let dy = '0.3em';
    if (Math.sin(angle) < -0.5) dy = '0';
    if (Math.sin(angle) > 0.5) dy = '0.7em';

    return `<text x="${x}" y="${y}" text-anchor="${anchor}" dy="${dy}" fill="var(--text-muted)" font-size="9" font-family="var(--font-body)">${labels[i]}</text>`;
  }).join('');

  // Draw data polygon
  const dataPts = traits.map((t, i) => {
    const val = oceanValues[t] || 50;
    const p = getPoint(val, i, traits.length);
    return `${p.x},${p.y}`;
  });
  
  const dataPolygon = `<polygon points="${dataPts.join(' ')}" fill="var(--violet-glow)" stroke="var(--violet-500)" stroke-width="2" />`;
  
  // Draw data points
  const dataDots = traits.map((t, i) => {
    const val = oceanValues[t] || 50;
    const p = getPoint(val, i, traits.length);
    return `<circle cx="${p.x}" cy="${p.y}" r="3" fill="var(--violet-400)" />`;
  }).join('');

  return `
    <div class="ocean-radar-wrap">
      <svg viewBox="0 0 ${size} ${size}" width="100%" height="100%">
        ${bgPolygons}
        ${axes}
        ${dataPolygon}
        ${dataDots}
        ${svgLabels}
      </svg>
    </div>
  `;
}
