# Análise técnica da teoria aplicada

> **Escopo.** Auditoria da base conceitual do PersonaCraft — psicologia da personalidade, personas,
> JTBD, heurísticas de usabilidade, jornada, foresight e validade dos "usuários sintéticos" — confrontada
> com a implementação real (prompts, schemas, UI). Não é uma revisão bibliográfica exaustiva: é um
> parecer de engenharia sobre **onde a teoria sustenta o produto, onde ela é decorativa e onde ela
> pode induzir o pesquisador ao erro**.
>
> **Data:** novembro de 2026 · **Código auditado:** `master` @ `58e912f` + entrega de streaming.
>
> **Status (29/11/2026):** aplicados o **P0** (T14, T15 e T2) e as rodadas de método —
> T4 (mini-IPIP), T5 (premissas), T8 (heurísticas como risco), T1 (convergência), T6 (jobs com
> oportunidade), T7 (jornada com intensidade), T3 (memória da entrevista), T9 (recorte com aviso
> de amostragem), T18 (pergunta → recorte → roteiro), T17 (edição e versões), T10/T11 (afirmações
> não sustentadas e revisão humana), T19 (codificação e síntese entre entrevistas) e T13
> (triangulação externa em tendências). Ver §8.1,
> [`BACKLOG-TEORICO.md`](BACKLOG-TEORICO.md) e [`ANALISE-PRODUTO.md`](ANALISE-PRODUTO.md).

---

## 1. Sumário executivo

O PersonaCraft usa teorias **legítimas e bem escolhidas**, mas em três pontos a implementação promete
mais do que a teoria entrega:

| # | Achado | Severidade |
|---|---|---|
| 1 | **"High Confidence" não significa confiança.** O selo diferencia persona detalhada de proto-persona, mas a palavra "confidence" sugere evidência — e não existe nenhuma. | **Alta** (epistêmica) |
| 2 | **OCEAN com precisão falsa.** Notas 0–100 implicam medição psicométrica que um LLM não faz; os cortes 40/70 usados para traduzir traço em comportamento são arbitrários e deterministas. | **Alta** |
| 3 | **Escalas OCEAN inconsistentes entre camadas.** O prompt de tendências pede "8-10" nos arquétipos e "0-100" no JSON; há dois normalizadores com heurísticas diferentes (`schemas.normalizeOcean` decide pelo objeto inteiro, `buildInterviewSystem.norm` decide por valor). Um painel misto pode gerar "entusiasta" com abertura 8/100. | **Alta** (bug) |
| 4 | **Confiança por contagem de personas** ("alta = 3+ personas") confunde concordância entre 5 perfis sintéticos com evidência estatística. Não há independência de amostra. | **Alta** (foresight) |
| 5 | **Heurísticas de Nielsen atribuídas à persona** não têm base metodológica: heurísticas são ferramentas do avaliador aplicadas a interfaces, não traços de personalidade. | Média |
| 6 | **A jornada em 5 estágios fixos** é um funil de adoção (AIDA-like), não um *journey map*: força todo domínio a uma narrativa linear e reduz emoção a um adjetivo por etapa. | Média |
| 7 | **Acessibilidade do próprio produto** fica abaixo do padrão que ele mesmo ensina: texto de 11 px em `--text-faint` tem contraste 2,4:1 (WCAG AA exige 4,5:1); o radar OCEAN não tem alternativa textual; o wizard não é `role="dialog"`, não prende foco e não fecha com Esc. | Média |
| 8 | **O que o produto acerta** é raro no mercado: banners de "dado sintético", seção obrigatória de pontos cegos no relatório e regras anti-sycophancy explícitas. A direção epistemológica é boa — falta calibrar a linguagem da interface. | — (positivo) |

> **Status (29/11/2026):** a primeira leva de correções — calibração de linguagem e acessibilidade
> baseline — foi **aplicada** (ver §8). As mudanças de método (prompts, schema, fluxo de pesquisa)
> estão **registradas** em [`BACKLOG-TEORICO.md`](BACKLOG-TEORICO.md), itens T1–T16.

A conclusão central: **o produto é honesto no texto e otimista na interface.** Os prompts dizem
"não idealize", os relatórios dizem "valide com usuários reais", mas os selos ("High Confidence"),
os números (OCEAN 0–100) e as contagens ("alta confiança: 3+ personas") comunicam certeza que o
método não tem.

---

## 2. Método da auditoria

Para cada teoria, avaliei quatro dimensões:

1. **Fidelidade conceitual** — a implementação corresponde ao que a literatura define?
2. **Coerência interna** — prompts, schemas de validação e UI dizem a mesma coisa?
3. **Calibração epistêmica** — a interface comunica o grau de incerteza correto?
4. **Consequência prática** — que decisão errada o pesquisador pode tomar por causa disso?

