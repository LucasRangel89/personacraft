/* ═══════════════════════════════════════════
   PersonaCraft — Persona Generator Page
   ═══════════════════════════════════════════ */

import {
  PERSONA_SYSTEM,
  buildPersonaUserMessage,
  buildWizardPersonaPrompt,
  PERSONA_FIELD_SYSTEM,
  PERSONA_FIELD_LABELS,
  buildPersonaFieldPrompt,
  PERSONA_PROMPT_VERSION,
} from '../prompts/persona-system.js';
import { PROTOPERSONA_SYSTEM, PROTOPERSONA_PROMPT_VERSION, CONTEXTS, buildProtopersonaMessage } from '../prompts/protopersona-system.js';
import { callAIJSON } from '../core/ai-provider.js';
import { validatePersona, validateProtopersona, validatePersonaField, SCHEMA_HINTS } from '../core/schemas.js';
import { store } from '../core/store.js';
import { showToast, formatDate } from '../utils/helpers.js';
import { escapeHtml } from '../utils/safe-html.js';
import { withEstimate } from '../core/cost.js';
import {
  applyEdit,
  restoreVersion,
  snapshotPersona,
  diffSnapshots,
  versionLabel,
  EDITABLE_FIELDS,
  FIELD_LABELS,
} from '../core/persona-history.js';
import { openWizard } from '../components/wizard-modal.js';
import { renderPersonaCardHTML, personaTypeLabel, isDetailedPersona } from '../components/persona-card.js';

