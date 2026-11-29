import { describe, it, expect, beforeEach } from 'vitest';
import { writeCache, toOption } from '../src/core/models.js';
import {
  findModelPricing,
  estimateTokens,
  estimateCost,
  formatUsd,
  formatTokens,
  estimateLabel,
  withEstimate,
} from '../src/core/cost.js';

const paidModel = toOption({
  id: 'openai/gpt-x',
  name: 'GPT X',
  context_length: 128000,
  pricing: { prompt: '0.000002', completion: '0.000008' },
});

const freeModel = toOption({
  id: 'meta/llama-free:free',
  name: 'Llama Free',
  context_length: 8192,
  pricing: { prompt: '0', completion: '0' },
});

const noPricing = toOption({ id: 'sem-pricing', name: 'Sem preço' });

beforeEach(() => {
  localStorage.clear();
  writeCache([paidModel, freeModel, noPricing]);
});

describe('estimateTokens', () => {
  it('usa ~4 caracteres por token e arredonda para cima', () => {
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens('abcd')).toBe(1);
    expect(estimateTokens('abcde')).toBe(2);
    expect(estimateTokens('a'.repeat(4000))).toBe(1000);
  });

  it('não quebra com valores ausentes', () => {
    expect(estimateTokens(null)).toBe(0);
    expect(estimateTokens(undefined)).toBe(0);
  });
});

describe('findModelPricing', () => {
  it('lê o preço do cache e devolve null quando não há preço', () => {
    expect(findModelPricing('openai/gpt-x')).toEqual({ prompt: 0.000002, completion: 0.000008 });
    expect(findModelPricing('sem-pricing')).toBeNull();
    expect(findModelPricing('não-existe')).toBeNull();
  });
});

describe('estimateCost', () => {
  it('soma prompt (sistema + mensagens + overhead) e o máximo de saída', () => {
    const estimate = estimateCost({
      modelId: 'openai/gpt-x',
      system: 's'.repeat(400),
      messages: [{ content: 'm'.repeat(400) }],
      maxTokens: 1000,
    });

    expect(estimate.promptTokens).toBe(204); // 100 do sistema + 100 da mensagem + 4 de overhead
    expect(estimate.completionTokens).toBe(1000);
    expect(estimate.totalTokens).toBe(1204);
    expect(estimate.usd).toBeCloseTo(204 * 0.000002 + 1000 * 0.000008, 10);
    expect(estimate.free).toBe(false);
  });

  it('marca modelo gratuito como free e custo zero', () => {
    const estimate = estimateCost({ modelId: 'meta/llama-free:free', system: 'abc', maxTokens: 500 });
    expect(estimate.free).toBe(true);
    expect(estimate.usd).toBe(0);
  });

  it('devolve null quando o catálogo não informa preço', () => {
    expect(estimateCost({ modelId: 'sem-pricing', maxTokens: 100 })).toBeNull();
    expect(estimateCost({ modelId: '', maxTokens: 100 })).toBeNull();
  });
});

describe('formatação', () => {
  it('formata custo sem inventar precisão', () => {
    expect(formatUsd(0)).toBe('grátis (modelo free)');
    expect(formatUsd(0.0004)).toBe('≤ US$ 0.0004');
    expect(formatUsd(1.234)).toBe('≤ US$ 1.23');
    expect(formatUsd(-1)).toBe('');
  });

  it('formata tokens em milhares com vírgula', () => {
    expect(formatTokens(0)).toBe('0');
    expect(formatTokens(950)).toBe('950');
    expect(formatTokens(1204)).toBe('1,2k');
    expect(formatTokens(2500)).toBe('2,5k');
  });

  it('estimateLabel diz que é teto e some sem preço', () => {
    const label = estimateLabel({ modelId: 'openai/gpt-x', system: 's'.repeat(400), maxTokens: 1000 });
    expect(label).toContain('teto estimado');
    expect(label).toContain('US$');
    expect(estimateLabel({ modelId: 'sem-pricing', maxTokens: 10 })).toBe('');
  });

  it('withEstimate preserva o rótulo original quando não há preço', () => {
    expect(withEstimate('Gerando...', { modelId: 'sem-pricing' })).toBe('Gerando...');
    expect(withEstimate('Gerando...', { modelId: 'openai/gpt-x', system: 'x', maxTokens: 10 }))
      .toMatch(/^Gerando\.\.\. · teto estimado:/);
  });
});