Classificação de aderência usada nas tabelas: **Sólida** (usa a teoria como ela é), **Adaptada**
(uso defensável, com simplificações), **Frágil** (mistura ou extrapola), **Pseudo-científica**
(aparência de rigor sem base).

---

## 3. Mapa das teorias aplicadas

| Teoria / framework | Onde aparece no código | Aderência | Comentário curto |
|---|---|---|---|
| Personas (Cooper, Pruitt & Adlin) | `prompts/persona-system.js`, `components/persona-card.js` | Adaptada | Estrutura clássica (nome, bio, citação, objetivos, dores) + camada OCEAN |
| Proto-persona (Gothelf) | `prompts/protopersona-system.js` | Sólida | O nome e o escopo "esboço por hipótese" estão corretos |
| Big Five / OCEAN | `prompts/persona-system.js`, `schemas.normalizeOcean`, `components/ocean-radar.js` | Frágil | Modelo válido; **medição** e **tradução em comportamento** não são |
| JTBD (Christensen) | campo `jtbd` no schema | Adaptada | Formato de *job statement* correto, mas sem métrica de oportunidade |
| Heurísticas de Nielsen | `nielsen_priorities` por persona | Pseudo-científica | Heurísticas não são atributo de persona |
| Journey map (Kalbach, NN/g) | `journey[]` com 5 estágios fixos | Frágil | É funil de adoção, não mapa de experiência |
| Difusão de inovações (Rogers) | 5 arquétipos em `trend-system.js` | Adaptada | 4 categorias mapeiam bem; "especialista" é outro eixo |
| Foresight (backcasting, pré-mortem, adjacente) | 3 técnicas de pergunta | Adaptada | Boas técnicas; rótulos próprios e sem rastro metodológico |
| Usuários sintéticos / *silicon sampling* | fluxo inteiro | Frágil (por natureza) | Útil para hipóteses; inválido como evidência |
| Heurísticas de usabilidade na própria UI | `styles/`, componentes | Adaptada | Bom em feedback e prevenção; fraco em acessibilidade |

---

## 4. Análise por camada

### 4.1 Personas e proto-personas

**O que está certo.** A estrutura segue a tradição de Cooper (persona orientada a objetivos, com
nome, contexto e citação) e de Pruitt & Adlin (persona como artefato vivo do processo). A distinção
**proto-persona × persona detalhada** respeita a ideia de Gothelf: proto-persona é uma hipótese do
time, não um resultado de pesquisa. O prompt ainda pede explicitamente contradições, fraquezas e
comportamentos inconsistentes — o que combate o vício mais comum de personas geradas por IA: o
"usuário idealizado", competente, motivado e gentil.

**O que é frágil.**

- **"High Confidence" é o rótulo errado.** O selo (`persona-card.js`) marca persona detalhada
  (wizard) como *High Confidence* e proto-persona como *Hipótese*. Mas confiança deveria vir de
  evidência (entrevistas reais, dados de analytics, validação com usuários) — e o wizard é apenas
  **mais detalhado**, não mais verdadeiro. Um pesquisador pode apresentar o card "High Confidence"
  para stakeholders e transformar ficção bem formatada em decisão.
