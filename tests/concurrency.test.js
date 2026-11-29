import { describe, it, expect } from 'vitest';
import { mapWithConcurrency, createLimiter } from '../src/utils/concurrency.js';

const delay = (ms, value) => new Promise(resolve => setTimeout(() => resolve(value), ms));

describe('mapWithConcurrency', () => {
  it('preserva a ordem dos resultados', async () => {
    const results = await mapWithConcurrency([30, 10, 20], 3, (ms, i) => delay(ms, `item-${i}`));
    expect(results.map(r => r.value)).toEqual(['item-0', 'item-1', 'item-2']);
  });

  it('nunca passa do limite de execuções simultâneas', async () => {
    let running = 0;
    let peak = 0;
    await mapWithConcurrency([1, 1, 1, 1, 1, 1, 1, 1], 3, async () => {
      running++;
      peak = Math.max(peak, running);
      await delay(15);
      running--;
    });
    expect(peak).toBeLessThanOrEqual(3);
    expect(peak).toBeGreaterThan(1); // de fato paralelizou
  });

  it('captura erro por item sem derrubar os outros', async () => {
    const results = await mapWithConcurrency([1, 2, 3], 2, async (n) => {
      if (n === 2) throw new Error('falhou');
      return n * 10;
    });
    expect(results[0]).toEqual({ status: 'fulfilled', value: 10 });
    expect(results[1].status).toBe('rejected');
    expect(results[1].reason.message).toBe('falhou');
    expect(results[2]).toEqual({ status: 'fulfilled', value: 30 });
  });

  it('é bem mais rápido que a execução serial', async () => {
    const started = Date.now();
    await mapWithConcurrency(Array.from({ length: 9 }, (_, i) => i), 9, () => delay(60));
    const paralelo = Date.now() - started;

    const serialStart = Date.now();
    for (let i = 0; i < 3; i++) await delay(60);
    const serial = Date.now() - serialStart;

    expect(paralelo).toBeLessThan(serial * 3);
  });

  it('lida com listas vazias e limites inválidos', async () => {
    expect(await mapWithConcurrency([], 3, async () => 1)).toEqual([]);
    const results = await mapWithConcurrency([1, 2], 0, async n => n);
    expect(results.map(r => r.value)).toEqual([1, 2]);
  });
});

describe('createLimiter', () => {
  it('nunca passa do teto global', async () => {
    const limit = createLimiter(3);
    let running = 0;
    let peak = 0;

    await Promise.all(Array.from({ length: 12 }, (_, i) => limit(async () => {
      running++;
      peak = Math.max(peak, running);
      await delay(10);
      running--;
      return i;
    })));

    expect(peak).toBeLessThanOrEqual(3);
    expect(peak).toBeGreaterThan(1);
  });

  it('devolve os resultados na ordem das chamadas e propaga erros', async () => {
    const limit = createLimiter(2);
    const results = await Promise.allSettled([
      limit(() => delay(20, 'a')),
      limit(async () => { throw new Error('falhou'); }),
      limit(() => delay(5, 'c')),
    ]);

    expect(results[0]).toEqual({ status: 'fulfilled', value: 'a' });
    expect(results[1].status).toBe('rejected');
    expect(results[1].reason.message).toBe('falhou');
    expect(results[2]).toEqual({ status: 'fulfilled', value: 'c' });
  });

  it('libera espaço do caminho mesmo com erro (não trava a fila)', async () => {
    const limit = createLimiter(1);
    await Promise.allSettled([limit(async () => { throw new Error('x'); })]);
    await expect(limit(async () => 'depois')).resolves.toBe('depois');
  });
});
