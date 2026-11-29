/* ═══════════════════════════════════════════
   PersonaCraft — Interview Page
   ═══════════════════════════════════════════ */

import { store } from '../core/store.js';
import { callAIStream, callAIJSON } from '../core/ai-provider.js';
import { validatePersona, SCHEMA_HINTS } from '../core/schemas.js';
import { calibrateOceanWithMiniIPIP } from '../core/ocean-calibration.js';
import { PERSONA_SYSTEM, PERSONA_PROMPT_VERSION, buildPersonaUserMessage } from '../prompts/persona-system.js';
import { buildInterviewSystem, buildReportSystem, SUGGESTED_QUESTIONS, GUIDE_SYSTEM, buildGuideUserMessage, CLAIMS_SYSTEM, buildClaimsUserMessage } from '../prompts/interview-system.js';
import { addFacts, extractFacts } from '../core/interview-memory.js';
import { normalizeStudy, guideToText, hasStudy, studyWarnings, studyMarkdown, validateGuideResponse } from '../core/study.js';
import { normalizeClaims, mergeClaims, setClaimReview, validateClaimsResponse, claimsMarkdown, reviewedCount, REVIEW_LABELS, REVIEW_STATUSES } from '../core/claims.js';
import { normalizeCoding, addCode, removeCode, codingMarkdown, STANCES, STANCE_LABELS } from '../core/synthesis.js';
import { renderMarkdownReport } from '../utils/markdown.js';
import { copyToClipboard, exportMarkdown, exportText } from '../utils/export.js';
import { showToast, showInlineError, formatDate } from '../utils/helpers.js';
import { withEstimate } from '../core/cost.js';
import { renderPersonaCardBody } from '../components/persona-card.js';
import { createStreamingView } from '../components/streaming-view.js';
import { escapeHtml } from '../utils/safe-html.js';

let persona = null;
let conversationHistory = [];
let memory = [];
let study = normalizeStudy(null);
let claims = [];
let coding = [];
let savedInterviewId = null;
let loadedPersonaId = null;
let reportText = '';
let currentScreen = 1;
let questionCount = 0;

