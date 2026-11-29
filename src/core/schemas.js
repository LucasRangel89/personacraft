/* ═══════════════════════════════════════════
   PersonaCraft — Contratos de dados da IA
   ═══════════════════════════════════════════

   Validadores leves (sem dependências) usados por `callAIJSON`.
   Eles normalizam o que o modelo devolveu em vez de simplesmente quebrar:
   - campos de texto → string (default quando ausente);
   - listas → arrays de strings não vazias;
   - OCEAN → sempre 0-100 (aceita 0-10 de dados antigos) e inteiro;
   - arquétipos de tendência → chaves canônicas.

   Quando falta algo estrutural (nome, lista de personas), lançamos erro para
   que `callAIJSON` peça uma correção ao modelo.
*/

import { normalizeStudy } from './study.js';
import { normalizeHistory } from './persona-history.js';
import { normalizeJobs } from '../utils/jtbd.js';

export const OCEAN_KEYS = ['openness', 'conscientiousness', 'extraversion', 'agreeableness', 'neuroticism'];

export const TREND_ARCHETYPES = ['entusiasta', 'pragmatico', 'conservador', 'cetico', 'especialista'];

/** Como o OCEAN foi obtido — mostrado no card e exportado junto com o perfil. */
export const OCEAN_METHODS = ['mini-ipip', 'declarado', 'estimado'];

const ARCHETYPE_ALIASES = {
  entusiasta: 'entusiasta',
  entusiastas: 'entusiasta',
  'early adopter': 'entusiasta',
  earlyadopter: 'entusiasta',
  pragmatico: 'pragmatico',
  pragmatica: 'pragmatico',
  pragmaticos: 'pragmatico',
  mainstream: 'pragmatico',
  conservador: 'conservador',
  conservadora: 'conservador',
  conservadores: 'conservador',
  late: 'conservador',
  cetico: 'cetico',
  cetica: 'cetico',
  ceticos: 'cetico',
  laggard: 'cetico',
  especialista: 'especialista',
  especialistas: 'especialista',
  expert: 'especialista',
};

/** Remove acentos e normaliza caixa para comparar chaves. */
export function slugify(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const asString = (value, fallback = '') => {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
};

const asNumber = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : fallback;
};

/** Idade é opcional: ausente/inválida vira null (nunca 0, que viraria dado falso). */
const asAge = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
};

/**
 * Riscos de usabilidade ligados a uma dor (T8).
 * Aceita o formato novo `{ heuristic, because }` e o legado `nielsen_priorities`
 * (lista de strings), para personas antigas continuarem abrindo.
 */
const asHeuristicRisks = (value) => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return { heuristic: item.trim(), because: '' };
      if (item && typeof item === 'object') {
        return {
          heuristic: asString(item.heuristic || item.heuristica || item.name),
          because: asString(item.because || item.why || item.justificativa),
        };
      }
      return null;
    })
    .filter(risk => risk && risk.heuristic)
    .slice(0, 5);
};

