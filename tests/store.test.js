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

describe('store.updatePersona — versões (T17)', () => {
  it('edição salva cria versão sem duplicar o item', () => {
    const saved = store.savePersona({ name: 'Ana', quote: 'antiga' });
    const updated = store.updatePersona(saved.id, { quote: 'nova' });

    expect(store.getKey('personas')).toHaveLength(1);
    expect(updated.version).toBe(2);
    expect(updated.history).toHaveLength(1);
    expect(updated.history[0].snapshot.quote).toBe('antiga');
  });

  it('salvar sem mudança não cria versão nem altera savedAt', () => {
    const saved = store.savePersona({ name: 'Ana', quote: 'igual' });
    const same = store.updatePersona(saved.id, { name: 'Ana', quote: 'igual' });

    expect(same.version).toBe(1);
    expect(same.history).toHaveLength(0);
    expect(same.savedAt).toBe(saved.savedAt);
  });

  it('restaura versão anterior mantendo a atual no histórico', () => {
    const saved = store.savePersona({ name: 'Ana', quote: 'v1' });
    const edited = store.updatePersona(saved.id, { quote: 'v2' });
    const restored = store.restorePersonaVersion(saved.id, 1);

    expect(restored.quote).toBe('v1');
    expect(restored.version).toBe(edited.version + 1);
    expect(restored.history.at(-1).snapshot.quote).toBe('v2');
    expect(store.getKey('personas')).toHaveLength(1);
    expect(store.restorePersonaVersion(saved.id, 99)).toBeNull();
  });

  it('histórico sobrevive ao export/import', () => {
    const saved = store.savePersona({ name: 'Ana', quote: 'v1' });
    store.updatePersona(saved.id, { quote: 'v2' });

    const backup = JSON.parse(JSON.stringify(store.exportData()));
    store.reset();
    store.importData(backup);

    const imported = store.getKey('personas')[0];
    expect(imported.version).toBe(2);
    expect(imported.history[0].snapshot.quote).toBe('v1');
  });
});

describe('store.updateInterview (T19)', () => {
  it('atualiza a entrevista salva sem duplicar', () => {
    const saved = store.saveInterview({ persona: { name: 'Ana' }, reportText: 'x' });
    const updated = store.updateInterview(saved.id, {
      coding: [{ turnIndex: 1, quote: 'fala', theme: 'Preço' }],
    });

    expect(store.getKey('interviews')).toHaveLength(1);
    expect(updated.id).toBe(saved.id);
    expect(updated.coding).toHaveLength(1);
    expect(updated.reportText).toBe('x');
    expect(updated.savedAt).toBeTruthy();
  });

  it('id inexistente não altera nada', () => {
    store.saveInterview({ persona: { name: 'Ana' } });
    expect(store.updateInterview('nope', { reportText: 'y' })).toBeNull();
    expect(store.getKey('interviews')).toHaveLength(1);
  });
});

describe('store.updateTrendStudy (T13)', () => {
  it('atualiza o estudo salvo sem duplicar', () => {
    const saved = store.saveTrendStudy({ hypothesis: 'IA no trabalho', reportText: 'x' });
    const updated = store.updateTrendStudy(saved.id, {
      signals: [{ title: 'Relatório setorial' }],
      checks: ['infraestrutura'],
    });

    expect(store.getKey('trends')).toHaveLength(1);
    expect(updated.id).toBe(saved.id);
    expect(updated.signals).toHaveLength(1);
    expect(updated.checks).toEqual(['infraestrutura']);
    expect(updated.reportText).toBe('x');
  });

  it('id inexistente não altera nada', () => {
    store.saveTrendStudy({ hypothesis: 'IA' });
    expect(store.updateTrendStudy('nope', { checks: ['x'] })).toBeNull();
    expect(store.getKey('trends')).toHaveLength(1);
  });
});
