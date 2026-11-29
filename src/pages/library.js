/* PersonaCraft — Library Page */
import { store } from '../core/store.js';
import { studyPlanMarkdown } from '../core/study.js';
import { claimsMarkdown } from '../core/claims.js';
import { codingMarkdown } from '../core/synthesis.js';
import { exportJSON, exportMarkdown } from '../utils/export.js';
import { parseBackup } from '../core/backup.js';
import { formatDate, showToast, ageLabel } from '../utils/helpers.js';
import { describeOcean, OCEAN_METHOD_LABELS } from '../utils/personality.js';
import { escapeDeep } from '../utils/safe-html.js';

let currentFilter = 'all';
let searchQuery = '';

export function renderLibrary(container) {
  currentFilter = 'all'; searchQuery = '';
  updateLibrary(container);
}

function updateLibrary(container) {
  const personas = store.getKey('personas') || [];
  const interviews = store.getKey('interviews') || [];
  const trends = store.getKey('trends') || [];

  let items = [];
  if (currentFilter === 'all' || currentFilter === 'persona') items.push(...personas.map(p => ({ ...p, _type: 'persona' })));
  if (currentFilter === 'all' || currentFilter === 'interview') items.push(...interviews.map(i => ({ ...i, _type: 'interview' })));
  if (currentFilter === 'all' || currentFilter === 'trend') items.push(...trends.map(t => ({ ...t, _type: 'trend' })));

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    items = items.filter(i => (i.name || i.hypothesis || '').toLowerCase().includes(q) || (i.profession || i.domain || '').toLowerCase().includes(q));
  }

  items.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
  const total = personas.length + interviews.length + trends.length;

  container.innerHTML = `<div class="page-enter">
    <div class="page-header">
      <h1 class="page-title">Biblioteca</h1>
      <p class="page-subtitle">${total} ${total === 1 ? 'item salvo' : 'itens salvos'} — personas, entrevistas e estudos de tendências.</p>
    </div>
    <div class="library-toolbar">
      <div class="library-search"><span class="library-search-icon">🔍</span><input type="text" id="lib-search" placeholder="Buscar por nome, cargo, domínio..." value="${searchQuery}"></div>
      <div class="library-filters">
        <button class="filter-pill ${currentFilter === 'all' ? 'active' : ''}" data-filter="all">Todos</button>
        <button class="filter-pill ${currentFilter === 'persona' ? 'active' : ''}" data-filter="persona">👤 Personas (${personas.length})</button>
        <button class="filter-pill ${currentFilter === 'interview' ? 'active' : ''}" data-filter="interview">💬 Entrevistas (${interviews.length})</button>
        <button class="filter-pill ${currentFilter === 'trend' ? 'active' : ''}" data-filter="trend">🔭 Tendências (${trends.length})</button>
      </div>
    </div>
    <div class="flex justify-end mb-4" style="gap:8px;align-items:center">
      <input type="file" id="lib-import-file" accept="application/json,.json" hidden>
      <button class="btn btn-ghost btn-sm" id="lib-import">📤 Importar backup</button>
      ${items.length > 0 ? '<button class="btn btn-ghost btn-sm" id="lib-export">📥 Exportar tudo (JSON)</button>' : ''}
    </div>
    ${items.length > 0 ? `
      <div class="library-grid stagger-children">${items.map(item => renderCard(item)).join('')}</div>
    ` : `
      <div class="empty-state">
        <div class="empty-state-icon">📚</div>
        <div class="empty-state-title">${searchQuery ? 'Nenhum resultado encontrado' : 'Biblioteca vazia'}</div>
        <div class="empty-state-text">${searchQuery ? 'Tente buscar com outros termos.' : 'Crie personas, conduza entrevistas ou explore tendências para preencher sua biblioteca.'}</div>
      </div>
    `}
  </div>`;

  // Wire events
  container.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', () => { currentFilter = btn.dataset.filter; updateLibrary(container); });
  });
  container.querySelector('#lib-search')?.addEventListener('input', (e) => { searchQuery = e.target.value; updateLibrary(container); });
  container.querySelector('#lib-export')?.addEventListener('click', () => {
    const backup = store.exportData();
    const stamp = new Date().toISOString().slice(0, 10);
    exportJSON(backup, `personacraft-backup-${stamp}`);
    showToast('Backup exportado!', 'success');
  });

  // Importação de backup (JSON) — mescla por padrão, nunca apaga em silêncio
  const importFile = container.querySelector('#lib-import-file');
  container.querySelector('#lib-import')?.addEventListener('click', () => importFile?.click());
  importFile?.addEventListener('change', async () => {
    const file = importFile.files?.[0];
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      const mode = total === 0 ? 'replace' : 'merge';
      const summary = store.importData(backup, { mode });
      const partes = [`${summary.added} ${summary.added === 1 ? 'item importado' : 'itens importados'}`];
      if (summary.skipped) partes.push(`${summary.skipped} já ${summary.skipped === 1 ? 'existia' : 'existiam'}`);
      showToast(partes.join(' · '), 'success', 5000);
      updateLibrary(container);
    } catch (e) {
      showToast('Falha ao importar: ' + e.message, 'error', 9000);
    } finally {
      importFile.value = '';
    }
  });
  container.querySelectorAll('.lib-delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const { type, id } = btn.dataset;
      if (type === 'persona') store.deletePersona(id);
      else if (type === 'interview') store.deleteInterview(id);
      else if (type === 'trend') store.deleteTrendStudy(id);
      showToast('Item removido', 'info');
      updateLibrary(container);
    });
  });
  container.querySelectorAll('.lib-card-click').forEach(card => {
    card.addEventListener('click', () => {
      const { type, id } = card.dataset;
      const s = store.get();

      if (type === 'persona') {
        const item = s.personas.find(p => p.id === id);
        if (item) {
          store.set({ currentPersona: item });
          location.hash = '/persona';
        }
      } else if (type === 'interview') {
        const item = s.interviews.find(i => i.id === id);
        if (item) {
          store.set({ currentInterview: item, currentPersona: item.persona });
          location.hash = '/interview';
        }
      } else if (type === 'trend') {
        const item = s.trends.find(t => t.id === id);
        if (item) {
          store.set({ currentTrend: item });
          location.hash = '/trends';
        }
      }
    });
  });

  container.querySelectorAll('.lib-export-md').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const { type, id } = btn.dataset;
      exportItemAsMarkdown(type, id);
    });
  });
}