- **Barnum à espreita.** Bio e citação são plausíveis mas não falsificáveis ("curiosa, mas avessa a
  mudanças bruscas" descreve quase todo mundo). Forer (1949) mostrou como descrições genéricas são
  aceitas como precisas; personas sintéticas amplificam isso porque são escritas para soar humanas.
- **Amostragem invisível.** Nome brasileiro, cidade e profissão são gerados sem qualquer quota de
  classe, raça, região ou deficiência. Chapman & Milham (2006) já alertavam que personas viram
  estereótipos quando não ancoradas em dados. Aqui não há nem âncora nem aviso sobre o recorte.
- **Idade ausente vira 0.** `normalizeBase` usa `asNumber(src.age, 0)`; se o modelo omitir a idade,
  o card exibe "0 anos" (em vez de omitir o campo). Pequeno, mas é a diferença entre "não sei" e
  "informação falsa".

**Recomendação.**
1. Renomear os selos: **"Perfil detalhado"** e **"Esboço (hipótese)"** — descritivos, não avaliativos.
   ✅ *Aplicado em `persona-card.js` (selos e títulos).*
2. Adicionar ao schema um bloco **`premissas[]`** ("o que esta persona assume sem evidência") e
   exibi-lo no card. É a materialização da proto-persona como hipótese.
3. Tornar idade/região opcionais de verdade (omitir quando ausentes).

---

### 4.2 Big Five / OCEAN

**O que está certo.** O modelo dos cinco fatores é o consenso da psicologia da personalidade:
estrutura replicada em dezenas de culturas, com instrumentos validados (NEO-PI-R, BFI-2, IPIP).
Usar cinco dimensões é infinitamente melhor que "MBTI" ou arquétipos de marketing. O prompt também
manda traduzir traço em **comportamento digital concreto**, que é exatamente o que falta em 90% dos
"testes de personalidade" de produto.

**O que é frágil.**

- **Precisão falsa.** O app mostra 0–100 e o radar desenha um polígono preciso. A personalidade é
  medida com erro; um escore 72 vs. 68 não carrega informação útil. A própria literatura trabalha
  com faixas (baixo/médio/alto) e escores T.
- **Tradução determinística.** `buildInterviewSystem` converte traço em frase com dois cortes
  (≤40 / ≥70), iguais para todas as dimensões. Não há base empírica para esses pontos de corte, e
  o resultado é sempre o mesmo texto para a mesma nota — o oposto da variabilidade humana.
- **Escalas inconsistentes (bug real).**
  - `buildTrendPanelSystem` descreve os arquétipos com "abertura (8-10)", mas o JSON pede 0–100.
  - `schemas.normalizeOcean` decide se o objeto inteiro está em 0–10 (todos ≤ 10) e multiplica por
    10; um payload misto (abertura 8, conscienciosidade 60) faz a abertura virar **8/100**.
  - `buildInterviewSystem` normaliza **por valor** (`n <= 10 ? n*10`), então a mesma persona com
    abertura 8 seria lida como **80/100**. Duas regras diferentes para o mesmo dado.
- **O prompt não mede personalidade — ele narra.** Pedir ao modelo "dê notas OCEAN" produz números
  coerentes com a narrativa que ele acabou de escrever, não uma medição independente. Isso é
  aceitável como *ficção consistente*, mas precisa ser rotulado como tal.

**Recomendação.**
0. ✅ *Aplicado: a UI agora mostra faixa (baixa/média/alta) como informação principal, com lista
   textual dos cinco traços e o aviso "não é medição psicométrica".*
1. **Corrigir a escala** em `trend-system.js` (usar 0–100 nos arquétipos) e unificar a normalização
   em uma única função exportada de `schemas.js`, aplicada por valor com sinal explícito
   (`escala: '0-10' | '0-100'`), nunca por heurística do objeto.
2. **Trocar número por faixa na UI** (ex.: "Abertura: alta") e manter o número apenas como detalhe
   técnico/exportação.
3. **Gerar o OCEAN de forma mais defensável**: pedir ao modelo que responda, *em personagem*, a um
   mini-inventário (ex.: 20 itens Mini-IPIP) e calcular o escore a partir das respostas. Isso produz
   consistência interna real (itens correlacionados) em vez de cinco números escolhidos de uma vez.
4. Registrar no card: **"perfil sintético, não medido"**.

---

### 4.3 JTBD

**O que está certo.** O formato `Quando [situação], quero [motivação], para [resultado]` é o *job
statement* de Christensen e colaboradores. Ele desloca a conversa de "quem é o usuário" para "que
progresso ele tenta fazer" — e é particularmente útil em pesquisa sintética, porque jobs são mais
estáveis que personalidades.

**O que é frágil.**

- **"JTBD Primário" sem priorização.** O rótulo afirma que há um job principal, mas o app pede
  apenas **um** job ao modelo: não existe comparação, ranking ou evidência de prioridade.
- **Falta a métrica de Ulwick.** Em *outcome-driven innovation*, jobs são decompostos em *desired
  outcome statements* com importância e satisfação, gerando *opportunity score*. Aqui não há escala,
  então o produto não consegue responder "qual oportunidade atacar primeiro?" — a pergunta que
  justifica o framework.
- **Mistura com "dores" e "motivações"** sem hierarquia: três listas independentes que a interface
  apresenta com o mesmo peso.

**Recomendação.** (a) renomear para **"Job principal (hipótese)"**; (b) permitir 2–3 jobs com
importância/satisfação estimadas (1–5) e calcular oportunidade; (c) no relatório, cruzar dores ×
heurísticas para produzir um **ranking de oportunidades de design** — hoje as seções existem, mas
sem nota.

---

### 4.4 Heurísticas de Nielsen

**O que está errado, conceitualmente.** `nielsen_priorities` pede à persona "as heurísticas de
interface críticas para você". Heurísticas de usabilidade são um **método de avaliação** (o avaliador
inspeciona a interface contra 10 princípios); elas não são um traço do usuário. Um usuário não tem
"heurísticas prioritárias" — ele tem tolerância, expectativas e modelos mentais, que podem ser
*mapeados* para heurísticas prováveis de violação.

Além disso, o prompt pede **duas** heurísticas de dez. Isso produz um par pseudo-autoritativo, sempre
plausível ("Visibilidade do status", "Prevenção de erros"), independentemente da persona.

**Recomendação.** ※ Registrado como **T8** no backlog.
Reenquadrar como **"heurísticas com maior risco de violação para este perfil"**,
exigindo que cada uma cite a dor que a sustenta (rastreabilidade). Melhor ainda: mover a heurística
para o **relatório** ("Oportunidades de design"), derivada de dores + heurísticas, e não para a
persona.

