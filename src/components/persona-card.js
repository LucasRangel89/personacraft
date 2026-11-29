/* ═══════════════════════════════════════════
   PersonaCraft — Card de Persona (compartilhado)
   ═══════════════════════════════════════════

   Antes o card existia em duas cópias quase idênticas (gerador de persona e
   entrevista), que divergiam a cada ajuste visual. Agora as duas páginas usam
   este componente.

   O conteúdo vem da IA (ou de um backup importado) e NÃO é confiável: tudo é
   escapado aqui, antes de entrar em innerHTML.
*/

import { renderOceanRadar } from './ocean-radar.js';
import { escapeDeep, escapeHtml } from '../utils/safe-html.js';
import { describeOcean, OCEAN_METHOD_LABELS } from '../utils/personality.js';
import { ageLabel } from '../utils/helpers.js';
import { normalizeStudy, hasStudy } from '../core/study.js';

const TILE_STYLE = 'background:var(--bg-surface);border:1px solid var(--border-default);border-radius:var(--radius-md);padding:var(--space-5)';
const TILE_TITLE = 'font-size:var(--text-sm);margin-bottom:var(--space-3);text-transform:uppercase;letter-spacing:1px';
const SECTION_LABEL = 'font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-2);text-transform:uppercase';

/** Persona detalhada (wizard/entrevista) x proto-persona (gerador rápido). */
export function isDetailedPersona(persona) {
  return Boolean(persona) && (persona.type === 'detailed' || Boolean(persona.ocean));
}

/**
 * Título humano do card, usado pela página do gerador.
 * Evita rótulos avaliativos: detalhamento não é confiança (ver docs/ANALISE-TEORICA.md).
 */
export function personaTypeLabel(persona) {
  return isDetailedPersona(persona) ? 'Perfil detalhado' : 'Proto-persona (esboço)';
}

/** Nunca deixe `undefined`/`null` vazarem para o HTML. */
const str = (value) => (value === null || value === undefined ? '' : String(value));
const list = (value) => (Array.isArray(value) ? value : []);