function exportItemAsMarkdown(type, id) {
  const s = store.get();
  let item, title = 'export', md = '';

  if (type === 'persona') {
    item = s.personas.find(p => p.id === id);
    if (!item) return;
    title = `persona-${item.name.toLowerCase().replace(/\s+/g, '-')}`;
    const meta = [
      `**Profissão:** ${item.profession || '—'}`,
      item.age ? `**Idade:** ${ageLabel(item.age)}` : null,
      `**Localização:** ${item.location || '—'}`,
      `**Versão:** v${item.version || 1}${item.promptVersion ? ` · prompt ${item.promptVersion}` : ''}`,
    ].filter(Boolean).join('\n');
    const oceanBlock = item.ocean
      ? `### Perfil OCEAN (sintético)\n${describeOcean(item.ocean)
        .map(t => `- ${t.label}: ${t.value === null ? 'não informado' : `${t.value}% (faixa ${t.band.label})`}`)
        .join('\n')}\nOrigem: ${OCEAN_METHOD_LABELS[item.ocean_method] || 'não registrada (perfil antigo).'}`
      : '### Perfil OCEAN\nNão informado';

    const premises = Array.isArray(item.premises) ? item.premises : [];
    const risks = Array.isArray(item.heuristic_risks)
      ? item.heuristic_risks.map(r => (typeof r === 'string' ? { heuristic: r, because: '' } : r))
      : [];
    const journey = Array.isArray(item.journey) ? item.journey : [];
    const jobs = Array.isArray(item.jobs) ? item.jobs : [];
    const frame = item.study_frame || {};
    const frameEntries = [
      ['Região', frame.region],
      ['Faixa de renda', frame.income],
      ['Acessibilidade', frame.accessibility],
    ].filter(([, value]) => value);

    const premisesBlock = premises.length
      ? `### Premissas (assumidas sem evidência)\n${premises.map(p => `- ${p}`).join('\n')}`
      : '';

    const risksBlock = risks.length
      ? `### Riscos de usabilidade sugeridos\n${risks
        .map(r => `- ${r.heuristic}${r.because ? ` — ${r.because}` : ''}`)
        .join('\n')}`
      : '';

    const journeyBlock = journey.length
      ? journey
        .map((step, i) => `${i + 1}. **${step.stage}** — ${step.action}${step.touchpoint ? ` · ${step.touchpoint}` : ''}${step.emotion ? ` · ${step.emotion}` : ''}${step.intensity ? ` · intensidade ${step.intensity}/5` : ''}`)
        .join('\n')
      : 'N/A';

    const studyBlock = studyPlanMarkdown(item.study);

    const frameBlock = `### Recorte do estudo\n${frameEntries.length
      ? frameEntries.map(([label, value]) => `- ${label}: ${value}`).join('\n')
      : 'Não declarado.'}\n\n_Uma persona não representa a população._`;

    const jobsBlock = jobs.length
      ? `### Jobs (priorizados por oportunidade)\n${jobs
        .map(job => `- ${job.job}${job.opportunity !== null && job.opportunity !== undefined
          ? ` — importância ${job.importance} · satisfação ${job.satisfaction} · oportunidade ${job.opportunity}/9`
          : ''}`)
        .join('\n')}`
      : '';

    md = `# Persona: ${item.name}\n\n${meta}\n\n> "${item.quote || ''}"\n\n${oceanBlock}\n${studyBlock ? `\n${studyBlock}\n` : ''}${frameBlock}\n${premisesBlock ? `\n${premisesBlock}\n` : ''}${jobsBlock ? `\n${jobsBlock}\n` : ''}\n### Micro-Jornada\n${journeyBlock}${risksBlock ? `\n\n${risksBlock}` : ''}`;
  } else if (type === 'interview') {
    item = s.interviews.find(i => i.id === id);
    if (!item) return;
    title = `entrevista-${item.persona?.name.toLowerCase().replace(/\s+/g, '-')}`;
    const interviewStudy = studyPlanMarkdown(item.study);
    const interviewReview = claimsMarkdown(item.claims, formatDate);
    const interviewCoding = codingMarkdown(item.coding, formatDate);
    md = `# Relatório de Entrevista Sintética\n\n**Persona:** ${item.persona?.name}\n**Data:** ${formatDate(item.savedAt)}\n\n${interviewStudy ? `${interviewStudy}\n\n---\n\n` : ''}${item.reportText}${interviewReview ? `\n\n---\n\n${interviewReview}` : ''}${interviewCoding ? `\n\n---\n\n${interviewCoding}` : ''}`;
  } else if (type === 'trend') {
    item = s.trends.find(t => t.id === id);
    if (!item) return;
    title = `tendencia-${item.hypothesis.substring(0, 30).toLowerCase().replace(/\s+/g, '-')}`;
    md = `# Especulação de Tendências\n\n**Hipótese:** ${item.hypothesis}\n**Domínio:** ${item.domain}\n**Data:** ${formatDate(item.savedAt)}\n\n${item.reportText}`;
  }

  if (md) {
    exportMarkdown(md, title);
    showToast('Download iniciado!', 'success');
  }
}

