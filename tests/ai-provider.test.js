import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { store } from '../src/core/store.js';
import { callAI, callAIJSON, parseJSON, AIError } from '../src/core/ai-provider.js';
import { validatePersona } from '../src/core/schemas.js';

const okResponse = (content) => ({
  ok: true,
  status: 200,
  statusText: 'OK',
  json: async () => ({ choices: [{ message: { content } }] }),
});

const errorResponse = (status, message = 'erro') => ({
  ok: false,
  status,
  statusText: String(status),
  json: async () => ({ error: { message } }),
});

beforeEach(() => {
  store.set({ model: 'test/model', apiKeys: { ...store.getKey('apiKeys'), openrouter: 'sk-or-v1-testkey1234567890' } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('parseJSON', () => {
  it('lê JSON puro', () => {
    expect(parseJSON('{"a":1}')).toEqual({ a: 1 });
  });

  it('lê JSON dentro de bloco markdown', () => {
    expect(parseJSON('Claro!\n```json\n{"a":1}\n```\nEspero ter ajudado.')).toEqual({ a: 1 });
  });

  it('extrai o objeto quando há texto ao redor', () => {
    expect(parseJSON('segue o resultado: {"a":{"b":[1,2]}} — abraço')).toEqual({ a: { b: [1, 2] } });
  });

  it('ignora chaves dentro de strings', () => {
    expect(parseJSON('{"texto":"ele disse {oi} e saiu"}')).toEqual({ texto: 'ele disse {oi} e saiu' });
  });

  it('corrige vírgula sobrando e aspas “inteligentes”', () => {
    expect(parseJSON('{"a":1,"b":[1,2,],}')).toEqual({ a: 1, b: [1, 2] });
    expect(parseJSON('{“a”:1}')).toEqual({ a: 1 });
  });

  it('lê arrays', () => {
    expect(parseJSON('[{"a":1},{"b":2}]')).toHaveLength(2);
  });

  it('falha com mensagem clara quando não há JSON', () => {
    expect(() => parseJSON('Desculpe, não posso ajudar com isso.')).toThrow(AIError);
    expect(() => parseJSON('')).toThrow(/vazia/);
  });
});

describe('callAI · timeout e retries', () => {
  it('retorna o conteúdo em caso de sucesso', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okResponse('olá')));
    await expect(callAI('sys', [{ role: 'user', content: 'oi' }], 100)).resolves.toBe('olá');
  });

  it('não repete erro de chave inválida (401)', async () => {
    const fetchMock = vi.fn(async () => errorResponse(401, 'invalid key'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(callAI('sys', [], 100, { retryDelayMs: 0 })).rejects.toThrow(/chave de API inválida/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('repete 429 e retorna quando a segunda tentativa funciona', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(errorResponse(429, 'rate limit'))
      .mockResolvedValueOnce(okResponse('ok depois do retry'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(callAI('sys', [], 100, { retries: 1, retryDelayMs: 0 })).resolves.toBe('ok depois do retry');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('repete erro de rede e desiste após o limite', async () => {
    const fetchMock = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    vi.stubGlobal('fetch', fetchMock);

    await expect(callAI('sys', [], 100, { retries: 2, retryDelayMs: 0 })).rejects.toThrow(/Erro de conexão/);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('aborta por timeout e informa o usuário', async () => {
    vi.stubGlobal('fetch', vi.fn((url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        reject(err);
      });
    })));

    await expect(callAI('sys', [], 100, { timeoutMs: 20, retries: 0 })).rejects.toThrow(/Tempo esgotado/);
  });

  it('trata resposta vazia do modelo como falha retentável', async () => {
    const fetchMock = vi.fn(async () => okResponse('   '));
    vi.stubGlobal('fetch', fetchMock);

    await expect(callAI('sys', [], 100, { retries: 1, retryDelayMs: 0 })).rejects.toThrow(/resposta vazia/i);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('cancelamento externo não é repetido', async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn((url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        reject(err);
      });
    }));
    vi.stubGlobal('fetch', fetchMock);

    const promise = callAI('sys', [], 100, { signal: controller.signal, retries: 2, retryDelayMs: 0 });
    controller.abort();

    await expect(promise).rejects.toThrow(/cancelada/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('callAIJSON', () => {
  it('valida e normaliza a resposta', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okResponse('{"name":"Ana","ocean":{"openness":8}}')));
    const persona = await callAIJSON('sys', [{ role: 'user', content: 'x' }], 100, { validate: validatePersona });
    expect(persona.name).toBe('Ana');
    expect(persona.ocean.openness).toBe(80);
  });

  it('pede correção ao modelo quando o JSON é inválido', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(okResponse('Desculpe, não consigo gerar isso.'))
      .mockResolvedValueOnce(okResponse('{"name":"Bia"}'));
    vi.stubGlobal('fetch', fetchMock);

    const persona = await callAIJSON('sys', [{ role: 'user', content: 'crie' }], 100, {
      validate: validatePersona,
      schemaHint: '{"name":"string"}',
      retryDelayMs: 0,
    });

    expect(persona.name).toBe('Bia');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const secondBody = JSON.parse(fetchMock.mock.calls[1][1].body);
    const corrective = secondBody.messages.at(-1);
    expect(corrective.role).toBe('user');
    expect(corrective.content).toMatch(/Responda NOVAMENTE apenas com um JSON válido/);
    // o contexto original é preservado
    expect(secondBody.messages[1]).toEqual({ role: 'user', content: 'crie' });
    // e a resposta ruim é devolvida como assistant
    expect(secondBody.messages[2].role).toBe('assistant');
  });

  it('desiste depois da tentativa de correção', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okResponse('ainda não é JSON')));
    await expect(
      callAIJSON('sys', [], 100, { validate: validatePersona, retryDelayMs: 0 })
    ).rejects.toThrow(AIError);
  });
});