---

### 4.5 Jornada do usuário

**O que está certo.** Ter estágios explícitos, touchpoint e emoção por etapa é a espinha dorsal de um
journey map, e a micro-jornada de 5 passos é legível e comparável entre personas.

**O que é frágil.**

- **É um funil de adoção, não uma jornada.** "Descoberta → Consideração → Primeiro Uso → Adoção →
  Retenção/Abandono" é uma síntese de AIDA + ciclo de vida de produto. Journey maps canônicos
  (Kalbach; NN/g) são organizados por **fases do cenário pesquisado**, que variam por domínio —
  comprar um plano de saúde e adotar uma ferramenta interna não têm as mesmas fases.
- **Emoção sem curva.** Cada etapa tem **uma palavra** ("Curiosidade", "Pressa"). Não há intensidade,
  não há como desenhar a curva emocional — o artefato mais útil do mapa.
- **Sem camadas.** Não há "backstage" (processos/sistemas), nem separação entre canal e touchpoint,
  nem momento de verdade.
- **Estágios fixos no schema** (`normalizeJourney` só garante string) e no prompt: todo domínio é
  forçado à mesma narrativa linear, o que pode produzir jornadas que "fazem sentido" mas não
  correspondem ao serviço real.

**Recomendação.** (a) permitir estágios configuráveis (com os 5 atuais como default); (b) adicionar
`intensity` (1–5) e desenhar a curva emocional; (c) separar `channel` de `touchpoint`; (d) opcional:
uma linha de "sistema/processo" para contexto.

---

### 4.6 Entrevista sintética

**O que está certo — e é o melhor do produto.** As 10 regras anti-sycophancy
(`interview-system.js`) atacam o viés mais documentado de LLMs em contexto de pesquisa: a tendência a
concordar, elogiar e "cuidar de tudo". A literatura chama isso de *sycophancy* (Sharma et al., 2023)
e a NN/g observou o efeito em campo: personas sintéticas que "parecem se importar com tudo", gerando
listas de necessidades sem prioridade (Rosala & Moran, 2024). Regras como "responda de forma
incompleta", "pode discordar" e "respostas de 2 a 5 frases" são exatamente as contramedidas
recomendadas.

**O que é frágil.**

- **Risco de sobrecorreção.** Dez regras absolutas ("JAMAIS", "NUNCA") podem produzir um contrarian
  sistemático — o oposto do bajulador, igualmente irreal. Falta instrução de que discordância deve ser
  **calibrada pelo traço** (baixa amabilidade ≠ grosseria automática).
- **Fabricação de especificidade.** O prompt pede "respostas concretas", mas não proíbe inventar
  números, pesquisas, marcas ou estatísticas. Em entrevista sintética, detalhe inventado é
  indistinguível de memória — e vira citação no relatório.
- **Drift e memória.** Cada turno reenvia o system prompt e o histórico, mas não há "ficha de
  memória" (fatos que a persona já afirmou). Em conversas longas, o modelo pode contradizer a si
  mesmo — o que o relatório pode interpretar como "contradição humana produtiva".
- **Validade externa.** O melhor resumo é o da NN/g: pesquisa com usuários sintéticos **não é
  pesquisa com usuários**, porque nenhum usuário real está sendo estudado. Estudos de *silicon
  sampling* mostram que LLMs condicionados a perfis ricos conseguem reproduzir **distribuições
  agregadas** de opinião (Argyle et al., 2023) e padrões de escolha em experimentos econômicos
  (Horton et al., 2023; Brand et al., 2023) — mas com **mode collapse**: menos diversidade que
  humanos (Banawa, 2026) e sensibilidade a detalhes de prompt.
- **O app já faz a coisa certa ao pedir "Alertas: onde o dado sintético pode estar distorcido"** no
  relatório. Isso precisa ser obrigatório e estruturado, não uma seção entre outras.

**Recomendação.**
1. Adicionar regra anti-fabricação explícita: "não invente números, estudos, empresas ou datas; fale
   da sua experiência pessoal e, se não souber, diga que não sabe".
2. Injetar a cada turno uma **ficha de memória** com fatos já declarados (nome do empregador,
   ferramentas, restrições).
3. No relatório, transformar a seção de alertas em **lista de afirmações não sustentadas pela
   transcrição**, com botão "marcar como hipótese".
4. Na UI, trocar "Entrevista sintética" por "Ensaio de entrevista (sintética)" e manter o banner de
   dados sintéticos sempre visível na tela do chat — não só no relatório.

---

### 4.7 Especulação de tendências

**O que está certo.** As três técnicas são boas práticas de foresight, ainda que com nomes próprios:

