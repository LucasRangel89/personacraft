# Backlog teórico — mudanças de método registradas

> **O que é este arquivo.** As recomendações do parecer [`ANALISE-TEORICA.md`](ANALISE-TEORICA.md)
> que **mudam o método** (prompts, schema, fluxo de pesquisa) e que **não** foram aplicadas ainda.
> Elas ficam registradas aqui com ID, motivo, implementação sugerida e critério de aceite — para
> serem executadas depois, sem se perderem no histórico de conversas.
>
> **Regra:** nada aqui deve ser implementado “de passagem”. Cada item entra em um PR próprio (ou
> agrupado por tema), com teste de contrato do prompt e atualização desta tabela.
>
> Última atualização: **29/11/2026**.

---

## 1. Já aplicado (para não ser reaberto)

| Item do parecer | Mudança aplicada | Onde |
|---|---|---|
| #1 “High Confidence” | Selos e títulos passaram a **“Perfil detalhado”** e **“Esboço (hipótese)”** / “Proto-persona (esboço)” | `src/components/persona-card.js` |
| #2 precisão falsa do OCEAN | Card mostra **faixa** (baixa/média/alta) + valor como detalhe, com alternativa textual ao radar e aviso “não é medição psicométrica” | `src/utils/personality.js`, `persona-card.js` |
| #5 JTBD primário | Rótulo **“Job principal (hipótese)”** | `persona-card.js` |
| #7 acessibilidade | Contraste AA nos dois temas, `--text-xs` 12 px, `aria-label` nos botões de ícone, wizard como `role="dialog"` com Esc/foco preso/devolução de foco, `:focus-visible`, `prefers-reduced-motion` | `styles/`, `wizard-modal.js`, `main.js`, `library.js` |
| #4 escala OCEAN nos arquétipos | Prompt de tendências padronizado em 0–100 | `src/prompts/trend-system.js` |

---

## 2. Itens registrados

Legenda de prioridade: **P0** corrige risco de interpretação errada; **P1** melhora o método de
forma barata; **P2** exige mudança de fluxo/UI; **P3** exige pesquisa ou produto novo.

### T1 — Trocar “confiança” por “convergência” nos estudos de tendências

- **Origem:** parecer §4.7 e achado #4/C6.
- **Problema:** “alta (3+ personas), média (2), baixa (1)” sugere confiança estatística a partir de
  cinco perfis gerados pelo mesmo modelo.
- **Implementação:**
  1. `buildTrendReportSystem`: pedir “**convergência** (alta/média/baixa)” com definição explícita:
     quantos perfis independentes apontam o mesmo padrão — e uma frase dizendo que é concordância
     interna, não probabilidade.
  2. `renderMarkdownReport`/`normalizeConfidence`: aceitar “convergência/convergência alta” além de
     “confiança …” e rotular o badge como “Convergência alta”.
  3. Aviso fixo na tela 4: “Convergência entre perfis sintéticos não é probabilidade.”
- **Aceite:** badge aparece com o novo texto; teste de parser cobre as duas grafias; nenhuma menção
  a “confiança” descrevendo contagem de personas.
- **Esforço:** S · **Dependências:** nenhuma.

### T2 — Regra anti-fabricação na entrevista e nas tendências

- **Origem:** parecer §4.6.
- **Problema:** o prompt pede especificidade e não proíbe inventar números, estudos, empresas e datas.
- **Implementação:** adicionar às regras absolutas: “não invente estatísticas, pesquisas, nomes de
  empresas, datas ou eventos; descreva apenas sua experiência pessoal e, se não souber, diga que não
  sabe”. Espelhar em `buildTrendPersonaSystem`.
- **Aceite:** `tests/prompts.test.js` verifica a presença da regra nos dois prompts; manual: pergunta
  que pede “quantos % dos usuários” recebe recusa em personagem.
- **Esforço:** S · **Dependências:** nenhuma.

### T3 — Ficha de memória na entrevista (anti-drift)

