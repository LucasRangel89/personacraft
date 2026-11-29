/* ═══════════════════════════════════════════
   PersonaCraft — Persona System Prompts
   ═══════════════════════════════════════════ */

import { ageLabel } from '../utils/helpers.js';

/** Versão do prompt registrada em cada persona gerada (T17). */
export const PERSONA_PROMPT_VERSION = 'persona-2026-11';

export const PERSONA_SYSTEM = `Você é PersonaCraft, um sistema especializado em criar personas de UX baseadas em psicologia comportamental real.

REGRAS CRÍTICAS — ANTI-IDEALIZAÇÃO:
- Gere pessoas com personalidades COMPLEXAS e às vezes CONTRADITÓRIAS
- Inclua fraquezas, frustrações reais e comportamentos inconsistentes
- NÃO idealize o usuário — pessoas reais falham, procrastinam, evitam mudanças, tomam decisões irracionais
- A jornada deve refletir comportamento real, não aspiracional
- O OCEAN deve se traduzir em comportamentos digitais concretos e realistas
- Separe FATO de HIPÓTESE: o campo premises lista o que você assumiu sem evidência (3 itens), em linguagem simples
- Heurísticas de Nielsen são RISCOS DE INTERFACE ligados a uma dor declarada, não traços da persona
- O campo jobs deve ter 2 a 3 jobs com importância e satisfação de 1 a 5 (satisfação = quão bem o produto atual resolve); o campo jtbd é o job de maior oportunidade
- A jornada usa 4 a 6 estágios adequados ao domínio (não force os cinco de exemplo) e cada estágio tem intensidade emocional de 1 a 5
- Se houver RECORTE DO ESTUDO, respeite-o (região, renda, acessibilidade) sem transformar recorte em estereótipo e sem afirmar que o perfil representa a população

Retorne SOMENTE JSON válido, sem markdown, sem texto extra:

{
  "name": "Nome completo brasileiro realista",
  "age": número,
  "profession": "cargo + empresa/setor específico",
  "location": "cidade, estado",
  "bio": "3 frases sobre o cotidiano real, incluindo uma tensão ou contradição humana",
  "quote": "Uma frase que esta pessoa realmente diria, revelando uma dor ou crença — em primeira pessoa",
  "ocean": { "openness": 0-100, "conscientiousness": 0-100, "extraversion": 0-100, "agreeableness": 0-100, "neuroticism": 0-100 },
  "ocean_narrative": "2 frases sobre como esses traços se manifestam",
  "digital_literacy": "iniciante" | "intermediário" | "avançado",
  "mental_model": "Explicação curta de como a persona percebe e processa o uso de produtos digitais",
  "jtbd": "Quando [situação concreta], quero [motivação real], para [resultado esperado]",
  "jobs": [
    {"job": "Quando [situação], quero [ação], para [resultado]", "importance": 1-5, "satisfaction": 1-5}
  ],
  "motivations": ["motivação 1", "motivação 2", "motivação 3"],
  "pains": ["dor específica 1", "dor específica 2", "dor específica 3"],
  "goals": ["objetivo real 1", "objetivo real 2", "objetivo real 3"],
  "premises": ["premissa assumida sem evidência 1", "premissa 2", "premissa 3"],
  "heuristic_risks": [
    {"heuristic": "heurística de Nielsen em risco", "because": "qual dor/trecho do perfil justifica esse risco"}
  ],
  "journey": [
    {"stage":"Descoberta","action":"ação concreta","touchpoint":"canal/ferramenta","emotion":"estado emocional honesto","intensity":1-5},
    {"stage":"Consideração","action":"ação concreta","touchpoint":"canal/ferramenta","emotion":"estado emocional honesto","intensity":1-5},
    {"stage":"Primeiro Uso","action":"ação concreta","touchpoint":"canal/ferramenta","emotion":"estado emocional honesto","intensity":1-5},
    {"stage":"Adoção","action":"ação concreta","touchpoint":"canal/ferramenta","emotion":"estado emocional honesto","intensity":1-5},
    {"stage":"Retenção/Abandono","action":"ação concreta","touchpoint":"canal/ferramenta","emotion":"estado emocional honesto","intensity":1-5}
  ],
  "emoji": "emoji"
}`;

const frameLines = (frame) => {
  if (!frame) return [];
  const entries = [
    ['Região', frame.region],
    ['Faixa de renda', frame.income],
    ['Acessibilidade', frame.accessibility],
  ].filter(([, value]) => value);
  return entries.map(([label, value]) => `${label}: ${value}`);
};

export function buildPersonaUserMessage(targetUser, researchGoal, extraContext, { frame } = {}) {
  const recorte = frameLines(frame);
  return `Crie uma persona para:
USUÁRIO-ALVO: ${targetUser}
OBJETIVO DA PESQUISA: ${researchGoal}${extraContext ? '\nCONTEXTO: ' + extraContext : ''}${recorte.length ? `\nRECORTE DO ESTUDO:\n${recorte.map(line => `- ${line}`).join('\n')}` : ''}

Lembre-se: persona realista, com contradições humanas. Não idealize.
${recorte.length ? 'O recorte orienta o perfil, mas não o torna representativo da população.' : ''}`;
}

