/* ═══════════════════════════════════════════
   PersonaCraft — Sanitização de HTML
   ═══════════════════════════════════════════

   Todo o conteúdo que vem da IA (ou de um JSON importado) é tratado como
   NÃO confiável: antes de entrar em `innerHTML` ele é escapado ou passa pelo
   sanitizador. Sem isso, uma resposta do modelo contendo <img onerror=...>
   executaria script na página e poderia ler a chave de API do localStorage.
*/

const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapa texto para interpolação segura em HTML. */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/** Escapa recursivamente strings de um objeto/array (para templates grandes).
 *  Números, booleanos e null passam intactos. Use só na renderização —
 *  nunca antes de salvar/exportar dados. */
export function escapeDeep(value) {
  if (typeof value === 'string') return escapeHtml(value);
  if (Array.isArray(value)) return value.map(escapeDeep);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) out[key] = escapeDeep(val);
    return out;
  }
  return value;
}

const SAFE_SCHEMES = /^(?:https?:|mailto:|tel:)/i;

/** Aceita apenas URLs http(s)/mailto/tel ou relativas. Bloqueia javascript:,
 *  data:, vbscript:, blob: e afins. */
export function sanitizeUrl(value) {
  const url = String(value ?? '').trim();
  if (!url) return '';
  // Remove caracteres de controle usados para burlar a checagem (ex.: "java\tscript:")
  const compact = url.replace(/[\u0000-\u001F\u007F\s]/g, '');
  if (/^[a-z][a-z0-9+.-]*:/i.test(compact)) {
    return SAFE_SCHEMES.test(compact) ? url : '';
  }
  return url;
}

const DROP_TAGS = new Set([
  'SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'TEXTAREA', 'SELECT',
  'BUTTON', 'BASE', 'LINK', 'META', 'STYLE', 'SVG', 'MATH', 'TEMPLATE',
  'NOSCRIPT', 'AUDIO', 'VIDEO', 'SOURCE', 'TRACK', 'FRAME', 'FRAMESET',
]);

const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'poster', 'background', 'xlink:href']);

/**
 * Sanitiza um fragmento de HTML já montado.
 * Remove tags perigosas, atributos de evento (on*) e URLs com esquema inseguro.
 * Camada de defesa em profundidade: o escape continua sendo a primeira linha.
 */
export function sanitizeHtml(html) {
  const input = String(html ?? '');
  if (typeof window === 'undefined' || typeof window.DOMParser === 'undefined') {
    return escapeHtml(input);
  }

  const doc = new window.DOMParser().parseFromString(`<body>${input}</body>`, 'text/html');
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 8) { // comentário
        child.remove();
        continue;
      }
      if (child.nodeType !== 1) continue;

      if (DROP_TAGS.has(child.tagName)) {
        child.remove();
        continue;
      }

      for (const attr of [...child.attributes]) {
        const name = attr.name.toLowerCase();
        if (name.startsWith('on') || name === 'srcdoc' || name === 'srcset' || name === 'ping') {
          child.removeAttribute(attr.name);
        } else if (URL_ATTRS.has(name) && !sanitizeUrl(attr.value)) {
          child.removeAttribute(attr.name);
        }
      }

      walk(child);
    }
  };

  walk(doc.body);
  return doc.body.innerHTML;
}

/**
 * Converte Markdown inline (negrito, itálico, código, link) em HTML.
 * O texto é escapado ANTES das substituições, então nenhuma tag vinda do
 * conteúdo sobrevive — só as marcações geradas aqui.
 */
export function inlineMarkdown(raw) {
  let out = escapeHtml(raw);

  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');

  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, url) => {
    // `url` já está escapado (sem caracteres perigosos), basta validar o esquema
    const safe = sanitizeUrl(url.replace(/&amp;/g, '&'));
    if (!safe) return label;
    const href = escapeHtml(safe);
    return `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/(^|[\s(])_([^_\n]+)_/g, '$1<em>$2</em>');

  return out;
}
