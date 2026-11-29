import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  mapApiModels,
  toOption,
  fetchModels,
  readCache,
  writeCache,
  isCacheFresh,
  FALLBACK_MODELS,
} from '../src/core/models.js';

const payload = {
  data: [
    { id: 'openai/gpt-x', name: 'GPT X', context_length: 128000, pricing: { prompt: '0.000002', completion: '0.000008' } },
    { id: 'meta/llama-free:free', name: 'Llama Free (free)', context_length: 8192, pricing: { prompt: '0', completion: '0' } },
    { id: 'google/gemini-2.0-flash-001', name: 'Gemini 2.0 Flash', context_length: 1048576, pricing: { prompt: '0.0000001', completion: '0.0000004' } },
    { id: 'free/zero:free', name: 'Zero Cost', context_length: 32000, pricing: { prompt: '0.0', completion: '0.00' } },
    { id: 'sem-pricing', name: 'Sem pricing' },
    { id: '', name: 'inválido' },
    { id: 'openai/gpt-x', name: 'Duplicado', pricing: { prompt: '1', completion: '1' } },
  ],
};

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('toOption', () => {
  it('detecta modelos gratuitos e formata label', () => {
    const free = toOption(payload.data[1]);
    expect(free.free).toBe(true);
    expect(free.value).toBe('meta/llama-free:free');
    expect(free.label).toBe('Llama Free · 8k ctx · FREE'); // "(free)" removido do nome

    const paid = toOption(payload.data[0]);
    expect(paid.free).toBe(false);
    expect(paid.label).toBe('GPT X · 128k ctx');
  });

  it('não inventa preço quando o catálogo omite ou devolve null', () => {
    expect(toOption({ id: 'x/y', name: 'Y' }).pricing).toBeNull();
    expect(toOption({ id: 'x/y', name: 'Y', pricing: { prompt: null, completion: null } }).pricing).toBeNull();
    expect(toOption({ id: 'x/y', name: 'Y', pricing: { prompt: 0, completion: 0 } }).pricing).toEqual({ prompt: 0, completion: 0 });
  });

  it('trata ausência de contexto sem quebrar', () => {
    const option = toOption({ id: 'x/y', name: 'Y' });
    expect(option.label).toBe('Y');
    expect(option.contextLength).toBe(0);
  });
});

describe('mapApiModels', () => {
  it('ordena gratuitos primeiro, remove inválidos e duplicados', () => {
    const models = mapApiModels(payload);
    const ids = models.map(m => m.value);

    expect(ids).not.toContain('');
    expect(ids.filter(id => id === 'openai/gpt-x')).toHaveLength(1);
    expect(models[0].free).toBe(true);
    expect(models[1].free).toBe(true);
    expect(models.at(-1).free).toBe(false);
  });

  it('aceita array puro e payload vazio', () => {
    expect(mapApiModels(payload.data)).toHaveLength(5);
    expect(mapApiModels({})).toEqual([]);
    expect(mapApiModels(null)).toEqual([]);
  });
});

describe('cache', () => {
  it('grava e lê do localStorage', () => {
    writeCache([{ value: 'a/b', label: 'A', free: true }]);
    const cache = readCache();
    expect(cache.models[0].value).toBe('a/b');
    expect(isCacheFresh(cache)).toBe(true);
  });

  it('considera cache vencido após 24h', () => {
    writeCache([{ value: 'a/b', label: 'A', free: true }]);
    const cache = readCache();
    cache.fetchedAt = Date.now() - 25 * 60 * 60 * 1000;
    expect(isCacheFresh(cache)).toBe(false);
  });

  it('ignora cache corrompido', () => {
    localStorage.setItem('personacraft_models_v1', '{quebrado');
    expect(readCache()).toBeNull();
  });
});

describe('fetchModels', () => {
  it('usa cache fresco sem chamar a rede', async () => {
    writeCache([{ value: 'cache/model', label: 'Cache', free: true }]);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchModels();
    expect(result.source).toBe('cache');
    expect(result.models[0].value).toBe('cache/model');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('busca na rede quando não há cache e grava o resultado', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => payload }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchModels();
    expect(result.source).toBe('network');
    expect(result.models.length).toBe(5);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readCache().models.length).toBe(5);
  });

  it('force ignora o cache', async () => {
    writeCache([{ value: 'cache/model', label: 'Cache', free: true }]);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => payload })));

    const result = await fetchModels({ force: true });
    expect(result.source).toBe('network');
  });

  it('cai para cache vencido quando a rede falha', async () => {
    writeCache([{ value: 'cache/model', label: 'Cache', free: true }]);
    const cache = readCache();
    cache.fetchedAt = Date.now() - 48 * 60 * 60 * 1000;
    localStorage.setItem('personacraft_models_v1', JSON.stringify(cache));

    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));

    const result = await fetchModels();
    expect(result.source).toBe('cache-stale');
    expect(result.models[0].value).toBe('cache/model');
    expect(result.error).toBeInstanceOf(Error);
  });

  it('usa fallback quando não há cache nem rede', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500 })));

    const result = await fetchModels();
    expect(result.source).toBe('fallback');
    expect(result.models).toEqual(FALLBACK_MODELS);
  });
});
