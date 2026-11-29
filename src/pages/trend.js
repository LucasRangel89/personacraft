/* PersonaCraft — Trend Speculation Page */
import { store } from '../core/store.js';
import { callAI, callAIJSON, callAIStream } from '../core/ai-provider.js';
import { validateTrendPanel, SCHEMA_HINTS } from '../core/schemas.js';
import { buildTrendPanelSystem, buildTrendInterviewQuestions, buildTrendPersonaSystem, buildTrendReportSystem, ARCHETYPE_LABELS } from '../prompts/trend-system.js';
import { renderMarkdownReport } from '../utils/markdown.js';
import { createStreamingView } from '../components/streaming-view.js';
import { copyToClipboard, exportMarkdown } from '../utils/export.js';
import { normalizeSignals, addSignal, removeSignal, normalizeChecks, checksToText, trendStudyMarkdown } from '../core/triangulation.js';
import { compareTrendStudies } from '../core/trend-compare.js';
import { withEstimate } from '../core/cost.js';
import { showToast, showInlineError, ageLabel, formatDate } from '../utils/helpers.js';
import { escapeDeep, escapeHtml } from '../utils/safe-html.js';
import { mapWithConcurrency, createLimiter } from '../utils/concurrency.js';

let trendConfig = {}, trendPanel = [], trendTranscripts = [], trendReportText = '';
let trendSignals = [], trendChecks = [], savedTrendId = null;
let trendPanelSource = null;

export function renderTrend(container) {
  const savedStudy = store.getKey('currentTrend');
  trendConfig = {}; trendPanel = []; trendTranscripts = []; trendReportText = '';
  trendSignals = []; trendChecks = []; savedTrendId = null; trendPanelSource = null;
  container.innerHTML = buildTrendHTML();
  wireEvents(container);
  renderSavedStudies(container);
  if (savedStudy) restoreStudy(container, savedStudy);
}

/** Reabre um estudo salvo vindo da Biblioteca (antes o dado era descartado). */
function restoreStudy(c, s) {
  store.set({ currentTrend: null });

  trendConfig = {
    hypothesis: s.hypothesis || s.name || '',
    domain: s.domain || '',
    year: s.year || new Date().getFullYear() + 2,
    techniques: Array.isArray(s.techniques) ? [...s.techniques] : [],
  };
  trendPanel = Array.isArray(s.panel) ? s.panel : [];
  trendTranscripts = Array.isArray(s.transcripts) ? s.transcripts : [];
  trendReportText = s.reportText || '';
  trendSignals = normalizeSignals(s.signals);
  trendChecks = normalizeChecks(s.checks);
  savedTrendId = s.id || null;
  trendPanelSource = s.panelSource || null;

  // Recompõe o formulário da etapa 1
  const setVal = (sel, val) => { const el = c.querySelector(sel); if (el) el.value = val; };
  setVal('#t-hypothesis', trendConfig.hypothesis);
  setVal('#t-domain', trendConfig.domain);
  setVal('#t-year', trendConfig.year);
  ['temporal', 'friction', 'adjacent'].forEach(t => {
    const cb = c.querySelector(`#tech-${t}`);
    const card = c.querySelector(`#tc-${t}`);
    const on = trendConfig.techniques.includes(t);
    if (cb) cb.checked = on;
    if (card) card.classList.toggle('selected', on);
  });

  // Restaura o painel (etapa 2) quando existir
  if (trendPanel.length) renderPanelCards();

  // Restaura o relatório (etapa 4) quando existir
  if (trendReportText) {
    const loading = c.querySelector('#t-rpt-loading');
    const content = c.querySelector('#t-rpt-content');
    const card = c.querySelector('#t-rpt-card');
    if (loading) loading.style.display = 'none';
    if (content) content.style.display = 'block';
    if (card) card.innerHTML = renderMarkdownReport(trendReportText, { type: 'trend', config: trendConfig });
    renderTriangulationPanel(c);
    goTo(c, 4);
  } else if (trendPanel.length) {
    goTo(c, 2);
  }

  showToast('Estudo reaberto', 'info');
}

