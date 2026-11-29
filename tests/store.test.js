import { describe, it, expect, beforeEach } from 'vitest';
import { store } from '../src/core/store.js';

beforeEach(() => {
  localStorage.clear();
  store.reset();
});

describe('store.updatePersona', () => {
  it('atualiza o item existente sem duplicar', () => {
    const saved = store.savePersona({ name: 'Ana', quote: 'antiga' });
    const updated = store.updatePersona(saved.id, { name: 'Ana', quote: 'nova' });

    expect(store.getKey('personas')).toHaveLength(1);
    expect(updated.quote).toBe('nova');
    expect(updated.id).toBe(saved.id);
    expect(updated.savedAt).toBeTruthy();
  });

  it('não altera nada quando o id não existe', () => {
    store.savePersona({ name: 'Ana' });
    expect(store.updatePersona('inexistente', { quote: 'x' })).toBeNull();
    expect(store.getKey('personas')).toHaveLength(1);
  });
});
