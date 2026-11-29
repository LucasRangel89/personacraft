/* ═══════════════════════════════════════════
   PersonaCraft — Jobs to be Done com oportunidade (T6)
   ═══════════════════════════════════════════

   Cada job tem importância e satisfação (1-5). O *opportunity score* é o
   critério de priorização (Ulwick): `importância + max(importância - satisfação, 0)`
   → 1..9 (5 + lacuna máxima de 4). É uma hipótese, não uma medida de mercado.
*/

export const JOB_MAX = 5;

const clampRating = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(1, Math.min(5, Math.round(n)));
};

/**
 * @param {number|null} importance 1-5
 * @param {number|null} satisfaction 1-5
 * @returns {number|null} 1-9, ou null quando falta alguma nota
 */
export function opportunityScore(importance, satisfaction) {
  const i = clampRating(importance);
  const s = clampRating(satisfaction);
  if (i === null || s === null) return null;
  return i + Math.max(i - s, 0);
}

/** Rótulo curto para a nota de oportunidade. */
export function opportunityLabel(score) {
  if (score === null || score === undefined) return 'sem nota';
  if (score >= 8) return 'alta';
  if (score >= 5) return 'média';
  return 'baixa';
}

/**
 * Normaliza jobs vindos da IA ou de dados antigos.
 * - aceita string (só o job) ou objeto `{ job, importance, satisfaction }`;
 * - deduplica por texto e limita a JOB_MAX;
 * - ordena por oportunidade (sem nota vai para o fim, preservando a ordem).
 */
export function normalizeJobs(value, { fallbackJtbd = '' } = {}) {
  const source = Array.isArray(value) ? value : [];
  const jobs = [];

  for (const item of source) {
    const raw = typeof item === 'string' ? { job: item } : item;
    if (!raw || typeof raw !== 'object') continue;

    const job = String(raw.job ?? raw.title ?? raw.label ?? '').trim();
    if (!job) continue;

    const importance = clampRating(raw.importance ?? raw.importancia);
    const satisfaction = clampRating(raw.satisfaction ?? raw.satisfacao);
    jobs.push({
      job,
      importance,
      satisfaction,
      opportunity: opportunityScore(importance, satisfaction),
    });
  }

  if (!jobs.length && fallbackJtbd) {
    jobs.push({ job: String(fallbackJtbd).trim(), importance: null, satisfaction: null, opportunity: null });
  }

  const seen = new Set();
  const unique = jobs.filter((item) => {
    const key = item.job.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (unique.some(item => item.opportunity !== null)) {
    unique.sort((a, b) => (b.opportunity ?? -1) - (a.opportunity ?? -1));
  }

  return unique.slice(0, JOB_MAX);
}
