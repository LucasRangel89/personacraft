import { describe, it, expect } from 'vitest';
import {
  normalizeOcean,
  normalizeLiteracy,
  validatePersona,
  validateProtopersona,
  validateTrendPanel,
  validateWizardProfile,
  validateMiniIPIPAnswers,
  validatePersonaField,
  validateFactList,
} from '../src/core/schemas.js';

describe('normalizeOcean', () => {
  it('reescala dados antigos em 0-10 para 0-100', () => {
    expect(normalizeOcean({ openness: 7, conscientiousness: 3, extraversion: 9, agreeableness: 5, neuroticism: 1 }))
      .toEqual({ openness: 70, conscientiousness: 30, extraversion: 90, agreeableness: 50, neuroticism: 10 });
  });

  it('mantém valores já em 0-100', () => {
    expect(normalizeOcean({ openness: 72, conscientiousness: 41, extraversion: 63, agreeableness: 55, neuroticism: 38 }))
      .toEqual({ openness: 72, conscientiousness: 41, extraversion: 63, agreeableness: 55, neuroticism: 38 });
  });

  it('limita à faixa 0-100 e usa 50 quando falta o valor', () => {
    const ocean = normalizeOcean({ openness: 140, conscientiousness: -20 });
    expect(ocean.openness).toBe(100);
    expect(ocean.conscientiousness).toBe(0);
    expect(ocean.extraversion).toBe(50);
  });

  it('escala explícita 0-10 multiplica por 10 mesmo com valores altos', () => {
    expect(normalizeOcean({ openness: 8, conscientiousness: 6 }, { scale: '0-10' }))
      .toEqual({ openness: 80, conscientiousness: 60, extraversion: 100, agreeableness: 100, neuroticism: 100 });
  });

  it('escala explícita 0-100 não reescala nada', () => {
    expect(normalizeOcean({ openness: 8, conscientiousness: 60 }, { scale: '0-100' }).openness).toBe(8);
  });

  it('em auto, payload misto é tratado como 0-100 (nunca por valor)', () => {
    const ocean = normalizeOcean({ openness: 8, conscientiousness: 60, extraversion: 41, agreeableness: 80, neuroticism: 55 });
    expect(ocean.openness).toBe(8);
    expect(ocean.conscientiousness).toBe(60);
  });

  it('não quebra com entrada ausente ou inválida', () => {
    expect(normalizeOcean(undefined)).toEqual({ openness: 50, conscientiousness: 50, extraversion: 50, agreeableness: 50, neuroticism: 50 });
    expect(normalizeOcean('abc').openness).toBe(50);
  });
});

describe('normalizeLiteracy', () => {
  it('aceita variações com e sem acento', () => {
    expect(normalizeLiteracy('Avançado')).toBe('avançado');
    expect(normalizeLiteracy('avançado')).toBe('avançado');
    expect(normalizeLiteracy('iniciante')).toBe('iniciante');
    expect(normalizeLiteracy('Intermediario')).toBe('intermediário');
    expect(normalizeLiteracy(undefined)).toBe('intermediário');
  });
});

describe('validatePersona', () => {
  it('preenche defaults e normaliza listas/jornada', () => {
    const persona = validatePersona({
      name: '  Ana Souza ',
      age: '34',
      ocean: { openness: 8, conscientiousness: 4, extraversion: 6, agreeableness: 5, neuroticism: 3 },
      pains: ['dor 1', '', 3],
      goals: 'objetivo único',
      journey: [{ stage: 'Descoberta', action: 'busca no Google' }, null],
    });

    expect(persona.name).toBe('Ana Souza');
    expect(persona.age).toBe(34);
    expect(persona.profession).toBe('Profissional');
    expect(persona.pains).toEqual(['dor 1']);
    expect(persona.goals).toEqual(['objetivo único']);
    expect(persona.ocean.openness).toBe(80);
    expect(persona.journey).toHaveLength(1);
    expect(persona.journey[0].touchpoint).toBe('');
    expect(persona.type).toBe('detailed');
  });

  it('exige nome', () => {
    expect(() => validatePersona({ age: 30 })).toThrow(/name/);
  });

  it('idade ausente vira null (não 0)', () => {
    expect(validatePersona({ name: 'Ana' }).age).toBeNull();
    expect(validatePersona({ name: 'Ana', age: '' }).age).toBeNull();
    expect(validatePersona({ name: 'Ana', age: 'abc' }).age).toBeNull();
    expect(validatePersona({ name: 'Ana', age: 0 }).age).toBeNull();
    expect(validatePersona({ name: 'Ana', age: 34 }).age).toBe(34);
  });
});