export function renderInterview(container) {
  persona = store.getKey('currentPersona');
  const sessionToLoad = store.getKey('currentInterview');
  // Consome a sessão vinda da Biblioteca para não reabri-la em toda visita
  if (sessionToLoad) store.set({ currentInterview: null });

  conversationHistory = sessionToLoad ? sessionToLoad.conversationHistory : [];
  memory = Array.isArray(sessionToLoad?.memory) ? sessionToLoad.memory : [];
  study = normalizeStudy(sessionToLoad?.study || persona?.study);
  claims = normalizeClaims(sessionToLoad?.claims);
  coding = normalizeCoding(sessionToLoad?.coding);
  savedInterviewId = sessionToLoad?.id || null;
  loadedPersonaId = null;
  reportText = sessionToLoad ? sessionToLoad.reportText : '';
  questionCount = sessionToLoad ? sessionToLoad.questionCount : 0;
  
  currentScreen = sessionToLoad ? 4 : (persona ? 2 : 1);

  container.innerHTML = `
    <div class="page-enter">
      <div class="page-header">
        <h1 class="page-title">Entrevista Sintética</h1>
        <p class="page-subtitle">Conduza uma entrevista exploratória com uma persona gerada por IA. As respostas respeitam o perfil OCEAN e incluem contradições humanas.</p>
      </div>

      <nav class="steps">
        <div class="step-item"><div class="step-dot ${currentScreen >= 1 ? 'active' : ''}" id="iv-dot-1">${currentScreen > 1 ? '✓' : '1'}</div><span class="step-label ${currentScreen === 1 ? 'active' : ''}" id="iv-lbl-1">Configuração</span></div>
        <div class="step-item"><div class="step-dot ${currentScreen >= 2 ? 'active' : ''}" id="iv-dot-2">${currentScreen > 2 ? '✓' : '2'}</div><span class="step-label ${currentScreen === 2 ? 'active' : ''}" id="iv-lbl-2">Persona</span></div>
        <div class="step-item"><div class="step-dot ${currentScreen >= 3 ? 'active' : ''}" id="iv-dot-3">${currentScreen > 3 ? '✓' : '3'}</div><span class="step-label ${currentScreen === 3 ? 'active' : ''}" id="iv-lbl-3">Entrevista</span></div>
        <div class="step-item" style="flex:initial"><div class="step-dot ${currentScreen >= 4 ? 'active' : ''}" id="iv-dot-4">${currentScreen > 4 ? '✓' : '4'}</div><span class="step-label ${currentScreen === 4 ? 'active' : ''}" id="iv-lbl-4">Relatório</span></div>
      </nav>

      <!-- Screen 1: Setup -->
      <div class="screen ${currentScreen === 1 ? 'active' : ''}" id="iv-screen-1">
        <div class="card">
          <div class="card-title">Configure seu estudo sintético</div>
          <div class="card-subtitle">Defina o perfil do usuário-alvo e o objetivo da pesquisa. A IA vai gerar uma persona entrevistável com personalidade realista.</div>
          <div id="iv-library-persona" style="margin-bottom:var(--space-5);padding:var(--space-3);border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-elevated)">
            <label for="iv-persona-select" style="font-size:var(--text-sm);display:block;margin-bottom:var(--space-2)">Ou use uma persona já salva</label>
            ${renderPersonaPicker()}
          </div>
          <div class="form-row"><label for="iv-question">Pergunta de pesquisa</label><textarea id="iv-question" placeholder="Ex: como professoras da rede pública decidem adotar uma ferramenta de planejamento?" rows="2"></textarea></div>
          <div class="form-grid">
            <div class="form-row"><label>Perfil do usuário-alvo</label><textarea id="iv-targetUser" placeholder="Ex: gerente de RH em empresa de médio porte, 35-45 anos, Brasil" rows="3"></textarea></div>
            <div class="form-row"><label>Objetivo da pesquisa</label><textarea id="iv-researchGoal" placeholder="Ex: entender como esta pessoa decide adotar uma nova ferramenta" rows="3"></textarea></div>
          </div>
          <div class="form-row"><label>Contexto adicional (opcional)</label><input type="text" id="iv-extraContext" placeholder="Ex: produto B2B SaaS, foco em onboarding"></div>
          <details class="study-frame" style="margin-bottom:var(--space-4);border:1px solid var(--border-default);border-radius:var(--radius-sm);padding:var(--space-3)">
            <summary style="cursor:pointer;font-size:var(--text-sm);color:var(--text-secondary)">Recorte do estudo (opcional)</summary>
            <p style="font-size:var(--text-xs);color:var(--text-muted);margin:var(--space-2) 0">Orienta o perfil, mas <strong>não</strong> torna a persona representativa da população.</p>
            <div class="form-grid">
              <div class="form-row"><label for="iv-frame-region">Região</label><input type="text" id="iv-frame-region" placeholder="Ex: Nordeste urbano"></div>
              <div class="form-row"><label for="iv-frame-income">Faixa de renda</label><input type="text" id="iv-frame-income" placeholder="Ex: 2 a 5 salários mínimos"></div>
            </div>
            <div class="form-row"><label for="iv-frame-access">Contexto de acessibilidade</label><input type="text" id="iv-frame-access" placeholder="Ex: usa leitor de tela, baixa visão"></div>
          </details>
          <details class="study-guide" style="margin-bottom:var(--space-4);border:1px solid var(--border-default);border-radius:var(--radius-sm);padding:var(--space-3)">
            <summary style="cursor:pointer;font-size:var(--text-sm);color:var(--text-secondary)">Roteiro do estudo (opcional)</summary>
            <p style="font-size:var(--text-xs);color:var(--text-muted);margin:var(--space-2) 0">Editável, uma pergunta por linha. Se ficar vazio, a entrevista usa perguntas genéricas.</p>
            <div class="form-row"><label for="iv-guide">Perguntas do roteiro</label><textarea id="iv-guide" rows="5" placeholder="Ex: Como é uma semana típica sua?&#10;O que te faz abandonar uma ferramenta?"></textarea></div>
            <button type="button" class="btn btn-ghost" id="iv-guide-btn" style="font-size:var(--text-xs)">✨ Sugerir roteiro com IA</button>
          </details>
          <div id="iv-error" class="error-msg" style="display:none"></div>
          <div class="mt-6 flex justify-end"><button class="btn btn-primary" id="iv-gen-btn">Gerar persona sintética →</button></div>
        </div>
      </div>

      <!-- Screen 2: Persona -->
      <div class="screen ${currentScreen === 2 ? 'active' : ''}" id="iv-screen-2">
        <div id="iv-loading" class="loading"><div class="spinner"></div><div class="loading-text">Sintetizando perfil comportamental...</div></div>
        <div id="iv-persona-content" style="display:${persona ? 'block' : 'none'}">
          <div class="card" id="iv-persona-card"></div>
          <div class="mt-6 flex gap-3 justify-end">
            <button class="btn btn-ghost" id="iv-back-1">← Refazer</button>
            <button class="btn btn-ghost" id="iv-save-persona">💾 Salvar Persona</button>
            <button class="btn btn-violet" id="iv-start-interview">Iniciar entrevista →</button>
          </div>
        </div>
      </div>

      <!-- Screen 3: Interview Chat -->
      <div class="screen ${currentScreen === 3 ? 'active' : ''}" id="iv-screen-3">
        <div class="card">
          <div id="iv-study-brief" class="study-brief"></div>
          <div id="iv-chat-context" class="chat-context"></div>
          <div id="iv-suggested" class="suggested-questions"></div>
          <div class="chat-messages" id="iv-chat-messages"></div>
          <div class="question-counter"><span>Perguntas feitas: <span class="count" id="iv-q-count">0</span></span><span class="recommendation" id="iv-q-rec"> · recomendado: ao menos 5</span></div>
          <div class="chat-input-row">
            <textarea id="iv-chat-input" placeholder="Digite sua pergunta de pesquisa..." rows="2"></textarea>
            <button class="btn btn-primary" id="iv-send-btn" style="padding:11px 18px" aria-label="Enviar pergunta">→</button>
          </div>
          <div class="chat-hint">Enter para enviar · Shift+Enter para nova linha</div>
        </div>
        <div class="mt-6 flex gap-3 justify-end">
          <button class="btn btn-ghost" id="iv-back-2">← Ver persona</button>
          <button class="btn btn-primary" id="iv-gen-report">Gerar relatório →</button>
        </div>
      </div>

      <!-- Screen 4: Report -->
      <div class="screen ${currentScreen === 4 ? 'active' : ''}" id="iv-screen-4">
        <div id="iv-report-loading" class="loading"><div class="spinner"></div><div class="loading-text">Sintetizando insights...</div></div>
        <div id="iv-report-content" style="display:none">
          <div class="card" id="iv-report-card"></div>
          <div id="iv-claims-panel"></div>
          <div id="iv-coding-panel"></div>
          <div class="mt-6 flex gap-3 justify-end">
            <button class="btn btn-ghost" id="iv-back-3">← Continuar entrevistando</button>
            <button class="btn btn-ghost" id="iv-claims-btn">🔎 Afirmações</button>
            <button class="btn btn-ghost" id="iv-coding-btn">🏷️ Codificar</button>
            <button class="btn btn-ghost" id="iv-copy-report">Copiar</button>
            <button class="btn btn-ghost" id="iv-download-md">📄 .MD</button>
            <button class="btn btn-ghost" id="iv-save-interview">💾 Salvar Relatório</button>
            <button class="btn btn-primary" id="iv-new-study">Novo estudo →</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // If loading a session, render the report immediately
  if (sessionToLoad) {
    document.getElementById('iv-report-loading').style.display = 'none';
    document.getElementById('iv-report-content').style.display = 'block';
    const card = document.getElementById('iv-report-card');
    if (card) card.innerHTML = renderMarkdownReport(reportText, { personaName: persona.name });
    
    // Disable save if already saved
    const saveBtn = document.getElementById('iv-save-interview');
    if (saveBtn) { saveBtn.textContent = '✓ Salvo'; saveBtn.disabled = true; }
    renderClaims();
  } else if (persona) {
    document.getElementById('iv-loading').style.display = 'none';
    renderPersonaCard(persona);
  }

  wireEvents(container);
}

function wireEvents(container) {
  container.querySelector('#iv-gen-btn')?.addEventListener('click', () => handleGenerate(container));
  container.querySelector('#iv-guide-btn')?.addEventListener('click', (e) => handleSuggestGuide(e.currentTarget));
  container.querySelector('#iv-use-persona')?.addEventListener('click', () => useLibraryPersona(container));
  container.querySelector('#iv-back-1')?.addEventListener('click', () => goToScreen(container, 1));
  container.querySelector('#iv-start-interview')?.addEventListener('click', () => startInterview(container));
  container.querySelector('#iv-back-2')?.addEventListener('click', () => goToScreen(container, 2));
  container.querySelector('#iv-gen-report')?.addEventListener('click', () => generateReport(container));
  container.querySelector('#iv-back-3')?.addEventListener('click', () => goToScreen(container, 3));
  container.querySelector('#iv-send-btn')?.addEventListener('click', () => sendMessage());
  container.querySelector('#iv-save-persona')?.addEventListener('click', (e) => savePersonaFromInterview(e.target));
  container.querySelector('#iv-claims-btn')?.addEventListener('click', (e) => handleClaimsReview(e.currentTarget));
  container.querySelector('#iv-coding-btn')?.addEventListener('click', () => toggleCodingPanel());
  container.querySelector('#iv-copy-report')?.addEventListener('click', (e) => copyToClipboard(reportText, e.target));
  container.querySelector('#iv-download-md')?.addEventListener('click', downloadReport);
  container.querySelector('#iv-save-interview')?.addEventListener('click', saveInterview);
  container.querySelector('#iv-new-study')?.addEventListener('click', () => {
    persona = null; conversationHistory = []; memory = []; study = normalizeStudy(null); claims = []; coding = [];
    savedInterviewId = null; loadedPersonaId = null; reportText = ''; questionCount = 0;
    store.set({ currentPersona: null, currentInterview: null, conversationHistory: [] });
    goToScreen(container, 1);
  });

  container.querySelector('#iv-chat-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });
}

function savePersonaFromInterview(btn) {
  if (!persona) return;
  store.savePersona(persona);
  btn.textContent = '✓ Persona Salva';
  btn.disabled = true;
  showToast('Persona salva na biblioteca!', 'success');
}

function goToScreen(container, n) {
  currentScreen = n;
  container.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = container.querySelector(`#iv-screen-${n}`);
  if (target) target.classList.add('active');
  
  updateSteps(container, n);
  window.scrollTo(0, 0);
}

