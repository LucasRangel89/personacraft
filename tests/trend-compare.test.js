import { describe, it, expect } from 'vitest';
import { convergenceCounts, convergenceLabel, compareTrendStudies } from '../src/core/trend-compare.js';

describe('convergenceCounts', () => {
  it('conta alta, média e baixa sem diferenciar maiúsculas', () => {
    const text = [
      'Convergência: alta — 4 perfis apontam o mesmo padrão.',
      'Outra linha com convergência: média.',
      'Convergência: baixa',
      'Convergência: MEDIA',
    ].join('\n');
    expect(convergenceCounts(text)).toEqual({ alta: 1, media: 2, baixa: 1, total: 4 });
  });

  it('ignora menções sem rótulo e texto vazio', () => {
    expect(convergenceCounts('A convergência entre perfis foi discutida.')).toEqual({ alta: 0, media: 0, baixa: 0, total: 0 });
    expect(convergenceCounts('')).toEqual({ alta: 0, media: 0, baixa: 0, total: 0 });
    expect(convergenceCounts(null)).toEqual({ alta: 0, media: 0, baixa: 0, total: 0 });
  });

  it('não confunde "não é confiança" com um rótulo', () => {
    expect(convergenceCounts('Convergência: alta, mas não é confiança estatística.')).toEqual({ alta: 1, media: 0, baixa: 0, total: 1 });
  });
});

describe('convergenceLabel', () => {
  it('resume as contagens e diz quando não há rótulo', () => {
    expect(convergenceLabel({ alta: 2, media: 1, baixa: 0, total: 3 })).toBe('2× alta · 1× média');
    expect(convergenceLabel({ alta: 0, media: 0, baixa: 0, total: 0 })).toBe('sem rótulo no mapa');
    expect(convergenceLabel(null)).toBe('sem rótulo no mapa');
  });
});

describe('compareTrendStudies', () => {
  it('resume cada estudo sem mudar a lista original', () => {
    const trends = [
      {
        id: 't1', hypothesis: 'IA no trabalho', year: 2030, domain: 'trabalho',
        panel: [{}, {}, {}], signals: [{ id: 's1' }], reportText: 'Convergência: alta\nConvergência: média',
        panelSource: { hypothesis: 'Hipótese antiga' },
      },
      { id: 't2', name: 'Sem relatório', panel: [] },
    ];
    const rows = compareTrendStudies(trends);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      id: 't1', year: 2030, profiles: 3, signals: 1,
      label: '1× alta · 1× média', reusedFrom: 'Hipótese antiga',
    });
    expect(rows[1].label).toBe('sem rótulo no mapa');
    expect(trends[0].panel).toHaveLength(3);
  });

  it('tolera entrada inválida', () => {
    expect(compareTrendStudies(null)).toEqual([]);
    expect(compareTrendStudies([null, 'x', {}])).toHaveLength(1);
  });
});
