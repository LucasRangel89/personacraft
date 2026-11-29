import { describe, it, expect } from 'vitest';
import {
  renderPersonaCardBody,
  renderPersonaCardHTML,
  isDetailedPersona,
  personaTypeLabel,
} from '../src/components/persona-card.js';

/** Monta o HTML num container jsdom e devolve o elemento raiz. */
function mount(html) {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

const proto = {
  name: 'Marina Alves',
  emoji: '👩',
  profession: 'Professora',
  age: 34,
  location: 'Porto Alegre',
  quote: 'Preciso de menos abas abertas.',
  jtbd: 'Organizar as aulas sem perder o domingo.',
  goals: ['Ganhar tempo'],
  motivations: ['Reconhecimento'],
  pains: ['Ferramentas espalhadas'],
  type: 'protopersona',
};

const detailed = {
  ...proto,
  type: 'detailed',
  bio: 'Professora da rede pública que concilia três escolas.',
  ocean: {
    openness: 72,
    conscientiousness: 68,
    extraversion: 41,
    agreeableness: 80,
    neuroticism: 55,
  },
  ocean_narrative: 'Curiosa, mas avessa a mudanças bruscas.',
  digital_literacy: 'intermediário',
  mental_model: 'Aprende por tentativa e erro.',
  nielsen_priorities: ['Visibilidade do status', 'Prevenção de erros'],
  journey: [
    { stage: 'Descoberta', action: 'Recebe indicação de colega', touchpoint: 'WhatsApp', emotion: 'Curiosidade' },
    { phase: 'Uso', action: 'Testa no intervalo', touchpoint: 'Celular', emotion: 'Pressa' },
  ],
};

describe('isDetailedPersona / personaTypeLabel', () => {
  it('reconhece persona detalhada pelo type ou pela presença de OCEAN', () => {
    expect(isDetailedPersona(detailed)).toBe(true);
    expect(isDetailedPersona({ ...proto, ocean: detailed.ocean })).toBe(true);
    expect(isDetailedPersona(proto)).toBe(false);
    expect(isDetailedPersona(null)).toBe(false);
  });

  it('usa rótulos descritivos (detalhamento não é confiança)', () => {
    expect(personaTypeLabel(proto)).toBe('Proto-persona (esboço)');
    expect(personaTypeLabel(detailed)).toBe('Perfil detalhado');
  });
});

describe('renderPersonaCardBody — conteúdo', () => {
  it('mostra identidade, citação e JTBD da proto-persona', () => {
    const root = mount(renderPersonaCardBody(proto));
    expect(root.querySelector('.persona-card-name').textContent).toBe('Marina Alves');
    expect(root.querySelector('.persona-card-meta').textContent).toContain('34 anos');
    expect(root.querySelector('.persona-card-quote').textContent).toContain('menos abas abertas');
    expect(root.textContent).toContain('Organizar as aulas sem perder o domingo.');
    expect(root.textContent).toContain('Ganhar tempo');
    expect(root.textContent).toContain('Ferramentas espalhadas');
  });

  it('usa selo "Esboço (hipótese)" e esconde blocos exclusivos de persona detalhada', () => {
    const root = mount(renderPersonaCardBody(proto));
    expect(root.querySelector('.badge-hypothesis')).not.toBeNull();
    expect(root.querySelector('.badge-hypothesis').textContent).toBe('Esboço (hipótese)');
    expect(root.querySelector('.badge-detailed')).toBeNull();
    expect(root.querySelector('svg')).toBeNull();
    expect(root.textContent).not.toContain('Micro-Jornada');
    expect(root.textContent).not.toContain('Comportamento');
    expect(root.textContent).not.toContain('Psicografia');
  });

  it('renderiza OCEAN, comportamento, jornada e selo "Perfil detalhado"', () => {
    const root = mount(renderPersonaCardBody(detailed));
    expect(root.querySelector('.badge-detailed')).not.toBeNull();
    expect(root.querySelector('.badge-detailed').textContent).toBe('Perfil detalhado');
    expect(root.querySelector('.persona-tile-ocean svg')).not.toBeNull();
    expect(root.textContent).toContain('Curiosa, mas avessa a mudanças bruscas.');
    expect(root.textContent).toContain('Aprende por tentativa e erro.');
    expect(root.textContent).toContain('Prevenção de erros');
    expect(root.textContent).toContain('Micro-Jornada');
    expect(root.textContent).toContain('Descoberta');
    expect(root.textContent).toContain('Uso'); // etapa veio de `phase`
    expect(root.textContent).toContain('WhatsApp');
  });

  it('mostra os traços OCEAN em faixas e valores legíveis (alternativa ao radar)', () => {
    const root = mount(renderPersonaCardBody(detailed));
    const list = root.querySelector('.ocean-list');
    expect(list).not.toBeNull();
    expect(list.getAttribute('aria-label')).toContain('Big Five');
    const items = [...list.querySelectorAll('li')].map(li => li.textContent.replace(/\s+/g, ' ').trim());
    expect(items).toHaveLength(5);
    expect(items[0]).toBe('Abertura alta · 72');
    expect(items[2]).toBe('Extroversão média · 41');
    // O gráfico é decorativo: quem usa leitor de tela recebe a lista
    expect(root.querySelector('.persona-tile-ocean [aria-hidden="true"] svg')).not.toBeNull();
  });

  it('avisa que o perfil é sintético e não é medição psicométrica', () => {
    const html = renderPersonaCardBody(detailed);
    expect(html).toContain('persona-card-note');
    expect(html).toContain('não é medição psicométrica');
  });

  it('não mostra idade 0 (campo desconhecido não vira dado)', () => {
    const root = mount(renderPersonaCardBody({ ...proto, age: 0 }));
    expect(root.querySelector('.persona-card-meta').textContent).not.toContain('0 anos');
    expect(root.querySelector('.persona-card-meta').textContent).toContain('Professora');
  });

  it('omite a bio quando ela não existe', () => {
    const root = mount(renderPersonaCardBody({ ...detailed, bio: '' }));
    expect(root.querySelector('.persona-card-bio')).toBeNull();
    expect(root.textContent).not.toContain('undefined');
  });

  it('não imprime undefined/null quando campos faltam', () => {
    const root = mount(renderPersonaCardBody({ type: 'detailed', ocean: detailed.ocean }));
    expect(root.textContent).not.toContain('undefined');
    expect(root.textContent).not.toContain('null');
    expect(root.querySelector('.persona-card-name')).not.toBeNull();
    expect(root.querySelector('.persona-card-meta')).toBeNull();
    expect(root.querySelector('.persona-card-quote')).toBeNull();
  });

  it('tolera persona vazia sem lançar erro', () => {
    expect(() => renderPersonaCardBody({})).not.toThrow();
    expect(() => renderPersonaCardBody(null)).not.toThrow();
  });

  it('protege contra campos com tipo inesperado (lista que não é array)', () => {
    const html = renderPersonaCardBody({ ...proto, goals: 'não é lista', journey: 'x', nielsen_priorities: 3 });
    const root = mount(html);
    expect(root.textContent).toContain('Marina Alves');
    expect(() => root.textContent).not.toThrow();
  });
});

describe('renderPersonaCardBody — sanitização', () => {
  const evil = '<img src=x onerror="alert(1)"><script>alert(2)</script>';

  it('escapa HTML injetado em campos de texto e listas', () => {
    const root = mount(renderPersonaCardBody({
      ...detailed,
      name: evil,
      quote: evil,
      bio: evil,
      goals: [evil],
      journey: [{ stage: evil, action: evil, touchpoint: evil, emotion: evil }],
      nielsen_priorities: [evil],
      ocean_narrative: evil,
    }));
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('script')).toBeNull();
    expect(root.querySelectorAll('[onerror]').length).toBe(0);
    // O markup aparece como TEXTO escapado, não como elemento
    expect(root.innerHTML).toContain('&lt;img src=x onerror=');
    expect(root.textContent).toContain('<img src=x onerror="alert(1)">');
  });

  it('não destrói o objeto original da persona', () => {
    const original = { ...detailed, name: '<b>Marina</b>' };
    renderPersonaCardBody(original);
    expect(original.name).toBe('<b>Marina</b>');
  });
});