function updateSteps(container, n) {
  for (let i = 1; i <= 4; i++) {
    const dot = container.querySelector(`#iv-dot-${i}`);
    const lbl = container.querySelector(`#iv-lbl-${i}`);
    if (!dot || !lbl) continue;
    dot.classList.remove('active', 'done');
    lbl.classList.remove('active');
    if (i < n) { dot.classList.add('done'); dot.textContent = '✓'; }
    else if (i === n) { dot.classList.add('active'); dot.textContent = i; lbl.classList.add('active'); }
    else dot.textContent = i;
  }
}

/** Seletor de personas salvas na configuração (F3). */
function renderPersonaPicker() {
  const personas = store.getKey('personas') || [];
  if (!personas.length) {
    return `<p style="font-size:var(--text-xs);color:var(--text-muted);margin:0">Nenhuma persona salva ainda. <a href="#/persona" style="color:var(--violet-400)">Gere uma persona</a> para reutilizar o perfil.</p>`;
  }

  return `
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <select id="iv-persona-select" aria-label="Persona salva na biblioteca" style="flex:1;min-width:220px">
        ${personas.map((saved) => `<option value="${escapeHtml(saved.id || '')}">${escapeHtml(saved.name || 'Sem nome')}${saved.profession ? ` · ${escapeHtml(saved.profession)}` : ''}</option>`).join('')}
      </select>
      <button type="button" class="btn btn-ghost" id="iv-use-persona">Usar esta persona →</button>
    </div>
    <p style="font-size:var(--text-xs);color:var(--text-muted);margin:var(--space-2) 0 0">Reaproveita o perfil salvo; a pergunta e o roteiro deste estudo continuam valendo. O recorte do perfil salvo é mantido.</p>`;
}

