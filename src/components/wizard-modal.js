/* ═══════════════════════════════════════════
   PersonaCraft — Wizard Modal Component
   ═══════════════════════════════════════════ */

import { renderOceanSliders, attachOceanListeners, getOceanValues, setOceanValues } from './ocean-sliders.js';
import { callAIJSON } from '../core/ai-provider.js';
import { validateWizardProfile, SCHEMA_HINTS } from '../core/schemas.js';
import { MAGIC_FILL_SYSTEM, buildMagicFillPrompt } from '../prompts/persona-system.js';
import { showToast } from '../utils/helpers.js';
import { escapeHtml } from '../utils/safe-html.js';

const DRAFT_KEY = 'personacraft_wizard_draft';

/** Rascunho local: sobrevive a fechar o wizard/recarregar a página. */
function readDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeDraft(data, step) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ step, data, savedAt: Date.now() }));
  } catch {
    /* quota cheia: seguir sem rascunho é melhor do que quebrar o wizard */
  }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* noop */
  }
}

export function openWizard(onComplete) {
  // Devolve o foco ao botão que abriu o wizard quando ele fechar
  const opener = document.activeElement;

  const backdrop = document.createElement('div');
  backdrop.className = 'wizard-backdrop';

  backdrop.innerHTML = `
    <div class="wizard-panel" role="dialog" aria-modal="true" aria-labelledby="wiz-title wiz-step-title" aria-describedby="wiz-step-desc">
      <div class="wizard-header">
        <div class="wizard-header-row">
          <div class="wizard-title" id="wiz-title">Persona Wizard Detalhado</div>
          <button class="wizard-close" id="wiz-close-x" aria-label="Fechar wizard">&times;</button>
        </div>
        <div class="wizard-progress-row" style="display:flex;justify-content:space-between;align-items:center;margin-top:2px">
          <div class="wizard-step-label">Passo <span id="wiz-step-num">1</span> de 5</div>
          <div class="wizard-progress" style="flex:1;margin-left:12px">
            <div class="wizard-progress-fill" id="wiz-progress" style="width: 20%;"></div>
          </div>
        </div>
      </div>
      
      <!-- BODY -->
      <div class="wizard-body" id="wiz-body"></div>
      
      <!-- FOOTER -->
      <div class="wizard-footer">
        <button class="btn btn-ghost" id="wiz-btn-discard" style="margin-right:auto;font-size:var(--text-xs);color:var(--text-muted)">Descartar rascunho</button>
        <button class="btn btn-ghost" id="wiz-btn-prev" style="visibility:hidden">Voltar</button>
        <button class="btn btn-primary" id="wiz-btn-next">Próximo</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(backdrop);
  
  const draft = readDraft();
  const hasDraft = Boolean(draft?.data && Object.keys(draft.data).length > 1);
  let currentStep = hasDraft ? Math.min(Math.max(Number(draft.step) || 1, 1), 5) : 1;
  const wizardData = hasDraft
    ? { ...draft.data, ocean: { ...draft.data.ocean } }
    : { ocean: { openness: 50, conscientiousness: 50, extraversion: 50, agreeableness: 50, neuroticism: 50 } };
  
  const bodyEl = backdrop.querySelector('#wiz-body');
  const btnPrev = backdrop.querySelector('#wiz-btn-prev');
  const btnNext = backdrop.querySelector('#wiz-btn-next');
  const btnCloseX = backdrop.querySelector('#wiz-close-x');
  const btnDiscard = backdrop.querySelector('#wiz-btn-discard');
  const stepNum = backdrop.querySelector('#wiz-step-num');
  const progress = backdrop.querySelector('#wiz-progress');
  
  function destroy() {
    backdrop.remove();
    if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
      opener.focus();
    }
  }

  function closeModal() {
    if (confirm('Sair do wizard agora? O rascunho fica salvo neste navegador — use “Descartar rascunho” para apagá-lo.')) {
      writeDraft(wizardData, currentStep);
      destroy();
    }
  }

  function discardDraft() {
    if (!confirm('Apagar o rascunho salvo? Isso não pode ser desfeito.')) return;
    clearDraft();
    destroy();
    showToast('Rascunho descartado.', 'info');
  }

  /** Mantém o Tab dentro do modal (ele é aria-modal). */
  function trapFocus(event) {
    if (event.key !== 'Tab') return;
    const focusables = [...backdrop.querySelectorAll('button, input, textarea, select, a[href], [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.disabled);
    if (!focusables.length) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  backdrop.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      // Esc sai na hora: o rascunho é salvo, então nada se perde.
      event.preventDefault();
      writeDraft(wizardData, currentStep);
      destroy();
      return;
    }
    trapFocus(event);
  });
  
  // -- Steps Definitions -- //
  function saveStep1() {
    const p = document.getElementById('wiz-product');
    const i = document.getElementById('wiz-industry');
    const pr = document.getElementById('wiz-problem');
    if (p) wizardData.product = p.value;
    if (i) wizardData.industry = i.value;
    if (pr) wizardData.problem = pr.value;

    const frame = {
      region: document.getElementById('wiz-frame-region')?.value.trim() || '',
      income: document.getElementById('wiz-frame-income')?.value.trim() || '',
      accessibility: document.getElementById('wiz-frame-access')?.value.trim() || '',
    };
    wizardData.study_frame = frame;
  }

  const steps = [
    {
      num: 1,
      title: 'Contexto do Projeto',
      desc: 'Defina o produto e o problema para ajudar a IA a entender o usuário.',
      render: () => `
        <div class="form-group">
          <label class="form-label">Nome do Produto</label>
          <input type="text" class="input" id="wiz-product" placeholder="ex: Banco Digital X" value="${escapeHtml(wizardData.product || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Indústria/Setor</label>
          <input type="text" class="input" id="wiz-industry" placeholder="ex: Fintech" value="${escapeHtml(wizardData.industry || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Problema Principal a Resolver</label>
          <textarea class="textarea" id="wiz-problem" rows="3" placeholder="Qual dor esta persona possui que o seu produto tangencia?">${escapeHtml(wizardData.problem || '')}</textarea>
        </div>

        <details class="wizard-frame" style="margin-bottom:var(--space-4);border:1px solid var(--border-default);border-radius:var(--radius-sm);padding:var(--space-3)">
          <summary style="cursor:pointer;font-size:var(--text-sm);color:var(--text-secondary)">Recorte do estudo (opcional)</summary>
          <p style="font-size:var(--text-xs);color:var(--text-muted);margin:var(--space-2) 0">Orienta o perfil, mas <strong>não</strong> torna a persona representativa da população.</p>
          <div class="form-group">
            <label class="form-label" for="wiz-frame-region">Região</label>
            <input type="text" class="input" id="wiz-frame-region" placeholder="ex: Nordeste urbano" value="${escapeHtml(wizardData.study_frame?.region || '')}">
          </div>
          <div class="form-group">
            <label class="form-label" for="wiz-frame-income">Faixa de renda</label>
            <input type="text" class="input" id="wiz-frame-income" placeholder="ex: 2 a 5 salários mínimos" value="${escapeHtml(wizardData.study_frame?.income || '')}">
          </div>
          <div class="form-group" style="margin-bottom:0">
            <label class="form-label" for="wiz-frame-access">Contexto de acessibilidade</label>
            <input type="text" class="input" id="wiz-frame-access" placeholder="ex: usa leitor de tela, baixa visão" value="${escapeHtml(wizardData.study_frame?.accessibility || '')}">
          </div>
        </details>

        <div class="magic-fill-banner">
          <div class="magic-fill-text">
            ✨ Usar AI Magic Fill?
            <small>Preencha os campos acima e a IA gerará os próximos passos automaticamente.</small>
          </div>
          <button class="btn-magic" id="btn-magic-fill" type="button">Magic Fill</button>
        </div>
      `,
      attach: (container) => {
        container.querySelector('#btn-magic-fill').addEventListener('click', async (e) => {
          saveStep1();
          if (!wizardData.product || !wizardData.industry || !wizardData.problem) {
            showToast('Preencha os três campos antes de usar o Magic Fill', 'error');
            return;
          }
          const btn = e.target;
          btn.disabled = true;
          btn.textContent = 'Gerando...';
          
          try {
            const prompt = buildMagicFillPrompt(wizardData.product, wizardData.industry, wizardData.problem);
            const data = await callAIJSON(MAGIC_FILL_SYSTEM, [{ role: 'user', content: prompt }], 1500, {
              validate: validateWizardProfile,
              schemaHint: SCHEMA_HINTS.wizardProfile,
            });

            // Preenche só o que estiver vazio: o que o usuário digitou tem prioridade
            let filled = 0;
            for (const [key, value] of Object.entries(data)) {
              const current = wizardData[key];
              const isEmpty = current === undefined || current === null
                || (typeof current === 'string' && !current.trim())
                || (Array.isArray(current) && current.length === 0);
              if (key === 'ocean') {
                wizardData.ocean = { ...wizardData.ocean, ...(value || {}) };
                filled += 1;
              } else if (isEmpty) {
                wizardData[key] = value;
                filled += 1;
              }
            }
            writeDraft(wizardData, 2);
            showToast(filled ? 'Campos vazios preenchidos — seus dados foram preservados.' : 'Nada foi sobrescrito: todos os campos já estavam preenchidos.', 'success');
            goToStep(2);
          } catch (err) {
            console.error(err);
            showToast('Erro no Magic Fill: ' + err.message, 'error');
            btn.disabled = false;
            btn.textContent = 'Magic Fill';
          }
        });
      },
      save: saveStep1
    },
    {
      num: 2,
      title: 'Identidade',
      desc: 'Detalhes demográficos e citação principal.',
      render: () => `
        <div class="wizard-identity-row">
          <div class="wizard-avatar-pick">${escapeHtml(wizardData.emoji || '👤')}</div>
          
          <div class="wizard-identity-fields">
            <div class="form-group">
              <label class="form-label">Nome Completo</label>
              <input type="text" class="input" id="wiz-name" value="${escapeHtml(wizardData.name || '')}">
            </div>
            
            <div class="wizard-field-grid">
              <div class="form-group">
                <label class="form-label">Idade</label>
                <input type="number" class="input" id="wiz-age" value="${escapeHtml(wizardData.age || '')}">
              </div>
              <div class="form-group">
                <label class="form-label">Ocupação</label>
                <input type="text" class="input" id="wiz-profession" value="${escapeHtml(wizardData.profession || '')}">
              </div>
            </div>
          </div>
        </div>
        
        <div class="form-group" style="margin-top:var(--space-4)">
          <label class="form-label">Localização</label>
          <input type="text" class="input" id="wiz-location" value="${escapeHtml(wizardData.location || '')}">
        </div>
        
        <div class="form-group">
          <label class="form-label">Citação (Quote)</label>
          <input type="text" class="input" id="wiz-quote" value="${escapeHtml(wizardData.quote || '')}">
        </div>
      `,
      save: () => {
        const n = document.getElementById('wiz-name');
        const a = document.getElementById('wiz-age');
        const p = document.getElementById('wiz-profession');
        const l = document.getElementById('wiz-location');
        const q = document.getElementById('wiz-quote');
        if (n) wizardData.name = n.value;
        if (a) wizardData.age = a.value;
        if (p) wizardData.profession = p.value;
        if (l) wizardData.location = l.value;
        if (q) wizardData.quote = q.value;
      }
    },
    {
      num: 3,
      title: 'Psicografia (Big 5)',
      desc: 'Ajuste os traços de personalidade OCEAN.',
      render: () => renderOceanSliders(wizardData.ocean),
      attach: (container) => attachOceanListeners(container),
      save: () => {
        wizardData.ocean = getOceanValues(bodyEl);
      }
    },
    {
      num: 4,
      title: 'Objetivos & Fricções',
      desc: 'O que o usuário quer fazer, e o que o impede de avançar.',
      render: () => `
        <div class="form-group">
          <label class="form-label">Objetivo de Negócio (JTBD)</label>
          <input type="text" class="input" id="wiz-jtbd" placeholder="Quando [situação], quero [fazer], para [resultado]" value="${escapeHtml(wizardData.jtbd || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Principais Objetivos (separados por vírgula)</label>
          <textarea class="textarea" id="wiz-goals" rows="2">${escapeHtml((wizardData.goals || []).join(', '))}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Pain Points / Dores (separados por vírgula)</label>
          <textarea class="textarea" id="wiz-pains" rows="3">${escapeHtml((wizardData.pains || []).join(', '))}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Motivações (separados por vírgula)</label>
          <textarea class="textarea" id="wiz-motivations" rows="2">${escapeHtml((wizardData.motivations || []).join(', '))}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Alfabetização Digital</label>
          <select class="input" id="wiz-digital">
            <option value="iniciante" ${wizardData.digital_literacy === 'iniciante' ? 'selected' : ''}>Iniciante</option>
            <option value="intermediário" ${wizardData.digital_literacy === 'intermediário' ? 'selected' : ''}>Intermediário</option>
            <option value="avançado" ${wizardData.digital_literacy === 'avançado' ? 'selected' : ''}>Avançado</option>
          </select>
        </div>
      `,
      save: () => {
        const j = document.getElementById('wiz-jtbd');
        const g = document.getElementById('wiz-goals');
        const p = document.getElementById('wiz-pains');
        const m = document.getElementById('wiz-motivations');
        const d = document.getElementById('wiz-digital');
        if (j) wizardData.jtbd = j.value;
        if (g) wizardData.goals = g.value.split(',').map(s => s.trim()).filter(Boolean);
        if (p) wizardData.pains = p.value.split(',').map(s => s.trim()).filter(Boolean);
        if (m) wizardData.motivations = m.value.split(',').map(s => s.trim()).filter(Boolean);
        if (d) wizardData.digital_literacy = d.value;
      }
    },
    {
      num: 5,
      title: 'Pronto para Criar?',
      desc: 'A IA usará todas essas informações (mais a Jornada que será preenchida automaticamente) para compilar a Persona Final.',
      render: () => {
        return `
          <div class="review-checklist">
            <div class="review-item">
              <div class="review-check ${wizardData.product ? '' : 'empty'}">${wizardData.product ? '✓' : '•'}</div>
              <span>Contexto preenchido (${escapeHtml(wizardData.product || 'vazio')})</span>
            </div>
            <div class="review-item">
              <div class="review-check ${wizardData.name ? '' : 'empty'}">${wizardData.name ? '✓' : '•'}</div>
              <span>Identidade configurada (${escapeHtml(wizardData.name || 'sem nome')})</span>
            </div>
            <div class="review-item">
              <div class="review-check ${wizardData.ocean ? '' : 'empty'}">${wizardData.ocean ? '✓' : '•'}</div>
              <span>Traços OCEAN ajustados</span>
            </div>
            <div class="review-item">
              <div class="review-check ${wizardData.jtbd ? '' : 'empty'}">${wizardData.jtbd ? '✓' : '•'}</div>
              <span>Objetivos (JTBD) e Dores definidos</span>
            </div>
            <div class="review-item">
              <div class="review-check">✓</div>
              <span>Modelo mental e Jornada serão gerados agora pela IA ✨</span>
            </div>
          </div>
        `;
      },
      save: () => {}
    }
  ];
  
  function renderCurrentStep() {
    const stepDef = steps[currentStep - 1];
    stepNum.textContent = currentStep;
    progress.style.width = `${(currentStep / 5) * 100}%`;
    
    btnPrev.style.visibility = 'visible';
    btnPrev.textContent = currentStep === 1 ? 'Cancelar' : 'Voltar';

    if (currentStep === 5) {
      btnNext.textContent = 'Gerar Persona ✨';
      btnNext.className = 'btn btn-primary';
    } else {
      btnNext.textContent = 'Próximo';
      btnNext.className = 'btn btn-primary';
    }
    
    let html = `<div class="wizard-step-title" id="wiz-step-title">${stepDef.title}</div>`;
    html += `<div class="wizard-step-desc" id="wiz-step-desc">${stepDef.desc}</div>`;
    html += stepDef.render();

    bodyEl.innerHTML = html;
    if (stepDef.attach) stepDef.attach(bodyEl);

    // Foco vai para o primeiro campo do passo (leitor de tela anuncia o contexto)
    const firstField = bodyEl.querySelector('input, textarea, select, button');
    (firstField || backdrop.querySelector('#wiz-close-x'))?.focus();
  }
  
  function goToStep(s) {
    if (currentStep <= 5) steps[currentStep - 1].save();
    currentStep = s;
    writeDraft(wizardData, currentStep);
    renderCurrentStep();
  }
  
  btnNext.addEventListener('click', () => {
    steps[currentStep - 1].save();

    // Validação no passo em que o dado nasce (não só no fim)
    if (currentStep === 2 && !String(wizardData.name || '').trim()) {
      showToast('Dê um nome à persona antes de seguir — é o dado que identifica o perfil.', 'error');
      backdrop.querySelector('#wiz-name')?.focus();
      return;
    }

    if (currentStep === 5) {
      if (!String(wizardData.name || '').trim() || !String(wizardData.product || '').trim()) {
        showToast('Preencha pelo menos Nome e Informações do Produto nos primeiros passos.', 'error');
        return;
      }
      clearDraft();
      destroy();
      onComplete(wizardData);
    } else {
      goToStep(currentStep + 1);
    }
  });
  
  btnPrev.addEventListener('click', () => {
    if (currentStep === 1) {
      closeModal();
      return;
    }
    goToStep(currentStep - 1);
  });

  btnCloseX.addEventListener('click', () => closeModal());
  btnDiscard.addEventListener('click', discardDraft);
  
  // click outside closes
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      closeModal();
    }
  });
  
  // init
  if (hasDraft) {
    showToast('Rascunho restaurado — continue de onde você parou.', 'info', 5000);
  }
  renderCurrentStep();
}