function buildTrendHTML() {
  return `<div class="page-enter">
  <div class="page-header"><h1 class="page-title">Especulação de Tendências</h1><p class="page-subtitle">Defina uma hipótese de tendência. Um painel de 5 personas com arquétipos distintos será gerado e entrevistado automaticamente.</p></div>
  <nav class="steps">
    <div class="step-item"><div class="step-dot t-active" id="td-1">1</div><span class="step-label active" id="tl-1">Tendência</span></div>
    <div class="step-item"><div class="step-dot" id="td-2">2</div><span class="step-label" id="tl-2">Painel</span></div>
    <div class="step-item"><div class="step-dot" id="td-3">3</div><span class="step-label" id="tl-3">Entrevistas</span></div>
    <div class="step-item" style="flex:initial"><div class="step-dot" id="td-4">4</div><span class="step-label" id="tl-4">Mapa</span></div>
  </nav>
  <div class="screen active" id="t-screen-1"><div class="card">
    <div class="card-title">Configure seu estudo de tendências</div>
    <div class="card-subtitle">Defina a tendência que quer explorar. 5 personas sintéticas serão geradas e entrevistadas.</div>
    <div class="form-row"><label for="t-hypothesis">Hipótese de tendência</label><textarea id="t-hypothesis" placeholder="Ex: assistentes de IA integrados em apps de trabalho serão padrão" rows="2"></textarea></div>
    <div class="form-grid">
      <div class="form-row"><label for="t-domain">Domínio / contexto</label><input type="text" id="t-domain" placeholder="Ex: ferramentas de trabalho, saúde"></div>
      <div class="form-row"><label for="t-year">Ano futuro</label><input type="number" id="t-year" value="2028" min="2025" max="2040"></div>
    </div>
    <div class="form-row"><label>Técnicas de interrogação</label>
      <div class="technique-grid">
        <label class="technique-card selected" id="tc-temporal"><input type="checkbox" id="tech-temporal" checked><div class="technique-name">Deslocamento temporal</div><div class="technique-desc">É [ANO]. Como mudou sua vida?</div></label>
        <label class="technique-card selected" id="tc-friction"><input type="checkbox" id="tech-friction" checked><div class="technique-name">Arqueologia de fricção</div><div class="technique-desc">O que impediria de adotar?</div></label>
        <label class="technique-card selected" id="tc-adjacent"><input type="checkbox" id="tech-adjacent" checked><div class="technique-name">Possível adjacente</div><div class="technique-desc">O que precisaria ser verdade?</div></label>
      </div>
    </div>
    <div id="t-saved-studies"></div>
    <div id="t-error" class="error-msg" style="display:none"></div>
    <div class="mt-6 flex justify-end"><button class="btn btn-teal" id="t-start-btn">Gerar painel →</button></div>
  </div></div>
  <div class="screen" id="t-screen-2"><div class="card"><div class="card-title">Gerando painel</div><div class="card-subtitle" id="t-panel-subtitle">5 perfis com arquétipos distintos sendo criados.</div><div id="t-panel-source" style="display:none"></div><div id="t-panel-loading" class="loading"><div class="spinner spinner-teal"></div><div class="loading-text">Sintetizando 5 perfis...</div></div><div id="t-panel-grid" class="panel-grid" style="display:none"></div><div id="t-panel-error" class="error-msg" style="display:none"></div></div><div class="mt-6 flex gap-3 justify-end" id="t-panel-actions" style="display:none"><button class="btn btn-ghost" id="t-back-1">← Reconfigurar</button><button class="btn btn-teal" id="t-run-interviews">Iniciar entrevistas →</button></div></div>
  <div class="screen" id="t-screen-3"><div class="card"><div class="card-title">Entrevistando o painel</div><div class="card-subtitle" id="t3-sub">Entrevistas automáticas em andamento.</div><div class="progress-bar"><div class="progress-fill" id="t-progress" style="width:0%"></div></div><div class="panel-grid" id="t-interview-grid"></div></div><div class="mt-6 flex gap-3 justify-end" id="t3-actions" style="display:none"><button class="btn btn-ghost" id="t-back-2">← Painel</button><button class="btn btn-teal" id="t-gen-report">Gerar mapa →</button></div></div>
  <div class="screen" id="t-screen-4"><div id="t-rpt-loading" class="loading"><div class="spinner spinner-teal"></div><div class="loading-text">Mapeando consensos...</div></div><div id="t-rpt-content" style="display:none"><div class="card" id="t-rpt-card"></div><div id="t-triangulation"></div><div class="mt-6 flex gap-3 justify-end"><button class="btn btn-ghost" id="t-back-3">← Entrevistas</button><button class="btn btn-ghost" id="t-copy-rpt">Copiar</button><button class="btn btn-ghost" id="t-export">📄 .MD</button><button class="btn btn-ghost" id="t-save">💾 Salvar</button><button class="btn btn-teal" id="t-new">Novo estudo →</button></div></div></div>
</div>`;
}

