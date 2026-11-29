import { describe, it, expect } from 'vitest';
import {
  normalizeCoding,
  normalizeCode,
  addCode,
  removeCode,
  buildSynthesis,
  synthesisMarkdown,
  codingMarkdown,
  studyPackageMarkdown,
  interviewLabel,
  CODE_MAX,
  QUOTE_MAX,
} from '../src/core/synthesis.js';

const code = (theme, quote, extra = {}) => ({
  turnIndex: 1, role: 'persona', speaker: 'Marina', quote, theme, stance: 'neutra', ...extra,
});

const interviewA = {
  id: 'a',
  persona: { name: 'Marina', study_frame: { region: 'Nordeste urbano' } },
  study: { question: 'Como decide adotar?', objective: 'Entender adoção', guide: ['Como é a semana?'] },
  coding: [
    code('Preço', 'Achei caro para o que entrega.', { stance: 'apoia' }),
    code('WhatsApp', 'Tudo chega por WhatsApp.', { turnIndex: 2 }),
    code('Papel', 'Meu caderno ainda manda.', { turnIndex: 3 }),
  ],
};

const interviewB = {
  id: 'b',
  persona: { name: 'Joana' },
  study: { question: 'Como decide adotar?' },
  coding: [
    code('preço', 'O preço não me impediria.', { turnIndex: 1, stance: 'contraria' }),
    code('WhatsApp', 'Uso WhatsApp até para planejar.', { turnIndex: 2 }),
  ],
};

describe('normalizeCoding', () => {
  it('exige fala e tema e normaliza posição', () => {
    expect(normalizeCoding([{ theme: 'x' }, { quote: 'y' }, null])).toEqual([]);
    const [normalized] = normalizeCoding([{ quote: ' fala ', theme: ' Tema ', stance: 'invalida' }]);
    expect(normalized.quote).toBe('fala');
    expect(normalized.theme).toBe('Tema');
    expect(normalized.stance).toBe('neutra');
  });

  it('deduplica por trecho + tema e não repete ids', () => {
    const coding = normalizeCoding([
      code('Preço', 'a', { id: 'x' }),
      code('preco', 'b', { id: 'x' }),
      code('Preço', 'a', { turnIndex: 2, id: 'x' }),
    ]);
    expect(coding).toHaveLength(2);
    expect(coding.map(c => c.id)).toEqual(['x', 'x-2']);
  });

  it('corta falas longas e limita a lista', () => {
    const long = normalizeCode({ quote: 'x'.repeat(QUOTE_MAX + 30), theme: 't' }, 0);
    expect(long.quote.endsWith('…')).toBe(true);

    const many = Array.from({ length: CODE_MAX + 3 }, (_, i) => code(`tema ${i}`, `fala ${i}`, { turnIndex: i }));
    expect(normalizeCoding(many)).toHaveLength(CODE_MAX);
  });
});

describe('addCode / removeCode', () => {
  it('adiciona com data e ignora duplicata no mesmo trecho', () => {
    const added = addCode([], code('Preço', 'caro', { codedAt: '2026-11-29T10:00:00.000Z' }));
    expect(added).toHaveLength(1);
    expect(added[0].codedAt).toBe('2026-11-29T10:00:00.000Z');
    expect(added[0].id).toBe('code-1');

    const duplicate = addCode(added, code('preco', 'caro'));
    expect(duplicate).toHaveLength(1);
  });

  it('remove pelo id', () => {
    const coding = addCode([], code('Preço', 'caro'));
    expect(removeCode(coding, coding[0].id)).toEqual([]);
    expect(removeCode(coding, 'nada')).toHaveLength(1);
  });
});