/** Abre uma persona da biblioteca na etapa 2, sem gerar outra (F3). */
function useLibraryPersona(container) {
  const id = document.getElementById('iv-persona-select')?.value;
  const selected = (store.getKey('personas') || []).find(saved => saved.id === id);
  if (!selected) {
    showToast('Selecione uma persona salva.', 'warning');
    return;
  }

  study = readStudyForm();
  const warnings = studyWarnings(study);
  if (warnings.length) showToast(warnings[0], 'warning', 9000);

  persona = selected;
  loadedPersonaId = selected.id || null;
  store.set({ currentPersona: selected });

  goToScreen(container, 2);
  const loading = document.getElementById('iv-loading');
  const content = document.getElementById('iv-persona-content');
  if (loading) loading.style.display = 'none';
  if (content) content.style.display = 'block';

  const saveBtn = document.getElementById('iv-save-persona');
  if (saveBtn) saveBtn.style.display = 'none';

  renderPersonaCard(persona);
  showToast(`Persona "${persona.name}" carregada da biblioteca.`, 'success');
}

/** Lê o recorte declarado (T9). Campos ausentes viram string vazia, nunca chute. */
function readFrame() {
  return {
    region: document.getElementById('iv-frame-region')?.value.trim() || '',
    income: document.getElementById('iv-frame-income')?.value.trim() || '',
    accessibility: document.getElementById('iv-frame-access')?.value.trim() || '',
  };
}

/** Lê o desenho do estudo (T18): pergunta, objetivo e roteiro editado. */
function readStudyForm() {
  return normalizeStudy({
    question: document.getElementById('iv-question')?.value,
    objective: readObjective(),
    guide: document.getElementById('iv-guide')?.value,
  });
}

/** O objetivo da pesquisa é o mesmo campo usado na geração da persona. */
function readObjective() {
  return document.getElementById('iv-researchGoal')?.value || '';
}