function wireEvents(c) {
  ['temporal','friction','adjacent'].forEach(t => {
    c.querySelector(`#tc-${t}`)?.addEventListener('click', function(){ const cb=this.querySelector('input'); cb.checked=!cb.checked; this.classList.toggle('selected',cb.checked); });
  });
  c.querySelector('#t-start-btn')?.addEventListener('click', () => startStudy(c));
  c.querySelector('#t-back-1')?.addEventListener('click', () => goTo(c,1));
  c.querySelector('#t-run-interviews')?.addEventListener('click', () => runInterviews(c));
  c.querySelector('#t-back-2')?.addEventListener('click', () => goTo(c,2));
  c.querySelector('#t-gen-report')?.addEventListener('click', () => genReport(c));
  c.querySelector('#t-back-3')?.addEventListener('click', () => goTo(c,3));
  c.querySelector('#t-copy-rpt')?.addEventListener('click', e => copyToClipboard(exportText(), e.target));
  c.querySelector('#t-export')?.addEventListener('click', exportStudy);
  c.querySelector('#t-save')?.addEventListener('click', saveStudy);
  c.querySelector('#t-new')?.addEventListener('click', () => renderTrend(c));
}

function goTo(c, n) {
  c.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  c.querySelector(`#t-screen-${n}`)?.classList.add('active');
  for (let i=1;i<=4;i++) {
    const d=c.querySelector(`#td-${i}`), l=c.querySelector(`#tl-${i}`);
    if(!d||!l) continue; d.classList.remove('t-active','t-done'); l.classList.remove('active');
    if(i<n){d.classList.add('t-done');d.textContent='✓';}
    else if(i===n){d.classList.add('t-active');d.textContent=i;l.classList.add('active');}
    else d.textContent=i;
  }
  window.scrollTo(0,0);
}

async function startStudy(c) {
  const hypothesis=document.getElementById('t-hypothesis')?.value.trim(), domain=document.getElementById('t-domain')?.value.trim(), year=parseInt(document.getElementById('t-year')?.value||'2028');
  const errEl=document.getElementById('t-error'); if(errEl) errEl.style.display='none';
  try {
    store.get(); // fresh state
    if(!hypothesis) throw new Error('Descreva a hipótese.'); if(!domain) throw new Error('Informe o domínio.');
    const techs=[]; if(document.getElementById('tech-temporal')?.checked) techs.push('temporal'); if(document.getElementById('tech-friction')?.checked) techs.push('friction'); if(document.getElementById('tech-adjacent')?.checked) techs.push('adjacent');
    if(!techs.length) throw new Error('Selecione ao menos uma técnica.');
    trendConfig={hypothesis,domain,year,techniques:techs}; trendPanel=[]; trendTranscripts=[]; trendReportText='';
    trendSignals=[]; trendChecks=[]; savedTrendId=null; trendPanelSource=null;
    goTo(c,2); document.getElementById('t-panel-loading').style.display='flex'; document.getElementById('t-panel-grid').style.display='none'; document.getElementById('t-panel-actions').style.display='none';

    // F4 — reaproveitar um painel salvo em vez de gerar outro (sem chamar a IA).
    const reuseId = document.getElementById('t-reuse-select')?.value || '';
    if (reuseId) {
      const saved = (store.getKey('trends') || []).find(study => study.id === reuseId);
      if (!saved || !Array.isArray(saved.panel) || saved.panel.length < 3) {
        throw new Error('O estudo escolhido não tem um painel reaproveitável.');
      }
      trendPanel = saved.panel.map(profile => ({ ...profile }));
      trendPanelSource = {
        trendId: saved.id,
        hypothesis: saved.hypothesis || saved.name || '',
        domain: saved.domain || '',
        year: saved.year || null,
        reusedAt: new Date().toISOString(),
      };
      renderPanelCards();
      return;
    }

    const panelSystem = buildTrendPanelSystem();
    const panelMessage = `DOMÍNIO: ${domain}\nTENDÊNCIA: ${hypothesis}\n\nGere 5 personas realistas.`;
    const panelLoadingText = document.querySelector('#t-panel-loading .loading-text');
    if (panelLoadingText) {
      panelLoadingText.textContent = withEstimate('Sintetizando 5 perfis...', {
        modelId: store.getKey('model'),
        system: panelSystem,
        messages: [{ content: panelMessage }],
        maxTokens: 3000,
      });
    }
    trendPanel = await callAIJSON(
      panelSystem,
      [{ role: 'user', content: panelMessage }],
      3000,
      { validate: validateTrendPanel, schemaHint: SCHEMA_HINTS.trendPanel },
    );
    renderPanelCards();
  } catch(e) {
    const loading = document.getElementById('t-panel-loading');
    if (loading) loading.style.display = 'none';
    const onPanelScreen = document.getElementById('t-screen-2')?.classList.contains('active');
    const panelErr = document.getElementById('t-panel-error');
    const retry = e?.name === 'AIError' ? () => startStudy(c) : null;
    if (onPanelScreen && panelErr) showInlineError(panelErr, e.message, retry);
    else if (errEl) showInlineError(errEl, e.message, null);
  }
}

