/* ═══════════════════════════════════════════
   PersonaCraft — Content Security Policy
   ═══════════════════════════════════════════

   Injetada como <meta http-equiv="Content-Security-Policy"> **somente no
   build de produção** (ver o plugin em vite.config.js). Em desenvolvimento
   não aplicamos a política para não bloquear o HMR do Vite.

   Origens necessárias:
   - 'self'                        → bundle, CSS e favicon do próprio site
   - https://fonts.googleapis.com  → @import das fontes (tokens.css)
   - https://fonts.gstatic.com     → arquivos de fonte
   - https://openrouter.ai         → única API consumida em runtime
   - 'unsafe-inline' em style-src  → os componentes usam atributos style=""
*/

export const CSP_DIRECTIVES = {
  'default-src': ["'self'"],
  'script-src': ["'self'"],
  'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
  'img-src': ["'self'", 'data:'],
  'connect-src': ['https://openrouter.ai'],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
};

export const CONTENT_SECURITY_POLICY = Object.entries(CSP_DIRECTIVES)
  .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
  .join('; ');
