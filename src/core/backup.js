/* ═══════════════════════════════════════════
   PersonaCraft — Backup da biblioteca
   ═══════════════════════════════════════════

   Formato do arquivo exportado:

   {
     "app": "PersonaCraft",
     "version": 1,
     "exportedAt": "2026-11-29T…",
     "personas": [...],
     "interviews": [...],
     "trends": [...]
   }

   O import aceita esse formato e também o antigo
   ({ personas, interviews, trends, exportedAt }) e um envelope `data`.
*/

import { normalizeOcean } from './schemas.js';

export const BACKUP_APP_ID = 'PersonaCraft';
export const BACKUP_VERSION = 1;

const COLLECTIONS = ['personas', 'interviews', 'trends'];

/** Monta o objeto de exportação a partir do estado atual. */
export function buildBackup(state = {}) {
  const backup = {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
  };
  for (const key of COLLECTIONS) {
    backup[key] = Array.isArray(state[key]) ? state[key] : [];
  }
  return backup;
}

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/**
 * Backups antigos podem ter OCEAN em 0-10. Normaliza na entrada para que o
 * mesmo dado valha o mesmo em qualquer tela (fonte única em `schemas.js`).
 */
function normalizeEntry(key, item) {
  if (key === 'personas' && isObject(item.ocean)) {
    return { ...item, ocean: normalizeOcean(item.ocean) };
  }
  if (key === 'trends' && Array.isArray(item.panel)) {
    return {
      ...item,
      panel: item.panel.map(member => (
        isObject(member) && isObject(member.ocean)
          ? { ...member, ocean: normalizeOcean(member.ocean) }
          : member
      )),
    };
  }
  return item;
}

/**
 * Lê e valida um backup (string JSON ou objeto).
 * Lança erro com mensagem amigável quando o arquivo não serve.
 */
export function parseBackup(input) {
  let raw = input;

  if (typeof input === 'string') {
    const text = input.trim();
    if (!text) throw new Error('Arquivo vazio.');
    try {
      raw = JSON.parse(text);
    } catch {
      throw new Error('O arquivo não é um JSON válido.');
    }
  }

  if (!isObject(raw)) throw new Error('Formato inesperado: esperava um objeto JSON.');

  const source = isObject(raw.data) ? raw.data : raw;
  const result = {};
  let total = 0;

  for (const key of COLLECTIONS) {
    const list = Array.isArray(source[key]) ? source[key] : [];
    result[key] = list.filter(isObject).map(item => normalizeEntry(key, item));
    total += result[key].length;
  }

  if (total === 0) {
    throw new Error('Nenhuma persona, entrevista ou estudo encontrado no arquivo.');
  }

  result.meta = {
    app: typeof source.app === 'string' ? source.app : null,
    version: Number(source.version) || null,
    exportedAt: typeof source.exportedAt === 'string' ? source.exportedAt : null,
    counts: Object.fromEntries(COLLECTIONS.map(key => [key, result[key].length])),
    total,
  };

  return result;
}

const fingerprint = (item) => {
  const title = item.name || item.hypothesis || item.reportText?.slice(0, 40) || '';
  return `${item.savedAt || ''}|${title}`;
};

/**
 * Combina duas coleções.
 * - `merge`: mantém o que já existe e adiciona só o que é novo (por id, ou por
 *   assinatura quando o item não tem id), gerando id/`savedAt` quando faltam.
 * - `replace`: usa a coleção importada como verdade.
 */
export function mergeCollection(existing, incoming, { mode = 'merge' } = {}) {
  const current = Array.isArray(existing) ? existing.filter(isObject) : [];
  const imported = Array.isArray(incoming) ? incoming.filter(isObject) : [];

  if (mode === 'replace') {
    const replaced = imported.map(hydrate);
    return { items: replaced, added: replaced.length, skipped: 0 };
  }

  const ids = new Set(current.map(item => item.id).filter(Boolean));
  const signatures = new Set(current.map(fingerprint));
  const items = [...current];
  let added = 0;
  let skipped = 0;

  for (const item of imported) {
    const duplicated = (item.id && ids.has(item.id)) || (!item.id && signatures.has(fingerprint(item)));
    if (duplicated) {
      skipped++;
      continue;
    }
    const hydrated = hydrate(item);
    if (hydrated.id) ids.add(hydrated.id);
    signatures.add(fingerprint(hydrated));
    items.push(hydrated);
    added++;
  }

  return { items, added, skipped };
}

function hydrate(item) {
  return {
    ...item,
    id: item.id || (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `imp-${Math.random().toString(36).slice(2)}`),
    savedAt: item.savedAt || new Date().toISOString(),
  };
}

/** Aplica o backup em todas as coleções (usado pelo store). */
export function mergeBackup(state, backup, { mode = 'merge' } = {}) {
  const updates = {};
  const summary = { added: 0, skipped: 0, mode };

  for (const key of COLLECTIONS) {
    const { items, added, skipped } = mergeCollection(state[key], backup[key], { mode });
    updates[key] = items;
    summary.added += added;
    summary.skipped += skipped;
  }

  return { updates, summary };
}