function renderPanelCards() {
  const g=document.getElementById('t-panel-grid'); if(!g) return;
  g.innerHTML=trendPanel.map((pRaw,i)=>{const p=escapeDeep(pRaw);const at=ARCHETYPE_LABELS[p.archetype]||{label:p.archetype,color:'rgba(113,113,122,.15)',text:'#A1A1AA'};return`<div class="panel-persona-card" id="pcard-${i}"><div class="panel-row"><div class="panel-avatar">${p.emoji||'👤'}</div><div class="panel-info"><div class="panel-name">${p.name} <span class="archetype-badge" style="background:${at.color};color:${at.text}">${at.label}</span></div><div class="panel-role">${[p.profession, ageLabel(p.age), p.location].filter(Boolean).join(' · ')}</div><div class="panel-status pending" id="ps-${i}">Aguardando</div></div></div></div>`;}).join('');
  document.getElementById('t-panel-loading').style.display='none'; g.style.display='flex'; document.getElementById('t-panel-actions').style.display='flex';
  renderPanelSource();
}

/** Aviso visível quando os perfis vêm de outro estudo (F4). */
function renderPanelSource() {
  const box = document.getElementById('t-panel-source');
  const subtitle = document.getElementById('t-panel-subtitle');
  if (!box) return;

  if (!trendPanelSource) {
    box.style.display = 'none';
    box.innerHTML = '';
    if (subtitle) subtitle.textContent = '5 perfis com arquétipos distintos sendo criados.';
    return;
  }

  const origin = trendPanelSource.hypothesis || 'estudo anterior';
  const year = trendPanelSource.year ? ` (${trendPanelSource.year})` : '';
  box.style.display = 'block';
  box.innerHTML = `<div style="background:var(--warning-dim);border:1px solid var(--warning);border-radius:var(--radius-sm);padding:12px 16px;font-size:var(--text-sm);color:var(--text-secondary)">
    <strong style="color:var(--warning)">Painel reaproveitado</strong> de “${escapeHtml(origin)}”${escapeHtml(year)}, sem gerar perfis novos.
    A hipótese atual é “${escapeHtml(trendConfig.hypothesis || '')}”. Os mesmos perfis não são evidência de como responderiam a esta hipótese — sirva-se deles para comparar cenários, não para confirmar um.
  </div>`;
  if (subtitle) subtitle.textContent = 'Perfis do estudo anterior, lidos sob a configuração atual.';
}

