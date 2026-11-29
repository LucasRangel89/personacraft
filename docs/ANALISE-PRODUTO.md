# Análise de produto: fundamentos, fluxo de criação e funcionalidades

> **O que é este arquivo.** Registro da avaliação feita em 29/11/2026 sobre três perguntas:
> (1) há margem para expandir os fundamentos teóricos? (2) o fluxo de criação está otimizado?
> (3) que recursos incrementariam o app? O documento separa **o que foi aplicado nesta mesma
> entrega** do **que fica registrado como próxima fila** — para não se perder no histórico de
> conversas e não ser implementado “de passagem”.
>
> **Relação com os outros docs:** o parecer teórico está em [`ANALISE-TEORICA.md`](ANALISE-TEORICA.md);
> os itens de método registrados estão em [`BACKLOG-TEORICO.md`](BACKLOG-TEORICO.md); o roadmap de
> engenharia/produto está em [`ANALISE-E-ROADMAP.md`](ANALISE-E-ROADMAP.md).

---

## 1. Fundamentos teóricos: onde ainda há margem

A camada de **apresentação** já está calibrada (rótulos, faixas, avisos, acessibilidade, OCEAN
consistente). A margem restante está na camada de **produção do dado**: como o perfil é construído,
o que é assumido, como o insight é sustentado e como o estudo é desenhado.

| Lacuna | Como estava | O que foi feito nesta entrega | O que continua registrado |
|---|---|---|---|
| OCEAN | modelo escolhia 5 números; usuário arrastava sliders sem âncora | **mini-IPIP** respondido em personagem + escore local + `ocean_method` visível no card e no export (T4) | `ocean_method` em painéis de tendências |
| JTBD | uma frase, sem métrica | **2–3 jobs com importância/satisfação e oportunidade (1–9)**, ordenados no card e no export (T6) | — |
| Jornada | 5 estágios fixos, 1 adjetivo por etapa | **estágios livres (4–6), intensidade 1–5** e curva no card (T7) | — |
| Heurísticas | apareciam como traço da persona | **riscos de usabilidade** com justificativa ligada a uma dor; bloco separado do perfil (T8) | T6 (ranking de oportunidades) |
| Premissas | inexistentes | campo `premises` no schema, prompt, card e export (T5) | — |
| Recorte e amostragem | persona sem quotas parecia representativa | **`study_frame` opcional** (região, renda, acessibilidade) no wizard/entrevista + aviso “não representa a população” no card e no export (T9) | — |
| Convergência | “confiança alta = 3+ personas” | prompt e relatório passam a falar **convergência**, com aviso de que não é probabilidade (T1) | — |
| Evidência | relatório cita falas, mas não distingue fato de inferência | **triagem de afirmações não sustentadas** com motivo e fala mais próxima, e **revisão por item** (hipótese/aceita/rejeitada/precisa de evidência) com nota, data e carimbo no export (T10/T11) | — |
| Síntese | cada entrevista virava um relatório isolado | **codificação de falas** por tema e posição; página de síntese por perfil com convergência, divergência declarada e temas de um só perfil; **pacote de estudo** exportável (T19) | — |
| Triangulação | painel sintético podia ser lido como sinal de mercado | **sinais externos e condições de mundo real** por estudo de tendências, com origem separada no relatório e no export (T13) | — |
| Memória da persona | conversas longas podiam se contradizer | **fatos declarados extraídos por turno** (máx. 15) e injetados no prompt seguinte (T3) | — |
| Validade | nenhum confronto com usuários reais | **protocolo pré-registrado** sintético × real, com codificação cega, métricas descritivas de divergência, limitações e template de relatório (T12) | execução do estudo (requer coleta real) |
| Desenho de pesquisa | persona → conversa → relatório, sem pergunta/recorte/roteiro | **pergunta, objetivo e roteiro editável** na entrevista; o plano entra no briefing, no card, no relatório e no export, e o que falta é declarado (T18) | — |

**Diagnóstico.** Aprofundar a teoria não é aumentar a precisão aparente (mais casas decimais, mais
gráficos, “score de confiança”). A literatura que sustenta o parecer — Chapman & Milham (2006),
NN/g sobre *synthetic users*, Argyle et al. (2023) sobre *silicon samples* — aponta o contrário:
perfis sintéticos servem para **hipóteses agregadas**, não para evidência individual. O ganho
teórico real está em proveniência, premissas, convergência e validação.

**Portanto:** o P0 anterior (consistência de OCEAN, idade opcional e anti-fabricação) foi somado
a T1–T19 (T12 entregue como protocolo de pesquisa). A fila teórica e os itens de produto de §3.2
estão concluídos; resta executar o estudo de validade.

---

## 2. Fluxo de criação: auditoria e correções

