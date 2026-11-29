import { describe, it, expect, beforeEach } from 'vitest';
import axe from 'axe-core';
import { renderDashboard } from '../src/pages/dashboard.js';
import { renderPersonaGenerator } from '../src/pages/persona-generator.js';
import { renderInterview } from '../src/pages/interview.js';
import { renderTrend } from '../src/pages/trend.js';
import { renderLibrary } from '../src/pages/library.js';
import { renderSynthesis } from '../src/pages/synthesis.js';
import { openWizard } from '../src/components/wizard-modal.js';
import { store } from '../src/core/store.js';
import baseline from './a11y-baseline.json';

/**
 * T16: acessibilidade automatizada nas rotas + wizard.
 * O baseline guarda violações conhecidas e aceitas; qualquer assinatura nova
 * quebra o job de CI.
 */
const ROUTES = [
  ['dashboard', renderDashboard],
  ['persona', renderPersonaGenerator],
  ['interview', renderInterview],
  ['trends', renderTrend],
  ['library', renderLibrary],
  ['synthesis', renderSynthesis],
];

const signature = (violation) => `${violation.id}:${(violation.nodes || []).map(node => node.target.join(' ')).sort().join('|')}`;

function known(route, sig) {
  const list = Array.isArray(baseline[route]) ? baseline[route] : [];
  return list.includes(sig);
}

async function analyze(target) {
  return axe.run(target, {
    // jsdom não calcula layout nem contraste de cor; o contraste tem teste próprio.
    rules: { 'color-contrast': { enabled: false } },
  });
}

async function expectNoNewViolations(route, target) {
  const results = await analyze(target);
  const violations = results.violations.map(violation => ({
    id: violation.id,
    impact: violation.impact,
    signature: signature(violation),
    help: violation.help,
    nodes: violation.nodes.map(node => node.target.join(' ')),
  }));
  const unknown = violations.filter(violation => !known(route, violation.signature));
  expect(unknown, `violações novas em ${route}: ${JSON.stringify(unknown, null, 2)}`).toEqual([]);
}

beforeEach(() => {
  document.body.innerHTML = '<main id="app"></main>';
  localStorage.clear();
  store.reset();
});

describe('a11y automatizada (axe-core)', () => {
  for (const [route, render] of ROUTES) {
    it(`rota ${route} sem violação nova`, async () => {
      render(document.getElementById('app'));
      await expectNoNewViolations(route, '#app');
    });
  }

  it('trends com estudos salvos e painel reaproveitado sem violação nova', async () => {
    const panel = ['entusiasta', 'pragmatico', 'conservador', 'cetico', 'especialista']
      .map((archetype, i) => ({ name: `Perfil ${i + 1}`, archetype, profession: 'Analista', age: 30 + i }));
    const saved = store.saveTrendStudy({
      hypothesis: 'IA no trabalho', domain: 'trabalho', year: 2030,
      panel, reportText: 'Convergência: alta', signals: [], checks: [],
    });

    renderTrend(document.getElementById('app'));
    await expectNoNewViolations('trends', '#app');

    document.querySelector('#t-hypothesis').value = 'Nova hipótese';
    document.querySelector('#t-domain').value = 'trabalho';
    document.querySelector('#t-reuse-select').value = saved.id;
    document.querySelector('#t-start-btn').click();
    await Promise.resolve();
    await Promise.resolve();

    expect(document.querySelectorAll('#t-panel-grid .panel-persona-card')).toHaveLength(5);
    await expectNoNewViolations('trends', '#app');
  });

  it('wizard aberto sem violação nova', async () => {
    openWizard(() => {});
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    await expectNoNewViolations('wizard', dialog);
    document.querySelector('.wizard-backdrop')?.remove();
  });
});
