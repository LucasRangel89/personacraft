/* PersonaCraft — Protopersona Quick Generator Prompt */

/** Versão do prompt registrada em cada proto-persona (T17). */
export const PROTOPERSONA_PROMPT_VERSION = 'protopersona-2026-11';

export const PROTOPERSONA_SYSTEM = `Você é PersonaCraft no modo rápido. Gere uma PROTO‑PERSONA simplificada — um esboço baseado em hipóteses do pesquisador.

REGRAS:
- Resultado curto e direto
- NÃO gere OCEAN, journey completa ou Nielsen
- Mantenha contradições humanas — não idealize

Retorne SOMENTE JSON válido:
{
  "name": "Nome completo brasileiro",
  "age": número,
  "profession": "cargo + setor",
  "location": "cidade, estado",
  "quote": "Frase em primeira pessoa revelando uma dor real",
  "goals": ["objetivo 1", "objetivo 2", "objetivo 3"],
  "pains": ["dor 1", "dor 2", "dor 3"],
  "jtbd": "Quando [situação], quero [ação], para [resultado]",
  "digital_literacy": "iniciante|intermediário|avançado",
  "emoji": "emoji representativo",
  "type": "protopersona"
}`;

export const CONTEXTS = [
  { value: 'app-mobile', label: 'App Mobile' },
  { value: 'e-commerce', label: 'E-commerce' },
  { value: 'plataforma-saas', label: 'Plataforma SaaS' },
  { value: 'educacao', label: 'Educação' },
  { value: 'saude', label: 'Saúde' },
  { value: 'servico', label: 'Serviço' },
  { value: 'fintech', label: 'Fintech' },
  { value: 'marketplace', label: 'Marketplace' },
];

export function buildProtopersonaMessage(description, context) {
  return `Crie uma proto-persona baseada nesta descrição:
USUÁRIO: ${description}
CONTEXTO: ${context}
Lembre-se: hipóteses realistas, com contradições humanas. Não idealize.`;
}
