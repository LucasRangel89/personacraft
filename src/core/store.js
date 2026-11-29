/* ═══════════════════════════════════════════
   PersonaCraft — State Store + LocalStorage
   ═══════════════════════════════════════════ */

import { buildBackup, mergeBackup } from './backup.js';
import { applyEdit, restoreVersion } from './persona-history.js';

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
        version: Number(persona.version) > 0 ? Math.floor(Number(persona.version)) : 1,
        promptVersion: persona.promptVersion || '',
        history: Array.isArray(persona.history) ? persona.history : [],
        savedAt: new Date().toISOString(),
      };
      state.personas = [entry, ...state.personas];
      this._persist();
      this._notify();
      return entry;
    },

    /**
     * Atualiza uma persona existente (edição ou campo regerado) sem duplicar o item.
     * Se o conteúdo editável mudou, a versão anterior fica no histórico (T17).
     */
    updatePersona(id, patch) {
      const persona = state.personas.find(p => p.id === id);
      if (!persona) return null;

      const { persona: edited, changed } = applyEdit(persona, patch);
      if (!changed) return persona;

      const updated = { ...edited, id, savedAt: new Date().toISOString() };
      state.personas = state.personas.map(p => (p.id === id ? updated : p));
      this._persist();
      this._notify();
      return updated;
    },

    /** Restaura os campos editáveis de uma versão anterior (T17). */
    restorePersonaVersion(id, version) {
      const persona = state.personas.find(p => p.id === id);
      if (!persona) return null;

      const { persona: restored, changed } = restoreVersion(persona, version);
      if (!changed) return null;

      const updated = { ...restored, id, savedAt: new Date().toISOString() };
      state.personas = state.personas.map(p => (p.id === id ? updated : p));
      this._persist();
      this._notify();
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

    /** Atualiza uma entrevista salva (ex.: codificação) sem duplicar. */
    updateInterview(id, patch) {
      let updated = null;
      state.interviews = state.interviews.map((interview) => {
        if (interview.id !== id) return interview;
        updated = { ...interview, ...patch, id, savedAt: new Date().toISOString() };
        return updated;
      });
      if (updated) {
        this._persist();
        this._notify();
      }
      return updated;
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

    /** Atualiza um estudo de tendências salvo (ex.: triangulação) sem duplicar. */
    updateTrendStudy(id, patch) {
      let updated = null;
      state.trends = state.trends.map((study) => {
        if (study.id !== id) return study;
        updated = { ...study, ...patch, id, savedAt: new Date().toISOString() };
        return updated;
      });
      if (updated) {
        this._persist();
        this._notify();
      }
      return updated;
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