- **Origem:** parecer §4.6.
- **Problema:** em conversas longas a persona pode contradizer fatos que ela mesma afirmou.
- **Implementação:** manter em `interview.js` um objeto `memory` com fatos declarados (empregador,
  ferramentas, restrições, decisões) atualizado a cada turno; injetar no system prompt como
  “FATOS QUE VOCÊ JÁ DISSE — mantenha consistência”. Limitar a ~15 fatos.
- **Aceite:** teste unitário de `buildInterviewSystem(persona, { memory })`; e2e com 6 turnos não
  repete contradição sobre o mesmo fato no roteiro de teste.
- **Esforço:** M · **Dependências:** nenhuma.

### T4 — OCEAN a partir de mini-inventário em personagem

- **Origem:** parecer §4.2 / recomendação “médio prazo”.
- **Problema:** hoje o modelo “escolhe” cinco números; não há consistência interna entre traços.
- **Implementação:** novo prompt em duas etapas: (1) responder 20 itens Mini-IPIP em personagem
  (Likert 1–5); (2) calcular escore com `scoreMiniIPIP()` em `src/utils/personality.js` (itens
  invertidos incluídos) e derivar 0–100. Guardar `oceanMethod: 'mini-ipip' | 'estimado'` no objeto.
- **Aceite:** `scoreMiniIPIP` com casos conhecidos; persona gerada traz `oceanMethod`; card indica o
  método; personas antigas continuam abrindo (fallback `estimado`).
- **Esforço:** M · **Dependências:** T14 (normalizador único) antes.

### T5 — Premissas explícitas da persona e do estudo

- **Origem:** parecer §4.1 e §4.7.
- **Problema:** bio e citação são plausíveis e não falsificáveis (efeito Barnum).
- **Implementação:** campo `premissas: string[]` no schema de persona e `premissasDoEstudo` nas
  tendências; prompt pede “3 premissas que você assumiu sem evidência”; exibir no card e exportar
  no Markdown.
- **Aceite:** schema valida array de strings (tolera ausência); card mostra bloco “Premissas”; teste
  de sanitização cobre o novo campo.
- **Esforço:** M · **Dependências:** nenhuma.

### T6 — JTBD com importância/satisfação e *opportunity score*

- **Origem:** parecer §4.3.
- **Problema:** “Job principal” sem métrica não prioriza nada.
- **Implementação:** permitir 2–3 jobs, cada um com `importancia` e `satisfacao` (1–5); calcular
  `opportunity = importancia + max(importancia - satisfacao, 0)`; ordenar por oportunidade no
  relatório e na UI.
- **Aceite:** função pura `opportunityScore()` testada; relatório lista jobs ordenados; exportação
  inclui as notas.
- **Esforço:** M · **Dependências:** nenhuma.

### T7 — Jornada com intensidade e estágios configuráveis

- **Origem:** parecer §4.5.
- **Implementação:** `journey[].intensity` (1–5) + curva emocional no card; lista de estágios
  configurável por estudo (default: os cinco atuais); separar `channel` de `touchpoint`.
- **Aceite:** schema aceita `intensity` ausente (default 3); card desenha a curva; teste de
  normalização cobre estágios customizados.
- **Esforço:** M · **Dependências:** nenhuma.

### T8 — Heurísticas como “risco de violação”, com evidência

- **Origem:** parecer §4.4.
- **Problema:** heurísticas de Nielsen não são traço de persona.
- **Implementação:** renomear o campo para `riscos_de_heuristica`, exigindo `{ heuristica, porque }`
  ligado a uma dor; mover a exibição para “Oportunidades de design” no relatório e remover do card.
- **Aceite:** prompt exige o par heurística+justificativa; relatório cita a dor; card não mostra mais
  a lista isolada.
- **Esforço:** S · **Dependências:** T6 (ranking de oportunidades).

### T9 — Recorte demográfico explícito e aviso de amostragem

- **Origem:** parecer §4.1 (Chapman & Milham).
- **Problema:** persona gerada sem quotas vira estereótipo e parece representativa.
- **Implementação:** wizard ganha “recorte do estudo” (região, faixa de renda, contexto de
  acessibilidade — opcionais); prompt usa o recorte; card exibe “recorte informado” ou “sem recorte
  declarado”; aviso de que uma persona não representa população.
