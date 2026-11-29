/* ═══════════════════════════════════════════
   PersonaCraft — State Store + LocalStorage
   ═══════════════════════════════════════════ */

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

/** Save state to LocalStorage */
function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('PersonaCraft: Failed to save state', e);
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
      saveState(persistable);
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