| # | Problema encontrado | Evidência | Status |
|---|---|---|---|
| 1 | Duas portas com saídas desiguais (rápido = proto-persona; wizard = detalhada) sem explicar a consequência | `persona-generator.js` | **Registrado** (F1) |
| 2 | Rascunho só em memória: fechar o wizard perdia tudo | `wizard-modal.js` | **Corrigido** — rascunho em `localStorage`, restaura passo e dados, “Descartar rascunho” |
| 3 | Validação só no fim (dava para gerar sem nome) | `wizard-modal.js` | **Corrigido** — nome exigido no passo 2; nome + produto no fim |
| 4 | Magic Fill sobrescrevia tudo que o usuário digitou | `Object.assign(wizardData, data)` | **Corrigido** — preenche só campos vazios |
| 5 | Valores do wizard interpolados sem escape em atributos | `value="${wizardData.name}"` | **Corrigido** — `escapeHtml` em inputs, textareas e revisão |
| 6 | OCEAN sem âncora (usuário inventa números) | sliders do passo 3 | **Mitigado** — o OCEAN do wizard fica marcado como `declarado`; o da entrevista é calibrado por mini-IPIP |
| 7 | Nada editável depois de gerar; “Refazer” refazia tudo | `persona-generator.js` | **Resolvido** — edição livre de nome, citação, bio, JTBD, listas e premissas; “✨ Regerar” por campo; histórico de versões com comparação e restauração (T17) |
| 8 | Entrevista não oferece seletor da biblioteca | `interview.js` usa `currentPersona` | **Resolvido** (F3) — seletor de personas salvas carrega o perfil sem nova chamada de IA e mantém a pergunta/roteiro do estudo |
| 9 | Tendências sempre geram painel novo; impossível comparar estudos | `trend.js` | **Resolvido** (F4) — painel salvo pode ser reaproveitado (com origem registrada) e a tela compara a convergência declarada por estudo |
| 10 | Sem estimativa de custo/tempo nem ação pós-salvar | loader genérico | **Resolvido** (F5) — loader mostra teto estimado de tokens/custo; toast pós-salvar leva ao próximo passo (entrevista/biblioteca) |
| 11 | Export Markdown de persona mostrava `microJourney` inexistente e `undefined%` | `library.js` | **Corrigido** — jornada real, OCEAN em faixas, premissas, riscos e origem |
| 12 | Salvar uma persona já salva após regerar duplicava o item | `store.savePersona` | **Corrigido** — `store.updatePersona(id, patch)` |

---

## 3. Funcionalidades: fila por impacto

### 3.1 Aplicadas nesta entrega

- Mini-IPIP em personagem + escore local + `ocean_method` (T4).
- Premissas explícitas no card e no export (T5).
- Riscos de heurística com justificativa, fora do bloco de personalidade (T8).
- Convergência no relatório de tendências, com nota “não é probabilidade” (T1).
- Rascunho do wizard, validação por passo, escape e “regerar campo” (F0).
- Jobs com oportunidade, ordenados no card e no export (T6).
- Jornada com estágios livres, intensidade e curva acessível (T7).
- Memória da entrevista com fatos declarados, deduplicados e persistidos (T3).
- Recorte do estudo opcional no wizard e na entrevista, com aviso de não representatividade (T9).
- Desenho do estudo na entrevista: pergunta, objetivo e roteiro editável, usados no prompt e no
  export; sem pergunta, o app avisa e registra “não declarada” (T18).
- Edição da persona no gerador, com `version`/`promptVersion`, histórico local, comparação campo a
  campo e restauração sem duplicar o item (T17).
- Triagem de afirmações não sustentadas no relatório, com revisão humana por item (hipótese,
  aceite, rejeição, falta de evidência), nota, data e carimbos no export (T10/T11).
- Codificação de falas por tema e posição declarada, com página de síntese entre entrevistas e
  pacote de estudo exportável; convergência e divergência são separadas explicitamente (T19).
- Triangulação externa em tendências: sinais e condições de mundo real declarados pelo
  pesquisador, com origem separada do painel sintético no relatório e no export (T13).
- Protocolo de estudo de validade sintético × real em `docs/pesquisa/`, com template de relatório
  comparativo e limitações obrigatórias (T12).
- `axe-core` nas 6 rotas + wizard, com baseline versionado e quebra do CI em violação nova (T16).
- Diferença entre gerador rápido e wizard explicada antes da escolha: badges “Esboço (hipótese)” e
  “Perfil detalhado” + tabela comparativa com tempo, saída, para que serve e o aviso de que nenhuma
  das duas é evidência de usuários reais (F1).
- Seletor de persona da biblioteca na entrevista: carrega o perfil salvo sem gerar outro, preserva
  a pergunta e o roteiro do estudo e esconde “Salvar persona” quando ela já está no acervo (F3).
- Estimativa de tokens/custo no loader do gerador, da entrevista e dos relatórios, calculada com o
  preço do modelo selecionado; sem preço no catálogo, o app não inventa número. Toast pós-salvar
  oferece o próximo passo (“Entrevistar esta persona” / “Ver na biblioteca”) (F5).
- Tendências: estudos salvos aparecem com a convergência que cada mapa declarou, um estudo pode ser
  reaberto na própria página e um painel salvo pode ser reaproveitado para uma hipótese nova, com
  origem e aviso de que os mesmos perfis não são evidência da nova hipótese (F4).