- **Aceite:** campos opcionais no schema; card mostra o aviso quando ausente; teste de prompt.
- **Esforço:** M · **Dependências:** T5.

### T10 — “Afirmações não sustentadas” no relatório

- **Origem:** parecer §4.6 e #8.
- **Implementação:** transformar a seção “Alertas” em lista estruturada de afirmações que **não**
  aparecem na transcrição, com botão “marcar como hipótese” por item (classe + estado no export).
- **Aceite:** relatório referencia falas por seção; estado persiste ao salvar/exportar.
- **Esforço:** L · **Dependências:** T11.

### T11 — Modo revisão humana com trilha de auditoria

- **Origem:** parecer §6 (recomendação de longo prazo).
- **Implementação:** por insight: “aceito / rejeitado / precisa de evidência”; salvar
  `revisao: { status, nota, revisadoEm }`; exportar relatório com carimbos.
- **Aceite:** estado por item sobrevive a salvar/abrir; exportação reflete os carimbos.
- **Esforço:** L · **Dependências:** T10.

### T12 — Estudo de validade sintético × real

- **Origem:** parecer §6 e NN/g (mesmo desenho de comparação).
- **Implementação:** documento de protocolo (segmento, roteiro idêntico, n≥8 entrevistas reais,
  métricas de divergência) + template de relatório comparativo. **Não é código de app.**
- **Aceite:** protocolo revisável em `docs/pesquisa/`; resultados publicados com limitações.
- **Esforço:** L · **Dependências:** T2, T3.

### T13 — Triangulação externa em tendências

- **Origem:** parecer §4.7.
- **Implementação:** campo “sinais externos” por hipótese (links/notas do pesquisador) e seção
  “o que precisaria ser verdade no mundo real”; relatório separa o que veio do painel do que veio
  de fora.
- **Aceite:** campo persiste no estudo salvo; exportação distingue as origens.
- **Esforço:** M · **Dependências:** T1.

### T14 — Normalizador único de OCEAN

- **Origem:** parecer C2 (§5).
- **Problema:** `schemas.normalizeOcean` decide pelo objeto inteiro; `buildInterviewSystem.norm`
  decide por valor. O mesmo dado pode virar 8 ou 80.
- **Implementação:** exportar `normalizeOcean(values, { scale: '0-10' | '0-100' | 'auto' })`; usar em
  schema, prompts e card; `auto` só para dados legados, com aviso no console.
- **Aceite:** testes de borda (payload misto, 0–10, 0–100) garantem o mesmo resultado em qualquer
  camada; nenhuma função local reimplementa a escala.
- **Esforço:** S · **Dependências:** nenhuma (pré-requisito de T4).

### T15 — Idade/região opcionais no schema

- **Origem:** parecer C5.
- **Problema:** `age` ausente vira `0` no schema (o card já esconde, mas o export mostra 0).
- **Implementação:** `age: null` quando ausente/inválido; ajustar exportação e prompts.
- **Aceite:** persona sem idade exporta `age: null`; testes de schema atualizados.
- **Esforço:** S · **Dependências:** nenhuma.

### T16 — Acessibilidade automatizada no CI

- **Origem:** parecer §4.8.
- **Implementação:** adicionar `axe-core` (jsdom) para as 5 rotas + wizard, com baseline de
  violações conhecidas; impedir regressão em PR.
- **Aceite:** job de CI falha com violação nova; baseline versionado.
- **Esforço:** M · **Dependências:** nenhuma.

---

## 3. Ordem sugerida

1. **T14 → T15 → T2 → T8 → T1** (baratos, fecham riscos de interpretação).
2. **T5 → T6 → T3** (método: premissas, priorização, consistência).
3. **T4 → T7 → T9** (aprofundam o modelo).
4. **T10 → T11 → T13** (revisão e triangulação).
5. **T12 → T16** (pesquisa e infraestrutura).

## 4. Como registrar a execução

Ao concluir um item: marcar aqui `✅ feito (data, PR #)`, mover a linha para a seção 1, atualizar o
número de testes no README e, se o comportamento visível mudar, acrescentar uma nota em
`ANALISE-TEORICA.md` §8 (Status).