describe('validateProtopersona', () => {
  it('não inventa OCEAN nem jornada', () => {
    const proto = validateProtopersona({ name: 'João', pains: ['x'] });
    expect(proto).not.toHaveProperty('ocean');
    expect(proto.type).toBe('protopersona');
  });
});

describe('validateWizardProfile', () => {
  it('inclui OCEAN normalizado', () => {
    expect(validateWizardProfile({ name: 'Bia', ocean: { openness: 9 } }).ocean.openness).toBe(90);
  });
});

describe('validateTrendPanel', () => {
  const base = { name: 'Ana', profession: 'Analista', age: 30, location: 'POA', ocean: { openness: 9 } };

  it('aceita array direto e normaliza arquétipos', () => {
    const panel = validateTrendPanel([
      { ...base, archetype: 'cético' },
      { ...base, archetype: 'Pragmático' },
      { ...base, archetype: 'Early Adopter' },
    ]);
    expect(panel.map(p => p.archetype)).toEqual(['cetico', 'pragmatico', 'entusiasta']);
    expect(panel[0].ocean.openness).toBe(90);
  });

  it('idade ausente no painel vira null', () => {
    const panel = validateTrendPanel([
      { name: 'Ana', archetype: 'entusiasta' },
      { name: 'Bia', archetype: 'pragmatico' },
      { name: 'Caio', archetype: 'cetico' },
    ]);
    expect(panel[0].age).toBeNull();
  });

  it('desembrulha { personas: [...] }', () => {
    const panel = validateTrendPanel({ personas: [{ ...base, archetype: 'entusiasta' }, { ...base, archetype: 'conservador' }, { ...base, archetype: 'especialista' }] });
    expect(panel).toHaveLength(3);
  });

  it('rejeita painel insuficiente para acionar a correção', () => {
    expect(() => validateTrendPanel([{ ...base, archetype: 'entusiasta' }])).toThrow(/5 personas/);
    expect(() => validateTrendPanel(null)).toThrow(/array/);
    // personas sem nome são descartadas
    expect(() => validateTrendPanel([{ archetype: 'entusiasta' }, { archetype: 'cetico' }])).toThrow();
  });
});


describe('campos de hipótese: premissas e riscos (T5/T8)', () => {
  it('normaliza premissas como lista de strings não vazias', () => {
    const persona = validatePersona({ name: 'Ana', premises: ['assumi X', '', 3, 'assumi Y'] });
    expect(persona.premises).toEqual(['assumi X', 'assumi Y']);
    expect(validatePersona({ name: 'Ana' }).premises).toEqual([]);
  });

  it('aceita riscos de usabilidade estruturados', () => {
    const persona = validatePersona({
      name: 'Ana',
      heuristic_risks: [{ heuristic: 'Prevenção de erros', because: 'medo de apagar dados' }, { heuristic: '', because: 'x' }],
    });
    expect(persona.heuristic_risks).toEqual([{ heuristic: 'Prevenção de erros', because: 'medo de apagar dados' }]);
  });

  it('converte nielsen_priorities legado em riscos sem justificativa', () => {
    const persona = validatePersona({ name: 'Ana', nielsen_priorities: ['Visibilidade do status'] });
    expect(persona.heuristic_risks).toEqual([{ heuristic: 'Visibilidade do status', because: '' }]);
  });

  it('descarta riscos inválidos e limita a cinco', () => {
    const persona = validatePersona({
      name: 'Ana',
      heuristic_risks: [null, 3, { because: 'sem nome' }, ...Array.from({ length: 8 }, (_, i) => ({ heuristic: `H${i}`, because: 'porque' }))],
    });
    expect(persona.heuristic_risks).toHaveLength(5);
    expect(persona.heuristic_risks[0]).toEqual({ heuristic: 'H0', because: 'porque' });
  });
});

