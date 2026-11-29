import { describe, it, expect } from 'vitest';
import { oceanBand, describeOcean, oceanSummary, OCEAN_TRAITS } from '../src/utils/personality.js';

const ocean = { openness: 72, conscientiousness: 68, extraversion: 41, agreeableness: 80, neuroticism: 55 };

describe('oceanBand', () => {
  it('usa os mesmos cortes do prompt da entrevista (≤40 / ≥70)', () => {
    expect(oceanBand(0).key).toBe('baixa');
    expect(oceanBand(40).key).toBe('baixa');
    expect(oceanBand(41).key).toBe('media');
    expect(oceanBand(69).key).toBe('media');
    expect(oceanBand(70).key).toBe('alta');
    expect(oceanBand(100).key).toBe('alta');
  });

  it('trata valor ausente ou inválido como "não informada"', () => {
    expect(oceanBand(undefined).label).toBe('não informada');
    expect(oceanBand('abc').label).toBe('não informada');
  });
});

describe('describeOcean', () => {
  it('devolve os cinco traços na ordem canônica', () => {
    const traits = describeOcean(ocean);
    expect(traits.map(t => t.key)).toEqual([...OCEAN_TRAITS]);
    expect(traits[0]).toMatchObject({ label: 'Abertura', value: 72, band: { key: 'alta' } });
    expect(traits[2]).toMatchObject({ label: 'Extroversão', value: 41, band: { key: 'media' } });
  });

  it('limita valores fora de 0-100', () => {
    const traits = describeOcean({ openness: 140, conscientiousness: -20 });
    expect(traits[0].value).toBe(100);
    expect(traits[1].value).toBe(0);
  });

  it('tolera objeto vazio ou ausente', () => {
    for (const input of [undefined, null, {}, { openness: 'x' }]) {
      const traits = describeOcean(input);
      expect(traits).toHaveLength(5);
      expect(traits[0].value).toBeNull();
      expect(traits[0].band.key).toBe('indefinida');
    }
  });

  it('resume em texto para leitores de tela', () => {
    expect(oceanSummary(ocean)).toBe(
      'Abertura: alta (72) · Conscienciosidade: média (68) · Extroversão: média (41) · Amabilidade: alta (80) · Neuroticismo: média (55)',
    );
  });
});
