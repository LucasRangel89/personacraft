import { describe, it, expect } from 'vitest';
import { PROTOPERSONA_SYSTEM } from '../src/prompts/protopersona-system.js';
import { buildInterviewSystem, buildReportSystem, buildGuideUserMessage, GUIDE_SYSTEM, CLAIMS_SYSTEM, buildClaimsUserMessage } from '../src/prompts/interview-system.js';
import { PERSONA_SYSTEM, PERSONA_FIELD_SYSTEM, buildPersonaFieldPrompt, buildWizardPersonaPrompt, buildPersonaUserMessage } from '../src/prompts/persona-system.js';
import { MINI_IPIP_SYSTEM, buildMiniIPIPUserMessage } from '../src/prompts/mini-ipip-system.js';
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

  it('injeta a memória da entrevista e mantém a ordem das regras', () => {
    const system = buildInterviewSystem(persona, { memory: ['Ela trabalha em três escolas.', 'Usa WhatsApp com a coordenação.'] });
    expect(system).toContain('FATOS QUE VOCÊ JÁ DISSE');
    expect(system).toContain('- Ela trabalha em três escolas.');
    expect(system).toContain('REGRAS ABSOLUTAS');
    expect(system.indexOf('FATOS QUE VOCÊ JÁ DISSE')).toBeLessThan(system.indexOf('REGRAS ABSOLUTAS'));
  });

  it('não cria bloco de memória quando a lista está vazia', () => {
    expect(buildInterviewSystem(persona)).not.toContain('FATOS QUE VOCÊ JÁ DISSE');
    expect(buildInterviewSystem(persona, { memory: [] })).not.toContain('FATOS QUE VOCÊ JÁ DISSE');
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

  it('o relatório especulativo declara convergência (não confiança) e admite pontos cegos', () => {
    const system = buildTrendReportSystem({ hypothesis: 'IA no trabalho', domain: 'ferramentas', year: 2030 });
    expect(system).toContain('CONVERGÊNCIA');
    expect(system).toContain('NÃO probabilidade');
    expect(system).toContain('Convergência');
    expect(system).toContain('Onde este método tem pontos cegos');
  });
});


describe('prompts de persona (T5/T8/T4)', () => {
  const persona = {
    name: 'Marina Alves',
    age: 34,
    profession: 'Professora',
    location: 'Porto Alegre',
    bio: 'Dá aulas em três escolas.',
    quote: 'Preciso de menos abas abertas.',
    jtbd: 'Organizar as aulas.',
    pains: ['Falta de tempo'],
    goals: ['Ganhar tempo'],
    ocean: { openness: 72, conscientiousness: 68, extraversion: 41, agreeableness: 80, neuroticism: 55 },
  };

  it('pede jobs com notas e jornada com intensidade (T6/T7)', () => {
    expect(PERSONA_SYSTEM).toContain('"jobs"');
    expect(PERSONA_SYSTEM).toContain('"importance": 1-5');
    expect(PERSONA_SYSTEM).toContain('"satisfaction": 1-5');
    expect(PERSONA_SYSTEM).toContain('"intensity":1-5');
    expect(PERSONA_SYSTEM).toContain('4 a 6 estágios');
  });

  it('pede premissas explícitas e riscos de heurística justificados', () => {
    expect(PERSONA_SYSTEM).toContain('"premises"');
    expect(PERSONA_SYSTEM).toContain('"heuristic_risks"');
    expect(PERSONA_SYSTEM).toContain('RISCOS DE INTERFACE');
    expect(PERSONA_SYSTEM).toContain('não traços da persona');
  });

  it('o wizard exige premissas e riscos ao completar o perfil', () => {
    const prompt = buildWizardPersonaPrompt('Banco X', 'Organizar finanças', persona);
    expect(prompt).toContain('premissas');
    expect(prompt).toContain('heuristic_risks');
    expect(prompt).toContain('sem evidência');
  });

  it('o prompt de regeneração pede um único campo e mantém a persona', () => {
    const prompt = buildPersonaFieldPrompt(persona, 'quote');
    expect(prompt).toContain('REESCREVA APENAS O CAMPO: citação');
    expect(prompt).toContain('Marina Alves');
    expect(PERSONA_FIELD_SYSTEM).toContain('Não invente fatos externos');
    expect(PERSONA_FIELD_SYSTEM).toContain('MESMA pessoa');
    expect(PERSONA_FIELD_SYSTEM).toContain('{"value"');
  });

  it('o mini-IPIP lista os 20 itens e evita resposta circular', () => {
    const user = buildMiniIPIPUserMessage(persona);
    expect(user).toContain('1. Sou a alma da festa.');
    expect(user).toContain('20. Não me interesso por ideias abstratas.');
    expect(user).toContain('Marina Alves');
    expect(MINI_IPIP_SYSTEM).toContain('NÃO tente reproduzir os números atuais de OCEAN');
    expect(MINI_IPIP_SYSTEM).toContain('"answers"');
  });
});


