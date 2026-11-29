import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { store } from '../src/core/store.js';
import { callAIStream, AIError } from '../src/core/ai-provider.js';

const encoder = new TextEncoder();
const frame = (text) => `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;

/** Resposta SSE falsa: cada item de `chunks` vira um pedaço lido do stream. */
function sseResponse(chunks, { status = 200 } = {}) {
  const queue = [...chunks];
  const reader = {
    read: async () => {
      if (!queue.length) return { value: undefined, done: true };
      const next = queue.shift();
      if (next instanceof Error) throw next;
      return { value: encoder.encode(next), done: false };
    },
  };
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: String(status),
    body: { getReader: () => reader },
    json: async () => ({ error: { message: 'erro' } }),
  };
}

const jsonResponse = (content) => ({
  ok: true,
  status: 200,
  statusText: 'OK',
  json: async () => ({ choices: [{ message: { content } }] }),
});

beforeEach(() => {
  store.set({ model: 'test/model', apiKeys: { ...store.getKey('apiKeys'), openrouter: 'sk-or-v1-testkey1234567890' } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('callAIStream', () => {
  it('emite tokens conforme chegam e devolve o texto completo', async () => {
    const fetchMock = vi.fn().mockResolvedValue(sseResponse([frame('Olá'), frame(', '), frame('mundo'), 'data: [DONE]\n\n']));
    vi.stubGlobal('fetch', fetchMock);

    const tokens = [];
    const text = await callAIStream('sys', [{ role: 'user', content: 'oi' }], 100, {
      onToken: (t) => tokens.push(t),
    });

    expect(text).toBe('Olá, mundo');
    expect(tokens).toEqual(['Olá', ', ', 'mundo']);
  });

  it('pede stream:true no corpo da requisição', async () => {
    const fetchMock = vi.fn().mockResolvedValue(sseResponse([frame('ok'), 'data: [DONE]\n\n']));
    vi.stubGlobal('fetch', fetchMock);

    await callAIStream('sys', [{ role: 'user', content: 'oi' }], 100);

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.stream).toBe(true);
    expect(body.messages[0]).toEqual({ role: 'system', content: 'sys' });
  });

  it('reconstitui linhas cortadas entre chunks', async () => {
    const whole = frame('resposta longa');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse([whole.slice(0, 17), whole.slice(17), 'data: [DONE]\n\n'])));

    await expect(callAIStream('sys', [{ role: 'user', content: 'oi' }], 100)).resolves.toBe('resposta longa');
  });

  it('para no [DONE] e ignora o que vier depois', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse([frame('um'), 'data: [DONE]\n\n', frame('ignorar')])));

    await expect(callAIStream('sys', [{ role: 'user', content: 'oi' }], 100)).resolves.toBe('um');
  });

  it('funciona quando a resposta não tem corpo legível (JSON completo)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, statusText: 'OK', json: async () => ({ choices: [{ message: { content: 'fallback' } }] }) }));

    const tokens = [];
    const text = await callAIStream('sys', [{ role: 'user', content: 'oi' }], 100, { onToken: (t) => tokens.push(t) });

    expect(text).toBe('fallback');
    expect(tokens).toEqual(['fallback']);
  });

  it('transforma erro HTTP em mensagem acionável (429 é retentável)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse([], { status: 429 })));

    await expect(callAIStream('sys', [{ role: 'user', content: 'oi' }], 100, { retries: 0 }))
      .rejects.toMatchObject({ name: 'AIError', status: 429, retryable: true });
  });

  it('não repete a requisição depois de já ter exibido tokens', async () => {
    const boom = new Error('conexão caiu');
    const fetchMock = vi.fn().mockResolvedValue(sseResponse([frame('parcial'), boom]));
    vi.stubGlobal('fetch', fetchMock);

    await expect(callAIStream('sys', [{ role: 'user', content: 'oi' }], 100, { retries: 2 }))
      .rejects.toBeInstanceOf(AIError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('repete quando falha antes de qualquer token', async () => {
    const boom = new Error('conexão caiu');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(sseResponse([boom]))
      .mockResolvedValueOnce(sseResponse([frame('deu certo'), 'data: [DONE]\n\n']));
    vi.stubGlobal('fetch', fetchMock);

    const text = await callAIStream('sys', [{ role: 'user', content: 'oi' }], 100, { retries: 1, retryDelayMs: 1 });

    expect(text).toBe('deu certo');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('erro enviado dentro do stream interrompe com mensagem', async () => {
    const payload = `data: ${JSON.stringify({ error: { message: 'modelo indisponível' } })}\n\n`;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse([frame('a'), payload])));

    await expect(callAIStream('sys', [{ role: 'user', content: 'oi' }], 100, { retries: 0 }))
      .rejects.toThrow(/modelo indisponível/);
  });

  it('cancelamento externo vira "Requisição cancelada."', async () => {
    const aborted = Object.assign(new Error('aborted'), { name: 'AbortError' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(aborted));

    const controller = new AbortController();
    controller.abort();

    await expect(callAIStream('sys', [{ role: 'user', content: 'oi' }], 100, { signal: controller.signal, retries: 0 }))
      .rejects.toThrow(/cancelada/);
  });

  it('stream vazio gera erro retentável em vez de resposta em branco', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse(['data: [DONE]\n\n'])));

    await expect(callAIStream('sys', [{ role: 'user', content: 'oi' }], 100, { retries: 0 }))
      .rejects.toMatchObject({ retryable: true });
  });

  it('valida chave de API antes de qualquer requisição', async () => {
    store.set({ apiKeys: { ...store.getKey('apiKeys'), openrouter: '' } });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(callAIStream('sys', [], 100)).rejects.toThrow(/chave de API/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