/** Lista estudos salvos: comparação de convergência e opção de reaproveitar painel. */
function renderSavedStudies(c) {
  const box = c.querySelector('#t-saved-studies');
  if (!box) return;

  const rows = compareTrendStudies(store.getKey('trends')).filter(row => row.id);
  if (!rows.length) {
    box.innerHTML = `<p style="font-size:var(--text-xs);color:var(--text-muted);margin:0 0 var(--space-5)">Nenhum estudo salvo ainda. Depois do primeiro, esta área mostra a convergência declarada por estudo e permite reaproveitar um painel.</p>`;
    return;
  }

  const withPanel = rows.filter(row => row.profiles >= 3);
  const options = withPanel
    .map(row => `<option value="${escapeHtml(row.id)}">${escapeHtml(row.hypothesis.slice(0, 70))}${row.year ? ` · ${row.year}` : ''} · ${row.profiles} perfis</option>`)
    .join('');

  box.innerHTML = `<div class="card" style="margin-bottom:var(--space-5)">
    <div class="card-title" style="font-size:var(--text-base)">Estudos anteriores</div>
    <div class="card-subtitle">Compare a convergência que cada mapa declarou ou reaproveite um painel para um cenário novo.</div>
    <div style="overflow-x:auto;margin-bottom:var(--space-4)">
      <table style="width:100%;border-collapse:collapse;font-size:var(--text-sm)">
        <caption style="text-align:left;font-size:var(--text-xs);color:var(--text-muted);margin-bottom:var(--space-2)">A coluna “Convergência” conta os rótulos escritos no relatório de cada estudo. Contagem entre estudos não é probabilidade nem evidência do mundo.</caption>
        <thead><tr style="text-align:left;color:var(--text-muted);font-size:var(--text-xs)">
          <th scope="col" style="padding:4px 8px 4px 0">Hipótese</th>
          <th scope="col" style="padding:4px">Ano</th>
          <th scope="col" style="padding:4px">Perfis</th>
          <th scope="col" style="padding:4px">Sinais externos</th>
          <th scope="col" style="padding:4px">Convergência</th>
          <th scope="col" style="padding:4px"><span class="sr-only">Abrir</span></th>
        </tr></thead>
        <tbody>
          ${rows.map(row => `<tr style="border-top:1px solid var(--border-default)">
            <th scope="row" style="text-align:left;padding:6px 8px 6px 0;font-weight:normal">${escapeHtml(row.hypothesis.slice(0, 80))}${row.reusedFrom ? `<span style="display:block;font-size:var(--text-xs);color:var(--warning)">painel de “${escapeHtml(row.reusedFrom.slice(0, 50))}”</span>` : ''}</th>
            <td style="padding:6px 4px">${row.year || '—'}</td>
            <td style="padding:6px 4px">${row.profiles}</td>
            <td style="padding:6px 4px">${row.signals}</td>
            <td style="padding:6px 4px">${escapeHtml(row.label)}</td>
            <td style="padding:6px 4px"><button type="button" class="btn btn-ghost btn-sm t-open-trend" data-trend-id="${escapeHtml(row.id)}">Abrir</button></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    ${withPanel.length ? `<div class="form-row" style="margin-bottom:0">
      <label for="t-reuse-select">Reaproveitar painel de um estudo salvo (opcional)</label>
      <select id="t-reuse-select">
        <option value="">Gerar um painel novo</option>
        ${options}
      </select>
      <p style="font-size:var(--text-xs);color:var(--text-muted);margin-top:4px">Os 5 perfis são copiados sem nova chamada de IA. O estudo registra de onde vieram e mantém o aviso de que não são evidência da hipótese nova.</p>
    </div>` : ''}
  </div>`;

  box.querySelectorAll('.t-open-trend').forEach((btn) => {
    btn.addEventListener('click', () => openSavedTrend(c, btn.dataset.trendId));
  });
}

/** Reabre um estudo salvo na própria página, sem passar pela Biblioteca. */
function openSavedTrend(c, id) {
  const study = (store.getKey('trends') || []).find(item => item.id === id);
  if (!study) return showToast('Estudo não encontrado.', 'error');
  store.set({ currentTrend: study });
  renderTrend(c);
}

const PANEL_CONCURRENCY = 5;   // personas simultâneas
const PANEL_MAX_INFLIGHT = 6;  // teto global de requisições simultâneas (evita 429 nas grátis)

async function runInterviews(c) {
  goTo(c, 3);
  trendTranscripts = [];
  const g = document.getElementById('t-interview-grid');
  if (!g) return;

  g.innerHTML = trendPanel.map((pRaw, i) => {
    const p = escapeDeep(pRaw);
    const at = ARCHETYPE_LABELS[p.archetype] || { label: p.archetype, color: 'rgba(113,113,122,.15)', text: '#A1A1AA' };
    return `<div class="panel-persona-card" id="ic-${i}"><div class="panel-row"><div class="panel-avatar">${p.emoji || '👤'}</div><div class="panel-info"><div class="panel-name">${p.name} <span class="archetype-badge" style="background:${at.color};color:${at.text}">${at.label}</span></div><div class="panel-role">${[p.profession, ageLabel(p.age, { short: true })].filter(Boolean).join(' · ')}</div><div class="panel-status pending" id="is-${i}">⏳ Aguardando...</div></div></div><div class="transcript-accordion" id="it-${i}"></div></div>`;
  }).join('');

  trendTranscripts = new Array(trendPanel.length).fill(null);
  const questions = buildTrendInterviewQuestions(trendConfig);

  const progress = document.getElementById('t-progress');
  if (progress) progress.style.width = '0%';
  const sub = document.getElementById('t3-sub');
  if (sub) sub.textContent = `Entrevistando ${trendPanel.length} personas (até ${PANEL_CONCURRENCY} ao mesmo tempo)…`;

  const limit = createLimiter(PANEL_MAX_INFLIGHT);
  await runPanelBatch(questions, trendPanel.map((_, i) => i), limit);

  if (progress) progress.style.width = '100%';
  if (sub) sub.textContent = 'Todas concluídas.';
  const actions = document.getElementById('t3-actions');
  if (actions) actions.style.display = 'flex';
}

/** Entrevista um subconjunto de personas, respeitando o limite de concorrência. */
async function runPanelBatch(questions, indexes, limit = createLimiter(PANEL_MAX_INFLIGHT)) {
  const total = indexes.length || 1;
  let done = 0;
  const failed = [];
  const progress = document.getElementById('t-progress');

  await mapWithConcurrency(indexes, PANEL_CONCURRENCY, async (i) => {
    try {
      await interviewOne(i, questions, limit);
    } catch (e) {
      failed.push(i);
      console.warn('[Trend] persona falhou:', e?.message);
    } finally {
      done++;
      if (progress) progress.style.width = `${Math.round((done / total) * 100)}%`;
    }
  });

  if (failed.length) {
    showToast(`${failed.length} persona(s) falharam na entrevista`, 'error', 12000, {
      label: 'Tentar de novo',
      onClick: () => runPanelBatch(questions, failed, createLimiter(PANEL_MAX_INFLIGHT)),
    });
  }

  return failed;
}

/** Entrevista uma persona: perguntas independentes rodam em paralelo. */
async function interviewOne(i, questions, limit = (fn) => fn()) {
  const persona = trendPanel[i];
  updCard(i, 'running', '💬 Entrevistando...');

  try {
    const sys = buildTrendPersonaSystem(persona, trendConfig);
    const answers = await Promise.all(
      questions.map(q => limit(() => callAI(sys, [{ role: 'user', content: q }], 400)))
    );
    const qas = questions.map((q, idx) => ({ q, a: answers[idx] }));

    trendTranscripts[i] = { persona, qas };
    renderTrans(i, qas);
    updCard(i, 'done', '✓ Concluída');
    return qas;
  } catch (e) {
    trendTranscripts[i] = { persona, qas: [], error: e.message };
    updCard(i, 'error', '⚠ ' + e.message);
    throw e;
  }
}

function updCard(i,s,m){const c=document.getElementById('ic-'+i),st=document.getElementById('is-'+i); if(c)c.className='panel-persona-card '+s; if(st){st.className='panel-status '+s;st.textContent=m;}}

function renderTrans(i,qas){const el=document.getElementById('it-'+i);if(!el)return;el.innerHTML=`<span class="transcript-toggle" data-i="${i}">▸ Ver transcrição</span><div class="transcript-body" id="tb-${i}">${qas.map(qaRaw=>{const qa=escapeDeep(qaRaw);return `<div class="qa-pair"><div class="qa-q">P: ${qa.q}</div><div class="qa-a">${qa.a}</div></div>`;}).join('')}</div>`;el.querySelector('.transcript-toggle')?.addEventListener('click',()=>{const b=document.getElementById('tb-'+i),t=el.querySelector('.transcript-toggle');if(b&&t){const o=b.classList.toggle('open');t.textContent=(o?'▾ ':'▸ ')+'Ver transcrição';}});}

async function genReport(c) {
  goTo(c, 4);
  const loading = document.getElementById('t-rpt-loading');
  const content = document.getElementById('t-rpt-content');
  const card = document.getElementById('t-rpt-card');
  if (loading) loading.style.display = 'none';
  if (content) content.style.display = 'block';

  const actionBtns = ['#t-copy-rpt', '#t-save']
    .map(sel => c.querySelector(sel))
    .filter(Boolean);
  actionBtns.forEach(b => { b.disabled = true; });

  const txt = trendTranscripts.filter(Boolean).map(t => {
    const at = ARCHETYPE_LABELS[t.persona.archetype];
    return `=== ${t.persona.name} [${at?.label || t.persona.archetype}] ===\n${(t.qas || []).map(qa => `P: ${qa.q}\n${t.persona.name.split(' ')[0].toUpperCase()}: ${qa.a}`).join('\n\n')}`;
  }).join('\n---\n');

  const controller = new AbortController();
  const reportSystem = buildTrendReportSystem(trendConfig);
  const reportUser = `TRANSCRIÇÕES:\n\n${txt}`;
  const view = createStreamingView(card, {
    label: withEstimate('Mapeando consensos…', {
      modelId: store.getKey('model'),
      system: reportSystem,
      messages: [{ content: reportUser }],
      maxTokens: 3500,
    }),
  });
  view?.onStop(() => controller.abort());

  let acc = '';
  try {
    const reply = await callAIStream(
      reportSystem,
      [{ role: 'user', content: reportUser }],
      3500,
      {
        signal: controller.signal,
        onToken: (delta) => { acc += delta; view?.update(acc); },
      },
    );

    trendReportText = reply;
    view?.finish();
    if (card) card.innerHTML = renderMarkdownReport(reply, { type: 'trend', config: trendConfig });
  } catch (e) {
    view?.finish();

    if (controller.signal.aborted && acc.trim()) {
      trendReportText = acc;
      if (card) card.innerHTML = renderMarkdownReport(acc, { type: 'trend', config: trendConfig });
      showToast('Geração interrompida — relatório parcial mantido. Você pode salvar o que já veio.', 'warning', 9000);
    } else {
      trendReportText = '';
      if (card) card.innerHTML = '<div class="error-msg" id="t-rpt-error"></div>';
      showInlineError(document.getElementById('t-rpt-error'), e.message, () => genReport(c));
    }
  } finally {
    actionBtns.forEach(b => { b.disabled = false; });
    if (trendReportText) renderTriangulationPanel(c);
  }
}

/** Persiste a triangulação no estudo já salvo (sem duplicar). */
function persistTriangulation() {
  if (!savedTrendId) return false;
  const updated = store.updateTrendStudy(savedTrendId, { signals: trendSignals, checks: trendChecks });
  if (!updated) showToast('Não foi possível salvar a triangulação.', 'error');
  return Boolean(updated);
}

/** Sinais externos e condições de mundo real, separados do painel sintético. */
function renderTriangulationPanel(c) {
  const panel = c.querySelector('#t-triangulation');
  if (!panel) return;

  panel.innerHTML = `
    <section class="card" style="margin-top:var(--space-4)" aria-labelledby="t-triangulation-title">
      <div class="card-title" id="t-triangulation-title">Triangulação externa</div>
      <div class="card-subtitle">Origem: <strong>fora do painel sintético</strong>. O app não coleta nem verifica estes sinais — registre o que você leu e o que precisaria ser verdade no mundo real.</div>

      <div style="margin-top:var(--space-4)">
        <div style="font-size:var(--text-xs);color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:var(--space-2)">Sinais externos</div>
        ${trendSignals.length ? `<ul style="list-style:none;padding:0;margin:0 0 var(--space-3)">
          ${trendSignals.map(signal => `<li style="border-top:1px solid var(--border-default);padding:var(--space-2) 0;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <div>
              <div style="font-size:var(--text-sm)">${escapeHtml(signal.title)}</div>
              ${signal.url ? `<a href="${escapeHtml(signal.url)}" target="_blank" rel="noopener noreferrer" style="font-size:var(--text-xs);color:var(--info)">${escapeHtml(signal.url)}</a>` : ''}
              ${signal.note ? `<div style="font-size:var(--text-xs);color:var(--text-muted);margin-top:2px">${escapeHtml(signal.note)}</div>` : ''}
            </div>
            <button type="button" class="btn btn-ghost t-signal-remove" data-id="${escapeHtml(signal.id)}" aria-label="Remover sinal ${escapeHtml(signal.title)}" style="font-size:var(--text-xs)">Remover</button>
          </li>`).join('')}
        </ul>` : '<p style="font-size:var(--text-sm);color:var(--text-muted);margin-bottom:var(--space-3)">Nenhum sinal externo registrado.</p>'}

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-bottom:var(--space-4)">
          <div class="form-row" style="flex:1;min-width:160px;margin:0"><label for="t-signal-title">Título</label><input type="text" id="t-signal-title" placeholder="Ex: relatório do setor" maxlength="120"></div>
          <div class="form-row" style="flex:1;min-width:180px;margin:0"><label for="t-signal-url">Link (opcional)</label><input type="url" id="t-signal-url" placeholder="https://…"></div>
          <div class="form-row" style="flex:2;min-width:200px;margin:0"><label for="t-signal-note">O que isso indica</label><input type="text" id="t-signal-note" placeholder="Ex: adoção cresceu no segmento X" maxlength="400"></div>
          <button type="button" class="btn btn-ghost" id="t-signal-add" style="font-size:var(--text-xs)">＋ Adicionar sinal</button>
        </div>

        <div class="form-row">
          <label for="t-checks">O que precisaria ser verdade no mundo real</label>
          <textarea id="t-checks" rows="4" placeholder="Uma condição por linha. Ex: infraestrutura de rede chega às escolas&#10;Ex: compradores aceitam pagar por assento">${escapeHtml(checksToText(trendChecks))}</textarea>
        </div>
        <p style="font-size:var(--text-xs);color:var(--text-muted)">Essas condições são hipóteses de validação, não previsões. ${savedTrendId ? 'Alterações são salvas no estudo automaticamente.' : 'Salve o estudo para mantê-las.'}</p>
      </div>
    </section>`;

  panel.querySelector('#t-signal-add')?.addEventListener('click', () => {
    const title = panel.querySelector('#t-signal-title')?.value.trim() || '';
    const url = panel.querySelector('#t-signal-url')?.value.trim() || '';
    const note = panel.querySelector('#t-signal-note')?.value.trim() || '';
    if (!title && !url && !note) {
      panel.querySelector('#t-signal-title')?.focus();
      return;
    }

    const before = trendSignals.length;
    trendSignals = addSignal(trendSignals, { title, url, note });
    if (trendSignals.length === before) {
      showToast('Esse sinal já está registrado.', 'info');
      return;
    }

    persistTriangulation();
    renderTriangulationPanel(c);
    showToast(savedTrendId ? 'Sinal externo registrado.' : 'Sinal adicionado — salve o estudo para manter.', 'success');
  });

  panel.querySelectorAll('.t-signal-remove').forEach((btn) => {
    btn.addEventListener('click', () => {
      trendSignals = removeSignal(trendSignals, btn.dataset.id);
      persistTriangulation();
      renderTriangulationPanel(c);
    });
  });

  panel.querySelector('#t-checks')?.addEventListener('change', (e) => {
    trendChecks = normalizeChecks(e.target.value);
    persistTriangulation();
  });
}

/** Texto completo do estudo, com as duas origens separadas. */
function exportText() {
  return trendStudyMarkdown({
    ...trendConfig,
    reportText: trendReportText,
    signals: trendSignals,
    checks: trendChecks,
    panelSource: trendPanelSource,
  }, formatDate);
}

function exportStudy() {
  if (!trendConfig.hypothesis) return;
  const slug = trendConfig.hypothesis.toLowerCase().replace(/\s+/g, '-').slice(0, 40);
  exportMarkdown(exportText(), `tendencia-${slug}`);
  showToast('Estudo exportado com as origens separadas.', 'success');
}

function saveStudy() {
  if (!trendConfig.hypothesis) return;

  const payload = {
    name: trendConfig.hypothesis?.substring(0, 60),
    hypothesis: trendConfig.hypothesis,
    domain: trendConfig.domain,
    year: trendConfig.year,
    techniques: trendConfig.techniques,
    panel: trendPanel,
    transcripts: trendTranscripts.filter(Boolean),
    reportText: trendReportText,
    signals: trendSignals,
    checks: trendChecks,
    panelSource: trendPanelSource,
  };

  const updating = Boolean(savedTrendId);
  const entry = updating
    ? store.updateTrendStudy(savedTrendId, payload)
    : store.saveTrendStudy(payload);

  if (!entry) {
    showToast('Não foi possível salvar o estudo.', 'error');
    return;
  }

  savedTrendId = entry.id;
  renderTriangulationPanel(document);
  showToast(updating ? 'Estudo atualizado!' : 'Estudo salvo!', 'success', 9000, {
    label: 'Ver na biblioteca',
    onClick: () => { window.location.hash = '#/library'; },
  });
}
