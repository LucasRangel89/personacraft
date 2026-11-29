import { describe, it, expect } from 'vitest';
import { PERSONA_SYSTEM } from '../src/prompts/persona-system.js';
import { PROTOPERSONA_SYSTEM } from '../src/prompts/protopersona-system.js';
import { buildInterviewSystem, buildReportSystem } from '../src/prompts/interview-system.js';
import { buildTrendPanelSystem, buildTrendReportSystem, buildTrendInterviewQuestions, buildTrendPersonaSystem } from '../src/prompts/trend-system.js';

const persona = {
  name: 'Marina Alves',
  age: 34,
  profession: 'Professora',
  location: 'Porto Alegre',
  bio: 'Dá aula em três escolas.',
  pains: ['Ferramentas espalhadas'],
  goals: ['Ganhar tempo'],
  digital_literacy: 'intermediário',
  jtbd: 'Organizar as aulas sem perder o domingo.',
  ocean: { openness: 72, conscientiousness: 68, extraversion: 41, agreeableness: 80, neuroticism: 55 },
};

describe('prompts de persona', () => {
  it('pede OCEAN e JTBD e proíbe idealização', () => {
    for (const system of [PERSONA_SYSTEM, PROTOPERSONA_SYSTEM]) {
      expect(system.toLowerCase()).toContain('não idealize');
    }
    expect(PERSONA_SYSTEM).toContain('"ocean"');
    expect(PERSONA_SYSTEM).toContain('"jtbd"');
    expect(PROTOPERSONA_SYSTEM).not.toContain('"journey"'); // proto-persona não tem jornada
  });
});

describe('prompts de entrevista', () => {
  it('traduz cada traço OCEAN em comportamento e mantém as regras anti-sycophancy', () => {
    const system = buildInterviewSystem(persona);

    for (const trait of ['Abertura', 'Conscienciosidade', 'Extroversão', 'Amabilidade', 'Neuroticismo']) {
      expect(system).toContain(trait);
    }
    expect(system).toContain('Curioso, aberto a novas abordagens'); // 72 → faixa alta
    expect(system).toContain('Cooperativo e gentil');             // 80 → faixa alta
    expect(system).toContain('NUNCA quebre o personagem');
    expect(system).toContain('ANTI-SYCOPHANCY');
  });

  it('aceita OCEAN legado quando o objeto inteiro está em escala 0-10', () => {
    const system = buildInterviewSystem({
      ...persona,
      ocean: { openness: 8, conscientiousness: 7, extraversion: 4, agreeableness: 8, neuroticism: 6 },
    });
    expect(system).toContain('Curioso, aberto a novas abordagens');
  });

  it('não reinterpreta um traço isolado ≤10 em payload 0-100 (fim do 8 vs 80)', () => {
    const system = buildInterviewSystem({ ...persona, ocean: { ...persona.ocean, openness: 8 } });
    expect(system).toContain('Conservador, prefere o conhecido');
    expect(system).not.toContain('Abertura (80/100)');
  });

  it('proíbe fabricar dados externos (anti-fabricação)', () => {
    expect(buildInterviewSystem(persona)).toContain('NUNCA invente dados externos');
    expect(buildTrendPersonaSystem(persona, { hypothesis: 'IA', domain: 'trabalho' }))
      .toContain('Não invente estatísticas');
  });

  it('omite a idade quando ela não existe (sem "null anos")', () => {
    const system = buildInterviewSystem({ ...persona, age: null });
    expect(system).not.toContain('null');
    expect(system).not.toContain('undefined');
    expect(system.startsWith('Você é Marina Alves, Professora, morando em Porto Alegre.')).toBe(true);
  });

  it('o relatório exige evidência na transcrição e uma seção de limites do dado sintético', () => {
    const system = buildReportSystem(persona);
    expect(system).toContain('APENAS o que emergiu na transcrição');
    expect(system).toContain('Alertas: onde o dado sintético pode estar distorcido');
  });
});

describe('prompts de tendências', () => {
  it('usa a mesma escala OCEAN 0-100 dos demais fluxos', () => {
    const system = buildTrendPanelSystem();
    expect(system).toContain('escala 0-100');
    expect(system).toMatch(/abertura \(80-100/);
    expect(system).not.toMatch(/\(8-10\)/); // resquício da escala 0-10
  });

  it('gera 3 perguntas por técnica selecionada', () => {
    const config = { hypothesis: 'IA no trabalho', domain: 'ferramentas', year: 2030, techniques: ['temporal', 'friction', 'adjacent'] };
    expect(buildTrendInterviewQuestions(config)).toHaveLength(9);
    expect(buildTrendInterviewQuestions({ ...config, techniques: ['friction'] })).toHaveLength(3);
  });

  it('o relatório especulativo declara confiança por evidência e admite pontos cegos', () => {
    const system = buildTrendReportSystem({ hypothesis: 'IA no trabalho', domain: 'ferramentas', year: 2030 });
    expect(system).toContain('nível de confiança');
    expect(system).toContain('Onde este método tem pontos cegos');
  });
});
