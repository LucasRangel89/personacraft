/* ═══════════════════════════════════════════
   PersonaCraft — Dashboard Page
   ═══════════════════════════════════════════ */

import { store } from '../core/store.js';
import { router } from '../core/router.js';
import { timeAgo } from '../utils/helpers.js';

export function renderDashboard(container) {
  const stats = store.getStats();
  const recent = store.getRecentItems(6);

  container.innerHTML = `
    <div class="page-enter">
      <div class="page-header">
        <h1 class="page-title">Bem-vindo ao PersonaCraft</h1>
        <p class="page-subtitle">Crie personas sintéticas, conduza entrevistas com IA e explore tendências emergentes com psicologia comportamental.</p>
      </div>

      <!-- Stats -->
      <div class="dashboard-grid stagger-children">
        <div class="stat-card dashboard-stat glow-hover">
          <div class="stat-icon">👤</div>
          <div class="stat-value" style="color:var(--violet-400)">${stats.totalPersonas}</div>
          <div class="stat-label">Personas criadas</div>
        </div>
        <div class="stat-card dashboard-stat glow-hover">
          <div class="stat-icon">💬</div>
          <div class="stat-value" style="color:var(--amber-400)">${stats.totalInterviews}</div>
          <div class="stat-label">Entrevistas realizadas</div>
        </div>
        <div class="stat-card dashboard-stat glow-hover">
          <div class="stat-icon">🔭</div>
          <div class="stat-value" style="color:var(--teal-400)">${stats.totalTrends}</div>
          <div class="stat-label">Estudos de tendências</div>
        </div>
      </div>

      <!-- Quick Actions -->
      <h2 style="font-family:var(--font-display);font-size:var(--text-lg);margin-bottom:var(--space-4)">Iniciar novo estudo</h2>
      <div class="quick-actions stagger-children">
        <div class="quick-action-card amber" onclick="location.hash='/persona'" id="qa-persona">
          <div class="quick-action-icon">✨</div>
          <div class="quick-action-title">Nova Persona</div>
          <div class="quick-action-desc">Gere um perfil comportamental completo com OCEAN, JTBD e jornada</div>
        </div>
        <div class="quick-action-card violet" onclick="location.hash='/interview'" id="qa-interview">
          <div class="quick-action-icon">💬</div>
          <div class="quick-action-title">Entrevista Sintética</div>
          <div class="quick-action-desc">Crie uma persona e conduza uma entrevista exploratória em tempo real</div>
        </div>
        <div class="quick-action-card teal" onclick="location.hash='/trends'" id="qa-trends">
          <div class="quick-action-icon">🔭</div>
          <div class="quick-action-title">Especulação de Tendências</div>
          <div class="quick-action-desc">Monte um painel de 5 personas e explore uma hipótese de tendência</div>
        </div>
      </div>

      <!-- Recent Activity -->
      ${recent.length > 0 ? `
        <h2 style="font-family:var(--font-display);font-size:var(--text-lg);margin-bottom:var(--space-4)">Atividade recente</h2>
        <div class="recent-list stagger-children">
          ${recent.map(item => {
            const typeConfig = {
              persona: { icon: item.emoji || '👤', color: 'violet', label: 'Persona' },
              interview: { icon: '💬', color: 'amber', label: 'Entrevista' },
              trend: { icon: '🔭', color: 'teal', label: 'Tendência' },
            };
            const tc = typeConfig[item._type] || typeConfig.persona;
            return `<div class="recent-item" onclick="location.hash='/library'">
              <div class="recent-avatar ${tc.color}">${tc.icon}</div>
              <div class="recent-info">
                <div class="recent-name">${item.name || item.hypothesis || 'Sem título'}</div>
                <div class="recent-meta">${tc.label}${item.profession ? ' · ' + item.profession : ''}</div>
              </div>
              <div class="recent-date">${timeAgo(item.savedAt)}</div>
            </div>`;
          }).join('')}
        </div>
      ` : `
        <div class="empty-state" style="padding:var(--space-10) var(--space-4)">
          <div class="empty-state-icon">🚀</div>
          <div class="empty-state-title">Nenhuma atividade ainda</div>
          <div class="empty-state-text">Crie sua primeira persona ou estudo para começar a construir seu acervo de pesquisa sintética.</div>
        </div>
      `}
    </div>
  `;
}
