import { describe, it, expect } from 'vitest';
import {
  normalizeOcean,
  normalizeLiteracy,
  validatePersona,
  validateProtopersona,
  validateTrendPanel,
  validateWizardProfile,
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