### 3.2 Itens de produto (resolvidos nesta rodada)

| ID | Item | Por quê | Esforço | Status |
|---|---|---|---|---|
| F1 | Explicar a diferença entre gerador rápido e wizard | escolha informada, sem retrabalho | S | ✅ badges + tabela comparativa |
| F3 | Seletor de persona da biblioteca na entrevista | evita recriar o mesmo perfil | S | ✅ seletor + carga sem IA |
| F4 | Reaproveitar painel de tendências entre hipóteses | permite comparar cenários e ver convergência entre estudos | M | ✅ painel reaproveitado + comparação de convergência |
| F5 | Estimativa de tokens/custo e ações pós-salvar | custo e próximo passo visíveis | S | ✅ teto estimado + ação no toast |

Não há item de produto pendente nesta fila. O próximo passo do projeto é a **execução do estudo de
validade** descrito em `docs/pesquisa/` (sintético × real), que depende de coleta com usuários.

### 3.3 Decisões desta rodada

- **Escala de oportunidade 1–9** (importância 1–5 + lacuna máxima de 4), não 1–10: é o máximo
  possível com a escala de 1–5 e evita prometer precisão que a nota não tem.
- **Intensidade ausente vira 3** (aproximação declarada) e o card mostra o valor em cada estágio.
- **Memória é fire-and-forget**: a extração roda depois da resposta; se atrasar ou falhar, a
  conversa continua e o próximo turno simplesmente não ganha fato novo.
- **Memória é local**: fica no objeto da entrevista salva, como o resto do acervo.
- **Recorte não é amostragem**: região/renda/acessibilidade orientam o perfil, mas o card e o
  export sempre dizem que um perfil não representa a população. Sem recorte, o aviso continua.
- **Plano declarado não é evidência**: pergunta e roteiro organizam o estudo e permitem avaliar
  cobertura; não provam nada. O relatório é instruído a apontar o que ficou sem resposta e a não
  tratar o plano como dado de usuários reais.
- **Edição não é regeneração**: corrigir o texto não muda a origem sintética. O histórico guarda as
  versões dos campos editáveis e a versão do prompt que gerou o perfil; restaurar não reescreve o
  passado.
- **Triagem não é veredito**: a IA aponta onde falta apoio na transcrição; aceitar, rejeitar, marcar
  como hipótese ou pedir evidência é decisão do pesquisador, carimbada com data e nota. Nenhum
  estado é lido como probabilidade ou validação.
- **Síntese não é saturação**: agrupar falas por tema mostra repetição entre perfis, não esgota o
  campo. “Divergente” só aparece quando o pesquisador declara posições opostas em 2+ perfis; tema
  de um perfil continua isolado e não é generalizado.
- **Painel e sinal externo não se misturam**: sinais externos são declarados pelo pesquisador e
  não são coletados nem verificados pelo app. O export mantém “mapa do painel” e “triangulação
  externa” em seções separadas, e as condições de mundo real são hipóteses de validação.
- **Custo é teto, não fatura**: a estimativa usa ~4 caracteres por token, o prompt que será enviado
  e o máximo de tokens de saída. Não há leitura de uso real na resposta do provedor; por isso o
  rótulo diz “teto estimado” e, sem preço no catálogo, nada é exibido.
- **Painel reaproveitado não é painel novo**: copiar os 5 perfis de um estudo salvo economiza
  chamadas e permite comparar cenários, mas eles foram gerados para outra hipótese. A tela, o
  relatório e o export registram a origem e repetem que isso não é evidência da hipótese atual.
- **Comparação de convergência é leitura do mapa**: a tabela entre estudos conta apenas os rótulos
  “Convergência: alta|média|baixa” que o próprio relatório escreveu. Contagem entre estudos não é
  probabilidade, confiança estatística nem confirmação externa.

**Não recomendado agora:** novos métodos (focus group sintético, teste de usabilidade sintético,
análise de concorrentes) e geração de fotos realistas de persona. Todos aumentam a aparência de
evidência antes de executar o estudo de validade (T12).

---

## 4. Decisões de escopo

1. **T5 e T8 mudam o contrato de dados** (`premises`, `heuristic_risks`). Dados antigos continuam
   abrindo: `nielsen_priorities` é convertido em riscos sem justificativa e premissas ausentes
   simplesmente não aparecem.
2. **T4 acrescenta uma chamada de IA por persona gerada na entrevista.** Se ela falhar, o perfil
   continua utilizável com `ocean_method: 'estimado'` — nunca bloqueia o fluxo.
3. **OCEAN do wizard é `declarado`**, não calibrado: os sliders são escolha explícita do usuário e
   sobrescrevê-los violaria o contrato do wizard (“mantenha estes dados”).
4. **T1 mantém compatibilidade**: relatórios antigos com “confiança” continuam renderizando, mas o
   selo exibido em tendências é sempre “Convergência”.
5. **Rascunho do wizard é local** (mesma regra da chave de API): não sai do navegador.