| Técnica no app | Prática correspondente | Comentário |
|---|---|---|
| Deslocamento temporal ("É 2030, olhando para trás…") | *backcasting* / retrospectiva futura (Schwartz, 1991) | Formulação correta e produtiva |
| Arqueologia de fricção ("o que te faria hesitar?") | *pre-mortem* (Klein, 2007) e análise de barreiras | Boa para revelar custos de adoção |
| Possível adjacente ("o que precisaria ser verdade?") | *adjacent possible* (Kauffman) + mapeamento de premissas | Útil, mas falta registrar as premissas |

Os cinco arquétipos vêm de Rogers (2003): inovadores/early adopters, maioria inicial (pragmáticos),
maioria tardia (conservadores) e retardatários (céticos). O mapeamento é reconhecível e útil.

**O que é frágil.**

- **"Especialista" não é categoria de adoção.** É um eixo ortogonal (profundidade de domínio). Um
  especialista pode ser entusiasta ou cético. O painel mistura dois eixos e trata como cinco
  segmentos comparáveis.
- **Confiança por contagem.** "Alta (3+ personas), média (2), baixa (1)" transforma concordância
  entre cinco perfis **gerados pelo mesmo modelo, no mesmo prompt** em confiança. Não há
  independência estatística: se o modelo tem um viés, as cinco personas compartilham o viés.
- **Sem sinais externos.** Foresight sério triangula com sinais fracos, patentes, investimento,
  regulação. O app produz cenários plausíveis por construção — e plausibilidade não é probabilidade.
- **Escala OCEAN dos arquétipos** (item 3 do sumário) compromete o próprio eixo que define o painel.

**Recomendação.**
1. Trocar "confiança" por **"convergência"** (3+ perfis = tema convergente), explicando que é
   concordância interna, não probabilidade.
2. Separar o especialista como **eixo de expertise** (ou substituí-lo por "maioria inicial" e usar
   especialista como modificador).
3. Adicionar ao relatório uma seção **"o que precisaria ser verdade no mundo real"** (premissas
   verificáveis) e um campo para o pesquisador anexar sinais externos.

---

### 4.8 Design e UX do próprio produto

Avaliação heurística do app contra as 10 heurísticas de Nielsen:

| Heurística | Avaliação | Evidência |
|---|---|---|
| Visibilidade do status | **Boa** (melhorou com streaming e progresso do painel) | cursor, contador de caracteres, status por card, stepper |
| Correspondência com o mundo real | **Boa** | vocabulário de pesquisa (JTBD, OCEAN, relatório) |
| Controle e liberdade do usuário | **Boa** | "Refazer", "Parar", retry, voltar etapas |
| Consistência e padrões | **Parcial** | "Salvar Persona" × "Salvar no Acervo"; "High Confidence" × banner de dados sintéticos |
| Prevenção de erro | **Parcial** | validação de formulário e confirmação no wizard; mas caixa de API sem validação de formato visível |
| Reconhecer em vez de lembrar | **Boa** | perguntas sugeridas, catálogo de modelos, biblioteca |
| Flexibilidade e eficiência | **Fraca** | sem atalhos, sem fluxo para especialistas, sem importar prompt próprio |
| Estética e minimalismo | **Boa com ressalvas** | layout limpo; densidade de texto pequena (11–13 px) |
| Ajuda a reconhecer/diagnosticar erros | **Boa** | mensagens específicas + "Tentar de novo" inline |
| Ajuda e documentação | **Fraca** | só README; sem ajuda contextual no app |

**Acessibilidade (medida, não estimada).**

| Item | Medida | Consequência |
|---|---|---|
| `--text-muted` #71717A sobre #06060A | **4,19:1** | abaixo de 4,5:1 (AA texto normal) |
| `--text-muted` sobre cards #151519 | **3,77:1** | idem |
| `--text-faint` #52525B sobre #151519 | **2,36:1** | reprova até o critério de 3:1 para texto grande; é usado em rótulos de 11 px |
| Corpo de texto | `--text-xs: 11px`, `--text-sm: 13px` | leitura difícil, sobretudo em telas densas |
| Radar OCEAN | SVG sem `role="img"`, `<title>` ou texto alternativo | leitor de tela não recebe os valores; não há tabela equivalente no card |
| Wizard | sem `role="dialog"`, sem foco preso, sem fechar com Esc | navegação por teclado pode "sair" do modal |
| Botões de ícone (biblioteca 📄 🗑, tema 🌙) | apenas `title` | nome acessível inconsistente entre leitores |
| `prefers-reduced-motion` | cobria só animações gerais; streaming agora respeita | melhoria recente |

