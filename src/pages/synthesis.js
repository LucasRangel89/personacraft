/* ═══════════════════════════════════════════
   PersonaCraft — Synthesis Page (T19)
   Agrupa temas codificados nas entrevistas salvas e separa convergência,
   divergência declarada e temas de um só perfil.
   ═══════════════════════════════════════════ */

import { store } from '../core/store.js';
import { buildSynthesis, studyPackageMarkdown, CONVERGENCE_LABELS, STANCE_LABELS } from '../core/synthesis.js';
import { exportMarkdown } from '../utils/export.js';
import { showToast, formatDate } from '../utils/helpers.js';
import { escapeHtml } from '../utils/safe-html.js';

const SECTION_CONFIG = [
  {
    key: 'convergente',
    title: 'Convergências',
    description: 'Temas presentes em 2 ou mais perfis, sem posições opostas declaradas.',
  },
  {
    key: 'divergente',
    title: 'Divergências',
    description: 'Temas presentes em 2 ou mais perfis com posições opostas (a favor × contra).',
  },
  {
    key: 'isolado',
    title: 'Temas de um só perfil',
    description: 'Aparecem em um único perfil; organizam hipóteses, não generalizam.',
  },
];

const BADGE_COLOR = {
  convergente: 'var(--info)',
  divergente: 'var(--danger)',
  isolado: 'var(--text-muted)',
};

function quoteHTML(code) {
  return `
    <li style="margin-bottom:var(--space-3)">
      <blockquote style="margin:0 0 4px 0;padding-left:var(--space-3);border-left:2px solid var(--border-default);font-size:var(--text-sm)">“${escapeHtml(code.quote)}”</blockquote>
      <span style="font-size:var(--text-xs);color:var(--text-muted)">${escapeHtml(code.interviewLabel)} · ${escapeHtml(STANCE_LABELS[code.stance] || STANCE_LABELS.neutra)}${code.speaker ? ` · ${escapeHtml(code.speaker)}` : ''}</span>
    </li>`;
}

function themeHTML(theme) {
  return `
    <article class="synthesis-theme card" data-theme="${escapeHtml(theme.key)}" style="margin-bottom:var(--space-3)">
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline;flex-wrap:wrap;margin-bottom:var(--space-2)">
        <h3 style="font-size:var(--text-base);margin:0">${escapeHtml(theme.theme)}</h3>
        <span style="font-size:var(--text-xs);color:${BADGE_COLOR[theme.convergence]}">${escapeHtml(CONVERGENCE_LABELS[theme.convergence])}</span>
      </div>
      <p style="font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-2)">${theme.profileCount} ${theme.profileCount === 1 ? 'perfil' : 'perfis'} · ${theme.codeCount} ${theme.codeCount === 1 ? 'fala' : 'falas'}</p>
      <ul style="list-style:none;padding:0;margin:0">${theme.codes.map(quoteHTML).join('')}</ul>
    </article>`;
}

