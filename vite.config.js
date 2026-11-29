import { defineConfig } from 'vite';

// `base: './'` gera caminhos relativos nos assets, então o build funciona
// em qualquer subpasta — incluindo GitHub Pages (usuario.github.io/repo/),
// domínio próprio ou preview local, sem precisar mexer na config.
export default defineConfig({
  root: '.',
  base: './',
  publicDir: 'public',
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