export function renderPersonaGenerator(container) {
  const personaToLoad = store.getKey('currentPersona');

  container.innerHTML = `
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:center">
      <div>
        <h1 class="page-title">Persona</h1>
        <p class="page-subtitle">Crie novas personas ou visualize as existentes.</p>
      </div>
      ${personaToLoad ? '<button class="btn btn-ghost" id="btn-new-persona">✨ Nova Persona</button>' : ''}
    </div>

    <!-- Generator Options -->
    <div id="pg-generator-options" class="card" style="margin-bottom:var(--space-6); display:${personaToLoad ? 'none' : 'block'}">
      <!-- Quick Generator -->
      <div style="margin-bottom:var(--space-5)">
        <h2 style="font-size:var(--text-base);margin-bottom:6px;display:flex;align-items:center;gap:8px">
          ✨ Gerador Rápido
          <span class="badge badge-amber" style="font-size:var(--text-xs)">Esboço (hipótese)</span>
        </h2>
        <p style="color:var(--text-muted);font-size:var(--text-sm);margin-bottom:16px">
          Crie uma Proto-Persona baseada em hipóteses em 30 segundos
        </p>

        <div style="display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap">
          <div class="form-group" style="flex:1;min-width:300px;margin:0">
            <label class="form-label">Descreva seu usuário em uma frase</label>
            <input type="text" id="pg-quick-desc" class="input" placeholder="ex: Mãe ocupada tentando organizar refeições da família">
          </div>
          <div class="form-group" style="width:200px;margin:0">
            <label class="form-label" for="pg-quick-ctx">Contexto</label>
            <select id="pg-quick-ctx" class="input">
              ${CONTEXTS.map(c => `<option value="${c.value}">${c.label}</option>`).join('')}
            </select>
          </div>
          <button id="pg-btn-quick" class="btn btn-primary" style="flex-shrink:0">⚡ Gerar Rápido</button>
        </div>
      </div>

      <hr style="border:0;border-top:1px solid var(--border-default);margin:0 -20px 20px -20px">

      <!-- Detailed Wizard -->
      <div style="background:var(--bg-elevated);border-radius:var(--radius-md);padding:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px">
        <div>
          <h2 style="font-size:var(--text-base);margin-bottom:6px;color:var(--violet-400);display:flex;align-items:center;gap:8px;flex-wrap:wrap">Persona Detalhada <span class="badge badge-violet" style="font-size:var(--text-xs)">Perfil detalhado</span></h2>
          <p style="color:var(--text-muted);font-size:var(--text-sm)">
            Use o wizard guiado por IA para criar uma persona psicograficamente densa. Ideal para pesquisa profunda.
          </p>
        </div>
        <button id="pg-btn-wizard" class="btn" style="background:var(--text-primary);color:var(--bg-primary)">+ Iniciar Wizard (3 min)</button>
      </div>

      <details class="generator-compare" style="margin-top:var(--space-5);border:1px solid var(--border-default);border-radius:var(--radius-sm);padding:var(--space-3)">
        <summary style="cursor:pointer;font-size:var(--text-sm);color:var(--text-secondary)">Qual a diferença entre gerador rápido e wizard?</summary>
        <div style="margin-top:var(--space-3)">
          <table style="width:100%;border-collapse:collapse;font-size:var(--text-sm)">
            <caption style="text-align:left;font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-2)">As duas portas geram material sintético; mudam a profundidade e o que você precisa revisar depois.</caption>
            <thead>
              <tr style="text-align:left;color:var(--text-muted);font-size:var(--text-xs)">
                <th scope="col" style="padding:4px 8px 4px 0"> </th>
                <th scope="col" style="padding:4px">Gerador rápido</th>
                <th scope="col" style="padding:4px">Wizard</th>
              </tr>
            </thead>
            <tbody>
              <tr style="border-top:1px solid var(--border-default)"><th scope="row" style="text-align:left;padding:6px 8px 6px 0;font-weight:normal;color:var(--text-muted)">Tempo</th><td style="padding:6px 4px">~30 s</td><td style="padding:6px 4px">~3 min</td></tr>
              <tr style="border-top:1px solid var(--border-default)"><th scope="row" style="text-align:left;padding:6px 8px 6px 0;font-weight:normal;color:var(--text-muted)">Saída</th><td style="padding:6px 4px">Proto-persona (esboço), com o que foi declarado</td><td style="padding:6px 4px">Perfil detalhado com OCEAN declarado, jobs, jornada e premissas</td></tr>
              <tr style="border-top:1px solid var(--border-default)"><th scope="row" style="text-align:left;padding:6px 8px 6px 0;font-weight:normal;color:var(--text-muted)">Serve para</th><td style="padding:6px 4px">Fixar uma hipótese e conversar rápido</td><td style="padding:6px 4px">Base mais densa para entrevista e discussão de método</td></tr>
              <tr style="border-top:1px solid var(--border-default)"><th scope="row" style="text-align:left;padding:6px 8px 6px 0;font-weight:normal;color:var(--text-muted)">Não serve para</th><td style="padding:6px 4px" colspan="2">Nenhuma das duas é evidência de usuários reais nem representação da população.</td></tr>
            </tbody>
          </table>
        </div>
      </details>
    </div>

    <!-- Loading State -->
    <div id="pg-loader" style="display:none; text-align:center; padding: 60px 20px;">
      <div class="spinner" style="margin:0 auto 20px auto"></div>
      <div style="color:var(--text-muted);font-size:var(--text-sm)" id="pg-loader-text">Gerando perfil detalhado...</div>
    </div>

    <!-- Result Area -->
    <div id="pg-result" style="display:none"></div>
  `;

  // UI Setup
  const btnQuick = container.querySelector('#pg-btn-quick');
  const btnWizard = container.querySelector('#pg-btn-wizard');
  const inDesc = container.querySelector('#pg-quick-desc');
  const inCtx = container.querySelector('#pg-quick-ctx');
  const optsDiv = container.querySelector('#pg-generator-options');
  const loaderDiv = container.querySelector('#pg-loader');
  const loaderText = container.querySelector('#pg-loader-text');
  const resultDiv = container.querySelector('#pg-result');

  // Flow: Quick Gen
  btnQuick.addEventListener('click', async () => {
    const desc = inDesc.value.trim();
    if (!desc) return showToast('Preencha a descrição rápida', 'error');

    const ctx = inCtx.options[inCtx.selectedIndex].text;
    const prompt = buildProtopersonaMessage(desc, ctx);
    startLoading(withEstimate('Gerando Proto-Persona...', {
      modelId: store.getKey('model'),
      system: PROTOPERSONA_SYSTEM,
      messages: [{ content: prompt }],
      maxTokens: 2500,
    }));

    try {
      const data = await callAIJSON(PROTOPERSONA_SYSTEM, [{ role: 'user', content: prompt }], 2500, {
        validate: validateProtopersona,
        schemaHint: SCHEMA_HINTS.protopersona,
      });
      finishLoading({ ...data, promptVersion: PROTOPERSONA_PROMPT_VERSION }, { fresh: true });
    } catch (e) {
      failLoading(e.message, () => btnQuick.click());
    }
  });

  // Flow: Wizard
  btnWizard.addEventListener('click', () => {
    openWizard(async (wizardData) => {
      const prompt = buildWizardPersonaPrompt(wizardData.product, wizardData.problem, wizardData);
      startLoading(withEstimate('Sintetizando Persona Completa a partir do Wizard...', {
        modelId: store.getKey('model'),
        system: PERSONA_SYSTEM,
        messages: [{ content: prompt }],
        maxTokens: 3000,
      }));

      try {
        const data = await callAIJSON(PERSONA_SYSTEM, [{ role: 'user', content: prompt }], 3000, {
          validate: validatePersona,
          schemaHint: SCHEMA_HINTS.persona,
        });
        // O OCEAN veio dos sliders do usuário, não do modelo: registre a origem (T4).
        const persona = { ...data, ocean_method: 'declarado', study_frame: wizardData.study_frame, promptVersion: PERSONA_PROMPT_VERSION };
        finishLoading(persona, { fresh: true });
      } catch (e) {
        failLoading(e.message, () => btnWizard.click());
      }
    });
  });

  // Handle New Persona button
  container.querySelector('#btn-new-persona')?.addEventListener('click', () => {
    store.set({ currentPersona: null });
    renderPersonaGenerator(container);
  });

  // Estado da persona exibida: preservado entre regenerações de campo
  let currentPersona = personaToLoad;
  let savedId = personaToLoad?.id || null;

  // If a persona is already in state (e.g. from Library), show it immediately
  if (personaToLoad) {
    finishLoading(personaToLoad);
  }

  // Internal Logic
  function startLoading(msg) {
    optsDiv.style.display = 'none';
    resultDiv.style.display = 'none';
    loaderDiv.style.display = 'block';
    loaderText.textContent = msg;
    resultDiv.innerHTML = '';
  }

  function failLoading(err, onRetry = null) {
    loaderDiv.style.display = 'none';
    optsDiv.style.display = 'block';
    showToast('Erro: ' + err, 'error', onRetry ? 8000 : 6000, onRetry ? { label: 'Tentar de novo', onClick: onRetry } : null);
  }

  function finishLoading(data, { fresh = false } = {}) {
    if (fresh) savedId = null;
    currentPersona = data;
    loaderDiv.style.display = 'none';
    resultDiv.style.display = 'block';

    const regenHTML = (isDetailedPersona(data) ? ['quote', 'bio', 'jtbd'] : [])
      .map(field => `<button class="btn btn-ghost regen-field" data-field="${field}" title="Regerar apenas ${PERSONA_FIELD_LABELS[field]}">✨ ${PERSONA_FIELD_LABELS[field]}</button>`)
      .join('');

    const historyCount = Array.isArray(data.history) ? data.history.length : 0;

    resultDiv.innerHTML = renderPersonaCardHTML(data, {
      heading: `${personaTypeLabel(data)} · v${data.version || 1}`,
      actionsHTML: `
        <button id="btn-retake" class="btn btn-ghost">← Refazer</button>
        ${regenHTML}
        <button id="btn-edit-persona" class="btn btn-ghost">✏️ Editar</button>
        ${savedId ? `<button id="btn-history-persona" class="btn btn-ghost" ${historyCount ? '' : 'disabled'}>🕘 Histórico (${historyCount})</button>` : ''}
        <button id="btn-save-persona" class="btn btn-primary">${savedId ? 'Salvar alterações' : 'Salvar no Acervo'}</button>
      `,
    });

    resultDiv.insertAdjacentHTML('beforeend', `
      <div id="pg-edit-panel" class="card" style="display:none;margin-top:var(--space-4)"></div>
      <div id="pg-history-panel" class="card" style="display:none;margin-top:var(--space-4)"></div>
    `);

    const editPanel = resultDiv.querySelector('#pg-edit-panel');
    const historyPanel = resultDiv.querySelector('#pg-history-panel');

    resultDiv.querySelector('#btn-edit-persona')?.addEventListener('click', () => {
      if (!editPanel) return;
      const open = editPanel.style.display !== 'none';
      if (open) { editPanel.style.display = 'none'; return; }
      if (historyPanel) historyPanel.style.display = 'none';
      renderEditPanel(editPanel);
    });

    resultDiv.querySelector('#btn-history-persona')?.addEventListener('click', () => {
      if (!historyPanel) return;
      const open = historyPanel.style.display !== 'none';
      if (open) { historyPanel.style.display = 'none'; return; }
      if (editPanel) editPanel.style.display = 'none';
      renderHistoryPanel(historyPanel);
    });

    // Regerar só um campo (não descarta a persona inteira)
    resultDiv.querySelectorAll('.regen-field').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const field = btn.dataset.field;
        const original = btn.textContent;
        resultDiv.querySelectorAll('.regen-field').forEach(b => { b.disabled = true; });
        btn.textContent = 'Gerando…';
        try {
          const { value } = await callAIJSON(
            PERSONA_FIELD_SYSTEM,
            [{ role: 'user', content: buildPersonaFieldPrompt(currentPersona, field) }],
            800,
            { validate: validatePersonaField },
          );
          showToast(`${PERSONA_FIELD_LABELS[field]} regerada — o resto do perfil foi mantido.`, 'success');
          finishLoading({ ...currentPersona, [field]: value });
        } catch (e) {
          btn.disabled = false;
          btn.textContent = original;
          resultDiv.querySelectorAll('.regen-field').forEach(b => { b.disabled = false; });
          showToast('Não foi possível regerar o campo: ' + e.message, 'error');
        }
      });
    });

    // Salvar/atualizar no acervo
    const saveBtn = container.querySelector('#btn-save-persona');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        if (savedId) {
          const updated = store.updatePersona(savedId, currentPersona);
          if (updated) store.set({ currentPersona: updated });
          showToast('Alterações salvas.', 'success');
        } else {
          const entry = store.savePersona(currentPersona);
          savedId = entry.id;
          store.set({ currentPersona: entry });
          showToast('Persona salva na biblioteca!', 'success', 9000, {
            label: 'Entrevistar esta persona',
            onClick: () => { window.location.hash = '#/interview'; },
          });
        }
        saveBtn.textContent = '✓ Salvo';
        saveBtn.disabled = true;
      });
    }

    // Refazer: volta ao formulário sem apagar nada do acervo
    const retakeBtn = container.querySelector('#btn-retake');
    if (retakeBtn) {
      retakeBtn.addEventListener('click', () => {
        resultDiv.style.display = 'none';
        optsDiv.style.display = 'block';
      });
    }
  }

  /** Campos de lista viram textarea (uma linha por item). */
  function editFieldValue(field) {
    const value = currentPersona?.[field];
    return Array.isArray(value) ? value.join('\n') : (value || '');
  }

  function editInput(field) {
    const label = FIELD_LABELS[field];
    const id = `edit-${field}`;
    if (field === 'bio' || field === 'jtbd') {
      return `<div class="form-row"><label for="${id}">${label}</label><textarea id="${id}" rows="3">${escapeHtml(editFieldValue(field))}</textarea></div>`;
    }
    if (['goals', 'pains', 'motivations', 'premises'].includes(field)) {
      return `<div class="form-row"><label for="${id}">${label} (uma por linha)</label><textarea id="${id}" rows="3">${escapeHtml(editFieldValue(field))}</textarea></div>`;
    }
    return `<div class="form-row"><label for="${id}">${label}</label><input type="text" id="${id}" value="${escapeHtml(editFieldValue(field))}"></div>`;
  }

  const splitLines = (value) => String(value || '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  /** Modo de edição (T17): mesmos campos editáveis do histórico. */
  function renderEditPanel(panel) {
    panel.style.display = 'block';
    panel.innerHTML = `
      <div class="card-title">Editar persona</div>
      <div class="card-subtitle">Salvar registra uma versão nova; a anterior continua no histórico para comparar ou restaurar.</div>
      <div class="form-grid">
        ${editInput('name')}
        ${editInput('quote')}
      </div>
      ${editInput('bio')}
      ${editInput('jtbd')}
      <div class="form-grid">
        ${editInput('goals')}
        ${editInput('pains')}
      </div>
      <div class="form-grid">
        ${editInput('motivations')}
        ${editInput('premises')}
      </div>
      <div id="pg-edit-error" class="error-msg" style="display:none"></div>
      <div class="mt-4 flex justify-end gap-3">
        <button class="btn btn-ghost" id="pg-edit-cancel">Cancelar</button>
        <button class="btn btn-primary" id="pg-edit-save">Salvar edição</button>
      </div>`;

    panel.querySelector('#pg-edit-cancel')?.addEventListener('click', () => {
      panel.style.display = 'none';
    });

    panel.querySelector('#pg-edit-save')?.addEventListener('click', () => {
      const read = (field) => panel.querySelector(`#edit-${field}`)?.value ?? '';
      const patch = {};
      for (const field of EDITABLE_FIELDS) {
        patch[field] = ['goals', 'pains', 'motivations', 'premises'].includes(field)
          ? splitLines(read(field))
          : read(field).trim();
      }

      const errEl = panel.querySelector('#pg-edit-error');
      if (!patch.name) {
        if (errEl) { errEl.textContent = 'O nome não pode ficar vazio.'; errEl.style.display = 'block'; }
        return;
      }

      let updated;
      if (savedId) {
        updated = store.updatePersona(savedId, patch);
      } else {
        updated = applyEdit(currentPersona, patch).persona;
      }

      if (!updated) {
        if (errEl) { errEl.textContent = 'Não foi possível salvar a edição.'; errEl.style.display = 'block'; }
        return;
      }

      if (savedId) store.set({ currentPersona: updated });
      finishLoading(updated);
      showToast(
        savedId ? `Edição salva como v${updated.version}.` : 'Edição aplicada — salve no acervo para manter.',
        'success',
      );
    });
  }

  /** Histórico de versões (T17): comparar e restaurar. */
  function renderHistoryPanel(panel) {
    const history = [...(Array.isArray(currentPersona?.history) ? currentPersona.history : [])].reverse();
    panel.style.display = 'block';

    if (!history.length) {
      panel.innerHTML = `
        <div class="card-title">Histórico de versões</div>
        <p style="font-size:var(--text-sm);color:var(--text-muted)">Nenhuma versão anterior. Cada edição salva guarda a anterior aqui.</p>`;
      return;
    }

    panel.innerHTML = `
      <div class="card-title">Histórico de versões</div>
      <div class="card-subtitle">Versão atual: v${currentPersona.version || 1}. Restaurar não apaga a versão atual — ela também entra no histórico.</div>
      <div class="hist-list">
        ${history.map(entry => `
          <div class="hist-entry" data-version="${entry.version}" style="border-top:1px solid var(--border-default);padding:var(--space-3) 0">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
              <div>
                <strong style="font-size:var(--text-sm)">${escapeHtml(versionLabel(entry, formatDate))}</strong>
                ${entry.promptVersion ? `<div style="font-size:var(--text-xs);color:var(--text-muted)">prompt: ${escapeHtml(entry.promptVersion)}</div>` : ''}
              </div>
              <div style="display:flex;gap:8px">
                <button class="btn btn-ghost hist-compare" data-version="${entry.version}" style="font-size:var(--text-xs)">Comparar</button>
                <button class="btn btn-ghost hist-restore" data-version="${entry.version}" style="font-size:var(--text-xs)">Restaurar</button>
              </div>
            </div>
            <div class="hist-diff" id="hist-diff-${entry.version}" style="display:none;margin-top:var(--space-2);font-size:var(--text-xs);color:var(--text-secondary)"></div>
          </div>`).join('')}
      </div>`;

    panel.querySelectorAll('.hist-compare').forEach((btn) => {
      btn.addEventListener('click', () => {
        const version = Number(btn.dataset.version);
        const entry = history.find(e => e.version === version);
        const diffEl = panel.querySelector(`#hist-diff-${version}`);
        if (!entry || !diffEl) return;

        const changes = diffSnapshots(entry.snapshot, snapshotPersona(currentPersona));
        if (!changes.length) {
          diffEl.innerHTML = '<p>Sem diferenças nos campos editáveis.</p>';
        } else {
          diffEl.innerHTML = changes.map(change => `
            <div style="margin-bottom:var(--space-2)">
              <strong>${escapeHtml(change.label)}</strong>
              <div style="white-space:pre-line;color:var(--text-muted)">antes: ${escapeHtml(change.before)}</div>
              <div style="white-space:pre-line">agora: ${escapeHtml(change.after)}</div>
            </div>`).join('');
        }
        diffEl.style.display = 'block';
      });
    });

    panel.querySelectorAll('.hist-restore').forEach((btn) => {
      btn.addEventListener('click', () => {
        const version = Number(btn.dataset.version);
        if (!window.confirm(`Restaurar a v${version}? A versão atual continua no histórico.`)) return;

        let updated;
        if (savedId) {
          updated = store.restorePersonaVersion(savedId, version);
        } else {
          updated = restoreVersion(currentPersona, version).persona;
        }

        if (!updated) {
          showToast('Não foi possível restaurar essa versão.', 'error');
          return;
        }

        if (savedId) store.set({ currentPersona: updated });
        finishLoading(updated);
        showToast(`Versão v${version} restaurada.`, 'success');
      });
    });
  }
}