**Recomendação.** ✅ *Aplicado nesta entrega:* (a) `--text-muted` 6,5:1 e `--text-faint` 5,3:1 no
tema escuro (5,2:1 e 4,9:1 no claro); (b) metadados em 12 px; (c) lista textual dos cinco traços
(o radar ficou `aria-hidden`); (d) wizard como `role="dialog"`/`aria-modal`, foco inicial, foco preso,
Esc e devolução de foco; (e) `aria-label` em botões de ícone (biblioteca, tema, menu, chat, fechar);
(f) `:focus-visible` global e `prefers-reduced-motion`. Regressão coberta por `tests/a11y.test.js` e
`tests/wizard-a11y.test.js` e `tests/a11y-axe.test.js` (axe-core nas 6 rotas + wizard, com baseline
versionado — T16).

---

## 5. Coerência entre camadas (prompt ↔ schema ↔ UI)

Achados concretos de inconsistência, com impacto:

| # | Inconsistência | Onde | Impacto | Correção |
|---|---|---|---|---|
| C1 | Escala OCEAN 8-10 vs 0-100 | `trend-system.js` ↔ `schemas.js` | persona "entusiasta" com traço lido como 8/100 | **corrigido**: prompt padronizado em 0–100; falta o normalizador único (C2) |
| C2 | Normalização por objeto × por valor | `schemas.normalizeOcean` ↔ `interview-system.js` | mesma persona interpretada de forma diferente em telas diferentes | uma única função `normalizeOcean(values, { scale })` |
| C3 | "JTBD Primário" | card ↔ prompt (1 job) | afirma hierarquia inexistente | "Job principal (hipótese)" |
| C4 | "High Confidence" | card ↔ banner "dados sintéticos" | mensagens contraditórias sobre certeza | "Perfil detalhado" |
| C5 | Idade 0 quando ausente | `schemas.normalizeBase` | dado falso exibido | tornar opcional |
| C6 | Confiança por contagem (3+/2/1) | `trend-system.js` | sugere estatística | renomear para "convergência" |
| C7 | Relatório depende de formato exato ("confiança alta") | `trend-system.js` ↔ `markdown.js` | badge cai para "Média" se o modelo escrever diferente | parser tolerante a "alta/alta confiança/confiança: alta" e fallback explícito |

---

## 6. Recomendações priorizadas

### Curto prazo (barato, alto impacto epistêmico)

1. **Renomear selos e títulos avaliativos** (C3, C4) — 1 arquivo.
2. **Corrigir a escala OCEAN e unificar a normalização** (C1, C2) — 2 arquivos + testes.
3. **Exibir OCEAN em faixas na UI** e adicionar alternativa textual ao radar.
4. **Regra anti-fabricação** na entrevista e nas tendências.
5. **Acessibilidade mínima**: contraste, tamanho de fonte, `aria-label`, `role="dialog"` + Esc.

### Médio prazo (muda o método)

6. **OCEAN via mini-inventário em personagem** (Mini-IPIP, 20 itens) e escore calculado — números
   passam a ter consistência interna.
7. **Bloco de premissas** (`premissas[]`) na persona e no estudo de tendências.
8. **JTBD com importância/satisfação** e *opportunity score*; ranking de oportunidades no relatório.
9. **Jornada com curva emocional** (`intensity` 1–5) e estágios configuráveis.
10. **Ficha de memória** na entrevista para reduzir drift.

### Longo prazo (produto/pesquisa)

11. **Estudo de validade**: comparar relatórios sintéticos com entrevistas reais do mesmo segmento
    (mesmo desenho que a NN/g usou) e publicar os resultados — inclusive os negativos.
12. **Triangulação externa** para tendências (sinais fracos, dados de mercado, regulação).
13. **Modo "revisão por humano"**: marcar cada insight como "aceito / rejeitado / precisa de
    evidência", gerando trilha de auditoria do estudo.

---

## 7. Limites do que o produto pode afirmar

1. Não é pesquisa com usuários. Nenhum usuário real é estudado.
2. Não mede personalidade. Produz uma narrativa consistente com cinco dimensões.
3. Não estima prevalência. Cinco personas não representam uma população.
4. Não prevê o futuro. Produz cenários plausíveis e tensões úteis.
5. Não substitui teste de usabilidade: heurísticas e personas não observam interação real.
6. Não valida jobs: um job statement gerado é uma hipótese de trabalho.

Esses limites já aparecem em banners e seções do relatório — a recomendação central desta análise é
**alinhar a linguagem da interface a eles**, para que a promessa visual não seja maior que o método.

---

## 8. Status de aplicação (29/11/2026)

### 8.1 Aplicado

