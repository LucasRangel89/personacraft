/* ═══════════════════════════════════════════
   PersonaCraft — State Store + LocalStorage
   ═══════════════════════════════════════════ */

import { buildBackup, mergeBackup } from './backup.js';

const STORAGE_KEY = 'personacraft_data';

/** Load persisted state from LocalStorage */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Save state to LocalStorage. Devolve false quando a gravação falha (quota). */
function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    console.warn('PersonaCraft: Failed to save state', e);
    return false;
  }
}

/** Default state */
function defaultState() {
  return {
    // Provider config
    provider: 'openrouter',
    model: '', // definido no boot a partir do catálogo de modelos
    apiKeys: {
      anthropic: '',
      openai: '',
      gemini: '',
      openrouter: ''
    },

    // Collections
    personas: [],      // saved personas
    interviews: [],    // saved interview sessions
    trends: [],        // saved trend studies

    // Current session (not persisted fully)
    currentPersona: null,
    conversationHistory: [],
    currentTrendConfig: null,
    currentTrendPanel: [],
    currentTrendTranscripts: [],
  };
}

/** Create the store */
function createStore() {
  const persisted = loadState();
  let state = { ...defaultState(), ...persisted };
  
  // Aggressive Migration: If any key exists, prioritize OpenRouter
  const legacyKeys = persisted?.apiKeys || {};
  const currentKey = persisted?.apiKey || legacyKeys.openrouter || legacyKeys.anthropic || legacyKeys.openai || legacyKeys.gemini || '';

  if (currentKey) {
    state.apiKeys = { ...state.apiKeys, openrouter: currentKey };
    state.provider = 'openrouter';
    delete state.apiKey;
  }

  const listeners = new Set();
  let persistErrorHandler = null;

  const store = {
    /** Get current state (readonly copy) */
    get() {
      return state;
    },

    /** Get a specific key */
    getKey(key) {
      return state[key];
    },

    /** Update state (shallow merge) */
    set(updates) {
      state = { ...state, ...updates };
      this._persist();
      this._notify();
    },

    /** Subscribe to changes */
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    // ── Persona operations ──

    savePersona(persona) {
      const entry = {
        ...persona,
        id: persona.id || crypto.randomUUID(),
        savedAt: new Date().toISOString(),
      };
      state.personas = [entry, ...state.personas];
      this._persist();
      this._notify();
      return entry;
    },

    /** Atualiza uma persona existente (ex.: campo regerado) sem duplicar o item. */
    updatePersona(id, patch) {
      let updated = null;
      state.personas = state.personas.map((persona) => {
        if (persona.id !== id) return persona;
        updated = { ...persona, ...patch, id, savedAt: new Date().toISOString() };
        return updated;
      });
      if (updated) {
        this._persist();
        this._notify();
      }
      return updated;
    },

    deletePersona(id) {
      state.personas = state.personas.filter(p => p.id !== id);
      this._persist();
      this._notify();
    },

    getPersona(id) {
      return state.personas.find(p => p.id === id);
    },

    // ── Interview operations ──

    saveInterview(interview) {
      const entry = {
        ...interview,
        id: interview.id || crypto.randomUUID(),
        savedAt: new Date().toISOString(),
      };
      state.interviews = [entry, ...state.interviews];
      this._persist();
      this._notify();
      return entry;
    },

    deleteInterview(id) {
      state.interviews = state.interviews.filter(i => i.id !== id);
      this._persist();
      this._notify();
    },

    // ── Trend operations ──

    saveTrendStudy(study) {
      const entry = {
        ...study,
        id: study.id || crypto.randomUUID(),
        savedAt: new Date().toISOString(),
      };
      state.trends = [entry, ...state.trends];
      this._persist();
      this._notify();
      return entry;
    },

    deleteTrendStudy(id) {
      state.trends = state.trends.filter(t => t.id !== id);
      this._persist();
      this._notify();
    },

    // ── Stats ──

    getStats() {
      return {
        totalPersonas: state.personas.length,
        totalInterviews: state.interviews.length,
        totalTrends: state.trends.length,
      };
    },

    getRecentItems(limit = 5) {
      const all = [
        ...state.personas.map(p => ({ ...p, _type: 'persona' })),
        ...state.interviews.map(i => ({ ...i, _type: 'interview' })),
        ...state.trends.map(t => ({ ...t, _type: 'trend' })),
      ];
      all.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
      return all.slice(0, limit);
    },

    // ── Internal ──

    _persist() {
      const { currentPersona, conversationHistory, currentTrendConfig, currentTrendPanel, currentTrendTranscripts, ...persistable } = state;
      const ok = saveState(persistable);
      if (!ok && persistErrorHandler) {
        try { persistErrorHandler(); } catch (e) { console.error(e); }
      }
      return ok;
    },

    /** Notifica quando o localStorage recusa a gravação (quota cheia). */
    onPersistError(fn) {
      persistErrorHandler = fn;
    },

    // ── Backup ──

    /** Objeto pronto para exportar em JSON. */
    exportData() {
      return buildBackup(state);
    },

    /**
     * Importa um backup (já validado por `parseBackup`).
     * @param {{personas?:Array, interviews?:Array, trends?:Array}} backup
     * @param {{mode?: 'merge'|'replace'}} [options]
     * @returns {{added:number, skipped:number, mode:string}}
     */
    importData(backup, { mode = 'merge' } = {}) {
      const { updates, summary } = mergeBackup(state, backup || {}, { mode });
      state = { ...state, ...updates };
      this._persist();
      this._notify();
      return summary;
    },

    _notify() {
      for (const fn of listeners) {
        try { fn(state); } catch (e) { console.error(e); }
      }
    },

    /** Reset all data */
    reset() {
      state = defaultState();
      localStorage.removeItem(STORAGE_KEY);
      this._notify();
    },
  };

  return store;
}

export const store = createStore();
export default store;
