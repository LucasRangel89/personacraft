import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildBackup,
  parseBackup,
  mergeCollection,
  mergeBackup,
  BACKUP_VERSION,
  BACKUP_APP_ID,
} from '../src/core/backup.js';

const persona = { id: 'p1', name: 'Ana', savedAt: '2026-01-01T00:00:00.000Z' };
const interview = { id: 'i1', name: 'Entrevista', savedAt: '2026-01-02T00:00:00.000Z' };
const trend = { id: 't1', hypothesis: 'IA no SUS', savedAt: '2026-01-03T00:00:00.000Z' };

describe('parseBackup — normalização de dados legados', () => {
  it('converte OCEAN 0-10 de personas antigas para 0-100', () => {
    const { personas } = parseBackup({
      personas: [{ id: 'p1', name: 'Ana', ocean: { openness: 8, conscientiousness: 4, extraversion: 6, agreeableness: 5, neuroticism: 3 } }],
    });
    expect(personas[0].ocean).toEqual({ openness: 80, conscientiousness: 40, extraversion: 60, agreeableness: 50, neuroticism: 30 });
  });

  it('normaliza o painel de um estudo de tendências antigo', () => {
    const { trends } = parseBackup({
      trends: [{ id: 't1', hypothesis: 'IA', panel: [{ name: 'Bia', ocean: { openness: 9 } }] }],
    });
    expect(trends[0].panel[0].ocean.openness).toBe(90);
  });

  it('não inventa OCEAN em proto-personas', () => {
    const { personas } = parseBackup({ personas: [{ id: 'p1', name: 'Ana', type: 'protopersona' }] });
    expect(personas[0]).not.toHaveProperty('ocean');
  });
});

describe('buildBackup', () => {
  it('inclui metadados e as três coleções', () => {
    const backup = buildBackup({ personas: [persona], interviews: [interview], trends: [trend] });
    expect(backup.app).toBe(BACKUP_APP_ID);
    expect(backup.version).toBe(BACKUP_VERSION);
    expect(backup.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(backup.personas).toHaveLength(1);
    expect(backup.interviews).toHaveLength(1);
    expect(backup.trends).toHaveLength(1);
  });

  it('tolera estado vazio ou campos ausentes', () => {
    const backup = buildBackup({});
    expect(backup.personas).toEqual([]);
    expect(backup.interviews).toEqual([]);
    expect(backup.trends).toEqual([]);
  });
});

describe('parseBackup', () => {
  it('lê o formato atual (string)', () => {
    const parsed = parseBackup(JSON.stringify(buildBackup({ personas: [persona] })));
    expect(parsed.personas).toHaveLength(1);
    expect(parsed.meta.total).toBe(1);
    expect(parsed.meta.app).toBe('PersonaCraft');
  });

  it('lê o formato antigo (sem metadados)', () => {
    const parsed = parseBackup(JSON.stringify({ personas: [persona], interviews: [], trends: [trend] }));
    expect(parsed.meta.total).toBe(2);
    expect(parsed.meta.version).toBeNull();
  });

  it('aceita envelope { data: {...} }', () => {
    expect(parseBackup({ data: { personas: [persona] } }).personas).toHaveLength(1);
  });

  it('descarta itens que não são objetos', () => {
    expect(parseBackup({ personas: [persona, null, 'x', 42] }).personas).toHaveLength(1);
  });

  it('rejeita arquivos inválidos com mensagens claras', () => {
    expect(() => parseBackup('')).toThrow(/vazio/);
    expect(() => parseBackup('não eh json')).toThrow(/JSON válido/);
    expect(() => parseBackup('[1,2,3]')).toThrow(/objeto/);
    expect(() => parseBackup({ personas: [] })).toThrow(/Nenhuma persona/);
  });
});

describe('mergeCollection', () => {
  it('adiciona apenas itens novos (por id)', () => {
    const incoming = [persona, { id: 'p2', name: 'Bia' }];
    const { items, added, skipped } = mergeCollection([persona], incoming);
    expect(added).toBe(1);
    expect(skipped).toBe(1);
    expect(items.map(p => p.id)).toEqual(['p1', 'p2']);
  });

  it('detecta duplicados sem id pela assinatura (savedAt + título)', () => {
    const semId = { name: 'Ana', savedAt: '2026-01-01T00:00:00.000Z' };
    const { added, skipped } = mergeCollection([semId], [{ ...semId }]);
    expect(added).toBe(0);
    expect(skipped).toBe(1);
  });

  it('gera id e savedAt quando faltam', () => {
    const { items } = mergeCollection([], [{ name: 'Nova' }]);
    expect(items[0].id).toBeTruthy();
    expect(items[0].savedAt).toBeTruthy();
  });

  it('modo replace troca a coleção inteira', () => {
    const { items, added } = mergeCollection([persona], [{ id: 'outra', name: 'Z' }], { mode: 'replace' });
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe('outra');
    expect(added).toBe(1);
  });

  it('não muta a coleção existente', () => {
    const existing = [persona];
    mergeCollection(existing, [{ id: 'p2' }]);
    expect(existing).toHaveLength(1);
  });
});

describe('mergeBackup', () => {
  it('resume adicionados e ignorados nas três coleções', () => {
    const backup = { personas: [persona, { id: 'p2' }], interviews: [interview], trends: [trend] };
    const { updates, summary } = mergeBackup({ personas: [persona], interviews: [], trends: [] }, backup);
    expect(summary).toEqual({ added: 3, skipped: 1, mode: 'merge' });
    expect(updates.personas).toHaveLength(2);
    expect(updates.interviews).toHaveLength(1);
    expect(updates.trends).toHaveLength(1);
  });
});

describe('store.importData / exportData', () => {
  let store;
  beforeEach(async () => {
    localStorage.clear();
    store = (await import('../src/core/store.js')).store;
    store.reset();
  });

  it('importa em modo merge sem duplicar', () => {
    store.savePersona({ name: 'Ana', id: 'p1' });
    const exported = store.exportData();
    const summary = store.importData(exported);

    expect(summary.added).toBe(0);
    expect(summary.skipped).toBe(1);
    expect(store.getKey('personas')).toHaveLength(1);
    expect(localStorage.getItem('personacraft_data')).toContain('p1');
  });

  it('importa em modo replace', () => {
    store.savePersona({ name: 'Ana' });
    const backup = parseBackup({ personas: [{ id: 'z1', name: 'Zoe' }] });
    store.importData(backup, { mode: 'replace' });

    const personas = store.getKey('personas');
    expect(personas).toHaveLength(1);
    expect(personas[0].name).toBe('Zoe');
  });

  it('round-trip completo preserva conteúdo', () => {
    store.savePersona({ name: 'Ana', quote: 'x' });
    store.saveTrendStudy({ hypothesis: 'IA no SUS', reportText: '## Resumo' });
    const backup = JSON.parse(JSON.stringify(store.exportData()));

    store.reset();
    expect(store.getKey('personas')).toHaveLength(0);

    store.importData(parseBackup(backup));
    expect(store.getKey('personas')[0].quote).toBe('x');
    expect(store.getKey('trends')[0].hypothesis).toBe('IA no SUS');
  });
});
