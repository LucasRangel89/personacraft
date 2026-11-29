import { describe, it, expect } from 'vitest';
import {
  applyEdit,
  restoreVersion,
  snapshotPersona,
  diffSnapshots,
  normalizeHistory,
  versionEntry,
  versionLabel,
  findHistoryEntry,
  HISTORY_MAX,
} from '../src/core/persona-history.js';

const persona = {
  name: 'Marina Alves',
  quote: 'Menos abas abertas.',
  bio: 'Professora.',
  jtbd: 'Organizar aulas.',
  goals: ['Ganhar tempo'],
  pains: ['Ferramentas espalhadas'],
  motivations: ['Reconhecimento'],
  premises: ['Assume que usa celular'],
  version: 1,
  promptVersion: 'persona-2026-11',
  history: [],
  ocean: { openness: 70 },
};

describe('snapshotPersona', () => {
  it('guarda só campos editáveis, normalizados', () => {
    const snap = snapshotPersona({
      ...persona,
      name: ' Marina ',
      goals: [' a ', '', 'A', 'b'],
      ocean: { openness: 90 },
    });
    expect(snap.name).toBe('Marina');
    expect(snap.goals).toEqual(['a', 'b']);
    expect(snap).not.toHaveProperty('ocean');
    expect(snap).not.toHaveProperty('history');
  });
});

describe('applyEdit', () => {
  it('bump de versão e histórico guarda o estado anterior', () => {
    const { persona: edited, changed } = applyEdit(persona, { quote: 'Nova citação' });
    expect(changed).toBe(true);
    expect(edited.version).toBe(2);
    expect(edited.quote).toBe('Nova citação');
    expect(edited.history).toHaveLength(1);
    expect(edited.history[0].version).toBe(1);
    expect(edited.history[0].promptVersion).toBe('persona-2026-11');
    expect(edited.history[0].snapshot.quote).toBe('Menos abas abertas.');
  });

  it('sem mudança real não cria versão', () => {
    const { persona: same, changed } = applyEdit(persona, {
      name: 'Marina Alves',
      goals: ['Ganhar tempo'],
      savedAt: 'outra data',
    });
    expect(changed).toBe(false);
    expect(same).toBe(persona);
  });

  it(`limita o histórico a ${HISTORY_MAX} entradas`, () => {
    let current = persona;
    for (let i = 0; i < HISTORY_MAX + 5; i++) {
      current = applyEdit(current, { quote: `citação ${i}` }).persona;
    }
    expect(current.history).toHaveLength(HISTORY_MAX);
    expect(current.version).toBe(HISTORY_MAX + 6);
  });
});

describe('restoreVersion', () => {
  it('restaura a versão anterior e registra a atual no histórico', () => {
    const first = applyEdit(persona, { quote: 'v2', bio: 'bio v2' }).persona;
    const restored = restoreVersion(first, 1);

    expect(restored.changed).toBe(true);
    expect(restored.persona.version).toBe(3);
    expect(restored.persona.quote).toBe(persona.quote);
    expect(restored.persona.bio).toBe(persona.bio);
    expect(restored.persona.history).toHaveLength(2);
    expect(restored.persona.history[1].reason).toBe('restauração da v1');
    expect(restored.persona.history[1].snapshot.quote).toBe('v2');
  });

  it('versão inexistente não altera nada', () => {
    const result = restoreVersion(persona, 99);
    expect(result.changed).toBe(false);
    expect(result.persona).toBe(persona);
  });
});

describe('diffSnapshots', () => {
  it('lista só os campos alterados, com rótulos', () => {
    const changes = diffSnapshots(persona, { ...persona, quote: 'Outra', goals: ['Ganhar tempo', 'Férias'] });
    expect(changes.map(c => c.field)).toEqual(['quote', 'goals']);
    expect(changes[0].label).toBe('Citação');
    expect(changes[0].before).toBe('Menos abas abertas.');
    expect(changes[0].after).toBe('Outra');
    expect(changes[1].after).toContain('• Férias');
  });

  it('sem diferenças devolve lista vazia', () => {
    expect(diffSnapshots(persona, persona)).toEqual([]);
  });
});

describe('histórico importado', () => {
  it('normaliza entradas e descarta inválidas', () => {
    const history = normalizeHistory([
      null,
      { version: 0, snapshot: { name: 'x' } },
      { version: '2', savedAt: '2026-01-01', reason: '', snapshot: { name: ' Ana ', goals: ['a', 'a'] } },
      { version: 3 },
    ]);
    expect(history).toHaveLength(2);
    expect(history[0].version).toBe(2);
    expect(history[0].reason).toBe('edição');
    expect(history[0].snapshot.name).toBe('Ana');
    expect(history[0].snapshot.goals).toEqual(['a']);
  });

  it('versionEntry e versionLabel são legíveis', () => {
    const entry = versionEntry(persona, { reason: 'campo regerado', savedAt: '2026-11-29T10:00:00.000Z' });
    expect(entry.version).toBe(1);
    expect(entry.reason).toBe('campo regerado');
    expect(versionLabel(entry, () => '29/11/2026')).toBe('v1 · campo regerado · 29/11/2026');
    expect(findHistoryEntry({ ...persona, history: [entry] }, 1)?.version).toBe(1);
  });
});
