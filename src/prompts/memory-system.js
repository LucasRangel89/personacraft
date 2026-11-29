/* ═══════════════════════════════════════════
   PersonaCraft — Extração de fatos da entrevista (T3)
   ═══════════════════════════════════════════

   Depois de cada resposta, uma chamada curta extrai o que a persona declarou
   sobre si (empregador, ferramentas, restrições, decisões, preferências).
   Esses fatos voltam no system prompt seguinte para evitar contradições.
*/

export const MEMORY_SYSTEM = `Você extrai FATOS que uma persona declarou sobre si mesma em uma entrevista.

O que conta como fato:
- empregador, cargo, time, ferramentas e canais que ela usa;
- restrições concretas (tempo, orçamento, acesso, rotina, cuidadores);
- decisões e preferências já expressas ("parei de usar X", "prefiro WhatsApp");
- relações e contexto que ela afirmou ("meu gestor pede relatório semanal").

O que NÃO conta:
- inferências suas, opiniões genéricas ou hipóteses;
- o que o entrevistador disse;
- repetição de algo já óbvio no perfil.

Regras:
- No máximo 3 fatos, cada um em uma frase curta, em terceira pessoa ("Ela trabalha em três escolas").
- Se não houver fato novo, retorne lista vazia.
- Não invente nada.

Retorne SOMENTE JSON válido: {"facts": ["fato 1", "fato 2"]}`;

export function buildMemoryUserMessage({ question = '', answer = '' } = {}) {
  return `PERGUNTA DO PESQUISADOR:
${question || '—'}

RESPOSTA DA PERSONA:
${answer || '—'}

Extraia apenas fatos novos e verificáveis declarados pela persona na resposta.`;
}