describe('origem do OCEAN (T4)', () => {
  it('assume "estimado" quando o método não veio ou é desconhecido', () => {
    expect(validatePersona({ name: 'Ana' }).ocean_method).toBe('estimado');
    expect(validatePersona({ name: 'Ana', ocean_method: 'chute' }).ocean_method).toBe('estimado');
  });

  it('preserva métodos conhecidos', () => {
    expect(validatePersona({ name: 'Ana', ocean_method: 'mini-ipip' }).ocean_method).toBe('mini-ipip');
    expect(validatePersona({ name: 'Ana', ocean_method: 'declarado' }).ocean_method).toBe('declarado');
  });
});

describe('validateMiniIPIPAnswers', () => {
  it('aceita 20 inteiros de 1 a 5 (array ou { answers })', () => {
    const answers = Array.from({ length: 20 }, (_, i) => (i % 5) + 1);
    expect(validateMiniIPIPAnswers(answers)).toEqual({ answers });
    expect(validateMiniIPIPAnswers({ answers })).toEqual({ answers });
  });

  it('rejeita lote incompleto, valores fora da escala e decimais', () => {
    expect(() => validateMiniIPIPAnswers(Array(19).fill(3))).toThrow(/20 itens/);
    expect(() => validateMiniIPIPAnswers(Array(20).fill(0))).toThrow(/1 a 5/);
    expect(() => validateMiniIPIPAnswers(Array(20).fill(2.5))).toThrow(/inteiro/);
    expect(() => validateMiniIPIPAnswers({})).toThrow(/20 itens/);
  });
});

describe('validatePersonaField', () => {
  it('aceita apenas { value } não vazio', () => {
    expect(validatePersonaField({ value: '  nova citação ' })).toEqual({ value: 'nova citação' });
    expect(() => validatePersonaField({ value: '' })).toThrow(/value/);
    expect(() => validatePersonaField({})).toThrow(/value/);
  });
});


describe('jobs com oportunidade (T6)', () => {
  it('normaliza jobs, calcula oportunidade e ordena pelo maior score', () => {
    const persona = validatePersona({
      name: 'Ana',
      jtbd: 'Fechar o mês sem retrabalho',
      jobs: [
        { job: 'Fechar o mês', importance: 4, satisfaction: 4 },
        { job: 'Achar material antigo', importance: 5, satisfaction: 2 },
      ],
    });

    expect(persona.jobs).toHaveLength(2);
    expect(persona.jobs[0]).toMatchObject({ job: 'Achar material antigo', opportunity: 8 });
    expect(persona.jobs[1].opportunity).toBe(4);
    expect(persona.jtbd).toBe('Fechar o mês sem retrabalho');
  });

  it('cria um job sem notas a partir do jtbd legado', () => {
    const persona = validatePersona({ name: 'Ana', jtbd: 'Quando X, quero Y' });
    expect(persona.jobs).toEqual([{ job: 'Quando X, quero Y', importance: null, satisfaction: null, opportunity: null }]);
  });

  it('usa o primeiro job quando não há jtbd', () => {
    const persona = validatePersona({ name: 'Ana', jobs: [{ job: 'Organizar aulas', importance: 3, satisfaction: 1 }] });
    expect(persona.jtbd).toBe('Organizar aulas');
  });
});