| Achado | Mudança | Onde | Verificação |
|---|---|---|---|
| #1 rótulo "High Confidence" | "Perfil detalhado" / "Esboço (hipótese)"; título "Proto-persona (esboço)" | `components/persona-card.js` | `tests/persona-card.test.js` |
| #2 precisão do OCEAN | faixas (baixa/média/alta) + lista textual acessível + aviso "não é medição psicométrica"; radar decorativo | `utils/personality.js`, `persona-card.js` | `tests/personality.test.js` |
| #3 escalas OCEAN inconsistentes | **normalizador único** `normalizeOcean(ocean, { scale })` em schema, prompts, card e importação de backup — payload misto nunca é decidido por valor | `core/schemas.js`, `prompts/*`, `core/backup.js` | `tests/schemas.test.js`, `tests/prompts.test.js`, `tests/backup.test.js` |
| #5 JTBD primário | "Job principal (hipótese)" | `persona-card.js` | `tests/persona-card.test.js` |
| #7 acessibilidade | contraste AA nos dois temas, metadados 12 px, `aria-label`, wizard modal (Esc/foco), `:focus-visible`, `prefers-reduced-motion` | `styles/`, `wizard-modal.js`, `main.js`, `library.js`, `interview.js` | `tests/a11y.test.js`, `tests/wizard-a11y.test.js` |
| C1 escala OCEAN | prompt de tendências em 0–100 (era 8–10) | `prompts/trend-system.js` | `tests/prompts.test.js` |
| C5 idade 0 | schema devolve `age: null` (não `0`); `ageLabel()` omite a idade em prompts, card, tendências e export Markdown | `core/schemas.js`, `utils/helpers.js`, `library.js` | `tests/schemas.test.js`, `tests/helpers.test.js` |
| §4.6 anti-fabricação | regra 11 da entrevista e regra 8 do painel proíbem inventar estatísticas, pesquisas, empresas, datas e eventos | `prompts/interview-system.js`, `prompts/trend-system.js` | `tests/prompts.test.js` |
| C4 escala/fonte do OCEAN | **mini-IPIP** (20 itens em personagem) com escore local e `ocean_method` (`mini-ipip`/`declarado`/`estimado`) no card e no export | `utils/mini-ipip.js`, `core/ocean-calibration.js`, `persona-card.js` | `tests/mini-ipip.test.js`, `tests/ocean-calibration.test.js` |
| §4.1 premissas | campo `premises` com aviso no card (“valide com usuários reais”) e no export | `core/schemas.js`, `persona-card.js` | `tests/schemas.test.js`, `tests/persona-card.test.js` |
| §4.4 heurísticas | riscos de usabilidade com justificativa, em bloco separado (“não traços da persona”); legado convertido | `core/schemas.js`, `persona-card.js` | `tests/persona-card.test.js` |
| §4.7 convergência | prompt e selo “Convergência”, com nota de que não é probabilidade; compatível com relatórios antigos | `prompts/trend-system.js`, `utils/markdown.js` | `tests/markdown.test.js`, `tests/prompts.test.js` |
| §4.3 JTBD com oportunidade | jobs com importância/satisfação (1–5), escore 1–9 e ordenação no card/export | `utils/jtbd.js`, `core/schemas.js`, `persona-card.js` | `tests/jtbd.test.js`, `tests/schemas.test.js` |
| §4.5 jornada | estágios livres, `intensity` 1–5, curva decorativa e intensidade textual | `core/schemas.js`, `persona-card.js` | `tests/persona-card.test.js`, `tests/schemas.test.js` |
| §4.6 memória | fatos declarados extraídos por turno (máx. 15), injetados no prompt e salvos com a entrevista | `core/interview-memory.js`, `pages/interview.js` | `tests/interview-memory.test.js`, `tests/prompts.test.js` |
| §4.1 recorte/amostragem | `study_frame` opcional no wizard/entrevista; card e export mostram o recorte ou “sem recorte declarado”, sempre com aviso de não representatividade | `core/schemas.js`, `persona-card.js`, `library.js` | `tests/schemas.test.js`, `tests/persona-card.test.js` |
| §4.1 desenho do estudo | pergunta, objetivo e roteiro editável; o plano entra no prompt, no briefing, no card e no export, com o que falta declarado em vez de inventado | `core/study.js`, `prompts/interview-system.js`, `pages/interview.js` | `tests/study.test.js`, `tests/prompts.test.js` |
| §2 edição/versões | edição livre dos campos textuais, `version`/`promptVersion`, histórico comparável e restauração sem duplicar | `core/persona-history.js`, `core/store.js`, `pages/persona-generator.js` | `tests/persona-history.test.js`, `tests/store.test.js` |
| §4.6/§6 evidência | triagem de afirmações sem apoio na transcrição; estado de revisão por item com nota, data e carimbo no export | `core/claims.js`, `prompts/interview-system.js`, `pages/interview.js` | `tests/claims.test.js`, `tests/prompts.test.js` |
| §4.7/§3.2 síntese | codificação de falas por tema/posição, agrupamento por perfil e distinção explícita entre convergência, divergência e tema isolado; pacote de estudo | `core/synthesis.js`, `pages/interview.js`, `pages/synthesis.js` | `tests/synthesis.test.js`, `tests/store.test.js` |
| §4.7 triangulação | sinais externos e condições de mundo real declarados pelo pesquisador; painel e origem externa em seções separadas no export | `core/triangulation.js`, `pages/trend.js`, `pages/library.js` | `tests/triangulation.test.js`, `tests/store.test.js` |
| §6 validade | protocolo pré-registrado sintético × real, com codificação cega, métricas descritivas e template de relatório | `docs/pesquisa/` | revisão do protocolo |
| §4.8 acessibilidade | axe-core em 6 rotas + wizard; baseline versionado e falha em violação nova | `tests/a11y-axe.test.js`, `tests/a11y-baseline.json` | `tests/a11y-axe.test.js` |

