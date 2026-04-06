/* ═══════════════════════════════════════════
   PersonaCraft — OCEAN Sliders Component
   ═══════════════════════════════════════════ */

export const OCEAN_CONFIG = [
  {
    id: 'openness',
    name: 'Openness',
    desc: 'Abertura à Experiência',
    tip: 'Define a busca por novidade e criatividade. Baixo: prefere familiaridade e rotina. Alto: curioso, inovador e aberto a novas ideias.',
    left: 'Conservador',
    right: 'Inventivo/Curioso'
  },
  {
    id: 'conscientiousness',
    name: 'Conscientiousness',
    desc: 'Conscienciosidade',
    tip: 'Define foco, disciplina e organização. Baixo: flexível, ad hoc, prefere atalhos. Alto: metódico, planejado, orientado a metas.',
    left: 'Flexível',
    right: 'Organizado'
  },
  {
    id: 'extraversion',
    name: 'Extraversion',
    desc: 'Extroversão',
    tip: 'Influencia a necessidade de interação social. Baixo: reservado, autônomo. Alto: sociável, ativo, busca engajamento com outros.',
    left: 'Reservado',
    right: 'Extrovertido'
  },
  {
    id: 'agreeableness',
    name: 'Agreeableness',
    desc: 'Amabilidade',
    tip: 'Define a cooperação e harmonia social. Baixo: cético, competitivo, desafiador. Alto: empático, cooperativo, confia nos outros.',
    left: 'Competitivo',
    right: 'Cooperativo'
  },
  {
    id: 'neuroticism',
    name: 'Neuroticism',
    desc: 'Neuroticismo',
    tip: 'Reatividade a estresse e emoções negativas. Baixo: calmo, resiliente. Alto: sensível, ansioso, reage fortemente a fricções.',
    left: 'Resiliente',
    right: 'Sensível/Ansioso'
  }
];

export function renderOceanSliders(initialValues = {}) {
  const slidersHtml = OCEAN_CONFIG.map(trait => {
    const val = initialValues[trait.id] || 50;
    return `
      <div class="ocean-slider-item">
        <div class="ocean-slider-header">
          <div class="ocean-slider-name">
            ${trait.name} <small>(${trait.desc})</small>
            <span class="ocean-slider-tooltip" data-tip="${trait.tip}">?</span>
          </div>
          <div class="ocean-slider-value" id="${trait.id}-val">${val}%</div>
        </div>
        <div class="ocean-slider-track">
          <div class="ocean-slider-fill" id="${trait.id}-fill" style="width: ${val}%"></div>
          <input type="range" min="0" max="100" value="${val}" class="ocean-input" id="${trait.id}-input" data-trait="${trait.id}">
        </div>
        <div class="ocean-slider-labels">
          <span>${trait.left}</span>
          <span>${trait.right}</span>
        </div>
      </div>
    `;
  }).join('');

  return `<div class="ocean-slider-group">${slidersHtml}</div>`;
}

export function attachOceanListeners(container) {
  const inputs = container.querySelectorAll('.ocean-input');
  inputs.forEach(input => {
    input.addEventListener('input', (e) => {
      const val = e.target.value;
      const trait = e.target.dataset.trait;
      
      const valDisplay = container.querySelector(`#${trait}-val`);
      if (valDisplay) valDisplay.textContent = `${val}%`;
      
      const fill = container.querySelector(`#${trait}-fill`);
      if (fill) fill.style.width = `${val}%`;
    });
  });
}

export function getOceanValues(container) {
  const values = {};
  container.querySelectorAll('.ocean-input').forEach(input => {
    values[input.dataset.trait] = parseInt(input.value, 10);
  });
  return values;
}

export function setOceanValues(container, values) {
  Object.entries(values).forEach(([trait, val]) => {
    const input = container.querySelector(`#${trait}-input`);
    if (input) {
      input.value = val;
      // trigger input event to update raw DOM
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}
