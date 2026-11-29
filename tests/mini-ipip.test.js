import { describe, it, expect } from 'vitest';
import { MINI_IPIP_ITEMS, scoreMiniIPIP } from '../src/utils/mini-ipip.js';

const traits = ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'];

/** Respostas que dão 100 em um traço: concorda com os itens diretos e discorda dos invertidos. */
const maxAnswers = MINI_IPIP_ITEMS.map(item => (item.reverse ? 1 : 5));
/** Respostas que dão 0: o oposto. */
const minAnswers = MINI_IPIP_ITEMS.map(item => (item.reverse ? 5 : 1));

describe('MINI_IPIP_ITEMS', () => {
  it('tem 20 itens, 4 por traço e 2 invertidos por traço', () => {
    expect(MINI_IPIP_ITEMS).toHaveLength(20);
    for (const trait of traits) {
      const items = MINI_IPIP_ITEMS.filter(item => item.trait === trait);
      expect(items).toHaveLength(4);
      expect(items.filter(item => item.reverse)).toHaveLength(2);
    }
  });

  it('usa ids sequenciais de 1 a 20', () => {
    expect(MINI_IPIP_ITEMS.map(i => i.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });
});

describe('scoreMiniIPIP', () => {
  it('converte o extremo positivo em 100 e o negativo em 0', () => {
    expect(scoreMiniIPIP(maxAnswers)).toEqual(Object.fromEntries(traits.map(t => [t, 100])));
    expect(scoreMiniIPIP(minAnswers)).toEqual(Object.fromEntries(traits.map(t => [t, 0])));
  });

  it('respostas neutras (todas 3) ficam no meio da escala', () => {
    expect(scoreMiniIPIP(Array(20).fill(3))).toEqual(Object.fromEntries(traits.map(t => [t, 50])));
  });

  it('inverte os itens marcados como reverse', () => {
    // Só o item 6 (extraversão invertida) muda: 5 vira 1 → escore de extroversão cai
    const answers = maxAnswers.slice();
    answers[5] = 5;
    const scores = scoreMiniIPIP(answers);
    expect(scores.extraversion).toBe(75);
    expect(scores.openness).toBe(100);
  });

  it('mantém o resultado entre 0 e 100', () => {
    const scores = scoreMiniIPIP(Array.from({ length: 20 }, (_, i) => (i % 5) + 1));
    for (const trait of traits) {
      expect(scores[trait]).toBeGreaterThanOrEqual(0);
      expect(scores[trait]).toBeLessThanOrEqual(100);
    }
  });

  it('rejeita lotes incompletos ou fora da escala 1-5', () => {
    expect(() => scoreMiniIPIP([])).toThrow(/20 respostas/);
    expect(() => scoreMiniIPIP(Array(19).fill(3))).toThrow(/20 respostas/);
    expect(() => scoreMiniIPIP(Array(20).fill(0))).toThrow(/1 a 5/);
    expect(() => scoreMiniIPIP(Array(20).fill(6))).toThrow(/1 a 5/);
    expect(() => scoreMiniIPIP(Array(20).fill(3.5))).toThrow(/inteiro/);
  });
});
