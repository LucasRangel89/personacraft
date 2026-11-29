import { describe, it, expect } from 'vitest';
import { createSSEParser, extractDelta, SSE_DONE } from '../src/utils/sse.js';

const frames = (...payloads) => payloads.map(p => `data: ${p}\n\n`).join('');

describe('createSSEParser', () => {
  it('devolve o payload de cada linha data:', () => {
    const parser = createSSEParser();
    expect(parser.push(frames('{"a":1}', '{"b":2}'))).toEqual(['{"a":1}', '{"b":2}']);
  });

  it('junta pedaços que cortam uma linha no meio', () => {
    const parser = createSSEParser();
    expect(parser.push('data: {"choices":[{"del')).toEqual([]);
    expect(parser.push('ta":{"content":"oi"}}]}\n\n')).toEqual(['{"choices":[{"delta":{"content":"oi"}}]}']);
  });

  it('processa vários eventos num único chunk e guarda a sobra', () => {
    const parser = createSSEParser();
    expect(parser.push('data: um\n\ndata: dois\n\ndata: tr')).toEqual(['um', 'dois']);
    expect(parser.push('es\n\n')).toEqual(['tres']);
  });

  it('aceita CRLF (alguns proxies normalizam assim)', () => {
    const parser = createSSEParser();
    expect(parser.push('data: {"x":1}\r\n\r\n')).toEqual(['{"x":1}']);
  });

  it('ignora comentários/keepalive e campos que não são data:', () => {
    const parser = createSSEParser();
    const chunk = ': keepalive\nevent: ping\nid: 7\nretry: 500\ndata: valor\n\n';
    expect(parser.push(chunk)).toEqual(['valor']);
  });

  it('remove apenas o primeiro espaço após "data:"', () => {
    const parser = createSSEParser();
    expect(parser.push('data:  dois espaços\n\n')).toEqual([' dois espaços']);
  });

  it('flush final entrega a última linha sem quebra de linha', () => {
    const parser = createSSEParser();
    const parser2 = parser;
    expect(parser2.push('data: último')).toEqual([]);
    expect(parser2.end()).toEqual(['último']);
    expect(parser2.push('data: depois do fim\n\n')).toEqual([]);
  });

  it('tolera chunk vazio ou nulo', () => {
    const parser = createSSEParser();
    expect(parser.push('')).toEqual([]);
    expect(parser.push(null)).toEqual([]);
  });
});

describe('extractDelta', () => {
  const payload = (obj) => JSON.stringify(obj);

  it('extrai o texto de choices[0].delta.content', () => {
    expect(extractDelta(payload({ choices: [{ delta: { content: 'Olá' } }] })))
      .toEqual({ text: 'Olá', done: false });
  });

  it('reconhece o terminador [DONE]', () => {
    expect(extractDelta(SSE_DONE)).toEqual({ text: '', done: true });
  });

  it('aceita formato não-streaming (message.content)', () => {
    expect(extractDelta(payload({ choices: [{ message: { content: 'oi' } }] })).text).toBe('oi');
  });

  it('ignora payload inválido sem lançar erro', () => {
    expect(extractDelta('{quebrado')).toEqual({ text: '', done: false });
    expect(extractDelta('')).toEqual({ text: '', done: false });
  });

  it('propaga erro enviado no stream', () => {
    expect(extractDelta(payload({ error: { message: 'rate limited' } })))
      .toEqual({ text: '', done: false, error: 'rate limited' });
    expect(extractDelta(payload({ error: 'genérico' })).error).toBe('genérico');
  });
});
