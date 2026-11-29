# Backlog teórico — mudanças de método registradas

> **O que é este arquivo.** As recomendações do parecer [`ANALISE-TEORICA.md`](ANALISE-TEORICA.md)
> que **mudam o método** (prompts, schema, fluxo de pesquisa) e que **não** foram aplicadas ainda.
> Elas ficam registradas aqui com ID, motivo, implementação sugerida e critério de aceite — para
> serem executadas depois, sem se perderem no histórico de conversas.
>
> **Regra:** nada aqui deve ser implementado “de passagem”. Cada item entra em um PR próprio (ou
> agrupado por tema), com teste de contrato do prompt e atualização desta tabela.
>
> Última atualização: **29/11/2026** — aplicados T1, T2, T4, T5, T8, T14 e T15.

---

## 1. Já aplicado (para não ser reaberto)

| Item do parecer | Mudança aplicada | Onde |
|---|---|---|
| #1 “High Confidence” | Selos e títulos passaram a **“Perfil detalhado”** e **“Esboço (hipótese)”** / “Proto-persona (esboço)” | `src/components/persona-card.js` |
| #2 precisão falsa do OCEAN | Card mostra **faixa** (baixa/média/alta) + valor como detalhe, com alternativa textual ao radar e aviso “não é medição psicométrica” | `src/utils/personality.js`, `persona-card.js` |
| #5 JTBD primário | Rótulo **“Job principal (hipótese)”** | `persona-card.js` |
| #7 acessibilidade | Contraste AA nos dois temas, `--text-xs` 12 px, `aria-label` nos botões de ícone, wizard como `role="dialog"` com Esc/foco preso/devolução de foco, `:focus-visible`, `prefers-reduced-motion` | `styles/`, `wizard-modal.js`, `main.js`, `library.js` |
| #4 escala OCEAN nos arquétipos | Prompt de tendências padronizado em 0–100 | `src/prompts/trend-system.js` |
| **T14 / C2** normalizador de OCEAN | Um único `normalizeOcean(ocean, { scale })`, usado por schema, prompts, card e importação de backup — fim do “8 ou 80” | `src/core/schemas.js`, `prompts/interview-system.js`, `prompts/trend-system.js`, `core/backup.js` |
| **T15 / C5** idade opcional | `asAge()` devolve `age: null` quando ausente/inválida; `ageLabel()` omite a idade em prompts, card, painel e export Markdown | `src/core/schemas.js`, `utils/helpers.js`, `persona-system.js`, `interview-system.js`, `trend-system.js`, `library.js` |
| **T2 / §4.6** anti-fabricação | Regra explícita contra inventar estatísticas, pesquisas, empresas, datas e eventos na entrevista e no painel de tendências | `src/prompts/interview-system.js`, `src/prompts/trend-system.js` |
| **T1 / §4.7** convergência | Relatório de tendências pede **convergência** (alta/média/baixa) com definição; selo “Convergência” + nota “não é probabilidade”; parser aceita relatórios antigos | `prompts/trend-system.js`, `utils/markdown.js` |
| **T4 / §4.2** mini-IPIP | OCEAN derivado de 20 itens respondidos em personagem, escore local e `ocean_method` visível no card/export | `utils/mini-ipip.js`, `prompts/mini-ipip-system.js`, `core/ocean-calibration.js`, `pages/interview.js` |
| **T5 / §4.1** premissas | Campo `premises` (3 hipóteses assumidas), exibido no card com aviso e incluído no export | `core/schemas.js`, `persona-system.js`, `persona-card.js`, `library.js` |
| **T8 / §4.4** heurísticas como risco | `heuristic_risks: [{ heuristic, because }]` ligados a dores, em bloco separado (“não são traços da persona”); legado `nielsen_priorities` convertido | `core/schemas.js`, `persona-system.js`, `persona-card.js` |

---

## 2. Itens registrados

Legenda de prioridade: **P0** corrige risco de interpretação errada; **P1** melhora o método de
forma barata; **P2** exige mudança de fluxo/UI; **P3** exige pesquisa ou produto novo.

### T3 — Ficha de memória na entrevista (anti-drift)

- **Origem:** parecer §4.6.
- **Problema:** em conversas longas a persona pode contradizer fatos que ela mesma afirmou.
- **Implementação:** manter em `interview.js` um objeto `memory` com fatos declarados (empregador,
  ferramentas, restrições, decisões) atualizado a cada turno; injetar no system prompt como
  “FATOS QUE VOCÊ JÁ DISSE — mantenha consistência”. Limitar a ~15 fatos.
- **Aceite:** teste unitário de `buildInterviewSystem(persona, { memory })`; e2e com 6 turnos não
  repete contradição sobre o mesmo fato no roteiro de teste.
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

### T16 — Acessibilidade automatizada no CI

- **Origem:** parecer §4.8.
- **Implementação:** adicionar `axe-core` (jsdom) para as 5 rotas + wizard, com baseline de
  violações conhecidas; impedir regressão em PR.
- **Aceite:** job de CI falha com violação nova; baseline versionado.
- **Esforço:** M · **Dependências:** nenhuma.

### T17 — Edição livre e histórico de versões por persona

- **Origem:** análise de produto (§2, item 7).
- **Problema:** hoje só é possível regerar um campo; não há edição direta, desfazer nem histórico.
- **Implementação:** modo de edição no card (nome, citação, bio, JTBD, listas), `version` e
  `promptVersion` salvos por item; comparar versões e restaurar.
- **Aceite:** editar e salvar não duplica o item (`store.updatePersona`); histórico sobrevive a
  export/import; teste de contrato do schema cobre `promptVersion`.
- **Esforço:** M · **Dependências:** nenhuma.

### T18 — Desenho de pesquisa explícito (pergunta → recorte → roteiro)

- **Origem:** análise de produto §1 (“falta uma camada inteira”).
- **Problema:** o app começa na persona; não registra pergunta de pesquisa, recorte amostral nem
  roteiro, então o relatório não pode ser avaliado contra um plano.
- **Implementação:** bloco “Estudo” com pergunta, objetivo, recorte (T9) e roteiro editável
  (gerado e revisável); salvar junto da entrevista/painel e exportar no pacote.
- **Aceite:** estudo sem pergunta avisa antes de gerar; roteiro editado é o usado na entrevista;
  export inclui pergunta e roteiro.
- **Esforço:** M · **Dependências:** T9.

### T19 — Síntese entre entrevistas (codificação e temas)

- **Origem:** análise de produto §3.2.
- **Problema:** cada entrevista vira um relatório isolado; não há como comparar 3–5 interlocutores
  nem enxergar saturação.
- **Implementação:** marcar trechos da transcrição com códigos/temas; tela de síntese agrupando
  temas por frequência e por perfil; export do “pacote de estudo”.
- **Aceite:** códigos persistem por entrevista; síntese cita a fala de origem; export distingue
  convergência de divergência.
- **Esforço:** L · **Dependências:** T10.

---

## 3. Ordem sugerida

1. **T6 → T7 → T3** (priorização, jornada e consistência da entrevista).
2. **T9 → T18 → T17** (recorte, desenho de pesquisa e versões).
3. **T10 → T11 → T19 → T13** (evidência, revisão humana, síntese e triangulação).
4. **T12 → T16** (pesquisa e infraestrutura).

## 4. Como registrar a execução

Ao concluir um item: marcar aqui `✅ feito (data, PR #)`, mover a linha para a seção 1, atualizar o
número de testes em `ANALISE-E-ROADMAP.md` §3.3 e, se o comportamento visível mudar, acrescentar
uma nota em `ANALISE-TEORICA.md` §8 (Status).
