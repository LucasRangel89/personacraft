/* ═══════════════════════════════════════════
   PersonaCraft — Edição e histórico de versões (T17)
   Cada salvamento de conteúdo editável vira uma versão; a anterior fica no
   histórico com um retrato dos campos, para comparar e restaurar.
   O histórico é local, como o resto do acervo.
   ═══════════════════════════════════════════ */

export const HISTORY_MAX = 20;

/** Campos que o pesquisador pode editar (e que entram no histórico). */
export const EDITABLE_FIELDS = ['name', 'quote', 'bio', 'jtbd', 'goals', 'pains', 'motivations', 'premises'];

export const FIELD_LABELS = {
  name: 'Nome',
  quote: 'Citação',
  bio: 'Bio',
  jtbd: 'Job principal',
  goals: 'Objetivos',
  pains: 'Dores',
  motivations: 'Motivações',
  premises: 'Premissas',
};

const LIST_FIELDS = new Set(['goals', 'pains', 'motivations', 'premises']);

const str = (value) => (typeof value === 'string' ? value.trim() : '');
const asInt = (value, fallback = 1) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

/** Lista de strings, sem vazios e sem duplicatas (comparação sem caixa/acento). */
function asList(value) {
  const raw = Array.isArray(value) ? value : [];
  const seen = new Set();
  const list = [];
  for (const item of raw) {
    const text = str(String(item ?? ''));
    if (!text) continue;
    const key = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(text);
  }
  return list;
}

/** Retrato somente dos campos editáveis (evita guardar OCEAN/jornada duplicados). */
export function snapshotPersona(personaRaw) {
  const persona = (personaRaw && typeof personaRaw === 'object') ? personaRaw : {};
  const snapshot = {};
  for (const field of EDITABLE_FIELDS) {
    snapshot[field] = LIST_FIELDS.has(field) ? asList(persona[field]) : str(persona[field]);
  }
  return snapshot;
}

export function sameSnapshot(a, b) {
  return JSON.stringify(snapshotPersona(a)) === JSON.stringify(snapshotPersona(b));
}

/** Normaliza uma entrada de histórico vinda de backup/importação. */
export function normalizeHistoryEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const version = Number(entry.version);
  if (!Number.isFinite(version) || version < 1) return null;
  return {
    version: Math.floor(version),
    promptVersion: str(entry.promptVersion),
    savedAt: str(entry.savedAt),
    reason: str(entry.reason) || 'edição',
    snapshot: snapshotPersona(entry.snapshot),
  };
}

/** Histórico normalizado, sem entradas inválidas, mantendo as mais recentes. */
export function normalizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeHistoryEntry).filter(Boolean).slice(-HISTORY_MAX);
}

function appendHistory(history, entry) {
  return [...normalizeHistory(history), entry].slice(-HISTORY_MAX);
}

/** Entrada que registra o estado *anterior* à edição. */
export function versionEntry(personaRaw, { reason = 'edição manual', savedAt = new Date().toISOString() } = {}) {
  const persona = (personaRaw && typeof personaRaw === 'object') ? personaRaw : {};
  return {
    version: asInt(persona.version, 1),
    promptVersion: str(persona.promptVersion),
    savedAt: str(savedAt),
    reason: str(reason) || 'edição',
    snapshot: snapshotPersona(persona),
  };
}

/**
 * Aplica uma edição. Se nada nos campos editáveis mudou, devolve a persona
 * original com `changed: false` (sem bump de versão nem histórico).
 * @returns {{ persona: object, changed: boolean }}
 */
export function applyEdit(personaRaw, patch = {}, { reason = 'edição manual' } = {}) {
  const persona = (personaRaw && typeof personaRaw === 'object') ? personaRaw : {};
  const next = { ...persona, ...(patch && typeof patch === 'object' ? patch : {}) };

  if (sameSnapshot(persona, next)) return { persona, changed: false };

  return {
    persona: {
      ...next,
      version: asInt(persona.version, 1) + 1,
      history: appendHistory(persona.history, versionEntry(persona, { reason })),
    },
    changed: true,
  };
}

/** Versão anterior do histórico, pela numeração exibida ao usuário. */
export function findHistoryEntry(personaRaw, version) {
  const persona = (personaRaw && typeof personaRaw === 'object') ? personaRaw : {};
  return normalizeHistory(persona.history).find(entry => entry.version === Number(version)) || null;
}

/** Restaura os campos editáveis de uma versão anterior, registrando a atual. */
export function restoreVersion(personaRaw, version) {
  const entry = findHistoryEntry(personaRaw, version);
  if (!entry) return { persona: personaRaw, changed: false };
  return applyEdit(personaRaw, entry.snapshot, { reason: `restauração da v${entry.version}` });
}

function displayValue(field, value) {
  if (LIST_FIELDS.has(field)) {
    const list = asList(value);
    return list.length ? list.map(item => `• ${item}`).join('\n') : '—';
  }
  return str(value) || '—';
}

/**
 * Diferenças entre dois retratos, só nos campos que mudaram.
 * @returns {Array<{ field: string, label: string, before: string, after: string }>}
 */
export function diffSnapshots(beforeRaw, afterRaw) {
  const before = snapshotPersona(beforeRaw);
  const after = snapshotPersona(afterRaw);
  return EDITABLE_FIELDS
    .filter(field => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map(field => ({
      field,
      label: FIELD_LABELS[field],
      before: displayValue(field, before[field]),
      after: displayValue(field, after[field]),
    }));
}

/** Rótulo curto para listas de versões: "v3 · edição manual · 29/11/2026". */
export function versionLabel(entry, formatDate = (iso) => iso) {
  const date = entry.savedAt ? formatDate(entry.savedAt) : 'sem data';
  return `v${entry.version} · ${entry.reason} · ${date}`;
}