describe('buildSynthesis', () => {
  it('separa convergência, divergência e tema isolado', () => {
    const synthesis = buildSynthesis([interviewA, interviewB, { id: 'c', persona: { name: 'Sem códigos' }, coding: [] }]);

    expect(synthesis.counts).toMatchObject({
      interviews: 3,
      coded: 2,
      codes: 5,
      themes: 3,
      convergente: 1,
      divergente: 1,
      isolado: 1,
    });

    const price = synthesis.themes.find(t => t.theme.toLowerCase() === 'preço');
    expect(price.convergence).toBe('divergente');
    expect(price.profileCount).toBe(2);
    expect(price.codes.map(c => c.interviewLabel)).toEqual(['Entrevista · Marina', 'Entrevista · Joana']);

    const whatsapp = synthesis.themes.find(t => t.theme === 'WhatsApp');
    expect(whatsapp.convergence).toBe('convergente');

    const paper = synthesis.themes.find(t => t.theme === 'Papel');
    expect(paper.convergence).toBe('isolado');
    expect(paper.profileCount).toBe(1);
  });

  it('tema com posições opostas no mesmo perfil não é chamado de divergente', () => {
    const single = {
      id: 'z',
      persona: { name: 'Zoe' },
      coding: [
        code('Preço', 'caro', { stance: 'apoia' }),
        code('Preço', 'mas pagaria', { stance: 'contraria', turnIndex: 4 }),
      ],
    };
    const synthesis = buildSynthesis([single]);
    expect(synthesis.themes[0].convergence).toBe('isolado');
    expect(synthesis.themes[0].profileCount).toBe(1);
  });

  it('entrevista sem coding não entra na contagem de codificadas', () => {
    const synthesis = buildSynthesis([{ id: 'x', persona: { name: 'X' } }]);
    expect(synthesis.counts).toMatchObject({ interviews: 1, coded: 0, codes: 0, themes: 0 });
  });
});

describe('exports da síntese (T19)', () => {
  it('synthesisMarkdown distingue as três seções e cita a fonte', () => {
    const md = synthesisMarkdown([interviewA, interviewB], () => '29/11/2026');
    expect(md).toContain('# Síntese entre entrevistas');
    expect(md).toContain('**Entrevistas codificadas:** 2 de 2');
    expect(md).toContain('## Convergências');
    expect(md).toContain('## Divergências');
    expect(md).toContain('## Temas de um só perfil');
    expect(md).toContain('### Preço — 2 perfis · 2 falas');
    expect(md).toContain('“Achei caro para o que entrega.” — Entrevista · Marina · A favor');
    expect(md).toContain('“O preço não me impediria.” — Entrevista · Joana · Contra');
    expect(md).toContain('não saturação estatística');
    expect(md).toContain('## Cobertura');
    expect(md).toContain('pergunta: Como decide adotar?');
  });

  it('sem códigos, a síntese explica o próximo passo', () => {
    const md = synthesisMarkdown([]);
    expect(md).toContain('Nenhuma fala codificada ainda');
    expect(md).toContain('🏷️ Codificar');
  });

  it('codingMarkdown e studyPackageMarkdown incluem carimbos e plano', () => {
    const coding = codingMarkdown(interviewA.coding, () => '29/11/2026');
    expect(coding).toContain('### Codificação (temas e posições)');
    expect(coding).toContain('**Preço** · A favor');
    expect(coding).toContain('“Meu caderno ainda manda.”');
    expect(codingMarkdown([])).toBe('');

    const pack = studyPackageMarkdown([interviewA, interviewB], () => '29/11/2026');
    expect(pack).toContain('# Síntese entre entrevistas');
    expect(pack).toContain('## Planos das entrevistas');
    expect(pack).toContain('**Pergunta:** Como decide adotar?');
    expect(pack).toContain('**Recorte:** Região: Nordeste urbano');
    expect(pack).toContain('1. Como é a semana?');
    expect(pack).toContain('## Codificação por entrevista');
  });

  it('interviewLabel cai para o nome salvo e nunca fica vazio', () => {
    expect(interviewLabel({ persona: { name: 'Ana' } })).toBe('Entrevista · Ana');
    expect(interviewLabel({ name: 'Entrevista com Ana' })).toBe('Entrevista · Ana');
    expect(interviewLabel({})).toBe('Entrevista sem nome');
  });
});
