/* ═══════════════════════════════════════════
   PersonaCraft — Utilitário de concorrência
   ═══════════════════════════════════════════ */

/**
 * Executa `worker` para cada item respeitando um limite de tarefas simultâneas.
 * Nunca rejeita: devolve, para cada posição, `{ status: 'fulfilled', value }`
 * ou `{ status: 'rejected', reason }` (no mesmo índice do item original).
 *
 * @template T, R
 * @param {T[]} items
 * @param {number} limit máximo de execuções simultâneas
 * @param {(item: T, index: number) => Promise<R>} worker
 * @returns {Promise<Array<{status: 'fulfilled', value: R} | {status: 'rejected', reason: any}>>}
 */
export async function mapWithConcurrency(items, limit, worker) {
  const list = Array.isArray(items) ? items : [];
  const results = new Array(list.length);
  if (!list.length) return results;

  const parallel = Math.max(1, Math.min(Math.floor(limit) || 1, list.length));
  let cursor = 0;

  const run = async () => {
    while (true) {
      const index = cursor++;
      if (index >= list.length) return;
      try {
        results[index] = { status: 'fulfilled', value: await worker(list[index], index) };
      } catch (error) {
        results[index] = { status: 'rejected', reason: error };
      }
    }
  };

  await Promise.all(Array.from({ length: parallel }, run));
  return results;
}

/**
 * Cria um limitador de concorrência global (semáforo).
 * Use para envolver chamadas caras: `const limit = createLimiter(6); await limit(() => callAI(...))`.
 *
 * @param {number} max máximo de tarefas simultâneas
 * @returns {<T>(fn: () => Promise<T>) => Promise<T>}
 */
export function createLimiter(max) {
  const size = Math.max(1, Math.floor(max) || 1);
  let active = 0;
  const queue = [];

  const next = () => {
    active--;
    const job = queue.shift();
    if (job) job();
  };

  return (fn) => new Promise((resolve, reject) => {
    const run = () => {
      active++;
      Promise.resolve()
        .then(fn)
        .then(resolve, reject)
        .finally(next);
    };
    if (active < size) run();
    else queue.push(run);
  });
}