describe('renderPersonaCardHTML', () => {
  it('monta a barra com título e ações quando pedido', () => {
    const root = mount(renderPersonaCardHTML(proto, {
      heading: 'Proto-Persona',
      actionsHTML: '<button id="btn-save-persona">Salvar</button>',
    }));
    expect(root.querySelector('.persona-card-bar h2').textContent).toBe('Proto-Persona');
    expect(root.querySelector('#btn-save-persona')).not.toBeNull();
    expect(root.querySelector('.card.persona-card')).not.toBeNull();
  });

  it('não cria barra quando não há título nem ações', () => {
    const root = mount(renderPersonaCardHTML(proto));
    expect(root.querySelector('.persona-card-bar')).toBeNull();
    expect(root.querySelector('.persona-card-name')).not.toBeNull();
  });

  it('escapa o título recebido', () => {
    const root = mount(renderPersonaCardHTML(proto, { heading: '<img src=x onerror=alert(1)>' }));
    expect(root.querySelector('.persona-card-bar img')).toBeNull();
    expect(root.querySelector('.persona-card-bar h2').textContent).toContain('<img');
  });
});


describe('card e a calibração epistêmica (T5/T8/T4)', () => {
  const withHypotheses = {
    ...detailed,
    premises: ['Assumi que ela usa WhatsApp no trabalho.', 'Assumi acesso a celular pessoal.'],
    heuristic_risks: [
      { heuristic: 'Prevenção de erros', because: 'ela já perdeu uma planilha e teme repetir' },
      { heuristic: 'Visibilidade do status', because: '' },
    ],
    ocean_method: 'mini-ipip',
  };

  it('mostra premissas também em proto-personas', () => {
    expect(renderPersonaCardBody({ ...proto, premises: ['assumi o contexto'] })).toContain('assumi o contexto');
  });

  it('mostra as premissas com aviso de que não são fatos', () => {
    const html = renderPersonaCardBody(withHypotheses);
    expect(html).toContain('Premissas (assumidas sem evidência)');
    expect(html).toContain('Assumi que ela usa WhatsApp no trabalho.');
    expect(html).toContain('valide com usuários reais');
  });

  it('separa riscos de heurística do perfil e mostra a justificativa', () => {
    const html = renderPersonaCardBody(withHypotheses);
    expect(html).toContain('Riscos de usabilidade sugeridos');
    expect(html).toContain('Prevenção de erros');
    expect(html).toContain('ela já perdeu uma planilha');
    expect(html).toContain('não traços da persona');
    expect(html).not.toContain('Heurísticas de Interface Priorizadas');
  });

  it('converte nielsen_priorities antigo em riscos sem justificativa', () => {
    const html = renderPersonaCardBody({ ...detailed, heuristic_risks: undefined });
    expect(html).toContain('Riscos de usabilidade sugeridos');
    expect(html).toContain('Visibilidade do status');
  });

  it('informa a origem do OCEAN', () => {
    expect(renderPersonaCardBody(withHypotheses)).toContain('mini-IPIP');
    expect(renderPersonaCardBody({ ...detailed, ocean_method: 'declarado' })).toContain('informados pela pessoa');
    expect(renderPersonaCardBody(detailed)).toContain('Origem do OCEAN não registrada');
  });
});


