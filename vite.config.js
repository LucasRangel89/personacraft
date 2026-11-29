import { defineConfig } from 'vite';
import { CONTENT_SECURITY_POLICY } from './src/core/csp.js';

/**
 * Injeta a CSP como <meta> apenas no build de produção.
 * Em dev não aplicamos: o HMR do Vite usa websocket e scripts próprios.
 */
function cspMetaPlugin() {
  return {
    name: 'personacraft-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const meta = `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}">`;
      // Inserido logo após o charset (precisa vir antes de scripts/styles)
      if (/<meta charset="[^"]*">/i.test(html)) {
        return html.replace(/(<meta charset="[^"]*">)/i, `$1\n  ${meta}`);
      }
      return html.replace(/<head>/i, `<head>\n  ${meta}`);
    },
  };
}

// `base: './'` gera caminhos relativos nos assets, então o build funciona
// em qualquer subpasta — incluindo GitHub Pages (usuario.github.io/repo/),
// domínio próprio ou preview local, sem precisar mexer na config.
export default defineConfig({
  root: '.',
  base: './',
  publicDir: 'public',
  plugins: [cspMetaPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 3000,
    host: true,
    open: false,
  },
  preview: {
    port: 4173,
    host: true,
  },
});
