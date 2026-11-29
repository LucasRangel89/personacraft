/* ═══════════════════════════════════════════
   PersonaCraft — Interview Page
   ═══════════════════════════════════════════ */

import { store } from '../core/store.js';
import { callAI, callAIJSON } from '../core/ai-provider.js';
import { validatePersona, SCHEMA_HINTS } from '../core/schemas.js';
import { PERSONA_SYSTEM, buildPersonaUserMessage } from '../prompts/persona-system.js';
import { buildInterviewSystem, buildReportSystem, SUGGESTED_QUESTIONS } from '../prompts/interview-system.js';
import { renderMarkdownReport } from '../utils/markdown.js';
import { copyToClipboard, exportMarkdown, exportText } from '../utils/export.js';
import { OCEAN_KEYS, OCEAN_SHORT, OCEAN_FULL, LITERACY_MAP, showToast, showInlineError } from '../utils/helpers.js';
import { renderOceanRadar } from '../components/ocean-radar.js';
import { escapeHtml, escapeDeep } from '../utils/safe-html.js';

let persona = null;
let conversationHistory = [];
let reportText = '';
let currentScreen = 1;
let questionCount = 0;

export function renderInterview(container) {
  persona = store.getKey('currentPersona');
  const sessionToLoad = store.getKey('currentInterview');
  // Consome a sessão vinda da Biblioteca para não reabri-la em toda visita
  if (sessionToLoad) store.set({ currentInterview: null });

  conversationHistory = sessionToLoad ? sessionToLoad.conversationHistory : [];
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
          <div class="form-grid">
            <div class="form-row"><label>Perfil do usuário-alvo</label><textarea id="iv-targetUser" placeholder="Ex: gerente de RH em empresa de médio porte, 35-45 anos, Brasil" rows="3"></textarea></div>
            <div class="form-row"><label>Objetivo da pesquisa</label><textarea id="iv-researchGoal" placeholder="Ex: entender como esta pessoa decide adotar uma nova ferramenta" rows="3"></textarea></div>
          </div>
          <div class="form-row"><label>Contexto adicional (opcional)</label><input type="text" id="iv-extraContext" placeholder="Ex: produto B2B SaaS, foco em onboarding"></div>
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
          <div id="iv-chat-context" class="chat-context"></div>
          <div id="iv-suggested" class="suggested-questions"></div>
          <div class="chat-messages" id="iv-chat-messages"></div>
          <div class="question-counter"><span>Perguntas feitas: <span class="count" id="iv-q-count">0</span></span><span class="recommendation" id="iv-q-rec"> · recomendado: ao menos 5</span></div>
          <div class="chat-input-row">
            <textarea id="iv-chat-input" placeholder="Digite sua pergunta de pesquisa..." rows="2"></textarea>
            <button class="btn btn-primary" id="iv-send-btn" style="padding:11px 18px">→</button>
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
          <div class="mt-6 flex gap-3 justify-end">
            <button class="btn btn-ghost" id="iv-back-3">← Continuar entrevistando</button>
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
  } else if (persona) {
    document.getElementById('iv-loading').style.display = 'none';
    renderPersonaCard(persona);
  }

  wireEvents(container);
}