const asList = (value) => {
  if (Array.isArray(value)) {
    return value
      .map(item => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return value.split(/\n|;|•|\u2022/).map(s => s.trim()).filter(Boolean);
  }
  return [];
};

/**
 * Converte OCEAN para 0-100 inteiro — **fonte única** usada por schema, prompts e UI.
 *
 * @param {object} ocean
 * @param {{ scale?: 'auto' | '0-10' | '0-100' }} [options]
 *   - `'0-10'`: multiplica por 10 (dados antigos, wizard antigo);
 *   - `'0-100'`: apenas limita à faixa;
 *   - `'auto'` (padrão): usa 0-10 apenas quando **todos** os traços são ≤ 10.
 *     É uma heurística de compatibilidade com dados legados/backup — nunca para
 *     decidir *por valor*, o que fazia o mesmo dado valer 8 ou 80 dependendo da tela.
 */
export function normalizeOcean(ocean, { scale = 'auto' } = {}) {
  const source = (ocean && typeof ocean === 'object') ? ocean : {};
  const numbers = OCEAN_KEYS.map(key => Number(source[key]));
  const valid = numbers.filter(Number.isFinite);
  const looksLikeTenScale = scale === '0-10'
    || (scale === 'auto' && valid.length > 0 && valid.every(n => n >= 0 && n <= 10));

  const out = {};
  OCEAN_KEYS.forEach((key, index) => {
    const raw = valid.includes(numbers[index]) ? numbers[index] : 50;
    const scaled = looksLikeTenScale ? raw * 10 : raw;
    out[key] = Math.max(0, Math.min(100, Math.round(scaled)));
  });
  return out;
}

/** Aceita "iniciante/mediunário/avançado" com ou sem acento. */
export function normalizeLiteracy(value) {
  const slug = slugify(value);
  if (slug.startsWith('inic') || slug.startsWith('begin') || slug.startsWith('low')) return 'iniciante';
  if (slug.startsWith('avan') || slug.startsWith('adv') || slug.startsWith('high')) return 'avançado';
  return 'intermediário';
}

/**
 * Intensidade emocional do estágio (T7): 1-5, default 3 quando ausente.
 * O default é uma aproximação declarada, não uma medida — o card mostra o valor.
 */
const asIntensity = (value) => {
  if (value === null || value === undefined || value === '') return 3;
  const n = Number(value);
  if (!Number.isFinite(n)) return 3;
  return Math.max(1, Math.min(5, Math.round(n)));
};

const normalizeJourney = (journey) => {
  if (!Array.isArray(journey)) return [];
  return journey
    .filter(step => step && typeof step === 'object')
    .map(step => ({
      stage: asString(step.stage || step.phase, 'Etapa'),
      action: asString(step.action),
      touchpoint: asString(step.touchpoint),
      emotion: asString(step.emotion),
      intensity: asIntensity(step.intensity ?? step.intensidade),
    }))
    .filter(step => step.action || step.emotion);
};

/**
 * Recorte do estudo (T9): região, faixa de renda e contexto de acessibilidade.
 * Opcional e declarado pelo pesquisador; o card avisa que não é amostragem.
 */
const normalizeFrame = (value) => {
  const src = (value && typeof value === 'object') ? value : {};
  return {
    region: asString(src.region ?? src.regiao),
    income: asString(src.income ?? src.income_range ?? src.renda),
    accessibility: asString(src.accessibility ?? src.acessibilidade),
  };
};

/** Campos comuns a todos os perfis. */
function normalizeBase(src) {
  const name = asString(src.name);
  if (!name) throw new Error('campo "name" ausente');
  return {
    name,
    age: asAge(src.age),
    profession: asString(src.profession, 'Profissional'),
    location: asString(src.location, 'Brasil'),
    quote: asString(src.quote),
    emoji: asString(src.emoji, '👤'),
    goals: asList(src.goals),
    pains: asList(src.pains),
    jtbd: asString(src.jtbd),
    // T17: versão do item e do prompt que o gerou + histórico de edições
    version: Number.isFinite(Number(src.version)) && Number(src.version) > 0
      ? Math.floor(Number(src.version))
      : 1,
    promptVersion: asString(src.promptVersion),
    history: normalizeHistory(src.history),
  };
}

/**
 * Persona detalhada (wizard / entrevista): inclui OCEAN, bio, jornada e heurísticas.
 * Campos ausentes recebem defaults em vez de derrubar o fluxo.
 */
export function validatePersona(data) {
  const src = (data && typeof data === 'object') ? data : {};
  const base = normalizeBase(src);
  const explicitRisks = asHeuristicRisks(src.heuristic_risks);

  const jobs = normalizeJobs(src.jobs, { fallbackJtbd: base.jtbd });

  return {
    ...base,
    // `jtbd` continua sendo o job principal (compatível com prompts e relatórios)
    jtbd: base.jtbd || jobs[0]?.job || '',
    jobs,
    study_frame: normalizeFrame(src.study_frame),
    study: normalizeStudy(src.study),
    bio: asString(src.bio),
    ocean: normalizeOcean(src.ocean),
    ocean_method: OCEAN_METHODS.includes(src.ocean_method) ? src.ocean_method : 'estimado',
    ocean_narrative: asString(src.ocean_narrative),
    digital_literacy: normalizeLiteracy(src.digital_literacy),
    mental_model: asString(src.mental_model),
    motivations: asList(src.motivations),
    premises: asList(src.premises),
    // Formato atual; se só veio o legado, converte as strings em riscos sem justificativa.
    heuristic_risks: explicitRisks.length
      ? explicitRisks
      : asHeuristicRisks(asList(src.nielsen_priorities)),
    journey: normalizeJourney(src.journey),
    type: src.type === 'protopersona' ? 'protopersona' : 'detailed',
  };
}

/** Proto-persona (gerador rápido): sem OCEAN, jornada ou heurísticas. */
export function validateProtopersona(data) {
  const src = (data && typeof data === 'object') ? data : {};
  const base = normalizeBase(src);

  return {
    ...base,
    digital_literacy: normalizeLiteracy(src.digital_literacy),
    premises: asList(src.premises),
    study_frame: normalizeFrame(src.study_frame),
    type: 'protopersona',
  };
}

/** Perfil preenchido pelo "magic fill" do wizard (passo 1). */
export function validateWizardProfile(data) {
  const src = (data && typeof data === 'object') ? data : {};
  const base = normalizeBase(src);

  return {
    ...base,
    motivations: asList(src.motivations),
    ocean: normalizeOcean(src.ocean),
  };
}

/** Painel de tendências: array (ou { personas: [...] }) com ≥ 3 arquétipos. */
export function validateTrendPanel(data) {
  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.panel)
      ? data.panel
      : Array.isArray(data?.personas)
        ? data.personas
        : null;

  if (!list) throw new Error('esperado um array de personas no painel');

  const panel = list
    .filter(item => item && typeof item === 'object')
    .map(item => {
      const archetype = ARCHETYPE_ALIASES[slugify(item.archetype)] || 'pragmatico';
      return {
        archetype,
        name: asString(item.name),
        age: asAge(item.age),
        profession: asString(item.profession, 'Profissional'),
        location: asString(item.location, 'Brasil'),
        bio: asString(item.bio),
        quote: asString(item.quote),
        ocean: normalizeOcean(item.ocean),
        digital_literacy: normalizeLiteracy(item.digital_literacy),
        pains: asList(item.pains),
        emoji: asString(item.emoji, '👤'),
      };
    })
    .filter(persona => persona.name);

  if (panel.length < 3) {
    throw new Error(`esperado um painel com 5 personas, recebidas ${panel.length} válidas`);
  }

  // Aceita 3-5 perfis válidos; não inventa personas para "completar" o painel
  return panel.slice(0, 5);
}

