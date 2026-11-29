import { describe, it, expect } from 'vitest';
import {
  normalizeStudy,
  normalizeGuide,
  guideToText,
  hasStudy,
  studyWarnings,
  studyMarkdown,
  studyPlanMarkdown,
  validateGuideResponse,
  GUIDE_MAX,
  GUIDE_STEP_MAX,
} from '../src/core/study.js';

describe('normalizeStudy (T18)', () => {
  it('aceita chaves em inglês e português, com trim', () => {
    expect(normalizeStudy({
      pergunta: '  Como professoras decidem adotar uma ferramenta? ',
      objetivo: ' Entender a decisão ',
      roteiro: [' Como é sua semana? ', '', 'O que te faz desistir?'],
    })).toEqual({
      question: 'Como professoras decidem adotar uma ferramenta?',
      objective: 'Entender a decisão',
      guide: ['Como é sua semana?', 'O que te faz desistir?'],
    });
  });

  it('sem plano devolve campos vazios (nunca inventa)', () => {
    expect(normalizeStudy(null)).toEqual({ question: '', objective: '', guide: [] });
    expect(normalizeStudy({ study: 'texto' })).toEqual({ question: '', objective: '', guide: [] });
    expect(hasStudy(null)).toBe(false);
  });
});

describe('normalizeGuide', () => {
  it('remove marcadores, numeração e linhas vazias', () => {
    const guide = normalizeGuide('- Como é seu dia?\n2) O que te frustra?\n\n• Quando desiste?\n* Como decide?');
    expect(guide).toEqual(['Como é seu dia?', 'O que te frustra?', 'Quando desiste?', 'Como decide?']);
  });

  it('deduplica ignorando caixa, acentos e espaços extras', () => {
    expect(normalizeGuide(['Como você decide?', '  como voce   decide? ', 'Outra pergunta']))
      .toEqual(['Como você decide?', 'Outra pergunta']);
  });

  it(`limita a ${GUIDE_MAX} itens e a ${GUIDE_STEP_MAX} caracteres`, () => {
    const many = Array.from({ length: GUIDE_MAX + 3 }, (_, i) => `Pergunta ${i + 1}`);
    expect(normalizeGuide(many)).toHaveLength(GUIDE_MAX);

    const long = normalizeGuide(['x'.repeat(GUIDE_STEP_MAX + 40)])[0];
    expect(long.endsWith('…')).toBe(true);
    expect(long.length).toBe(GUIDE_STEP_MAX + 1);
  });

  it('guideToText gera uma pergunta por linha', () => {
    expect(guideToText(['a', 'b'])).toBe('a\nb');
  });

  it('aceita textarea como string', () => {
    expect(normalizeGuide('a\n\nb\n')).toEqual(['a', 'b']);
  });
});

describe('studyWarnings', () => {
  it('avisa o que falta sem bloquear', () => {
    const warnings = studyWarnings({ objective: 'Entender adoção' });
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain('Sem pergunta de pesquisa');
    expect(warnings[1]).toContain('Sem roteiro');
  });

  it('plano completo não gera aviso', () => {
    expect(studyWarnings({ question: 'Q?', guide: ['a'] })).toEqual([]);
  });
});

describe('validateGuideResponse', () => {
  it('aceita { guide: [...] } e { roteiro: [...] }', () => {
    expect(validateGuideResponse({ guide: ['a', 'b', 'c'] }).guide).toEqual(['a', 'b', 'c']);
    expect(validateGuideResponse({ roteiro: ['a', 'b', 'c'] }).guide).toHaveLength(3);
  });

  it('exige ao menos 3 perguntas', () => {
    expect(() => validateGuideResponse({ guide: ['a', 'b'] })).toThrow(/3 perguntas/);
    expect(() => validateGuideResponse(null)).toThrow();
  });
});

describe('export do plano', () => {
  it('studyMarkdown inclui pergunta, objetivo, recorte e roteiro', () => {
    const md = studyMarkdown(
      { question: 'Como decide?', objective: 'Entender', guide: ['Como é a semana?', 'O que frustra?'] },
      { region: 'Nordeste urbano', income: '2 a 5 salários' },
    );
    expect(md).toContain('### Desenho do estudo');
    expect(md).toContain('**Pergunta de pesquisa:** Como decide?');
    expect(md).toContain('**Objetivo:** Entender');
    expect(md).toContain('Região: Nordeste urbano');
    expect(md).toContain('1. Como é a semana?');
    expect(md).toContain('2. O que frustra?');
    expect(md).toContain('não representa a população');
  });

  it('studyMarkdown declara o que falta', () => {
    const md = studyMarkdown({}, null);
    expect(md).toContain('Não declarada.');
    expect(md).toContain('Não declarado.');
    expect(md).toContain('Não definido.');
  });

  it('studyPlanMarkdown é vazio sem plano e não repete o recorte', () => {
    expect(studyPlanMarkdown({})).toBe('');
    const md = studyPlanMarkdown({ question: 'Q?', guide: ['a'] });
    expect(md).toContain('### Estudo');
    expect(md).toContain('**Pergunta:** Q?');
    expect(md).toContain('1. a');
    expect(md).not.toContain('Recorte');
    expect(md).toContain('não é evidência');
  });
});
