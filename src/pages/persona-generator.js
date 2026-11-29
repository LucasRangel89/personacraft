/* ═══════════════════════════════════════════
   PersonaCraft — Persona Generator Page
   ═══════════════════════════════════════════ */

import { PERSONA_SYSTEM, buildPersonaUserMessage, buildWizardPersonaPrompt } from '../prompts/persona-system.js';
import { PROTOPERSONA_SYSTEM, CONTEXTS, buildProtopersonaMessage } from '../prompts/protopersona-system.js';
import { callAIJSON } from '../core/ai-provider.js';
import { validatePersona, validateProtopersona, SCHEMA_HINTS } from '../core/schemas.js';
import { store } from '../core/store.js';
import { showToast } from '../utils/helpers.js';
import { openWizard } from '../components/wizard-modal.js';
import { renderPersonaCardHTML, personaTypeLabel } from '../components/persona-card.js';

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
        <h3 style="font-size:var(--text-base);margin-bottom:6px;display:flex;align-items:center;gap:8px">
          ✨ Gerador Rápido
        </h3>
        <p style="color:var(--text-muted);font-size:var(--text-sm);margin-bottom:16px">
          Crie uma Proto-Persona baseada em hipóteses em 30 segundos
        </p>

        <div style="display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap">
          <div class="form-group" style="flex:1;min-width:300px;margin:0">
            <label class="form-label">Descreva seu usuário em uma frase</label>
            <input type="text" id="pg-quick-desc" class="input" placeholder="ex: Mãe ocupada tentando organizar refeições da família">
          </div>
          <div class="form-group" style="width:200px;margin:0">
            <label class="form-label">Contexto</label>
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
          <h3 style="font-size:var(--text-base);margin-bottom:6px;color:var(--violet-400)">Persona Detalhada</h3>
          <p style="color:var(--text-muted);font-size:var(--text-sm)">
            Use o wizard guiado por IA para criar uma persona psicograficamente densa. Ideal para pesquisa profunda.
          </p>
        </div>
        <button id="pg-btn-wizard" class="btn" style="background:var(--text-primary);color:var(--bg-primary)">+ Iniciar Wizard (3 min)</button>
      </div>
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
    startLoading('Gerando Proto-Persona...');

    try {
      const prompt = buildProtopersonaMessage(desc, ctx);
      const data = await callAIJSON(PROTOPERSONA_SYSTEM, [{ role: 'user', content: prompt }], 2500, {
        validate: validateProtopersona,
        schemaHint: SCHEMA_HINTS.protopersona,
      });
      finishLoading(data);
    } catch (e) {
      failLoading(e.message, () => btnQuick.click());
    }
  });

  // Flow: Wizard
  btnWizard.addEventListener('click', () => {
    openWizard(async (wizardData) => {
      startLoading('Sintetizando Persona Completa a partir do Wizard...');
      
      try {
        const prompt = buildWizardPersonaPrompt(wizardData.product, wizardData.problem, wizardData);
        const data = await callAIJSON(PERSONA_SYSTEM, [{ role: 'user', content: prompt }], 3000, {
          validate: validatePersona,
          schemaHint: SCHEMA_HINTS.persona,
        });
        finishLoading(data);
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

  function finishLoading(data) {
    const isSaved = !!personaToLoad; // If loaded from store, it's already saved
    loaderDiv.style.display = 'none';
    resultDiv.style.display = 'block';
    resultDiv.innerHTML = renderPersonaCardHTML(data, {
      heading: personaTypeLabel(data),
      actionsHTML: `
        <button id="btn-retake" class="btn btn-ghost">← Refazer</button>
        <button id="btn-save-persona" class="btn btn-primary">Salvar no Acervo</button>
      `,
    });
    
    // Save to store logic
    const saveBtn = container.querySelector('#btn-save-persona');
    if (saveBtn) {
      if (isSaved) {
        saveBtn.textContent = '✓ Salvo';
        saveBtn.disabled = true;
        saveBtn.style.opacity = '0.7';
        saveBtn.classList.add('btn-ghost');
      } else {
        saveBtn.addEventListener('click', () => {
          store.savePersona(data);
          showToast('Persona salva na biblioteca!', 'success');
          saveBtn.textContent = '✓ Salvo';
          saveBtn.disabled = true;
        });
      }
    }

    // Retake logic
    const retakeBtn = container.querySelector('#btn-retake');
    if (retakeBtn) {
      retakeBtn.addEventListener('click', () => {
        resultDiv.style.display = 'none';
        optsDiv.style.display = 'block';
      });
    }
  }
}