/** Sugere um roteiro editável a partir da pergunta, do objetivo e do recorte. */
async function handleSuggestGuide(btn) {
  const question = document.getElementById('iv-question')?.value.trim() || '';
  const objective = readObjective().trim();
  const targetUser = document.getElementById('iv-targetUser')?.value.trim() || '';

  if (!question && !objective) {
    showToast('Defina a pergunta ou o objetivo antes de sugerir um roteiro.', 'warning', 7000);
    return;
  }

  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Sugerindo roteiro…';
  try {
    const data = await callAIJSON(
      GUIDE_SYSTEM,
      [{ role: 'user', content: buildGuideUserMessage({ question, objective, targetUser, frame: readFrame() }) }],
      900,
      { validate: validateGuideResponse, schemaHint: SCHEMA_HINTS.guide },
    );
    const textarea = document.getElementById('iv-guide');
    if (textarea) textarea.value = guideToText(data.guide);
    showToast('Roteiro sugerido — revise antes de usar.', 'success');
  } catch (e) {
    showToast(e.message, 'error', 10000);
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

async function handleGenerate(container) {
  const targetUser = document.getElementById('iv-targetUser')?.value.trim();
  const researchGoal = document.getElementById('iv-researchGoal')?.value.trim();
  const extraContext = document.getElementById('iv-extraContext')?.value.trim();
  const frame = readFrame();
  const errEl = document.getElementById('iv-error');
  if (errEl) errEl.style.display = 'none';

  try {
    const st = store.get();
    // Verify key early via provider logic
    store.get(); // ensure state is fresh
    if (!targetUser) throw new Error('Descreva o perfil do usuário-alvo.');
    if (!researchGoal) throw new Error('Defina o objetivo da pesquisa.');

    // T18: o plano é opcional, mas o que falta é dito antes de gerar — e fica no card/export.
    study = readStudyForm();
    const warnings = studyWarnings(study);
    if (warnings.length) showToast(warnings[0], 'warning', 9000);

    goToScreen(container, 2);
    document.getElementById('iv-loading').style.display = 'flex';
    document.getElementById('iv-persona-content').style.display = 'none';

    const personaMessage = buildPersonaUserMessage(targetUser, researchGoal, extraContext, { frame });
    const loadingTextEl = document.querySelector('#iv-loading .loading-text');
    if (loadingTextEl) {
      loadingTextEl.textContent = withEstimate('Sintetizando perfil comportamental...', {
        modelId: store.getKey('model'),
        system: PERSONA_SYSTEM,
        messages: [{ content: personaMessage }],
        maxTokens: 2400,
      });
    }

    persona = await callAIJSON(
      PERSONA_SYSTEM,
      [{ role: 'user', content: personaMessage }],
      2400,
      { validate: validatePersona, schemaHint: SCHEMA_HINTS.persona },
    );
    persona = { ...persona, study_frame: frame, study, promptVersion: PERSONA_PROMPT_VERSION };

    // T4: o OCEAN vem de um mini-inventário respondido em personagem (ou fica 'estimado').
    const loadingText = document.querySelector('#iv-loading .loading-text');
    if (loadingText) loadingText.textContent = 'Calibrando OCEAN (mini-IPIP)…';
    persona = await calibrateOceanWithMiniIPIP(persona);

    store.set({ currentPersona: persona });
    renderPersonaCard(persona);

    document.getElementById('iv-loading').style.display = 'none';
    document.getElementById('iv-persona-content').style.display = 'block';
    const saveBtn = document.getElementById('iv-save-persona');
    if (saveBtn) saveBtn.style.display = '';
  } catch (e) {
    const retry = () => handleGenerate(container);
    if (errEl) showInlineError(errEl, e.message, retry);
    const loading = document.getElementById('iv-loading');
    if (loading?.style.display === 'flex') {
      loading.style.display = 'none';
      const content = document.getElementById('iv-persona-content');
      if (content) content.style.display = 'none';
      goToScreen(container, 1); // volta para o formulário, onde está o erro + retry
    }
  }
}

/**
 * Resumo do plano do estudo na tela de entrevista (T18).
 * Sem plano, o aviso é explícito: o relatório não será avaliado contra um roteiro.
 */
function renderStudyBrief() {
  const el = document.getElementById('iv-study-brief');
  if (!el) return;

  if (!hasStudy(study)) {
    el.innerHTML = '<p class="study-brief-empty" style="font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-4)">Sem pergunta de pesquisa declarada — o relatório não será avaliado contra um plano.</p>';
    return;
  }

  el.innerHTML = `
    <section class="study-brief-card" style="margin-bottom:var(--space-4);background:var(--bg-surface);border:1px solid var(--border-default);border-radius:var(--radius-sm);padding:var(--space-3)">
      <div style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Desenho do estudo</div>
      ${study.question ? `<p style="font-size:var(--text-sm);margin-bottom:4px"><strong>Pergunta:</strong> ${escapeHtml(study.question)}</p>` : '<p style="font-size:var(--text-xs);color:var(--text-muted);margin-bottom:4px">Pergunta não declarada.</p>'}
      ${study.objective ? `<p style="font-size:var(--text-sm);margin-bottom:4px"><strong>Objetivo:</strong> ${escapeHtml(study.objective)}</p>` : ''}
      <p style="font-size:var(--text-xs);color:var(--text-muted)">Roteiro com ${study.guide.length || 0} ${study.guide.length === 1 ? 'pergunta' : 'perguntas'}${study.guide.length ? ' — as sugestões abaixo vêm dele.' : ' — usando sugestões genéricas.'}</p>
    </section>`;
}

/** Card da persona na etapa 2 (componente compartilhado com o gerador). */
function renderPersonaCard(personaRaw) {
  const el = document.getElementById('iv-persona-card');
  if (!el) return;
  el.innerHTML = renderPersonaCardBody(personaRaw);
}

function startInterview(container) {
  if (!persona) return;
  conversationHistory = [];
  questionCount = 0;

  const ctx = document.getElementById('iv-chat-context');
  if (ctx) ctx.innerHTML = `<div class="chat-context-avatar">${escapeHtml(persona.emoji || '👤')}</div><div class="chat-context-info"><div class="chat-context-name">${escapeHtml(persona.name)}</div><div class="chat-context-role">${escapeHtml(persona.profession)}</div></div><div class="chat-status">Em entrevista</div>`;

  renderStudyBrief();

  // Sugestões: o roteiro editado pelo pesquisador tem prioridade sobre as genéricas.
  const suggestions = study.guide.length ? study.guide : SUGGESTED_QUESTIONS;
  const sugEl = document.getElementById('iv-suggested');
  if (sugEl) {
    sugEl.innerHTML = suggestions.map(q => `<button class="suggested-q">${escapeHtml(q)}</button>`).join('');
    sugEl.querySelectorAll('.suggested-q').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById('iv-chat-input');
        if (input) { input.value = btn.textContent; input.focus(); }
      });
    });
  }

  const msgs = document.getElementById('iv-chat-messages');
  if (msgs) msgs.innerHTML = '';

  const opening = `Olá! Pode me chamar de ${persona.name.split(' ')[0]}. Pode começar quando quiser.`;
  addMessage('persona', opening);
  conversationHistory.push({ role: 'assistant', content: opening });

  goToScreen(container, 3);
  document.getElementById('iv-chat-input')?.focus();
}

async function sendMessage() {
  const input = document.getElementById('iv-chat-input');
  const btn = document.getElementById('iv-send-btn');
  const text = input?.value.trim();
  if (!text || btn?.disabled) return;

  input.value = '';
  addMessage('user', text);
  conversationHistory.push({ role: 'user', content: text });
  questionCount++;
  updateQuestionCounter();

  await requestReply();
  input?.focus();
}

/** Pede a resposta da persona para o histórico atual, em streaming. */
async function requestReply() {
  const btn = document.getElementById('iv-send-btn');
  if (btn) btn.disabled = true;

  const tid = addTyping();
  let bubble = null;
  let acc = '';

  try {
    const reply = await callAIStream(buildInterviewSystem(persona, { memory, study }), conversationHistory, 600, {
      onToken: (delta) => {
        acc += delta;
        if (!bubble) {
          removeTyping(tid);
          bubble = addStreamingMessage();
        }
        bubble?.update(acc);
      },
    });

    removeTyping(tid);
    if (bubble) bubble.finish();
    else addMessage('persona', reply); // stream sem tokens visíveis: fallback

    conversationHistory.push({ role: 'assistant', content: reply });

    // T3: extrai fatos do turno em segundo plano; a próxima resposta já os usa.
    const question = [...conversationHistory].reverse().find(m => m.role === 'user')?.content || '';
    refreshMemory(question, reply);
  } catch (e) {
    removeTyping(tid);
    // Resposta parcial não entra no histórico: sai da tela para o retry não duplicar
    bubble?.remove();
    showToast(e.message, 'error', 10000, { label: 'Tentar de novo', onClick: () => requestReply() });
  } finally {
    if (btn) btn.disabled = false;
  }
}