describe('jobs priorizados e jornada com intensidade (T6/T7)', () => {
  const persona = {
    ...detailed,
    jtbd: 'Achar material antigo sem revirar tudo',
    jobs: [
      { job: 'Achar material antigo sem revirar tudo', importance: 5, satisfaction: 2, opportunity: 8 },
      { job: 'Fechar o mês sem retrabalho', importance: 4, satisfaction: 4, opportunity: 4 },
    ],
    journey: [
      { stage: 'Onboarding', action: 'Recebe convite', touchpoint: 'WhatsApp', emotion: 'Curiosidade', intensity: 5 },
      { stage: 'Retenção', action: 'Volta na semana seguinte', touchpoint: 'Celular', emotion: 'Pressa', intensity: 2 },
    ],
  };

  it('mostra o job principal com oportunidade e os demais priorizados', () => {
    const html = renderPersonaCardBody(persona);
    expect(html).toContain('Oportunidade 8/9');
    expect(html).toContain('importância 5');
    expect(html).toContain('Outros jobs (por oportunidade)');
    expect(html).toContain('Fechar o mês sem retrabalho');
    expect(html).toContain('oportunidade 4/9');
    expect(html).toContain('não medida de mercado');
  });

  it('avisa quando o job antigo não tem notas', () => {
    const html = renderPersonaCardBody({ ...detailed, jobs: [{ job: 'Organizar aulas', importance: null, satisfaction: null, opportunity: null }] });
    expect(html).toContain('Jobs sem notas de importância/satisfação');
    expect(html).not.toContain('class="job-opportunity"');
  });

  it('desenha a curva e mostra a intensidade de cada estágio', () => {
    const host = document.createElement('div');
    host.innerHTML = renderPersonaCardBody(persona);
    const curve = host.querySelector('.journey-curve');
    expect(curve).not.toBeNull();
    expect(curve.getAttribute('aria-hidden')).toBe('true');
    expect(host.textContent).toContain('intensidade 5/5');
    expect(host.textContent).toContain('intensidade 2/5');
  });
});


