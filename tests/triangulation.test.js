import { describe, it, expect } from 'vitest';
import {
  normalizeUrl,
  normalizeSignal,
  normalizeSignals,
  addSignal,
  removeSignal,
  normalizeChecks,
  checksToText,
  hasTriangulation,
  triangulationMarkdown,
  trendStudyMarkdown,
  SIGNAL_MAX,
  SIGNAL_TITLE_MAX,
} from '../src/core/triangulation.js';

const signal = (title, extra = {}) => ({ title, url: '', note: '', ...extra });

describe('normalizeUrl', () => {
  it('aceita só http(s) e descarta o resto', () => {
    expect(normalizeUrl('https://exemplo.com/relatorio')).toBe('https://exemplo.com/relatorio');
    expect(normalizeUrl('http://exemplo.com')).toBe('http://exemplo.com/');
    expect(normalizeUrl('javascript:alert(1)')).toBe('');
    expect(normalizeUrl('exemplo.com')).toBe('');
    expect(normalizeUrl('')).toBe('');
  });
});

describe('normalizeSignals', () => {
  it('deriva título do host e exige título ou nota', () => {
    const [fromUrl] = normalizeSignals([{ url: 'https://www.exemplo.com/a' }]);
    expect(fromUrl.title).toBe('exemplo.com');
    expect(fromUrl.url).toBe('https://www.exemplo.com/a');

    expect(normalizeSignals([{ url: 'https://x.com' }, null, { note: '' }])).toHaveLength(1);
    expect(normalizeSignal({ note: 'só nota' }, 0).title).toBe('');
  });

  it('deduplica, limita e não repete ids', () => {
    const many = Array.from({ length: SIGNAL_MAX + 3 }, (_, i) => signal(`Sinal ${i}`));
    expect(normalizeSignals(many)).toHaveLength(SIGNAL_MAX);

    const sameId = normalizeSignals([
      signal('A', { id: 'x' }),
      signal('B', { id: 'x' }),
      signal('a'),
    ]);
    expect(sameId).toHaveLength(2);
    expect(sameId.map(s => s.id)).toEqual(['x', 'x-2']);
  });

  it('corta títulos longos', () => {
    const [long] = normalizeSignals([signal('x'.repeat(SIGNAL_TITLE_MAX + 20))]);
    expect(long.title.endsWith('…')).toBe(true);
  });
});

describe('addSignal / removeSignal', () => {
  it('adiciona com data e ignora duplicata', () => {
    const added = addSignal([], signal('Relatório setorial', { addedAt: '2026-11-29T10:00:00.000Z' }));
    expect(added).toHaveLength(1);
    expect(added[0].id).toBe('signal-1');
    expect(added[0].addedAt).toBe('2026-11-29T10:00:00.000Z');
    expect(addSignal(added, signal('relatório setorial'))).toHaveLength(1);
  });

  it('remove pelo id', () => {
    const added = addSignal([], signal('A'));
    expect(removeSignal(added, added[0].id)).toEqual([]);
    expect(removeSignal(added, 'nada')).toHaveLength(1);
  });
});

describe('normalizeChecks', () => {
  it('aceita textarea, remove marcadores e duplicatas', () => {
    const checks = normalizeChecks('- rede chega às escolas\n[ ] compradores pagam\n* REDE chega às escolas\n\n- regulação permite');
    expect(checks).toEqual(['rede chega às escolas', 'compradores pagam', 'regulação permite']);
  });

  it('limita quantidade e tamanho', () => {
    const many = Array.from({ length: 12 }, (_, i) => `Condição ${i}`);
    expect(normalizeChecks(many)).toHaveLength(8);
    expect(normalizeChecks(['x'.repeat(300)])[0].endsWith('…')).toBe(true);
  });

  it('checksToText gera uma por linha e hasTriangulation detecta conteúdo', () => {
    expect(checksToText(['a', 'b'])).toBe('a\nb');
    expect(hasTriangulation([], [])).toBe(false);
    expect(hasTriangulation([signal('A')], [])).toBe(true);
    expect(hasTriangulation([], ['condição'])).toBe(true);
  });
});

describe('exports com origem explícita (T13)', () => {
  const signals = [
    { id: 's1', title: 'Relatório do setor', url: 'https://exemplo.com/relatorio', note: 'adoção cresceu', addedAt: '2026-11-29T10:00:00.000Z' },
  ];

  it('triangulationMarkdown separa sinais e condições da origem', () => {
    const md = triangulationMarkdown(signals, ['infraestrutura chega às escolas'], () => '29/11/2026');
    expect(md).toContain('### Triangulação externa (origem: fora do painel sintético)');
    expect(md).toContain('O app não coleta nem verifica');
    expect(md).toContain('https://exemplo.com/relatorio');
    expect(md).toContain('adoção cresceu');
    expect(md).toContain('29/11/2026');
    expect(md).toContain('- [ ] infraestrutura chega às escolas');
  });

  it('sem triangulação não gera bloco vazio', () => {
    expect(triangulationMarkdown([], [])).toBe('');
  });

  it('declara o que falta quando só uma camada existe', () => {
    const onlyChecks = triangulationMarkdown([], ['condição']);
    expect(onlyChecks).toContain('Nenhum sinal registrado.');
    const onlySignals = triangulationMarkdown(signals, []);
    expect(onlySignals).toContain('Não declarado.');
  });

  it('trendStudyMarkdown mantém painel e triangulação em seções distintas', () => {
    const md = trendStudyMarkdown({
      hypothesis: 'Assistentes de IA serão padrão',
      domain: 'Ferramentas de trabalho',
      year: 2028,
      savedAt: '2026-11-29T10:00:00.000Z',
      reportText: '## Convergência alta\nPainel concorda.',
      signals,
      checks: ['integração com sistemas legados'],
    }, () => '29/11/2026');

    expect(md).toContain('# Estudo de tendências: Assistentes de IA serão padrão');
    expect(md).toContain('**Domínio:** Ferramentas de trabalho');
    expect(md).toContain('**Ano futuro:** 2028');
    expect(md).toContain('## Mapa do painel sintético (origem: personas simuladas)');
    expect(md).toContain('## Triangulação externa (origem: fora do painel sintético)');
    expect(md).toContain('integração com sistemas legados');
    expect(md).toContain('Nenhuma das camadas é previsão');
  });

  it('registra a origem quando o painel foi reaproveitado', () => {
    const md = trendStudyMarkdown({
      hypothesis: 'Nova hipótese',
      panelSource: { hypothesis: 'Hipótese antiga', year: 2027 },
    });
    expect(md).toContain('## Origem do painel');
    expect(md).toContain('“Hipótese antiga” (2027)');
    expect(md).toContain('não foram gerados para a hipótese atual');
  });

  it('sem relatório nem sinais, o pacote diz o que falta', () => {
    const md = trendStudyMarkdown({ hypothesis: 'H' });
    expect(md).toContain('Relatório do painel não gerado.');
    expect(md).toContain('Nenhum sinal externo registrado.');
  });
});
