import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CONTENT_SECURITY_POLICY } from '../src/core/csp.js';

const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

const directive = (name) => {
  const match = CONTENT_SECURITY_POLICY.match(new RegExp(`${name} ([^;]+)`));
  return match ? match[1].trim() : '';
};

describe('Content Security Policy', () => {
  it('restringe scripts ao próprio origin, sem unsafe-inline/unsafe-eval', () => {
    const scriptSrc = directive('script-src');
    expect(scriptSrc).toBe("'self'");
    expect(CONTENT_SECURITY_POLICY).not.toContain('unsafe-eval');
    expect(scriptSrc).not.toContain('unsafe-inline');
  });

  it('permite exatamente as origens que o app usa', () => {
    expect(directive('connect-src')).toBe('https://openrouter.ai');
    expect(directive('style-src')).toContain('https://fonts.googleapis.com');
    expect(directive('style-src')).toContain("'unsafe-inline'"); // atributos style="" dos componentes
    expect(directive('font-src')).toContain('https://fonts.gstatic.com');
    expect(directive('img-src')).toContain('data:'); // textura de grão em CSS
  });

  it('bloqueia vetores clássicos', () => {
    expect(directive('object-src')).toBe("'none'");
    expect(directive('base-uri')).toBe("'none'");
    expect(directive('form-action')).toBe("'none'");
    expect(directive('default-src')).toBe("'self'");
  });

  it('é compatível com a política do navegador (sem diretivas inválidas em meta)', () => {
    // frame-ancestors/report-uri/sandbox não funcionam via <meta>
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/frame-ancestors|report-uri|sandbox/);
  });
});

describe('index.html', () => {
  it('não tem scripts inline (CSP exige script-src self)', () => {
    const inlineScripts = [...indexHtml.matchAll(/<script\b([^>]*)>/gi)]
      .filter(([, attrs]) => !/\bsrc=/i.test(attrs));
    expect(inlineScripts).toHaveLength(0);
  });

  it('não tem handlers inline (onclick=...)', () => {
    expect(indexHtml).not.toMatch(/\son[a-z]+=/i);
  });
});