describe('recorte do estudo no card (T9)', () => {
  it('mostra o recorte declarado com o aviso de não representatividade', () => {
    const html = renderPersonaCardBody({
      ...detailed,
      study_frame: { region: 'Nordeste urbano', income: '2 a 5 salários', accessibility: 'usa leitor de tela' },
    });
    expect(html).toContain('Recorte do estudo');
    expect(html).toContain('Nordeste urbano');
    expect(html).toContain('2 a 5 salários');
    expect(html).toContain('usa leitor de tela');
    expect(html).toContain('não representa a população');
  });

  it('avisa quando não há recorte declarado', () => {
    const html = renderPersonaCardBody(detailed);
    expect(html).toContain('Sem recorte declarado');
    expect(html).toContain('não representa a população');
  });

  it('escapa o recorte antes de entrar no HTML', () => {
    const html = renderPersonaCardBody({ ...detailed, study_frame: { region: '<img src=x onerror=1>' } });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
});

describe('plano do estudo no card (T18)', () => {
  it('mostra pergunta, objetivo e tamanho do roteiro', () => {
    const html = renderPersonaCardBody({
      ...detailed,
      study: {
        question: 'Como professoras decidem adotar uma ferramenta?',
        objective: 'Entender a decisão',
        guide: ['Como é a semana?', 'O que frustra?'],
      },
    });
    expect(html).toContain('Pergunta:');
    expect(html).toContain('Como professoras decidem adotar uma ferramenta?');
    expect(html).toContain('Objetivo:');
    expect(html).toContain('Roteiro com 2 perguntas');
    expect(html).toContain('não é evidência de usuários reais');
  });

  it('não renderiza a seção quando não há plano', () => {
    const html = renderPersonaCardBody(detailed);
    expect(html).not.toContain('persona-card-study');
    expect(html).not.toContain('Roteiro com');
  });
});