describe('recorte do estudo nos prompts (T9)', () => {
  const frame = { region: 'Nordeste urbano', income: '2 a 5 salários mínimos', accessibility: 'usa leitor de tela' };

  it('inclui o recorte no prompt do wizard e proíbe alegar representatividade', () => {
    const prompt = buildWizardPersonaPrompt('Banco X', 'Organizar finanças', { ...persona, study_frame: frame });
    expect(prompt).toContain('RECORTE DO ESTUDO');
    expect(prompt).toContain('- Região: Nordeste urbano');
    expect(prompt).toContain('- Acessibilidade: usa leitor de tela');
    expect(prompt).toContain('nunca afirme que a persona representa a população');
  });

  it('marca o recorte como não declarado quando o pesquisador não informa', () => {
    const prompt = buildWizardPersonaPrompt('Banco X', 'Organizar finanças', persona);
    expect(prompt).toContain('RECORTE DO ESTUDO: não declarado');
  });

  it('passa o recorte na geração da entrevista e avisa que não é amostragem', () => {
    const user = buildPersonaUserMessage('Professoras', 'Entender rotina', 'B2B', { frame });
    expect(user).toContain('RECORTE DO ESTUDO');
    expect(user).toContain('- Região: Nordeste urbano');
    expect(user).toContain('não o torna representativo da população');
    expect(buildPersonaUserMessage('Professoras', 'Entender rotina')).not.toContain('RECORTE DO ESTUDO');
  });
});

describe('desenho do estudo nos prompts (T18)', () => {
  const study = {
    question: 'Como professoras decidem adotar uma ferramenta?',
    objective: 'Entender a decisão de adoção',
    guide: ['Como é uma semana típica?', 'O que te faz abandonar uma ferramenta?'],
  };

  it('a persona recebe o plano como contexto, não como script', () => {
    const system = buildInterviewSystem(persona, { study });
    expect(system).toContain('PLANO DO ESTUDO');
    expect(system).toContain('Pergunta de pesquisa: Como professoras decidem adotar uma ferramenta?');
    expect(system).toContain('1. Como é uma semana típica?');
    expect(system).toContain('não é um script a recitar');
    expect(system).toContain('REGRAS ABSOLUTAS');
  });

  it('sem plano não inventa bloco de estudo', () => {
    expect(buildInterviewSystem(persona)).not.toContain('PLANO DO ESTUDO');
    expect(buildInterviewSystem(persona, { study: {} })).not.toContain('PLANO DO ESTUDO');
  });

  it('o relatório é instruído a cobrir o roteiro sem tratá-lo como evidência', () => {
    const system = buildReportSystem(persona, { study });
    expect(system).toContain('Pergunta de pesquisa:');
    expect(system).toContain('o que ficou sem resposta');
    expect(system).toContain('Não trate o plano como evidência');
  });

  it('o pedido de roteiro leva pergunta, objetivo, perfil e recorte', () => {
    const msg = buildGuideUserMessage({
      question: 'Como decide?',
      objective: 'Entender',
      targetUser: 'Professoras',
      frame: { region: 'Nordeste urbano', income: '', accessibility: 'baixa visão' },
    });
    expect(msg).toContain('PERGUNTA DE PESQUISA: Como decide?');
    expect(msg).toContain('OBJETIVO: Entender');
    expect(msg).toContain('Região: Nordeste urbano');
    expect(msg).toContain('Acessibilidade: baixa visão');
    expect(msg).not.toContain('Faixa de renda');
    expect(buildGuideUserMessage()).toContain('não declarada');
  });

  it('o system do roteiro proíbe induzir a resposta', () => {
    expect(GUIDE_SYSTEM).toContain('não induza a resposta');
    expect(GUIDE_SYSTEM).toContain('Entre 5 e 8 perguntas');
  });
});

describe('triagem de afirmações (T10/T11)', () => {
  it('o relatório precisa ancorar cada seção em fala literal', () => {
    const system = buildReportSystem(persona);
    expect(system).toContain('cite ao menos uma fala literal');
    expect(system).toContain('quando não houver fala, diga isso');
  });

  it('a triagem recebe transcrição e relatório, sem veredito', () => {
    const msg = buildClaimsUserMessage({ transcript: 'PESQUISADOR: e aí?\nMARINA: uso caderno.', report: '## Resumo\nEla prefere papel.' });
    expect(msg).toContain('TRANSCRIÇÃO:');
    expect(msg).toContain('MARINA: uso caderno.');
    expect(msg).toContain('## Resumo');
    expect(msg).toContain('Ela prefere papel.');
    expect(buildClaimsUserMessage()).toContain('(vazia)');
  });

  it('o system da triagem proíbe inventar e pede evidência quando houver', () => {
    expect(CLAIMS_SYSTEM).toContain('TRIAGEM para revisão humana');
    expect(CLAIMS_SYSTEM).toContain('Não invente');
    expect(CLAIMS_SYSTEM).toContain('copie-a em "evidence"');
    expect(CLAIMS_SYSTEM).toContain('Entre 1 e 8 itens');
  });
});
