import { describe, it, expect } from 'vitest';
import { ageLabel } from '../src/utils/helpers.js';

describe('ageLabel', () => {
  it('formata idade válida por extenso e abreviada', () => {
    expect(ageLabel(34)).toBe('34 anos');
    expect(ageLabel('34')).toBe('34 anos');
    expect(ageLabel(34, { short: true })).toBe('34a');
  });

  it('devolve string vazia quando a idade é ausente ou inválida', () => {
    for (const value of [null, undefined, '', 0, -3, 'abc', NaN]) {
      expect(ageLabel(value)).toBe('');
    }
  });
});
