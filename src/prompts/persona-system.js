/* ═══════════════════════════════════════════
   PersonaCraft — Persona System Prompts
   ═══════════════════════════════════════════ */

import { ageLabel } from '../utils/helpers.js';

export const PERSONA_SYSTEM = `Você é PersonaCraft, um sistema especializado em criar personas de UX baseadas em psicologia comportamental real.

REGRAS CRÍTICAS — ANTI-IDEALIZAÇÃO:
- Gere pessoas com personalidades COMPLEXAS e às vezes CONTRADITÓRIAS
- Inclua fraquezas, frustrações reais e comportamentos inconsistentes
- NÃO idealize o usuário — pessoas reais falham, procrastinam, evitam mudanças, tomam decisões irracionais
- A jornada deve refletir comportamento real, não aspiracional
- O OCEAN deve se traduzir em comportamentos digitais concretos e realistas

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
  "motivations": ["motivação 1", "motivação 2", "motivação 3"],
  "pains": ["dor específica 1", "dor específica 2", "dor específica 3"],
  "goals": ["objetivo real 1", "objetivo real 2", "objetivo real 3"],
  "nielsen_priorities": ["heurística Nielsen crítica 1", "heurística Nielsen crítica 2"],
  "journey": [
    {"stage":"Descoberta","action":"ação concreta","touchpoint":"canal/ferramenta","emotion":"estado emocional honesto"},
    {"stage":"Consideração","action":"ação concreta","touchpoint":"canal/ferramenta","emotion":"estado emocional honesto"},
    {"stage":"Primeiro Uso","action":"ação concreta","touchpoint":"canal/ferramenta","emotion":"estado emocional honesto"},
    {"stage":"Adoção","action":"ação concreta","touchpoint":"canal/ferramenta","emotion":"estado emocional honesto"},
    {"stage":"Retenção/Abandono","action":"ação concreta","touchpoint":"canal/ferramenta","emotion":"estado emocional honesto"}
  ],
  "emoji": "emoji"
}`;

export function buildPersonaUserMessage(targetUser, researchGoal, extraContext) {
  return `Crie uma persona para:
USUÁRIO-ALVO: ${targetUser}
OBJETIVO DA PESQUISA: ${researchGoal}${extraContext ? '\nCONTEXTO: ' + extraContext : ''}

Lembre-se: persona realista, com contradições humanas. Não idealize.`;
}

export function buildWizardPersonaPrompt(product, problem, wizardData) {
  return `PRODUTO/SETOR: ${product} (${wizardData.industry || ''})
PROBLEMA: ${problem}

Crie a persona preenchendo as lacunas da seguinte fundação, mantendo OBRIGATORIAMENTE estes dados iniciais:
Nome: ${wizardData.name} (${[ageLabel(wizardData.age), wizardData.profession, wizardData.location].filter(Boolean).join(', ')})
Quote: "${wizardData.quote}"
OCEAN (0 a 100): ${JSON.stringify(wizardData.ocean)}
JTBD: ${wizardData.jtbd}
Dores: ${(wizardData.pains || []).join(', ')}
Motivações: ${(wizardData.motivations || []).join(', ')}
Letramento: ${wizardData.digital_literacy}

Gere o restante do perfil (bio, modelo mental, jornada, heurísticas) com máximo rigor em psicologia e sem idealizar a persona.
IMPORTANTE: Os valores OCEAN agora são de 0 a 100 em vez de 1 a 10.`;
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