describe('jornada com intensidade (T7)', () => {
  it('aceita estágios customizados e intensidade ausente (default 3)', () => {
    const persona = validatePersona({
      name: 'Ana',
      journey: [
        { stage: 'Onboarding', action: 'Recebe convite', emotion: 'Curiosidade', intensity: 5 },
        { stage: 'Retenção', action: 'Volta na semana seguinte', emotion: 'Pressa' },
      ],
    });

    expect(persona.journey.map(s => s.stage)).toEqual(['Onboarding', 'Retenção']);
    expect(persona.journey[0].intensity).toBe(5);
    expect(persona.journey[1].intensity).toBe(3);
  });

  it('limita a intensidade a 1-5 e arredonda', () => {
    const persona = validatePersona({
      name: 'Ana',
      journey: [
        { action: 'A', emotion: 'X', intensity: 9 },
        { action: 'B', emotion: 'Y', intensity: 0 },
        { action: 'C', emotion: 'Z', intensity: 3.6 },
      ],
    });
    expect(persona.journey.map(s => s.intensity)).toEqual([5, 1, 4]);
  });
});

describe('validateFactList (T3)', () => {
  it('aceita lista de fatos e limita a três', () => {
    expect(validateFactList({ facts: ['a', '', 'b', 'c', 'd'] })).toEqual({ facts: ['a', 'b', 'c'] });
  });

  it('rejeita resposta sem array de fatos', () => {
    expect(() => validateFactList({})).toThrow(/facts/);
    expect(() => validateFactList({ facts: 'texto' })).toThrow(/facts/);
  });
});


describe('recorte do estudo (T9)', () => {
  it('normaliza região, renda e acessibilidade e aceita chaves em português', () => {
    const persona = validatePersona({
      name: 'Ana',
      study_frame: { regiao: ' Nordeste urbano ', renda: '2 a 5 salários', acessibilidade: 'baixa visão' },
    });
    expect(persona.study_frame).toEqual({
      region: 'Nordeste urbano',
      income: '2 a 5 salários',
      accessibility: 'baixa visão',
    });
  });

  it('devolve recorte vazio quando ausente (nunca inventa)', () => {
    expect(validatePersona({ name: 'Ana' }).study_frame).toEqual({ region: '', income: '', accessibility: '' });
    expect(validateProtopersona({ name: 'Ana' }).study_frame).toEqual({ region: '', income: '', accessibility: '' });
  });

  it('lê recorte também em proto-persona', () => {
    expect(validateProtopersona({ name: 'Ana', study_frame: { region: 'Sul' } }).study_frame.region).toBe('Sul');
  });
});

describe('desenho do estudo no schema (T18)', () => {
  it('normaliza pergunta, objetivo e roteiro', () => {
    const persona = validatePersona({
      name: 'Marina',
      study: { pergunta: ' Como decide? ', objetivo: 'Entender', roteiro: ['a', ' a ', 'b'] },
    });
    expect(persona.study).toEqual({ question: 'Como decide?', objective: 'Entender', guide: ['a', 'b'] });
  });

  it('sem estudo devolve campos vazios', () => {
    expect(validatePersona({ name: 'Ana' }).study).toEqual({ question: '', objective: '', guide: [] });
  });
});

describe('versão e promptVersion no schema (T17)', () => {
  it('normaliza versão, prompt e histórico', () => {
    const persona = validatePersona({
      name: 'Marina',
      version: '3',
      promptVersion: ' persona-2026-11 ',
      history: [{ version: 2, savedAt: '2026-01-01', snapshot: { name: 'Marina', quote: 'v2' } }],
    });
    expect(persona.version).toBe(3);
    expect(persona.promptVersion).toBe('persona-2026-11');
    expect(persona.history).toHaveLength(1);
    expect(persona.history[0].snapshot.quote).toBe('v2');
  });

  it('defaults seguros para dados antigos', () => {
    const persona = validatePersona({ name: 'Ana' });
    expect(persona.version).toBe(1);
    expect(persona.promptVersion).toBe('');
    expect(persona.history).toEqual([]);
    expect(validateProtopersona({ name: 'Ana' }).version).toBe(1);
  });
});