/**
 * Atualiza a memória da entrevista sem bloquear a conversa.
 * Falhas são silenciosas: memória é melhoria, não pré-requisito.
 */
async function refreshMemory(question, answer) {
  const facts = await extractFacts({ question, answer });
  if (facts.length) memory = addFacts(memory, facts);
}

function addMessage(role, text) {
  const msgs = document.getElementById('iv-chat-messages');
  if (!msgs) return;
  const div = document.createElement('div');
  div.className = `msg msg-${role === 'user' ? 'user' : 'persona'}`;
  const name = role === 'user' ? 'Você (pesquisador)' : (persona?.name || 'Persona');
  const avatar = role === 'user' ? '🔬' : (persona?.emoji || '👤');
  div.innerHTML = `<div class="msg-avatar">${escapeHtml(avatar)}</div><div style="max-width:calc(100% - 48px)"><div class="msg-name">${escapeHtml(name)}</div><div class="msg-bubble">${escapeHtml(text).replace(/\n/g, '<br>')}</div></div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function addTyping() {
  const id = 'typing-' + Date.now();
  const msgs = document.getElementById('iv-chat-messages');
  if (!msgs) return id;
  const div = document.createElement('div');
  div.className = 'msg msg-persona'; div.id = id;
  div.innerHTML = `<div class="msg-avatar">${escapeHtml(persona?.emoji || '👤')}</div><div><div class="msg-name">${escapeHtml(persona?.name || 'Persona')}</div><div class="msg-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div></div>`;
  msgs.appendChild(div); msgs.scrollTop = msgs.scrollHeight;
  return id;
}

function removeTyping(id) { document.getElementById(id)?.remove(); }

/** Bolha da persona que cresce conforme os tokens chegam. */
function addStreamingMessage() {
  const msgs = document.getElementById('iv-chat-messages');
  if (!msgs) return null;

  const div = document.createElement('div');
  div.className = 'msg msg-persona';

  const avatar = document.createElement('div');
  avatar.className = 'msg-avatar';
  avatar.textContent = persona?.emoji || '👤';

  const wrap = document.createElement('div');
  wrap.style.maxWidth = 'calc(100% - 48px)';

  const name = document.createElement('div');
  name.className = 'msg-name';
  name.textContent = persona?.name || 'Persona';

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';

  const text = document.createElement('span');
  text.className = 'stream-text';

  const caret = document.createElement('span');
  caret.className = 'stream-caret';
  caret.setAttribute('aria-hidden', 'true');
  caret.textContent = '▍';

  bubble.append(text, caret);
  wrap.append(name, bubble);
  div.append(avatar, wrap);
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;

  return {
    update(value) {
      text.innerHTML = escapeHtml(value).replace(/\n/g, '<br>');
      msgs.scrollTop = msgs.scrollHeight;
    },
    finish() {
      caret.remove();
      msgs.scrollTop = msgs.scrollHeight;
    },
    remove() { div.remove(); },
  };
}

function updateQuestionCounter() {
  const countEl = document.getElementById('iv-q-count');
  const recEl = document.getElementById('iv-q-rec');
  if (countEl) countEl.textContent = questionCount;
  if (recEl) recEl.style.display = questionCount >= 5 ? 'none' : '';
}

async function generateReport(container) {
  if (conversationHistory.length < 2) { showToast('Faça ao menos uma pergunta antes de gerar o relatório.', 'warning'); return; }

  goToScreen(container, 4);
  claims = [];
  renderClaims();
  document.getElementById('iv-report-loading').style.display = 'none';
  document.getElementById('iv-report-content').style.display = 'block';
  const card = document.getElementById('iv-report-card');

  // Enquanto gera, as ações do relatório ficam bloqueadas
  const actionBtns = ['#iv-copy-report', '#iv-download-md', '#iv-save-interview']
    .map(sel => container.querySelector(sel))
    .filter(Boolean);
  actionBtns.forEach(b => { b.disabled = true; });

  const transcript = conversationHistory.map(m => `${m.role === 'user' ? 'PESQUISADOR' : persona.name.split(' ')[0].toUpperCase()}: ${m.content}`).join('\n\n');
  const reportSystem = buildReportSystem(persona, { study });
  const reportUser = `TRANSCRIÇÃO:\n\n${transcript}`;

  // O streaming mostra o texto enquanto chega; o Markdown final renderiza ao terminar
  const controller = new AbortController();
  const view = createStreamingView(card, {
    label: withEstimate('Sintetizando insights…', {
      modelId: store.getKey('model'),
      system: reportSystem,
      messages: [{ content: reportUser }],
      maxTokens: 2500,
    }),
  });
  view?.onStop(() => controller.abort());

  let acc = '';
  try {
    const reply = await callAIStream(
      reportSystem,
      [{ role: 'user', content: reportUser }],
      2500,
      {
        signal: controller.signal,
        onToken: (delta) => { acc += delta; view?.update(acc); },
      },
    );

    reportText = reply;
    view?.finish();
    if (card) card.innerHTML = renderMarkdownReport(reply, { personaName: persona.name });
  } catch (e) {
    view?.finish();

    if (controller.signal.aborted && acc.trim()) {
      // Usuário interrompeu: mantém o que já foi gerado e permite salvar
      reportText = acc;
      if (card) card.innerHTML = renderMarkdownReport(acc, { personaName: persona.name });
      showToast('Geração interrompida — relatório parcial mantido. Você pode salvar o que já veio.', 'warning', 9000);
    } else {
      reportText = '';
      if (card) card.innerHTML = '<div class="error-msg" id="iv-report-error"></div>';
      showInlineError(document.getElementById('iv-report-error'), e.message, () => generateReport(container));
    }
  } finally {
    actionBtns.forEach(b => { b.disabled = false; });
  }
}