export function renderSynthesis(container) {
  const interviews = store.getKey('interviews') || [];
  const synthesis = buildSynthesis(interviews);
  const { counts } = synthesis;

  const sections = SECTION_CONFIG.map((cfg) => {
    const themes = synthesis.themes.filter(theme => theme.convergence === cfg.key);
    if (!themes.length) return '';
    return `
      <section style="margin-top:var(--space-6)" aria-labelledby="synthesis-${cfg.key}">
        <h2 id="synthesis-${cfg.key}" style="font-size:var(--text-lg);margin-bottom:4px">${cfg.title}</h2>
        <p style="font-size:var(--text-sm);color:var(--text-muted);margin-bottom:var(--space-3)">${cfg.description}</p>
        ${themes.map(themeHTML).join('')}
      </section>`;
  }).join('');

  const coverage = synthesis.codedInterviews.length
    ? `<ul style="list-style:none;padding:0;margin:0">
        ${synthesis.codedInterviews.map(interview => `
          <li style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--border-default);padding:var(--space-2) 0">
            <div>
              <div style="font-size:var(--text-sm)">${escapeHtml(interview.personaName || 'Entrevista')}</div>
              <div style="font-size:var(--text-xs);color:var(--text-muted)">${interview.codes.length} ${interview.codes.length === 1 ? 'código' : 'códigos'}${interview.studyQuestion ? ` · ${escapeHtml(interview.studyQuestion)}` : ''}</div>
            </div>
            <button type="button" class="btn btn-ghost synthesis-open" data-id="${escapeHtml(interview.id)}" style="font-size:var(--text-xs)">Abrir entrevista</button>
          </li>`).join('')}
      </ul>`
    : '';

  container.innerHTML = `
    <div class="page-enter">
      <div class="page-header" style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap">
        <div>
          <h1 class="page-title">Síntese entre entrevistas</h1>
          <p class="page-subtitle">Organize temas codificados por perfil. Convergência é repetição entre perfis; divergência é posição oposta declarada. Nenhuma das duas é saturação estatística.</p>
        </div>
        <button class="btn btn-primary" id="synthesis-export" ${counts.codes ? '' : 'disabled'}>📦 Exportar pacote de estudo</button>
      </div>

      ${counts.codes ? `
        <div class="card" style="margin-bottom:var(--space-5)">
          <div style="display:flex;gap:var(--space-6);flex-wrap:wrap">
            <div><div style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px">Entrevistas codificadas</div><div style="font-size:var(--text-xl)">${counts.coded} <span style="font-size:var(--text-sm);color:var(--text-muted)">de ${counts.interviews}</span></div></div>
            <div><div style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px">Códigos</div><div style="font-size:var(--text-xl)">${counts.codes}</div></div>
            <div><div style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px">Temas</div><div style="font-size:var(--text-xl)">${counts.themes}</div></div>
            <div><div style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px">Convergência</div><div style="font-size:var(--text-xl)">${counts.convergente}</div></div>
            <div><div style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px">Divergência</div><div style="font-size:var(--text-xl)">${counts.divergente}</div></div>
            <div><div style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px">Um só perfil</div><div style="font-size:var(--text-xl)">${counts.isolado}</div></div>
          </div>
        </div>
        ${sections || '<p style="font-size:var(--text-sm);color:var(--text-muted)">Nenhum tema com códigos utilizáveis.</p>'}
      ` : `
        <div class="card" style="text-align:center;padding:var(--space-8)">
          <div style="font-size:32px;margin-bottom:var(--space-3)" aria-hidden="true">🏷️</div>
          <h2 style="font-size:var(--text-lg);margin-bottom:var(--space-2)">Nenhuma fala codificada ainda</h2>
          <p style="font-size:var(--text-sm);color:var(--text-muted);max-width:560px;margin:0 auto var(--space-4)">Salve uma entrevista, abra o relatório e use <strong>🏷️ Codificar</strong> para marcar trechos com temas e posição. A síntese aparece aqui quando houver pelo menos um código.</p>
          <a class="btn btn-primary" href="#/library">Ir para a biblioteca</a>
        </div>
      `}

      ${coverage ? `
        <section style="margin-top:var(--space-6)" aria-labelledby="synthesis-coverage">
          <h2 id="synthesis-coverage" style="font-size:var(--text-lg);margin-bottom:var(--space-3)">Cobertura</h2>
          <div class="card">${coverage}</div>
        </section>` : ''}

      <p style="font-size:var(--text-xs);color:var(--text-muted);margin-top:var(--space-6)">Codificação e leitura são do pesquisador. A síntese organiza hipóteses para validação com usuários reais; um perfil sintético não representa a população.</p>
    </div>
  `;

  container.querySelector('#synthesis-export')?.addEventListener('click', () => {
    const markdown = studyPackageMarkdown(interviews, formatDate);
    exportMarkdown(markdown, 'pacote-de-estudo');
    showToast('Pacote de estudo exportado.', 'success');
  });

  container.querySelectorAll('.synthesis-open').forEach((btn) => {
    btn.addEventListener('click', () => {
      const interview = (store.getKey('interviews') || []).find(item => item.id === btn.dataset.id);
      if (!interview) {
        showToast('Entrevista não encontrada.', 'error');
        return;
      }
      store.set({ currentInterview: interview, currentPersona: interview.persona });
      window.location.hash = '#/interview';
    });
  });
}
