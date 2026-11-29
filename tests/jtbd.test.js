import { describe, it, expect } from 'vitest';
import { opportunityScore, opportunityLabel, normalizeJobs, JOB_MAX } from '../src/utils/jtbd.js';

describe('opportunityScore', () => {
  it('soma a importância à lacuna de satisfação (fórmula Ulwick)', () => {
    expect(opportunityScore(5, 2)).toBe(8);
    expect(opportunityScore(4, 4)).toBe(4);
    expect(opportunityScore(3, 5)).toBe(3);
  });

  it('limita as notas a 1-5 antes de calcular', () => {
    expect(opportunityScore(9, 0)).toBe(9);
    expect(opportunityScore(0, 9)).toBe(1);
  });

  it('devolve null quando falta uma das notas', () => {
    expect(opportunityScore(null, 3)).toBeNull();
    expect(opportunityScore(3, undefined)).toBeNull();
    expect(opportunityScore('', 3)).toBeNull();
  });
});

describe('opportunityLabel', () => {
  it('classifica a oportunidade em faixas simples', () => {
    expect(opportunityLabel(8)).toBe('alta');
    expect(opportunityLabel(5)).toBe('média');
    expect(opportunityLabel(3)).toBe('baixa');
    expect(opportunityLabel(null)).toBe('sem nota');
  });
});

describe('normalizeJobs', () => {
  it('normaliza objetos, converte strings e ordena por oportunidade', () => {
    const jobs = normalizeJobs([
      { job: 'Fechar o mês', importance: 4, satisfaction: 4 },
      { job: 'Achar material antigo', importance: 5, satisfaction: 2 },
      'Organizar aulas',
    ]);

    expect(jobs.map(j => j.job)).toEqual(['Achar material antigo', 'Fechar o mês', 'Organizar aulas']);
    expect(jobs[0].opportunity).toBe(8);
    expect(jobs[2]).toMatchObject({ importance: null, satisfaction: null, opportunity: null });
  });

  it('deduplica por texto e limita a JOB_MAX', () => {
    expect(normalizeJobs(['Organizar aulas', 'organizar aulas', 'Organizar Aulas'])).toHaveLength(1);

    const jobs = normalizeJobs(Array.from({ length: 10 }, (_, i) => ({ job: `Job ${i}`, importance: 3, satisfaction: 2 })));
    expect(jobs).toHaveLength(JOB_MAX);
  });

  it('usa o jtbd antigo como job sem notas quando não há jobs', () => {
    expect(normalizeJobs(undefined, { fallbackJtbd: 'Quando X, quero Y' })).toEqual([
      { job: 'Quando X, quero Y', importance: null, satisfaction: null, opportunity: null },
    ]);
    expect(normalizeJobs([])).toEqual([]);
  });

  it('ignora itens inválidos', () => {
    expect(normalizeJobs([null, 3, { importance: 5 }, { job: '  ' }])).toEqual([]);
  });
});
