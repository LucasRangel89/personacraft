/* ═══════════════════════════════════════════
   PersonaCraft — Parser de Server-Sent Events
   ═══════════════════════════════════════════

   A OpenRouter entrega o streaming como `text/event-stream`, com linhas
   `data: {...}` separadas por uma linha em branco. O transporte não respeita
   fronteiras de linha: um chunk pode cortar uma linha JSON no meio.

   Por isso o parser é incremental: recebe pedaços e devolve apenas as linhas
   `data:` completas, guardando o resto no buffer até chegar o final.

   Referência do formato: https://html.spec.whatwg.org/multipage/server-sent-events.html
*/

export const SSE_DONE = '[DONE]';

function parseLine(line) {
  if (!line || line.startsWith(':')) return null;       // comentário/keepalive
  if (!line.startsWith('data:')) return null;           // event:/id:/retry: ignorados
  return line.slice(5).replace(/^ /, '');
}

/**
 * Cria um parser incremental de SSE.
 * @returns {{ push: (chunk: string) => string[], end: () => string[] }}
 *   Cada método devolve os payloads `data:` completos encontrados.
 */
export function createSSEParser() {
  let buffer = '';
  let ended = false;

  const drain = (final) => {
    const events = [];
    let index;
    while ((index = buffer.indexOf('\n')) !== -1) {
      let line = buffer.slice(0, index);
      buffer = buffer.slice(index + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      const event = parseLine(line);
      if (event !== null) events.push(event);
    }
    if (final && buffer) {
      // Última linha sem \n no fim do stream
      const line = buffer.replace(/\r$/, '');
      buffer = '';
      const event = parseLine(line);
      if (event !== null) events.push(event);
    }
    return events;
  };

  return {
    push(chunk) {
      if (ended) return [];
      buffer += String(chunk ?? '');
      return drain(false);
    },
    end() {
      if (ended) return [];
      ended = true;
      return drain(true);
    },
  };
}

/**
 * Interpreta um payload `data:` da OpenRouter.
 * @param {string} raw
 * @returns {{ text: string, done: boolean, error?: string }}
 */
export function extractDelta(raw) {
  const payload = String(raw ?? '').trim();
  if (!payload) return { text: '', done: false };
  if (payload === SSE_DONE) return { text: '', done: true };

  let data;
  try {
    data = JSON.parse(payload);
  } catch {
    return { text: '', done: false }; // linha truncada/ruído: ignora
  }

  if (data?.error) {
    const message = typeof data.error === 'string'
      ? data.error
      : data.error?.message || 'erro durante o streaming';
    return { text: '', done: false, error: message };
  }

  const choice = data?.choices?.[0];
  const text = choice?.delta?.content ?? choice?.message?.content ?? '';
  return { text: typeof text === 'string' ? text : '', done: false };
}