/** Cabeçalho: avatar, nome, selo de confiança, metadados e citação. */
function identityHTML(persona, detailed) {
  // "Detalhado" descreve a origem do perfil (wizard/entrevista) — não é evidência.
  const badge = detailed
    ? '<span class="badge badge-detailed" style="background:rgba(16,185,129,0.1);color:var(--success)">Perfil detalhado</span>'
    : '<span class="badge badge-hypothesis" style="background:rgba(59,130,246,0.1);color:var(--info)">Esboço (hipótese)</span>';

  const meta = [
    str(persona.profession),
    ageLabel(persona.age),
    str(persona.location),
  ].filter(Boolean).join(' • ');

  const quote = str(persona.quote);

  return `
    <div class="persona-card-header" style="display:flex;gap:var(--space-5);align-items:flex-start;margin-bottom:var(--space-6);flex-wrap:wrap">
      <div class="persona-card-avatar" aria-hidden="true" style="width:80px;height:80px;border-radius:50%;background:var(--violet-dim);border:2px solid rgba(139,92,246,0.2);display:flex;align-items:center;justify-content:center;font-size:2.5rem;flex-shrink:0">
        ${str(persona.emoji) || '👤'}
      </div>
      <div style="flex:1;min-width:260px">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:4px;flex-wrap:wrap">
          <h1 class="persona-card-name" style="font-size:var(--text-2xl);font-family:var(--font-display);color:var(--amber-400)">${str(persona.name)}</h1>
          ${badge}
        </div>
        ${meta ? `<div class="persona-card-meta" style="font-size:var(--text-sm);color:var(--text-secondary);margin-bottom:12px">${meta}</div>` : ''}
        ${quote ? `
          <div class="persona-card-quote" style="font-size:var(--text-base);font-style:italic;line-height:1.5;color:var(--text-primary);border-left:3px solid var(--violet-400);padding-left:16px">
            "${quote}"
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function bioHTML(persona, detailed) {
  const bio = str(persona.bio);
  if (!detailed || !bio) return '';
  return `
    <div class="persona-card-bio" style="margin-bottom:var(--space-6);line-height:1.6;color:var(--text-secondary)">
      ${bio}
    </div>
  `;
}

function premisesHTML(persona) {
  const premises = list(persona.premises);
  if (!premises.length) return '';

  return `
    <section class="persona-card-premises" style="margin-bottom:var(--space-6);background:var(--bg-surface);border:1px solid var(--border-default);border-left:3px solid var(--amber-500);border-radius:var(--radius-sm);padding:var(--space-4)">
      <h3 style="font-size:var(--text-xs);color:var(--amber-500);text-transform:uppercase;letter-spacing:1px;margin-bottom:var(--space-2)">Premissas (assumidas sem evidência)</h3>
      <ul style="padding-left:20px;font-size:var(--text-sm);color:var(--text-secondary);line-height:1.5">
        ${premises.map(p => `<li style="margin-bottom:4px">${str(p)}</li>`).join('')}
      </ul>
      <p style="font-size:var(--text-xs);color:var(--text-muted);margin-top:var(--space-2);line-height:1.5">Hipóteses usadas para completar o perfil — valide com usuários reais antes de tratar como fato.</p>
    </section>
  `;
}

/**
 * Recorte declarado do estudo (T9). Nunca sugere representatividade: o aviso
 * acompanha tanto o recorte informado quanto a ausência dele.
 */
function studyFrameHTML(persona) {
  const frame = persona.study_frame || {};
  const entries = [
    ['Região', str(frame.region)],
    ['Faixa de renda', str(frame.income)],
    ['Acessibilidade', str(frame.accessibility)],
  ].filter(([, value]) => value);

  if (!entries.length) {
    return `<p class="persona-frame-warning" style="font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-5)">
      Sem recorte declarado — um perfil não representa a população.
    </p>`;
  }

  return `
    <section class="persona-card-frame" style="margin-bottom:var(--space-5);background:var(--bg-surface);border:1px solid var(--border-default);border-radius:var(--radius-sm);padding:var(--space-4)">
      <h3 style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:var(--space-2)">Recorte do estudo</h3>
      <ul style="padding-left:20px;font-size:var(--text-sm);color:var(--text-secondary);line-height:1.5">
        ${entries.map(([label, value]) => `<li style="margin-bottom:2px"><strong style="color:var(--text-secondary)">${label}:</strong> ${value}</li>`).join('')}
      </ul>
      <p style="font-size:var(--text-xs);color:var(--text-muted);margin-top:var(--space-2);line-height:1.5">Declarado pelo pesquisador. Um perfil não representa a população.</p>
    </section>
  `;
}

/**
 * Plano do estudo quando a persona veio de uma entrevista (T18).
 * Declara o que foi perguntado; não é medida de representatividade.
 */
function studyPlanHTML(persona) {
  const study = normalizeStudy(persona.study);
  if (!hasStudy(study)) return '';

  return `
    <section class="persona-card-study" style="margin-bottom:var(--space-5);background:var(--bg-surface);border:1px solid var(--border-default);border-radius:var(--radius-sm);padding:var(--space-4)">
      <h3 style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:var(--space-2)">Estudo</h3>
      <p style="font-size:var(--text-sm);color:var(--text-secondary);line-height:1.5;margin-bottom:4px"><strong>Pergunta:</strong> ${study.question ? escapeHtml(study.question) : 'não declarada'}</p>
      ${study.objective ? `<p style="font-size:var(--text-sm);color:var(--text-secondary);line-height:1.5;margin-bottom:4px"><strong>Objetivo:</strong> ${escapeHtml(study.objective)}</p>` : ''}
      <p style="font-size:var(--text-xs);color:var(--text-muted);margin-top:var(--space-2);line-height:1.5">Roteiro com ${study.guide.length} ${study.guide.length === 1 ? 'pergunta' : 'perguntas'}. Plano declarado pelo pesquisador; não é evidência de usuários reais.</p>
    </section>
  `;
}

function oceanTile(persona, detailed) {
  if (!detailed || !persona.ocean) return '';
  const narrative = str(persona.ocean_narrative);
  const traits = describeOcean(persona.ocean);

  // O radar é decorativo: a informação acessível está na lista abaixo.
  return `
    <div class="persona-tile persona-tile-ocean" style="${TILE_STYLE}">
      <h3 style="${TILE_TITLE};color:var(--violet-400)">Psicografia (Big 5)</h3>
      <div aria-hidden="true">${renderOceanRadar(persona.ocean)}</div>
      <ul class="ocean-list" aria-label="Traços de personalidade (Big Five)">
        ${traits.map(t => `<li>
          <span>${t.label}</span>
          <span class="ocean-band"><strong>${t.band.label}</strong>${t.value === null ? '' : ` · ${t.value}`}</span>
        </li>`).join('')}
      </ul>
      ${narrative ? `<p style="font-size:var(--text-xs);color:var(--text-muted);margin-top:var(--space-3);line-height:1.5">${narrative}</p>` : ''}
      <p class="persona-card-method" style="font-size:var(--text-xs);color:var(--text-faint);margin-top:var(--space-2);line-height:1.5">
        ${str(OCEAN_METHOD_LABELS[persona.ocean_method]) || 'Origem do OCEAN não registrada (perfil antigo).'}
      </p>
    </div>
  `;
}

function jtbdTile(persona) {
  const goals = list(persona.goals);
  const motivations = list(persona.motivations);
  const pains = list(persona.pains);
  const jobs = list(persona.jobs);
  const primary = jobs[0];
  const primaryText = str(primary?.job) || str(persona.jtbd);
  const others = jobs.slice(1);
  const score = primary?.opportunity;

  return `
    <div class="persona-tile persona-tile-jtbd" style="${TILE_STYLE}">
      <h3 style="${TILE_TITLE};color:var(--success)">Job principal (hipótese)</h3>
      ${primaryText ? `<p style="font-size:var(--text-sm);line-height:1.5;margin-bottom:var(--space-2);font-weight:500">${primaryText}</p>` : ''}
      ${score !== null && score !== undefined ? `
        <div class="job-opportunity" style="font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-4)">
          <strong style="color:var(--success)">Oportunidade ${str(score)}/9</strong>
          · importância ${str(primary.importance)} · satisfação ${str(primary.satisfaction)}
        </div>
      ` : ''}
      ${jobs.length && (score === null || score === undefined) ? `
        <div style="font-size:var(--text-xs);color:var(--text-faint);margin-bottom:var(--space-4)">Jobs sem notas de importância/satisfação (perfil antigo).</div>
      ` : ''}

      ${others.length ? `
        <h4 style="${SECTION_LABEL}">Outros jobs (por oportunidade)</h4>
        <ul class="job-list" style="padding-left:20px;font-size:var(--text-sm);color:var(--text-secondary);margin-bottom:var(--space-5)">
          ${others.map(job => `<li style="margin-bottom:4px">${str(job.job)}${job.opportunity !== null && job.opportunity !== undefined ? `<span style="color:var(--text-faint)"> · oportunidade ${str(job.opportunity)}/9</span>` : ''}</li>`).join('')}
        </ul>
      ` : ''}

      ${jobs.length ? `<p style="font-size:var(--text-xs);color:var(--text-faint);margin-bottom:var(--space-4);line-height:1.5">Oportunidade = importância + lacuna (máx. 9). É hipótese do perfil, não medida de mercado.</p>` : ''}

      ${goals.length || motivations.length ? `
        <h4 style="${SECTION_LABEL}">Objetivos/Motivações</h4>
        <ul style="padding-left:20px;font-size:var(--text-sm);color:var(--text-secondary);margin-bottom:var(--space-5)">
          ${goals.map(g => `<li style="margin-bottom:4px">${str(g)}</li>`).join('')}
          ${motivations.map(m => `<li style="margin-bottom:4px;color:var(--text-primary)">${str(m)}</li>`).join('')}
        </ul>
      ` : ''}

      ${pains.length ? `
        <h4 style="${SECTION_LABEL}">Dores & Fricções</h4>
        <ul style="padding-left:20px;font-size:var(--text-sm);color:var(--danger);opacity:0.9">
          ${pains.map(p => `<li style="margin-bottom:4px">${str(p)}</li>`).join('')}
        </ul>
      ` : ''}
    </div>
  `;
}

function behaviorTile(persona, detailed) {
  const literacy = str(persona.digital_literacy);
  const mentalModel = str(persona.mental_model);

  if (!detailed || (!literacy && !mentalModel)) return '';

  return `
    <div class="persona-tile persona-tile-behavior" style="${TILE_STYLE}">
      <h3 style="${TILE_TITLE};color:var(--info)">Comportamento</h3>

      <div style="margin-bottom:var(--space-4)">
        <div style="font-size:var(--text-xs);color:var(--text-faint);margin-bottom:4px">Alfabetização Digital</div>
        <div class="tag">${literacy || 'intermediário'}</div>
      </div>

      ${mentalModel ? `
        <div style="margin-bottom:var(--space-4)">
          <div style="font-size:var(--text-xs);color:var(--text-faint);margin-bottom:4px">Modelo Mental</div>
          <div style="font-size:var(--text-sm);color:var(--text-secondary);line-height:1.5">${mentalModel}</div>
        </div>
      ` : ''}

    </div>
  `;
}

/**
 * Riscos de usabilidade (T8): heurísticas de Nielsen são riscos de interface
 * ligados a uma dor, nunca traços da persona. Ficam fora dos blocos do perfil.
 */
function risksHTML(persona, detailed) {
  if (!detailed) return '';
  const explicit = list(persona.heuristic_risks);
  const risks = explicit.length
    ? explicit
    : list(persona.nielsen_priorities).map(heuristic => ({ heuristic, because: '' }));
  if (!risks.length) return '';

  return `
    <section class="persona-card-risks" style="margin-top:var(--space-6);border-top:1px solid var(--border-default);padding-top:var(--space-5)">
      <h3 style="font-size:var(--text-sm);color:var(--info);margin-bottom:var(--space-2);text-transform:uppercase;letter-spacing:1px">Riscos de usabilidade sugeridos</h3>
      <p style="font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-3);line-height:1.5">Heurísticas de Nielsen são riscos de interface ligados a uma dor — não traços da persona.</p>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${risks.map((risk) => {
          const heuristic = str(risk?.heuristic || risk);
          const because = str(risk?.because);
          return `<div style="font-size:var(--text-sm);background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:8px 10px">
            <strong style="color:var(--text-primary)">${heuristic}</strong>
            ${because ? `<div style="font-size:var(--text-xs);color:var(--text-muted);margin-top:2px">${because}</div>` : ''}
          </div>`;
        }).join('')}
      </div>
    </section>
  `;
}

function tilesHTML(persona, detailed) {
  const tiles = [oceanTile(persona, detailed), jtbdTile(persona), behaviorTile(persona, detailed)]
    .filter(Boolean)
    .join('');

  if (!tiles) return '';
  return `<div class="persona-card-tiles" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));gap:var(--space-5)">${tiles}</div>`;
}

const clampIntensity = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return 3;
  return Math.max(1, Math.min(5, Math.round(n)));
};