### 8.2 Registrado para depois

Todos os itens de método estão em [`BACKLOG-TEORICO.md`](BACKLOG-TEORICO.md), com prioridade,
esforço, dependências e critério de aceite:

A fila teórica está concluída. O protocolo de validade (T12) está em
[`pesquisa/PROTOCOLO-VALIDADE.md`](pesquisa/PROTOCOLO-VALIDADE.md), aguardando execução.

---

## 9. Referências

**Personas e método**
- Cooper, A. (1999). *The Inmates Are Running the Asylum*. Sams.
- Pruitt, J., & Adlin, T. (2006). *The Persona Lifecycle: Keeping People in Mind Throughout Product Design*. Morgan Kaufmann.
- Gothelf, J., & Seiden, J. (2013). *Lean UX*. O'Reilly. (proto-personas)
- Chapman, C. N., & Milham, R. P. (2006). The personas' new clothes: methodological and practical arguments against a popular method. *Proceedings of the Human Factors and Ergonomics Society Annual Meeting*, 50(5).
- Forer, B. R. (1949). The fallacy of personal validation: a classroom demonstration of gullibility. *Journal of Abnormal and Social Psychology*, 44(1).

**Personalidade**
- Goldberg, L. R. (1992). The development of markers for the Big-Five factor structure. *Psychological Assessment*, 4(1).
- McCrae, R. R., & Costa, P. T. (2008). *The Five-Factor Theory of Personality*. In: Handbook of Personality.
- Soto, C. J., & John, O. P. (2017). The next Big Five Inventory (BFI-2). *Journal of Personality and Social Psychology*, 113(1).
- Donnellan, M. B., Oswald, F. L., Baird, B. M., & Lucas, R. E. (2006). The Mini-IPIP scales. *Psychological Assessment*, 18(2).

**JTBD e estratégia**
- Christensen, C. M., Hall, T., Dillon, K., & Duncan, D. S. (2016). *Competing Against Luck*. HarperBusiness.
- Ulwick, A. W. (2002). Turn customer input into innovation. *Harvard Business Review*, 80(1).

**Usabilidade e jornada**
- Nielsen, J. (1994). *Usability Engineering*. Morgan Kaufmann. (10 heurísticas, atualizadas pela NN/g)
- Kalbach, J. (2016). *Mapping Experiences*. O'Reilly.
- W3C (2023). *Web Content Accessibility Guidelines (WCAG) 2.2*.

**Foresight e difusão**
- Rogers, E. M. (2003). *Diffusion of Innovations* (5th ed.). Free Press.
- Schwartz, P. (1991). *The Art of the Long View*. Doubleday.
- Klein, G. (2007). Performing a project premortem. *Harvard Business Review*, 85(9).
- Kauffman, S. (2000). *Investigations*. Oxford University Press. (adjacent possible)

**Usuários sintéticos e LLMs como simulacros**
- Argyle, L. P., Busby, E. C., Fulda, N., Gubler, J. R., Rytting, C., & Wingate, D. (2023). Out of One, Many: Using Language Models to Simulate Human Samples. *Political Analysis*, 31(3), 337–351.
- Horton, J. J., Filippas, A., & Manning, B. S. (2023). Large Language Models as Simulated Economic Agents: What Can We Learn from Homo Silicus? *NBER Working Paper 31122*.
- Brand, J., Israeli, A., & Ngwe, D. (2023). Using GPT for Market Research. *Harvard Business School Marketing Unit Working Paper 23-062*.
- Park, J. S., et al. (2023). Generative Agents: Interactive Simulacra of Human Behavior. *UIST '23*.
- Sharma, M., et al. (2023). Towards Understanding Sycophancy in Language Models. arXiv:2310.13548.
- Rosala, M., & Moran, K. (2024). Synthetic Users: If, When, and How to Use AI-Generated "Research". Nielsen Norman Group, 21 jun. 2024.
- Budiu, R. (2025). Evaluating AI-Simulated Behavior: Insights from Three Studies on Digital Twins and Synthetic Users. Nielsen Norman Group, 15 ago. 2025.
- Banawa, R. (2026). Synthetic users vs. human respondents. Nielsen Norman Group, 16 out. 2026.