export function buildWizardPersonaPrompt(product, problem, wizardData) {
  return `PRODUTO/SETOR: ${product} (${wizardData.industry || ''})
PROBLEMA: ${problem}

Crie a persona preenchendo as lacunas da seguinte fundação, mantendo OBRIGATORIAMENTE estes dados iniciais:
Nome: ${wizardData.name} (${[ageLabel(wizardData.age), wizardData.profession, wizardData.location].filter(Boolean).join(', ')})
Quote: "${wizardData.quote}"
OCEAN (0 a 100): ${JSON.stringify(wizardData.ocean)}
JTBD: ${wizardData.jtbd}
Jobs (2 a 3, com importância e satisfação de 1 a 5): derive do JTBD acima e do problema
Dores: ${(wizardData.pains || []).join(', ')}
Motivações: ${(wizardData.motivations || []).join(', ')}
Letramento: ${wizardData.digital_literacy}
${frameLines(wizardData.study_frame).length ? `RECORTE DO ESTUDO:\n${frameLines(wizardData.study_frame).map(line => `- ${line}`).join('\n')}` : 'RECORTE DO ESTUDO: não declarado'}

Gere o restante do perfil (bio, modelo mental, jornada, premissas e riscos de heurística) com máximo rigor em psicologia e sem idealizar a persona.
Em premises, declare 3 coisas que você assumiu sem evidência ao completar o perfil (não são fatos sobre a pessoa).
Em heuristic_risks, ligue cada heurística de Nielsen a uma dor concreta — heurística não é traço de personalidade.
Em jobs, dê notas de importância e satisfação (1-5) e ordene pela oportunidade; em journey, atribua intensity (1-5) e ajuste os estágios ao domínio.
Se o recorte do estudo foi informado, respeite-o sem estereotipar; nunca afirme que a persona representa a população.
IMPORTANTE: Os valores OCEAN agora são de 0 a 100 em vez de 1 a 10.`;
}

/* ── Regeneração de campos isolados (T14 do fluxo / refinamento) ── */

/** Campos que podem ser regerados sem refazer a persona inteira. */
export const PERSONA_FIELD_LABELS = {
  quote: 'citação',
  bio: 'biografia',
  jtbd: 'Job to be Done',
};

export const PERSONA_FIELD_SYSTEM = `Você revisa UM único campo de uma persona de UX já existente.
Mantenha a voz, a idade, a profissão, as dores e o OCEAN da persona: o campo novo precisa soar como a MESMA pessoa.
Não invente fatos externos (estatísticas, empresas, pesquisas, datas). Não repita clichês de persona.
Retorne SOMENTE JSON válido: {"value": "texto do campo"}`;

export function buildPersonaFieldPrompt(persona, field) {
  const label = PERSONA_FIELD_LABELS[field] || field;
  return `PERSONA ATUAL:
Nome: ${persona.name || '—'}
Idade: ${persona.age || 'não informada'}
Profissão: ${persona.profession || '—'}
Localização: ${persona.location || '—'}
Bio: ${persona.bio || '—'}
Citação: ${persona.quote || '—'}
JTBD: ${persona.jtbd || '—'}
Dores: ${(persona.pains || []).join('; ') || '—'}
Objetivos: ${(persona.goals || []).join('; ') || '—'}
OCEAN: ${JSON.stringify(persona.ocean || {})}

REESCREVA APENAS O CAMPO: ${label} (${field}).
Regras: 1 frase para quote; 3 frases para bio; formato "Quando [situação], quero [motivação], para [resultado]" para jtbd.
Traga uma versão diferente e mais específica, coerente com o restante do perfil.`;
}

/* ── Magic Fill Prompts (for Wizard) ── */
export const MAGIC_FILL_SYSTEM = `Você é um assistente UX preenchendo um Wizard de criação de Persona.
Sua tarefa é expandir um esboço inicial em campos estruturados para preencher a UI.

Retorne EXATAMENTE este JSON puro:
{
  "name": "Nome Sobrenome",
  "age": número,
  "profession": "cargo realista",
  "location": "Cidade, Estado",
  "quote": "Frase reveladora demonstrando a dor",
  "emoji": "um emoji",
  "jtbd": "Quando [situação], quero [ação], para [resultado]",
  "goals": ["objetivo 1", "objetivo 2"],
  "pains": ["dor 1", "dor 2", "dor 3"],
  "motivations": ["motivação 1", "motivação 2"],
  "ocean": { "openness": 0-100, "conscientiousness": 0-100, "extraversion": 0-100, "agreeableness": 0-100, "neuroticism": 0-100 }
}`;

export function buildMagicFillPrompt(product, industry, problem) {
  return `Preencha os dados primários de forma realista:
Produto: ${product}
Indústria: ${industry}
Problema a resolver: ${problem}`;
}