/** Curva decorativa; a intensidade acessível está no texto de cada estágio. */
function journeyCurve(journey) {
  const values = journey.map(step => clampIntensity(step?.intensity));
  if (values.length < 2) return '';
  const width = 100;
  const height = 32;
  const stepX = width / (values.length - 1);
  const points = values
    .map((value, index) => `${(index * stepX).toFixed(1)},${(height - ((value - 1) / 4) * height).toFixed(1)}`)
    .join(' ');

  return `<svg class="journey-curve" aria-hidden="true" focusable="false" viewBox="0 0 100 32" preserveAspectRatio="none" style="width:100%;height:40px;margin-bottom:var(--space-3)">
    <polyline points="${points}" fill="none" stroke="var(--amber-400)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`;
}

function intensityBar(value) {
  const level = clampIntensity(value);
  const segments = Array.from({ length: 5 }, (_, index) => (
    `<span style="width:10px;height:6px;border-radius:2px;background:${index < level ? 'var(--amber-400)' : 'var(--border-default)'}"></span>`
  )).join('');
  return `<span aria-hidden="true" style="display:inline-flex;gap:2px;align-items:center">${segments}</span>
    <span style="color:var(--text-muted);margin-left:6px">intensidade ${level}/5</span>`;
}

function journeyHTML(persona, detailed) {
  const journey = list(persona.journey);
  if (!detailed || !journey.length) return '';

  return `
    <div class="persona-card-journey" style="margin-top:var(--space-6);border-top:1px solid var(--border-default);padding-top:var(--space-5)">
      <h3 style="font-size:var(--text-sm);color:var(--amber-400);margin-bottom:var(--space-4);text-transform:uppercase;letter-spacing:1px">Micro-Jornada</h3>
      ${journeyCurve(journey)}
      <div style="display:flex;flex-direction:column;gap:var(--space-3)">
        ${journey.map((step, i) => {
          const stage = str(step?.stage) || str(step?.phase);
          const action = str(step?.action);
          const touchpoint = str(step?.touchpoint);
          const emotion = str(step?.emotion);
          return `
            <div style="display:flex;gap:var(--space-4);align-items:flex-start;background:var(--bg-surface);padding:var(--space-3);border-radius:var(--radius-sm);border:1px solid var(--border-default)">
              <div style="width:28px;height:28px;border-radius:50%;background:var(--amber-dim);color:var(--amber-400);display:flex;align-items:center;justify-content:center;font-size:var(--text-xs);font-weight:bold;flex-shrink:0;border:1px solid rgba(245,158,11,0.2)">
                ${i + 1}
              </div>
              <div style="flex:1">
                ${stage ? `<div style="font-size:var(--text-xs);color:var(--amber-500);font-weight:600;margin-bottom:2px">${stage}</div>` : ''}
                ${action ? `<div style="font-size:var(--text-sm);margin-bottom:6px">${action}</div>` : ''}
                ${touchpoint || emotion ? `
                  <div style="display:flex;gap:var(--space-3);font-size:11px;flex-wrap:wrap">
                    ${touchpoint ? `<span style="color:var(--text-muted)"><strong style="color:var(--text-secondary)">Touchpoint:</strong> ${touchpoint}</span>` : ''}
                    ${emotion ? `<span style="color:var(--text-muted)"><strong style="color:var(--text-secondary)">Emoção:</strong> ${emotion}</span>` : ''}
                  </div>
                ` : ''}
                <div style="font-size:var(--text-xs);margin-top:6px;display:flex;align-items:center">${intensityBar(step?.intensity)}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/**
 * Corpo do card de persona (sem o wrapper `.card`).
 * Recebe o objeto cru vindo da IA e escapa tudo internamente.
 * @param {object} personaRaw
 * @returns {string} HTML já sanitizado
 */
export function renderPersonaCardBody(personaRaw) {
  const persona = escapeDeep(personaRaw ?? {});
  const detailed = isDetailedPersona(personaRaw);

  return [
    identityHTML(persona, detailed),
    bioHTML(persona, detailed),
    premisesHTML(persona),
    studyFrameHTML(persona),
    studyPlanHTML(persona),
    tilesHTML(persona, detailed),
    risksHTML(persona, detailed),
    journeyHTML(persona, detailed),
    `<p class="persona-card-note">Perfil sintético gerado por IA — não é medição psicométrica nem evidência de usuários reais.</p>`,
  ].join('');
}

/**
 * Card completo: barra de título/ações opcional + `.card` com o conteúdo.
 * @param {object} personaRaw
 * @param {{ heading?: string, actionsHTML?: string, className?: string }} [options]
 *   `heading`/`actionsHTML` geram a barra superior (usada no gerador);
 *   `actionsHTML` é HTML do próprio app (não deve receber conteúdo da IA).
 * @returns {string} HTML já sanitizado
 */
export function renderPersonaCardHTML(personaRaw, { heading = '', actionsHTML = '', className = '' } = {}) {
  const bar = (heading || actionsHTML) ? `
    <div class="persona-card-bar" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:var(--space-4);gap:12px;flex-wrap:wrap">
      <h2 style="font-family:var(--font-display);font-size:var(--text-xl)">${escapeHtml(heading)}</h2>
      <div style="display:flex;gap:12px;flex-wrap:wrap">${actionsHTML}</div>
    </div>
  ` : '';

  return `${bar}
    <div class="card persona-card${className ? ' ' + className : ''}" style="padding:var(--space-6)">
      ${renderPersonaCardBody(personaRaw)}
    </div>
  `;
}
