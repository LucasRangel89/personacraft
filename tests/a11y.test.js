import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/* Regressão dos achados de acessibilidade da análise teórica:
   cores de texto com contraste WCAG AA e tamanho mínimo de metadados. */

const read = (file) => readFileSync(resolve(process.cwd(), 'src/styles', file), 'utf8');

function token(css, name) {
  const match = css.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`));
  return match ? match[1] : null;
}

function luminance(hex) {
  const h = hex.replace('#', '');
  const channels = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const linear = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(fg, bg) {
  const a = luminance(fg);
  const b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const dark = read('tokens.css');
const light = read('theme-light.css');

describe('contraste de texto (WCAG AA, 4,5:1)', () => {
  const darkBackgrounds = ['bg-primary', 'bg-surface', 'bg-card', 'bg-elevated'];

  for (const bg of darkBackgrounds) {
    it(`tema escuro: --text-muted sobre --${bg}`, () => {
      const fg = token(dark, 'text-muted');
      const background = token(dark, bg);
      expect(fg && background).toBeTruthy();
      expect(contrast(fg, background)).toBeGreaterThanOrEqual(4.5);
    });

    it(`tema escuro: --text-faint sobre --${bg}`, () => {
      const fg = token(dark, 'text-faint');
      const background = token(dark, bg);
      expect(contrast(fg, background)).toBeGreaterThanOrEqual(4.5);
    });
  }

  for (const bg of ['bg-primary', 'bg-surface', 'bg-elevated']) {
    it(`tema claro: --text-muted sobre --${bg}`, () => {
      const fg = token(light, 'text-muted');
      const background = token(light, bg);
      expect(contrast(fg, background)).toBeGreaterThanOrEqual(4.5);
    });

    it(`tema claro: --text-faint sobre --${bg}`, () => {
      const fg = token(light, 'text-faint');
      const background = token(light, bg);
      expect(contrast(fg, background)).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe('tipografia', () => {
  it('metadados não ficam abaixo de 12 px', () => {
    const match = dark.match(/--text-xs:\s*([\d.]+)rem/);
    expect(match).toBeTruthy();
    expect(Number(match[1]) * 16).toBeGreaterThanOrEqual(12);
  });

  it('corpo de texto principal tem ao menos 15 px', () => {
    const match = dark.match(/--text-base:\s*([\d.]+)rem/);
    expect(Number(match[1]) * 16).toBeGreaterThanOrEqual(15);
  });
});