/** Codificação das falas (T19), disponível depois de salvar a entrevista. */
function toggleCodingPanel() {
  const panel = document.getElementById('iv-coding-panel');
  if (!panel) return;

  if (panel.innerHTML.trim() && panel.style.display !== 'none') {
    panel.innerHTML = '';
    panel.style.display = 'none';
    return;
  }

  if (!savedInterviewId) {
    showToast('Salve o relatório antes de codificar as falas — os códigos ficam na entrevista salva.', 'warning', 9000);
    return;
  }

  renderCodingPanel(panel);
}

function persistCoding() {
  if (!savedInterviewId) return;
  const updated = store.updateInterview(savedInterviewId, { coding });
  if (!updated) showToast('Não foi possível salvar a codificação.', 'error');
}

function renderCodingPanel(panel) {
  panel.style.display = 'block';
  const turns = conversationHistory
    .map((message, index) => ({ message, index }))
    .filter(({ message }) => (message?.content || '').trim());

  if (!turns.length) {
    panel.innerHTML = '<div class="card" style="margin-top:var(--space-4)"><div class="card-title">Codificar falas</div><p style="font-size:var(--text-sm);color:var(--text-muted)">A transcrição está vazia.</p></div>';
    return;
  }

  panel.innerHTML = `
    <section class="card coding-panel" style="margin-top:var(--space-4)">
      <div class="card-title">Codificar falas</div>
      <div class="card-subtitle">${coding.length} ${coding.length === 1 ? 'trecho codificado' : 'trechos codificados'}. O tema e a posição são seus: a síntese agrupa por tema e separa convergência de divergência declarada.</div>
      <div style="max-height:520px;overflow:auto;margin-top:var(--space-3)">
        ${turns.map(({ message, index }) => {
          const isUser = message.role === 'user';
          const speaker = isUser ? 'Pesquisador' : (persona?.name || 'Persona');
          const codes = coding.filter(code => code.turnIndex === index);
          return `
            <div class="coding-turn" data-index="${index}" style="border-top:1px solid var(--border-default);padding:var(--space-3) 0">
              <div style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">${escapeHtml(speaker)}</div>
              <p style="font-size:var(--text-sm);margin-bottom:var(--space-2)">${escapeHtml(message.content)}</p>
              ${codes.length ? `<div class="coding-chips" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:var(--space-2)">
                ${codes.map(code => `<span class="coding-chip" style="font-size:var(--text-xs);border:1px solid var(--border-default);border-radius:999px;padding:2px 8px">${escapeHtml(code.theme)} · ${escapeHtml(STANCE_LABELS[code.stance])} <button type="button" class="coding-remove" data-id="${escapeHtml(code.id)}" aria-label="Remover tema ${escapeHtml(code.theme)}" style="border:0;background:none;color:inherit;cursor:pointer">×</button></span>`).join('')}
              </div>` : ''}
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
                <input type="text" class="coding-theme" placeholder="Tema (ex: preço, confiança)" aria-label="Tema do trecho" style="flex:1;min-width:180px" maxlength="80">
                <select class="coding-stance" aria-label="Posição declarada" style="width:150px">
                  ${STANCES.map(stance => `<option value="${stance}">${STANCE_LABELS[stance]}</option>`).join('')}
                </select>
                <button type="button" class="btn btn-ghost coding-add" style="font-size:var(--text-xs)">＋ Codificar</button>
              </div>
            </div>`;
        }).join('')}
      </div>
    </section>`;

  panel.querySelectorAll('.coding-turn').forEach((turnEl) => {
    const index = Number(turnEl.dataset.index);
    const message = conversationHistory[index];
    const isUser = message?.role === 'user';

    turnEl.querySelector('.coding-add')?.addEventListener('click', () => {
      const theme = turnEl.querySelector('.coding-theme')?.value.trim();
      const stance = turnEl.querySelector('.coding-stance')?.value || 'neutra';
      if (!theme) {
        turnEl.querySelector('.coding-theme')?.focus();
        return;
      }

      const before = coding.length;
      coding = addCode(coding, {
        turnIndex: index,
        role: isUser ? 'user' : 'persona',
        speaker: isUser ? 'Pesquisador' : (persona?.name || 'Persona'),
        quote: message.content,
        theme,
        stance,
      });

      if (coding.length === before) {
        showToast('Esse tema já está codificado neste trecho.', 'info');
        return;
      }

      persistCoding();
      renderCodingPanel(panel);
    });
  });

  panel.querySelectorAll('.coding-remove').forEach((btn) => {
    btn.addEventListener('click', () => {
      coding = removeCode(coding, btn.dataset.id);
      persistCoding();
      renderCodingPanel(panel);
    });
  });
}

/** Export do relatório com desenho do estudo (T18) e revisão (T10/T11). */
function downloadReport() {
  if (!persona) return;
  const parts = [studyMarkdown(study, persona.study_frame), reportText];
  const review = claimsMarkdown(claims, formatDate);
  if (review) parts.push(review);
  const codes = codingMarkdown(coding, formatDate);
  if (codes) parts.push(codes);
  const name = persona.name.toLowerCase().replace(/\s+/g, '-');
  exportMarkdown(parts.join('\n\n---\n\n'), `entrevista-${name}`);
}