function wireEvents(container) {
  container.querySelector('#iv-gen-btn')?.addEventListener('click', () => handleGenerate(container));
  container.querySelector('#iv-back-1')?.addEventListener('click', () => goToScreen(container, 1));
  container.querySelector('#iv-start-interview')?.addEventListener('click', () => startInterview(container));
  container.querySelector('#iv-back-2')?.addEventListener('click', () => goToScreen(container, 2));
  container.querySelector('#iv-gen-report')?.addEventListener('click', () => generateReport(container));
  container.querySelector('#iv-back-3')?.addEventListener('click', () => goToScreen(container, 3));
  container.querySelector('#iv-send-btn')?.addEventListener('click', () => sendMessage());
  container.querySelector('#iv-save-persona')?.addEventListener('click', (e) => savePersonaFromInterview(e.target));
  container.querySelector('#iv-copy-report')?.addEventListener('click', (e) => copyToClipboard(reportText, e.target));
  container.querySelector('#iv-download-md')?.addEventListener('click', () => exportMarkdown(reportText, `entrevista-${persona.name.toLowerCase().replace(/\s+/g, '-')}`));
  container.querySelector('#iv-save-interview')?.addEventListener('click', saveInterview);
  container.querySelector('#iv-new-study')?.addEventListener('click', () => {
    persona = null; conversationHistory = []; reportText = ''; questionCount = 0;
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

async function handleGenerate(container) {
  const targetUser = document.getElementById('iv-targetUser')?.value.trim();
  const researchGoal = document.getElementById('iv-researchGoal')?.value.trim();
  const extraContext = document.getElementById('iv-extraContext')?.value.trim();
  const errEl = document.getElementById('iv-error');
  if (errEl) errEl.style.display = 'none';

  try {
    const st = store.get();
    // Verify key early via provider logic
    store.get(); // ensure state is fresh
    if (!targetUser) throw new Error('Descreva o perfil do usuário-alvo.');
    if (!researchGoal) throw new Error('Defina o objetivo da pesquisa.');

    goToScreen(container, 2);
    document.getElementById('iv-loading').style.display = 'flex';
    document.getElementById('iv-persona-content').style.display = 'none';

    persona = await callAIJSON(
      PERSONA_SYSTEM,
      [{ role: 'user', content: buildPersonaUserMessage(targetUser, researchGoal, extraContext) }],
      2400,
      { validate: validatePersona, schemaHint: SCHEMA_HINTS.persona },
    );
    store.set({ currentPersona: persona });
    renderPersonaCard(persona);

    document.getElementById('iv-loading').style.display = 'none';
    document.getElementById('iv-persona-content').style.display = 'block';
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

function renderPersonaCard(personaRaw) {
  // Conteúdo da IA não é confiável: escapa tudo antes de entrar no innerHTML
  const persona = escapeDeep(personaRaw);
  const isDetailed = persona.type === 'detailed' || persona.ocean;
  const el = document.getElementById('iv-persona-card');
  if (!el) return;

  el.innerHTML = `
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
  `;
}

function startInterview(container) {
  if (!persona) return;
  conversationHistory = [];
  questionCount = 0;

  const ctx = document.getElementById('iv-chat-context');
  if (ctx) ctx.innerHTML = `<div class="chat-context-avatar">${escapeHtml(persona.emoji || '👤')}</div><div class="chat-context-info"><div class="chat-context-name">${escapeHtml(persona.name)}</div><div class="chat-context-role">${escapeHtml(persona.profession)}</div></div><div class="chat-status">Em entrevista</div>`;

  // Suggested questions
  const sugEl = document.getElementById('iv-suggested');
  if (sugEl) {
    sugEl.innerHTML = SUGGESTED_QUESTIONS.map(q => `<button class="suggested-q">${escapeHtml(q)}</button>`).join('');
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

/** Pede a resposta da persona para o histórico atual (permite nova tentativa). */
async function requestReply() {
  const btn = document.getElementById('iv-send-btn');
  if (btn) btn.disabled = true;
  const tid = addTyping();

  try {
    const reply = await callAI(buildInterviewSystem(persona), conversationHistory, 600);
    removeTyping(tid);
    addMessage('persona', reply);
    conversationHistory.push({ role: 'assistant', content: reply });
  } catch (e) {
    removeTyping(tid);
    showToast(e.message, 'error', 10000, { label: 'Tentar de novo', onClick: () => requestReply() });
  } finally {
    if (btn) btn.disabled = false;
  }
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

function updateQuestionCounter() {
  const countEl = document.getElementById('iv-q-count');
  const recEl = document.getElementById('iv-q-rec');
  if (countEl) countEl.textContent = questionCount;
  if (recEl) recEl.style.display = questionCount >= 5 ? 'none' : '';
}

async function generateReport(container) {
  if (conversationHistory.length < 2) { showToast('Faça ao menos uma pergunta antes de gerar o relatório.', 'warning'); return; }
  goToScreen(container, 4);
  document.getElementById('iv-report-loading').style.display = 'flex';
  document.getElementById('iv-report-content').style.display = 'none';

  const transcript = conversationHistory.map(m => `${m.role === 'user' ? 'PESQUISADOR' : persona.name.split(' ')[0].toUpperCase()}: ${m.content}`).join('\n\n');

  try {
    const reply = await callAI(buildReportSystem(persona), [{ role: 'user', content: `TRANSCRIÇÃO:\n\n${transcript}` }], 2500);
    reportText = reply;
    const card = document.getElementById('iv-report-card');
    if (card) card.innerHTML = renderMarkdownReport(reply, { personaName: persona.name });
    document.getElementById('iv-report-loading').style.display = 'none';
    document.getElementById('iv-report-content').style.display = 'block';
  } catch (e) {
    document.getElementById('iv-report-loading').style.display = 'none';
    const content = document.getElementById('iv-report-content');
    if (content) {
      content.innerHTML = '<div class="error-msg" id="iv-report-error"></div>';
      content.style.display = 'block';
      showInlineError(document.getElementById('iv-report-error'), e.message, () => generateReport(container));
    }
  }
}

function saveInterview() {
  if (!persona || conversationHistory.length < 2) return;
  store.saveInterview({
    persona: { name: persona.name, emoji: persona.emoji, profession: persona.profession },
    name: `Entrevista com ${persona.name}`,
    conversationHistory,
    reportText,
    questionCount,
  });
  showToast('Entrevista salva na biblioteca!', 'success');
}
