/* ═══════════════════════════════════════════
   PersonaCraft — Wizard Modal Component
   ═══════════════════════════════════════════ */

import { renderOceanSliders, attachOceanListeners, getOceanValues, setOceanValues } from './ocean-sliders.js';
import { callAIJSON } from '../core/ai-provider.js';
import { validateWizardProfile, SCHEMA_HINTS } from '../core/schemas.js';
import { MAGIC_FILL_SYSTEM, buildMagicFillPrompt } from '../prompts/persona-system.js';
import { showToast } from '../utils/helpers.js';

export function openWizard(onComplete) {
  const backdrop = document.createElement('div');
  backdrop.className = 'wizard-backdrop';
  
  backdrop.innerHTML = `
    <div class="wizard-panel">
      <div class="wizard-header">
        <div class="wizard-header-row">
          <div class="wizard-title">Persona Wizard Detalhado</div>
          <button class="wizard-close" id="wiz-close-x">&times;</button>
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
        <button class="btn btn-ghost" id="wiz-btn-prev" style="visibility:hidden">Voltar</button>
        <button class="btn btn-primary" id="wiz-btn-next">Próximo</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(backdrop);
  
  let currentStep = 1;
  const wizardData = { ocean: { openness: 50, conscientiousness: 50, extraversion: 50, agreeableness: 50, neuroticism: 50 } };
  
  const bodyEl = backdrop.querySelector('#wiz-body');
  const btnPrev = backdrop.querySelector('#wiz-btn-prev');
  const btnNext = backdrop.querySelector('#wiz-btn-next');
  const btnCloseX = backdrop.querySelector('#wiz-close-x');
  const stepNum = backdrop.querySelector('#wiz-step-num');
  const progress = backdrop.querySelector('#wiz-progress');
  
  function closeModal(force = false) {
    console.log('[Wizard] Closing modal, force:', force);
    if (force || currentStep === 1 || confirm('Cancelar a criação da persona? Os dados serão perdidos.')) {
      backdrop.remove();
    }
  }
  
  // -- Steps Definitions -- //
  function saveStep1() {
    const p = document.getElementById('wiz-product');
    const i = document.getElementById('wiz-industry');
    const pr = document.getElementById('wiz-problem');
    if (p) wizardData.product = p.value;
    if (i) wizardData.industry = i.value;
    if (pr) wizardData.problem = pr.value;
  }

  const steps = [
    {
      num: 1,
      title: 'Contexto do Projeto',
      desc: 'Defina o produto e o problema para ajudar a IA a entender o usuário.',
      render: () => `
        <div class="form-group">
          <label class="form-label">Nome do Produto</label>
          <input type="text" class="input" id="wiz-product" placeholder="ex: Banco Digital X" value="${wizardData.product || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Indústria/Setor</label>
          <input type="text" class="input" id="wiz-industry" placeholder="ex: Fintech" value="${wizardData.industry || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Problema Principal a Resolver</label>
          <textarea class="textarea" id="wiz-problem" rows="3" placeholder="Qual dor esta persona possui que o seu produto tangencia?">${wizardData.problem || ''}</textarea>
        </div>
        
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

            // Merge generated data
            Object.assign(wizardData, data);
            showToast('Campos preenchidos magicamente!', 'success');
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
          <div class="wizard-avatar-pick">${wizardData.emoji || '👤'}</div>
          
          <div class="wizard-identity-fields">
            <div class="form-group">
              <label class="form-label">Nome Completo</label>
              <input type="text" class="input" id="wiz-name" value="${wizardData.name || ''}">
            </div>
            
            <div class="wizard-field-grid">
              <div class="form-group">
                <label class="form-label">Idade</label>
                <input type="number" class="input" id="wiz-age" value="${wizardData.age || ''}">
              </div>
              <div class="form-group">
                <label class="form-label">Ocupação</label>
                <input type="text" class="input" id="wiz-profession" value="${wizardData.profession || ''}">
              </div>
            </div>
          </div>
        </div>
        
        <div class="form-group" style="margin-top:var(--space-4)">
          <label class="form-label">Localização</label>
          <input type="text" class="input" id="wiz-location" value="${wizardData.location || ''}">
        </div>
        
        <div class="form-group">
          <label class="form-label">Citação (Quote)</label>
          <input type="text" class="input" id="wiz-quote" value="${wizardData.quote || ''}">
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
          <input type="text" class="input" id="wiz-jtbd" placeholder="Quando [situação], quero [fazer], para [resultado]" value="${wizardData.jtbd || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Principais Objetivos (separados por vírgula)</label>
          <textarea class="textarea" id="wiz-goals" rows="2">${(wizardData.goals || []).join(', ')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Pain Points / Dores (separados por vírgula)</label>
          <textarea class="textarea" id="wiz-pains" rows="3">${(wizardData.pains || []).join(', ')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Motivações (separados por vírgula)</label>
          <textarea class="textarea" id="wiz-motivations" rows="2">${(wizardData.motivations || []).join(', ')}</textarea>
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
              <span>Contexto preenchido (${wizardData.product || 'vazio'})</span>
            </div>
            <div class="review-item">
              <div class="review-check ${wizardData.name ? '' : 'empty'}">${wizardData.name ? '✓' : '•'}</div>
              <span>Identidade configurada (${wizardData.name || 'sem nome'})</span>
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
    
    let html = `<div class="wizard-step-title">${stepDef.title}</div>`;
    html += `<div class="wizard-step-desc">${stepDef.desc}</div>`;
    html += stepDef.render();
    
    bodyEl.innerHTML = html;
    if (stepDef.attach) stepDef.attach(bodyEl);
  }
  
  function goToStep(s) {
    if (currentStep <= 5) steps[currentStep - 1].save();
    currentStep = s;
    renderCurrentStep();
  }
  
  btnNext.addEventListener('click', () => {
    steps[currentStep - 1].save();
    
    if (currentStep === 5) {
      // Validate bare minimum
      if (!wizardData.name || !wizardData.product) {
        showToast('Preencha pelo menos Nome e Informações do Produto nos primeiros passos.', 'error');
        return;
      }
      backdrop.remove();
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

  btnCloseX.addEventListener('click', () => closeModal(true));
  
  // click outside closes
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      closeModal();
    }
  });
  
  // init
  renderCurrentStep();
}