/**
 * Respostas do mini-IPIP (T4): 20 inteiros de 1 a 5, na ordem do inventário.
 * Qualquer resposta fora disso invalida o lote — melhor refazer do que pontuar errado.
 */
export function validateMiniIPIPAnswers(data) {
  const answers = Array.isArray(data) ? data : data?.answers;
  if (!Array.isArray(answers) || answers.length !== 20) {
    throw new Error(`esperado um array "answers" com 20 itens, recebido ${Array.isArray(answers) ? answers.length : 'nenhum'}`);
  }
  const values = answers.map((value) => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 5) {
      throw new Error('cada resposta do mini-IPIP deve ser um inteiro de 1 a 5');
    }
    return n;
  });
  return { answers: values };
}

/** Fatos declarados pela persona na entrevista (T3): lista curta de strings. */
export function validateFactList(data) {
  if (!Array.isArray(data?.facts)) throw new Error('esperado um array "facts"');
  const facts = data.facts
    .map(item => asString(item))
    .filter(Boolean)
    .slice(0, 3);
  return { facts };
}

/** Regeneração de um campo isolado da persona: `{ "value": "texto" }`. */
export function validatePersonaField(data) {
  const value = asString(data?.value);
  if (!value) throw new Error('campo "value" ausente na regeneração');
  return { value };
}

/** Dicas inclusas no pedido de correção enviado ao modelo. */
export const SCHEMA_HINTS = {
  persona: '{"name":"string","age":number,"profession":"string","location":"string","bio":"string","quote":"string","ocean":{"openness":0-100,"conscientiousness":0-100,"extraversion":0-100,"agreeableness":0-100,"neuroticism":0-100},"digital_literacy":"iniciante|intermediário|avançado","mental_model":"string","jtbd":"string","motivations":["string"],"pains":["string"],"goals":["string"],"jobs":[{"job":"string","importance":1-5,"satisfaction":1-5}],"premises":["string"],"heuristic_risks":[{"heuristic":"string","because":"string"}],"journey":[{"stage":"string","action":"string","touchpoint":"string","emotion":"string"}],"emoji":"emoji"}',
  protopersona: '{"name":"string","age":number,"profession":"string","location":"string","quote":"string","goals":["string"],"pains":["string"],"jtbd":"string","digital_literacy":"iniciante|intermediário|avançado","emoji":"emoji"}',
  trendPanel: '[{"archetype":"entusiasta|pragmatico|conservador|cetico|especialista","name":"string","age":number,"profession":"string","location":"string","bio":"string","quote":"string","ocean":{"openness":0-100,"conscientiousness":0-100,"extraversion":0-100,"agreeableness":0-100,"neuroticism":0-100},"digital_literacy":"string","pains":["string"],"emoji":"emoji"}]',
  miniIPIP: '{"answers":[20 inteiros de 1 a 5]}',
  facts: '{"facts":["fato declarado pela persona"]}',
  guide: '{"guide":["pergunta aberta"]}',
  claims: '{"claims":[{"text":"afirmação do relatório","reason":"o que falta","evidence":"fala ou vazio"}]}',
  wizardProfile: '{"name":"string","age":number,"profession":"string","location":"string","quote":"string","emoji":"emoji","jtbd":"string","goals":["string"],"pains":["string"],"motivations":["string"],"ocean":{"openness":0-100,"conscientiousness":0-100,"extraversion":0-100,"agreeableness":0-100,"neuroticism":0-100}}',
};