function renderCard(itemRaw) {
  // Itens salvos vêm da IA: escapa antes de montar o card
  const item = escapeDeep(itemRaw);
  const cfg = {
    persona: { icon: item.emoji || '👤', avatarClass: 'persona', color: 'violet' },
    interview: { icon: '💬', avatarClass: 'interview', color: 'amber' },
    trend: { icon: '🔭', avatarClass: 'trend', color: 'teal' },
  };
  const c = cfg[item._type] || cfg.persona;
  const title = item.name || item.hypothesis || 'Sem título';
  const subtitle = item.profession || item.domain || '';
  const quote = item.quote || item.hypothesis || '';
  const typeBadge = { persona: 'Persona', interview: 'Entrevista', trend: 'Tendência' }[item._type];

  return `<div class="library-card lib-card-click" data-type="${item._type}" data-id="${item.id}">
    <div class="library-card-header">
      <div class="library-card-avatar ${c.avatarClass}">${c.icon}</div>
      <div><div class="library-card-title">${title}</div><div class="library-card-meta">${subtitle}</div></div>
    </div>
    ${quote ? `<div class="library-card-quote">"${quote}"</div>` : ''}
    <div class="library-card-footer">
      <div><span class="badge badge-${c.color}">${typeBadge}</span> <span class="library-card-date">${formatDate(item.savedAt)}</span></div>
      <div class="library-card-actions">
        <button class="lib-export-md icon-btn" data-type="${item._type}" data-id="${item.id}" title="Baixar .MD" aria-label="Baixar ${title} em Markdown"><span aria-hidden="true">📄</span></button>
        <button class="lib-delete delete-btn" data-type="${item._type}" data-id="${item.id}" title="Excluir" aria-label="Excluir ${title}"><span aria-hidden="true">🗑</span></button>
      </div>
    </div>
  </div>`;
}
