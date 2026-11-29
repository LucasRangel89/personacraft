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
import { renderOceanRadar } from '../components/ocean-radar.js';
import { escapeDeep } from '../utils/safe-html.js';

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
    resultDiv.innerHTML = renderPersonaCardHTML(data);
    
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

/** Render fully formed Persona HTML Card */
function renderPersonaCardHTML(personaRaw) {
  // Conteúdo da IA não é confiável: escapa tudo antes de entrar no innerHTML
  const persona = escapeDeep(personaRaw);
  const isDetailed = persona.type === 'detailed' || persona.ocean;

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:var(--space-4)">
      <h2 style="font-family:var(--font-display);font-size:var(--text-xl)">${isDetailed ? 'Persona Refinada' : 'Proto-Persona'}</h2>
      <div style="display:flex;gap:12px">
        <button id="btn-retake" class="btn btn-ghost">← Refazer</button>
        <button id="btn-save-persona" class="btn btn-primary">Salvar no Acervo</button>
      </div>
    </div>

    <!-- Main Card -->
    <div class="card" style="padding:var(--space-6);margin-bottom:var(--space-6)">
      <!-- Header -->
      <div style="display:flex;gap:var(--space-5);align-items:flex-start;margin-bottom:var(--space-6);flex-wrap:wrap">
        <div style="width:80px;height:80px;border-radius:50%;background:var(--violet-dim);border:2px solid rgba(139,92,246,0.2);display:flex;align-items:center;justify-content:center;font-size:2.5rem;flex-shrink:0">
          ${persona.emoji || '👤'}
        </div>
        <div style="flex:1;min-width:260px">
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:4px">
            <h1 style="font-size:var(--text-2xl);font-family:var(--font-display);color:var(--amber-400)">${persona.name}</h1>
            ${isDetailed ? '<span class="badge" style="background:rgba(16,185,129,0.1);color:var(--success)">High Confidence</span>' : '<span class="badge" style="background:rgba(59,130,246,0.1);color:var(--info)">Hipótese</span>'}
          </div>
          <div style="font-size:var(--text-sm);color:var(--text-secondary);margin-bottom:12px">
            ${persona.profession} • ${persona.age} anos • ${persona.location}
          </div>
          <div style="font-size:var(--text-base);font-style:italic;line-height:1.5;color:var(--text-primary);border-left:3px solid var(--violet-400);padding-left:16px">
            "${persona.quote}"
          </div>
        </div>
      </div>

      ${isDetailed && persona.bio ? `
        <div style="margin-bottom:var(--space-6);line-height:1.6;color:var(--text-secondary)">
          ${persona.bio}
        </div>
      ` : ''}

      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));gap:var(--space-5)">
        
        <!-- OCEAN (Detailed only) -->
        ${isDetailed && persona.ocean ? `
          <div style="background:var(--bg-surface);border:1px solid var(--border-default);border-radius:var(--radius-md);padding:var(--space-5)">
            <h3 style="font-size:var(--text-sm);color:var(--violet-400);margin-bottom:var(--space-3);text-transform:uppercase;letter-spacing:1px">Psicografia (Big 5)</h3>
            ${renderOceanRadar(persona.ocean)}
            <p style="font-size:var(--text-xs);color:var(--text-muted);margin-top:var(--space-3);line-height:1.5">
              ${persona.ocean_narrative || ''}
            </p>
          </div>
        ` : ''}

        <!-- Goals & Pains -->
        <div style="background:var(--bg-surface);border:1px solid var(--border-default);border-radius:var(--radius-md);padding:var(--space-5)">
          <h3 style="font-size:var(--text-sm);color:var(--success);margin-bottom:var(--space-3);text-transform:uppercase;letter-spacing:1px">JTBD Primário</h3>
          <p style="font-size:var(--text-sm);line-height:1.5;margin-bottom:var(--space-5);font-weight:500">${persona.jtbd}</p>
          
          <h4 style="font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-2);text-transform:uppercase">Objetivos/Motivações</h4>
          <ul style="padding-left:20px;font-size:var(--text-sm);color:var(--text-secondary);margin-bottom:var(--space-5)">
            ${(persona.goals || []).map(g => `<li style="margin-bottom:4px">${g}</li>`).join('')}
            ${(persona.motivations || []).map(m => `<li style="margin-bottom:4px;color:var(--text-primary)">${m}</li>`).join('')}
          </ul>
          
          <h4 style="font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-2);text-transform:uppercase">Dores & Fricções</h4>
          <ul style="padding-left:20px;font-size:var(--text-sm);color:var(--danger);opacity:0.9">
            ${(persona.pains || []).map(p => `<li style="margin-bottom:4px">${p}</li>`).join('')}
          </ul>
        </div>
        
        <!-- Behavior (Detailed only) -->
        ${isDetailed && (persona.digital_literacy || persona.mental_model) ? `
          <div style="background:var(--bg-surface);border:1px solid var(--border-default);border-radius:var(--radius-md);padding:var(--space-5)">
            <h3 style="font-size:var(--text-sm);color:var(--info);margin-bottom:var(--space-3);text-transform:uppercase;letter-spacing:1px">Comportamento</h3>
            
            <div style="margin-bottom:var(--space-4)">
              <div style="font-size:var(--text-xs);color:var(--text-faint);margin-bottom:4px">Alfabetização Digital</div>
              <div class="tag">${persona.digital_literacy || 'intermediário'}</div>
            </div>
            
            ${persona.mental_model ? `
              <div style="margin-bottom:var(--space-4)">
                <div style="font-size:var(--text-xs);color:var(--text-faint);margin-bottom:4px">Modelo Mental</div>
                <div style="font-size:var(--text-sm);color:var(--text-secondary);line-height:1.5">${persona.mental_model}</div>
              </div>
            ` : ''}
            
            ${persona.nielsen_priorities ? `
              <div>
                <div style="font-size:var(--text-xs);color:var(--text-faint);margin-bottom:8px">Heurísticas de Interface Priorizadas</div>
                <div style="display:flex;flex-direction:column;gap:6px">
                  ${persona.nielsen_priorities.map(n => `<div style="font-size:var(--text-xs);background:rgba(255,255,255,0.05);border:1px solid var(--border-subtle);padding:6px;border-radius:4px">${n}</div>`).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>

      <!-- Journey (Detailed only) -->
      ${isDetailed && persona.journey && persona.journey.length > 0 ? `
        <div style="margin-top:var(--space-6);border-top:1px solid var(--border-default);padding-top:var(--space-5)">
          <h3 style="font-size:var(--text-sm);color:var(--amber-400);margin-bottom:var(--space-4);text-transform:uppercase;letter-spacing:1px">Micro-Jornada</h3>
          <div style="display:flex;flex-direction:column;gap:var(--space-3)">
            ${persona.journey.map((step, i) => `
              <div style="display:flex;gap:var(--space-4);align-items:flex-start;background:var(--bg-surface);padding:var(--space-3);border-radius:var(--radius-sm);border:1px solid var(--border-default)">
                <div style="width:28px;height:28px;border-radius:50%;background:var(--amber-dim);color:var(--amber-400);display:flex;align-items:center;justify-content:center;font-size:var(--text-xs);font-weight:bold;flex-shrink:0;border:1px solid rgba(245,158,11,0.2)">
                  ${i + 1}
                </div>
                <div style="flex:1">
                  <div style="font-size:var(--text-xs);color:var(--amber-500);font-weight:600;margin-bottom:2px">${step.stage || step.phase}</div>
                  <div style="font-size:var(--text-sm);margin-bottom:6px">${step.action}</div>
                  <div style="display:flex;gap:var(--space-3);font-size:11px">
                    <span style="color:var(--text-muted)"><strong style="color:var(--text-secondary)">Touchpoint:</strong> ${step.touchpoint}</span>
                    <span style="color:var(--text-muted)"><strong style="color:var(--text-secondary)">Emoção:</strong> ${step.emotion}</span>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

    </div>
  `;
}
