import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  escapeDeep,
  sanitizeUrl,
  sanitizeHtml,
  inlineMarkdown,
} from '../src/utils/safe-html.js';

describe('escapeHtml', () => {
  it('escapa as cinco entidades perigosas', () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
    expect(escapeHtml(`a & b 'c'`)).toBe('a &amp; b &#39;c&#39;');
  });

  it('trata null/undefined como string vazia', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });
});

describe('escapeDeep', () => {
  it('escapa strings aninhadas e preserva números/booleanos/null', () => {
    const input = {
      name: '<b>Ana</b>',
      age: 34,
      ok: true,
      nothing: null,
      ocean: { openness: 72 },
      pains: ['<img src=x onerror=alert(1)>'],
    };
    const out = escapeDeep(input);

    expect(out.name).toBe('&lt;b&gt;Ana&lt;/b&gt;');
    expect(out.age).toBe(34);
    expect(out.ok).toBe(true);
    expect(out.nothing).toBeNull();
    expect(out.ocean.openness).toBe(72);
    expect(out.pains[0]).toContain('&lt;img');
  });

  it('não muta o objeto original', () => {
    const input = { name: '<i>x</i>' };
    escapeDeep(input);
    expect(input.name).toBe('<i>x</i>');
  });
});

describe('sanitizeUrl', () => {
  it('bloqueia esquemas perigosos', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('java\tscript:alert(1)')).toBe('');
    expect(sanitizeUrl('vbscript:msgbox(1)')).toBe('');
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
  });

  it('mantém http(s), mailto, tel e caminhos relativos', () => {
    expect(sanitizeUrl('https://openrouter.ai/keys')).toBe('https://openrouter.ai/keys');
    expect(sanitizeUrl('mailto:a@b.com')).toBe('mailto:a@b.com');
    expect(sanitizeUrl('./assets/app.js')).toBe('./assets/app.js');
  });
});

describe('inlineMarkdown', () => {
  it('aplica marcações permitidas', () => {
    expect(inlineMarkdown('**forte**')).toBe('<strong>forte</strong>');
    expect(inlineMarkdown('*leve*')).toBe('<em>leve</em>');
    expect(inlineMarkdown('use `npm ci`')).toBe('use <code>npm ci</code>');
  });

  it('nunca mantém tags vindas do conteúdo', () => {
    expect(inlineMarkdown('<script>alert(1)</script>')).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt;'
    );
  });

  it('só cria links com esquema seguro', () => {
    expect(inlineMarkdown('[site](https://x.com)')).toContain('<a href="https://x.com"');
    expect(inlineMarkdown('[clique](javascript:alert(1))')).not.toContain('<a');
  });
});

describe('sanitizeHtml', () => {
  it('remove tags perigosas, handlers e URLs inseguras', () => {
    const dirty = `<div onclick="alert(1)">ok<script>alert(2)</script>
      <img src=x onerror="alert(3)"><iframe src="https://evil"></iframe>
      <a href="javascript:alert(4)">l</a><p style="color:red">p</p><!-- c --></div>`;
    const clean = sanitizeHtml(dirty);

    expect(clean).not.toMatch(/<script/i);
    expect(clean).not.toMatch(/<iframe/i);
    expect(clean).not.toMatch(/onerror|onclick/i);
    expect(clean).not.toMatch(/javascript:/i);
    expect(clean).not.toContain('<!--');
    expect(clean).toContain('ok');
    // o estilo legítimo do app é preservado
    expect(clean).toContain('style="color:red"');
  });

  it('não deixa nenhum atributo de evento em nós reais', () => {
    const host = document.createElement('div');
    host.innerHTML = sanitizeHtml('<a href="#" onmouseover="x()">a</a><svg onload="x()"></svg>');
    const withHandlers = [...host.querySelectorAll('*')].filter((el) =>
      [...el.attributes].some((attr) => attr.name.toLowerCase().startsWith('on'))
    );
    expect(withHandlers).toHaveLength(0);
  });
});