/** Transcrição legível para a triagem de afirmações. */
function transcriptForReview() {
  return conversationHistory
    .map(m => `${m.role === 'user' ? 'PESQUISADOR' : (persona?.name.split(' ')[0] || 'PERSONA').toUpperCase()}: ${m.content}`)
    .join('\n\n');
}

/**
 * Triagem de afirmações não sustentadas (T10) e estado de revisão (T11).
 * O resultado é sugestão para revisão humana — nunca veredito automático.
 */
async function handleClaimsReview(btn) {
  if (!persona || !reportText) {
    showToast('Gere o relatório antes de revisar afirmações.', 'warning');
    return;
  }

  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Triando…';
  try {
    const data = await callAIJSON(
      CLAIMS_SYSTEM,
      [{ role: 'user', content: buildClaimsUserMessage({ transcript: transcriptForReview(), report: reportText }) }],
      1400,
      { validate: validateClaimsResponse, schemaHint: SCHEMA_HINTS.claims },
    );
    claims = mergeClaims(claims, data.claims);
    renderClaims();
    showToast(`${claims.length} ${claims.length === 1 ? 'afirmação' : 'afirmações'} para revisar — a decisão é sua.`, 'info', 6000);
  } catch (e) {
    showToast('Não foi possível triar as afirmações: ' + e.message, 'error', 10000, { label: 'Tentar de novo', onClick: () => handleClaimsReview(btn) });
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

const REVIEW_ACTIONS = [
  ['hipotese', 'Hipótese'],
  ['aceito', 'Aceitar'],
  ['rejeitado', 'Rejeitar'],
  ['evidencia', 'Precisa de evidência'],
];

/** Lista de afirmações com carimbo do pesquisador (T10/T11). */
function renderClaims() {
  const panel = document.getElementById('iv-claims-panel');
  if (!panel) return;

  if (!claims.length) {
    panel.innerHTML = '';
    return;
  }

  panel.innerHTML = `
    <section class="card claims-panel" style="margin-top:var(--space-4)">
      <div class="card-title">Afirmações não sustentadas</div>
      <div class="card-subtitle">Triagem assistida para revisão humana. ${reviewedCount(claims)} de ${claims.length} revisada(s). Marcar como hipótese não torna a afirmação verdadeira.</div>
      ${claims.map(claim => `
        <article class="claim-item" data-id="${escapeHtml(claim.id)}" style="border-top:1px solid var(--border-default);padding:var(--space-4) 0">
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:var(--space-2)">
            <span class="claim-status claim-status-${claim.review.status}" style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px">${escapeHtml(REVIEW_LABELS[claim.review.status])}</span>
            ${claim.review.revisedAt ? `<span style="font-size:var(--text-xs);color:var(--text-muted)">${escapeHtml(formatDate(claim.review.revisedAt))}</span>` : ''}
          </div>
          <p style="font-size:var(--text-sm);margin-bottom:var(--space-2)">${escapeHtml(claim.text)}</p>
          ${claim.reason ? `<p style="font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-2)"><strong>Por que revisar:</strong> ${escapeHtml(claim.reason)}</p>` : ''}
          ${claim.evidence ? `<p style="font-size:var(--text-xs);color:var(--text-secondary);margin-bottom:var(--space-2)"><strong>Fala mais próxima:</strong> “${escapeHtml(claim.evidence)}”</p>` : ''}
          <div class="claim-actions" role="group" aria-label="Revisão da afirmação" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:var(--space-2)">
            ${REVIEW_ACTIONS.map(([status, label]) => `<button type="button" class="btn btn-ghost claim-action" data-status="${status}" aria-pressed="${claim.review.status === status}" style="font-size:var(--text-xs);${claim.review.status === status ? 'border-color:var(--violet-400);color:var(--violet-400)' : ''}">${label}</button>`).join('')}
          </div>
          <label style="font-size:var(--text-xs);color:var(--text-muted);display:block">Nota do pesquisador
            <input type="text" class="claim-note" value="${escapeHtml(claim.review.note)}" placeholder="Ex: confirmar com 3 entrevistas reais" style="width:100%;margin-top:4px">
          </label>
        </article>`).join('')}
    </section>`;

  panel.querySelectorAll('.claim-item').forEach((item) => {
    const id = item.dataset.id;

    item.querySelectorAll('.claim-action').forEach((action) => {
      action.addEventListener('click', () => {
        const status = action.dataset.status;
        if (!REVIEW_STATUSES.includes(status)) return;
        claims = setClaimReview(claims, id, { status });
        renderClaims();
      });
    });

    item.querySelector('.claim-note')?.addEventListener('change', (e) => {
      claims = setClaimReview(claims, id, { note: e.target.value });
      renderClaims();
    });
  });
}

function saveInterview() {
  if (!persona || conversationHistory.length < 2) return;

  const payload = {
    persona: { name: persona.name, emoji: persona.emoji, profession: persona.profession },
    name: `Entrevista com ${persona.name}`,
    conversationHistory,
    memory,
    reportText,
    questionCount,
    study,
    claims,
    coding,
  };

  const updating = Boolean(savedInterviewId);
  const entry = updating
    ? store.updateInterview(savedInterviewId, payload)
    : store.saveInterview(payload);

  if (!entry) {
    showToast('Não foi possível salvar a entrevista.', 'error');
    return;
  }

  savedInterviewId = entry.id;
  showToast(updating ? 'Entrevista atualizada.' : 'Entrevista salva na biblioteca!', 'success', 9000, {
    label: 'Ver na biblioteca',
    onClick: () => { window.location.hash = '#/library'; },
  });
}
