# PersonaCraft — Análise do Estado Atual e Roadmap Priorizado

> Documento gerado em **29/11/2026**, a partir da inspeção do código, do build de produção
> e de testes de fumaça (smoke tests) executados nas 5 rotas do app.
> Cobre: o que existe hoje, o que está quebrado, riscos e uma lista **ordenada** de sugestões.

---

## 1. Sumário executivo

| Dimensão | Situação |
|---|---|
| **Build de produção** | ❌ Quebrado no commit original → ✅ corrigido nesta entrega |
| **Execução no navegador** | ❌ Impossível antes (erro de sintaxe) → ✅ as 5 rotas renderizam sem erro |
| **Deploy / CI** | ❌ Inexistente → ✅ workflow de GitHub Pages adicionado |
| **Cobertura de testes** | ❌ 0% (nenhum test runner configurado) |
| **Qualidade de código** | 🟡 Boa organização em `core / pages / components / prompts / styles`, mas com duplicação e trechos densos |
| **Documentação** | 🔴 Sem README; sem contrato de dados; prompts sem versionamento |
| **Segurança / privacidade** | 🟡 Chave de API em `localStorage` + renderização de saída da IA via `innerHTML` (risco de XSS) |
| **Acessibilidade** | 🔴 Zero atributos `aria-*`, `role` ou `alt`; navegação só por mouse |

O projeto é um **protótipo funcional bem desenhado** (visão de produto clara, prompts de qualidade,
UI consistente), mas estava **em estado “não executável”**: dois erros de sintaxe impediam qualquer
build. Além disso havia um bug silencioso grave de **modelo de dados** (escala OCEAN incompatível)
que degradava a qualidade do recurso principal — a entrevista sintética.

Com as correções desta entrega, o app **builda, roda e está publicado**, o que permite validar a
hipótese de produto com usuários reais antes de investir em refinamento.

---

## 2. O que o produto faz hoje

PersonaCraft é um **SPA estático** (sem backend) de pesquisa sintética com IA. Quatro fluxos:

1. **Nova Persona** (`src/pages/persona-generator.js`)
   - *Gerador rápido*: proto-persona a partir de uma frase + contexto (JSON enxuto).
   - *Wizard detalhado* (5 passos, `src/components/wizard-modal.js`): produto, problema, dados
     demográficos, sliders OCEAN, JTBD/dores/motivações → persona completa.
2. **Entrevista Sintética** (`src/pages/interview.js`): gera uma persona entrevistável, chat em
   tempo real com anti-sycophancy explícito, contador de perguntas e relatório em Markdown.
3. **Especulação de Tendências** (`src/pages/trend.js`): painel de 5 arquétipos de adoção
   (entusiasta, pragmático, conservador, cético, especialista), entrevistas automáticas com
   3 técnicas de interrogação (deslocamento temporal, arqueologia de fricção, possível adjacente)
   e mapa de consenso/fraturas.
4. **Biblioteca** (`src/pages/library.js`): acervo local com busca, filtros, exclusão e export
   JSON/Markdown.

**Stack**: Vite 6 + JavaScript puro (ESM), roteador próprio baseado em hash, store com
`localStorage`, CSS modular com design tokens, gráfico radar em SVG, OpenRouter como único
provedor de IA (chamada `fetch` direto do navegador com a chave do usuário).

**Inventário**: 5.834 linhas em `src/` (32 arquivos JS + 15 CSS), bundle de produção
**98 KB JS / 27 KB gzip** + 48 KB CSS / 9 KB gzip. Sem dependências de runtime — apenas `vite`
em `devDependencies`. Isso é ótimo: baixo atrito, deploy trivial, sem supply chain.

---

> **Documentos complementares:** o backlog com as mudanças de método registradas está em
> [`BACKLOG-TEORICO.md`](BACKLOG-TEORICO.md) (T1–T19) e a análise de produto (fundamentos,
> fluxo de criação e fila de funcionalidades) está em [`ANALISE-PRODUTO.md`](ANALISE-PRODUTO.md).
>
> **Documento complementar:** a auditoria da base teórica (aderência dos prompts a personas,
> OCEAN, JTBD, Nielsen, jornada, foresight e literatura de usuários sintéticos) está em
> [`ANALISE-TEORICA.md`](ANALISE-TEORICA.md). Ela aponta 8 achados e recomendações priorizadas —
> inclusive inconsistências entre prompt, schema e UI que o roadmap abaixo não cobre.

## 3. O que encontrei (e o que já foi corrigido)

### 3.1 Bloqueadores — **corrigidos nesta entrega**

| # | Problema | Onde | Impacto |
|---|---|---|---|
| B1 | `import { renderMarkdownReport }` duplicado → `SyntaxError: Identifier ... already declared` | `src/pages/interview.js:9-10` | Build e execução do app falhavam por completo |
| B2 | Faltava o `});` de fechamento do `forEach('.lib-card-click')` → `SyntaxError: missing ) after argument list` | `src/pages/library.js:103` | Idem (o Rollup abortava a compilação) |
| B3 | URLs absolutas (`/assets/...`, `/favicon.svg`) quebram em subpasta do GitHub Pages | `vite.config.js` + `index.html` | Site publicado ficaria em branco (404 nos assets) |

### 3.2 Bugs de comportamento — **corrigidos nesta entrega**

| # | Problema | Onde | Impacto |
|---|---|---|---|
| B4 | **Escala OCEAN incompatível**: prompts geram OCEAN 0-100, mas o prompt de entrevista lia como `/10` com cortes em 4 e 7 → com 72, por exemplo, **todos** os traços viravam “alto” (persona com a mesma personalidade sempre) | `src/prompts/interview-system.js` | Comprometia o núcleo do produto (fidelidade psicológica da entrevista) |
| B5 | Mesma inconsistência no modo Tendências (0-10 gerado, 0-100 esperado pelo radar) | `src/prompts/trend-system.js` | Personagens do painel com radar quase vazio / leitura inconsistente |
| B6 | Bug fatal latente: persona sem `ocean` (proto-persona) quebrava a entrevista com `Cannot read properties of undefined` | `src/prompts/interview-system.js` | Crash em fluxo legítimo do produto |
| B7 | Clicar em um estudo de tendência salvo na Biblioteca abria a tela vazia de configuração — o estudo era **descartado** | `src/pages/trend.js` | Perda de trabalho para o usuário |
| B8 | Sessão de entrevista carregada nunca era “consumida” → toda visita a `/interview` reabria o relatório antigo | `src/pages/interview.js` | Confusão de estado / sensação de app travado |

### 3.2.1 Endurecimento de segurança — **feito na 2ª entrega**

| # | Problema | Solução aplicada |
|---|---|---|
| S1 | **XSS via resposta da IA**: o relatório em Markdown era injetado com `innerHTML` sem escape — um `<img onerror=...>` poderia ler a chave da OpenRouter no `localStorage` | Novo `src/utils/safe-html.js` (`escapeHtml`, `escapeDeep`, `sanitizeUrl`, `sanitizeHtml`, `inlineMarkdown`); `renderMarkdownReport` reescrito com escape + sanitização final |
| S2 | Cards de persona, biblioteca, painel de tendências e transcrições interpolavam texto de IA cru | `escapeDeep()` aplicado na fronteira de renderização (dados salvos/exportados seguem intactos) |
| S3 | Mensagens do chat inseriam a resposta do modelo sem escape | `escapeHtml()` no `addMessage` |
| S4 | `onclick` inline no dashboard | `data-nav` + listeners de clique/teclado (`role="button"`, `tabindex="0"`) → CSP estrita deixa de ser impossível |
| S5 | Nenhuma rede de proteção para regressões | 16 testes Vitest (`tests/safe-html.test.js`, `tests/markdown.test.js`) + passo de testes no CI |

### 3.2.2 Resiliência das chamadas de IA — **feito na 3ª entrega**

| # | Problema | Solução aplicada |
|---|---|---|
| R1 | Sem timeout: requisição travada deixava spinner eterno e botão desabilitado | `AbortController` com `timeoutMs` (padrão 60 s) + suporte a `signal` externo; mensagem “Tempo esgotado” |
| R2 | Sem retry: um 429/5xx/quedinha de rede perdia o trabalho do usuário | Backoff exponencial com jitter (padrão 2 retries) só para falhas transitórias (408/409/425/429/5xx, rede, timeout, resposta vazia); 401/402/403 nunca repetem |
| R3 | `parseJSON` frágil (recorte do primeiro `{` ao último `}`) | Leitura tolerante: JSON puro → bloco ```json``` → trecho balanceado respeitando strings/escapes → reparos (aspas “inteligentes”, vírgula final, BOM) |
| R4 | Resposta fora do contrato entrava no app e quebrava a UI | `callAIJSON` valida com `src/core/schemas.js` e, se falhar, **pede correção ao modelo** (1 retentativa) com o formato esperado |
| R5 | Erros apareciam uma vez e o usuário não tinha o que fazer | Botão **“Tentar de novo”** em toast e erro inline (persona, entrevista, chat, relatórios, painel de tendências) |

Os validadores também normalizam o dado na fronteira: OCEAN sempre 0-100 (aceita 0-10 legado),
listas viram arrays limpos, letramento e arquétipos de tendência ganham chaves canônicas.

### 3.2.3 Catálogo de modelos e CSP — **feito na 4ª entrega**

| # | Problema | Solução aplicada |
|---|---|---|
| M1 | Lista de modelos fixa no código, com IDs que a OpenRouter descontinuou (erro garantido ao escolher) | `src/core/models.js`: catálogo carregado de `https://openrouter.ai/api/v1/models` (público), cache de 24 h em `localStorage`, cache vencido como fallback e lista mínima offline |
| M2 | Usuário não via quais modelos eram gratuitos nem o tamanho de contexto | `<optgroup>` “Gratuitos (N)” / “Pagos (N)”, label com contexto (`128k ctx`) e selo `FREE`; contagem no rodapé da barra |
| M3 | Sem forma de atualizar quando um modelo novo aparece | Botão **↻** que força refresh (com toast de confirmação/erro) e auto-seleção inteligente: se o usuário ainda não escolheu, o padrão passa a ser um modelo gratuito do catálogo real |
| C1 | Sem CSP: qualquer XSS teria execução de script e exfiltração da chave | `src/core/csp.js` + plugin do Vite injeta `<meta http-equiv="Content-Security-Policy">` **no build de produção**: `script-src 'self'`, `connect-src https://openrouter.ai`, `object-src/base-uri/form-action 'none'` |

O catálogo é renderizado com escape (`escapeHtml`) — nomes vindos da API não viram HTML.

### 3.2.4 Backup restaurável e painel paralelo — **feito na 5ª entrega**

| # | Problema | Solução aplicada |
|---|---|---|
| B9 | Export só de ida: não havia como restaurar/levar o acervo para outra máquina | `src/core/backup.js` + `store.importData()`: export com metadados (`app`, `version`, `exportedAt`), import de JSON com validação, **merge** por `id`/assinatura (nada é apagado em silêncio), geração de `id`/`savedAt` quando faltam e modo `replace` para biblioteca vazia |
| B10 | Falha de gravação por quota (~5 MB) era só um `console.warn` | `store.onPersistError()` → toast acionável (“exporte um backup e remova itens”) e aviso não repetitivo |
| B11 | Painel de tendências sequencial: **45 chamadas** (5 personas × 9 perguntas) em série = 1-3 min | `src/utils/concurrency.js` (`mapWithConcurrency` + `createLimiter`): personas em paralelo com teto global de 6 requisições simultâneas, perguntas da mesma persona em paralelo, progresso por card e **retry só das personas que falharam** |

No teste de carga sintético (45 respostas × 100 ms): **832 ms** contra ~4.500 ms em série — ~5,4× mais rápido, com concorrência limitada para não estourar o rate limit dos modelos gratuitos.

### 3.2.5 Card de persona compartilhado — **feito na 6ª entrega**

| # | Problema | Solução aplicada |
|---|---|---|
| U1 | O card da persona existia duas vezes (`persona-generator.js` e `interview.js`), ~150 linhas quase idênticas | `src/components/persona-card.js` com `renderPersonaCardBody()` (corpo) e `renderPersonaCardHTML()` (corpo + barra opcional de título/ações); as duas páginas passam a renderizar exatamente o mesmo HTML |
| U2 | Cada cópia escapava o conteúdo por conta própria e imprimia `undefined` quando um campo faltava | `escapeDeep` aplicado dentro do componente + helpers que toleram campos ausentes e listas com tipo inesperado (a cópia antiga quebrava se `goals` não fosse array) |
| U3 | Correções visuais precisavam ser feitas duas vezes (e divergiam) | Card marcado com classes (`persona-card`, `persona-tile-ocean/jtbd/behavior`, `persona-card-journey`) para os próximos ajustes/`@media print` acontecerem em um lugar só |

### 3.2.6 Streaming das respostas — **feito na 7ª entrega**

| # | Problema | Solução aplicada |
|---|---|---|
| ST1 | Entrevista e relatórios só apareciam no fim: 10-40 s de spinner, sem sinal de progresso | `callAIStream()` (SSE da OpenRouter) + `src/utils/sse.js` (parser incremental); a bolha da persona cresce token a token e o relatório mostra o texto cru enquanto chega |
| ST2 | Usuário sem controle sobre uma geração longa | `src/components/streaming-view.js`: cursor, contador de caracteres e **“Parar”** — o parcial é preservado, pode ser salvo/exportado e as ações ficam travadas durante a geração |
| ST3 | Retry ingênuo duplicaria texto já exibido; timeout fixo de 60 s mataria relatórios longos | Retry só quando **nada** foi emitido; `streamTimeoutMs` (5 min) + `streamIdleTimeoutMs` (45 s sem novos tokens), com mensagens distintas para “cancelado”, “travado” e “tempo esgotado” |

### 3.2.7 Calibração epistêmica e acessibilidade — **feito na 8ª entrega**

| # | Problema | Solução aplicada |
|---|---|---|
| AC1 | Selo "High Confidence" em persona detalhada sugeria evidência | "Perfil detalhado" / "Esboço (hipótese)"; o card avisa que o perfil é sintético e não é medição psicométrica |
| AC2 | OCEAN 0–100 com precisão falsa e só representado por um radar | Faixa (baixa/média/alta) como informação principal + lista textual dos cinco traços; radar virou decorativo (`aria-hidden`) |
| AC3 | Contraste insuficiente (2,4–3,8:1) e metadados de 11 px | `--text-muted` 6,5:1 e `--text-faint` 5,3:1 no escuro; 5,2:1 e 4,9:1 no claro; `--text-xs` 12 px — com testes de regressão de contraste |
| AC4 | Modal sem semântica de diálogo e sem navegação por teclado | `role="dialog"` + `aria-modal`, foco inicial, foco preso, Esc e devolução de foco ao botão de origem |
| AC5 | Botões de ícone sem nome acessível | `aria-label` em biblioteca, tema, menu, enviar e fechar; ícones decorativos `aria-hidden`; `:focus-visible` global |

### 3.3 Verificações realizadas

- `node --check` em todos os arquivos de `src/` — limpo após as correções.
- `vite build` — 22 módulos, sem warnings.
- Smoke test em JSDOM (bundle IIFE + `DOMContentLoaded` + troca de hash): **0 erros de console**
  em `#/`, `#/persona`, `#/interview`, `#/trends`, `#/library`; estado persistido e restauração
  de itens salvos validados.
- Workflow de deploy validado em `master` (ver seção 6).
- `npm test`: **365 testes Vitest** (sanitização, Markdown, relatórios, `parseJSON`,
  schemas de persona/painel, timeout, retries, cancelamento, correção de JSON, catálogo de
  modelos, política de CSP, backup/import, concorrência, card de persona, streaming/SSE, contratos
  dos prompts, faixas OCEAN, normalizador único, idade opcional, anti-fabricação, mini-IPIP,
  premissas, riscos de heurística, convergência, jobs com oportunidade, jornada com intensidade,
  memória da entrevista, recorte e desenho do estudo, edição/versões, afirmações e
  revisão, codificação/síntese, triangulação, comparação de convergência entre estudos,
  estimativa de custo, rascunho do wizard, contraste/acessibilidade, axe-core nas 6 rotas + wizard
  (incluindo tendências com estudos salvos) e wizard) — verdes. Protocolo de validade em `docs/pesquisa/`.
- Teste de fumaça e2e com **dados maliciosos** injetados no `localStorage`: 23 verificações
  (5 rotas + biblioteca + persona + entrevista salva + estudo de tendência) sem nenhum
  `script`/`iframe`/`on*`/`img` executável e **0 erros de console**.
- e2e de falha simulada (fetch rejeitando): 3 tentativas automáticas, toast com “Tentar de novo”
  que redispara a chamada, e erro inline com botão na entrevista.

---

## 4. Dívidas técnicas e riscos (ainda abertos)

### 4.1 Arquitetura / código

| Risco | Detalhe |
|---|---|
| **Duplicação de UI** | O card de persona existe duas vezes (`renderPersonaCardHTML` em `persona-generator.js` e `renderPersonaCard` em `interview.js`), ~150 linhas quase idênticas → toda mudança visual precisa ser feita em 2+ lugares |
| ✅ **Contrato de dados** | Resolvido: `callAIJSON` + `src/core/schemas.js` (validação, normalização e correção pedida ao modelo) |
| **Estado global mutável** | `trend.js` e `interview.js` usam variáveis de módulo como estado de tela; `store` já existe mas não é a fonte única |
| **Trechos ilegíveis** | `trend.js` concentra funções em linhas de 300+ caracteres (minificado à mão), difícil de manter |
| ✅ **Catálogo de modelos** | Resolvido: catálogo dinâmico da OpenRouter com cache/fallback (`src/core/models.js`) |
| ✅ **Timeout/retry/cancelamento** | Resolvido no `ai-provider` (AbortController, backoff, `signal` externo) |
| **Sem streaming** | Relatórios de 2.500-3.500 tokens só aparecem no fim (10-40 s de “loading”) — pendente |
| ✅ **Painel paralelo** | Resolvido: concorrência limitada (6 simultâneas) — 45 chamadas em ~1/5 do tempo |
| **Código morto** | `mount()`, `debounce()`, `html\`\``, `events` bus, `exportText`, `OCEAN_*`/`LITERACY_MAP` não usados em todo lugar |

### 4.2 Segurança / privacidade

- ✅ **XSS por conteúdo de IA**: corrigido — todo texto de IA passa por escape (ou
  `sanitizeHtml`) antes de entrar no DOM; regressões cobertas por testes.
- ✅ **CSP estrita** no build de produção (`src/core/csp.js` + plugin do Vite):
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data:;
  connect-src https://openrouter.ai; object-src 'none'; base-uri 'none'; form-action 'none'`.
  Mesmo que um escape falhasse, script inline e exfiltração para terceiros ficam bloqueados.
- 🟡 **Chave de API no `localStorage` em texto puro**: permanece (é inerente a um app 100%
  client-side). Mitigações aplicadas: escape de todo conteúdo de IA, CSP estrita e aviso na UI.
- 🟡 **Sem SRI/allowlist de dependências de terceiros**: hoje a única origem externa em runtime é
  a Google Fonts (CSS) + OpenRouter (API).

### 4.3 Produto / UX

- ✅ **Importação do JSON exportado** (backup restaurável, com merge seguro por padrão).
- ✅ **Edição de persona com histórico de versões** (comparar e restaurar).
- Biblioteca tem busca e filtros, mas não tem **tags, pastas, ordenação nem duplicação**.
- Sem estados de erro amigáveis: mensagem crua do provedor; sem botão “tentar de novo”.
- Sem `@media print` / export PDF de relatórios (o entregável natural de uma pesquisa).
- ✅ **Quota do `localStorage`** (~5 MB) agora gera aviso acionável via `store.onPersistError()`.
- Cópia em português fixa no código (sem camada de i18n).
- Fontes via Google Fonts (dependência externa; sem fallback há perda de identidade visual offline).

### 4.4 Engenharia / processo

- ✅ **Cobertura inicial de testes** (87 testes Vitest, `npm test`) — ainda sem lint/formatter.
- ✅ README, `description`, `engines` e `license` no `package.json` (LICENSE ainda não criado).
- Sem `CHANGELOG` nem versionamento de prompts (mudar um prompt muda o contrato de dados sem
  rastro).
- `prints/` (~800 KB) e `prototypes/` (~105 KB) na raiz: valiosos como referência histórica, mas
  deveriam morar em `docs/referencia/` para não poluir a árvore.

### 4.5 Acessibilidade

- 0 atributos `aria-*`, `role` ou `alt`; ícones são emojis sem rótulo acessível.
- Sidebar mobile sem foco preso/gaveta sem `aria-expanded`; wizard sem `role="dialog"` nem
  `aria-modal`; sem `:focus-visible` consistente; contraste do texto `--text-faint` provavelmente
  abaixo de 4.5:1.

---

## 5. Sugestões ordenadas (roadmap)

Critérios: **(a)** desbloqueia uso real, **(b)** reduz risco de perder trabalho/dados,
**(c)** melhora a qualidade do insight gerado, **(d)** sustenta evolução. Esforço: S ≤ ½ dia,
M = 1-2 dias, L = 3-5 dias (1 pessoa).

### P0 — Antes de divulgar o link (esta semana)

| Ordem | Sugestão | Por quê | Esforço |
|---|---|---|---|
| 1 | ✅ **Corrigir build + publicar no Pages** (feito) | Sem isso nada é testável | S |
| 2 | ✅ **Escape/sanitização de HTML** no `renderMarkdownReport` e em todo `innerHTML` com dado de IA (feito: `src/utils/safe-html.js` + testes) | Protege a chave do usuário e o navegador de XSS via resposta do modelo | S |
| 3 | **Aviso claro de uso da chave**: banner “sua chave fica só neste navegador (localStorage); use uma chave com limite de crédito” + botão “apagar chave” | Transparência mínima para um app público | S |
| 4 | ✅ **Validação + retry do JSON da IA** (feito: `callAIJSON` + `schemas.js`, com pedido de correção) | 1 resposta malformada não perde mais o fluxo | M |
| 5 | ✅ **Timeout + `AbortController` + botão “Tentar de novo”** (feito em todos os fluxos) | Spinner eterno eliminado | S |
| 6 | ✅ **Catálogo de modelos dinâmico** (feito: `models.js` + cache/fallback + botão de refresh) | Fim dos IDs descontinuados | S |

### P1 — Primeira iteração de produto (2-3 semanas)

| Ordem | Sugestão | Por quê | Esforço |
|---|---|---|---|
| 7 | ✅ **Importar JSON da biblioteca** + export com data + aviso de quota (feito: `backup.js` + `store.importData`) | Acervo agora é portátil e restaurável | S |
| 8 | ✅ **Componente único de card de persona** (feito: `components/persona-card.js`) | Toda melhoria visual futura fica 2× mais barata | M |
| 9 | ✅ **Streaming das respostas** (feito: SSE na entrevista e nos dois relatórios) | Percepção de velocidade: 10-40 s → primeira palavra em ~1 s | M |
| 10 | ✅ **Painel de tendências paralelo** (feito: teto de 6 requisições, progresso e retry das falhas) | ~5× mais rápido no fluxo mais pesado | S |
| 11 | **Export PDF / `@media print`** dos relatórios | É o artefato que o pesquisador entrega ao time | M |
| 12 | **Biblioteca 2.0**: tags, ordenação, renomear, duplicar, busca dentro das transcrições | Transforma “acervo” em ferramenta de trabalho | M |
| 13 | ✅ **Acessibilidade** (contraste AA, foco visível, wizard modal com Esc/foco preso, `aria-label`, **axe-core nas 6 rotas + wizard no CI** — T16) | Requisito para uso corporativo e para qualquer auditoria | M |
| 14 | **Tratamento de erro global** (`window.onerror`/`unhandledrejection` → toast + log) | Evita tela muda sem diagnóstico | S |
| 14b | ✅ **CSP estrita** (feito: `csp.js` + plugin do Vite, só no build) | Segunda barreira contra XSS e exfiltração da chave | S |

### P2 — Consolidação e confiança no método (1-2 meses)

| Ordem | Sugestão | Por quê | Esforço |
|---|---|---|---|
| 15 | **Testes**: Vitest + JSDOM cobrindo builders de prompt, `parseJSON`, `renderMarkdownReport`, store e fluxo de rotas (o smoke test desta entrega já é o embrião) | Rede de segurança para refatorar | M |
| 16 | **Lint/format** (ESLint + Prettier) e **CI** (build + lint + test em PR) | Consistência e prevenção dos erros B1/B2 | S |
| 17 | **Validação de schema** dos objetos de persona/estudo (Zod ou validador manual) + versionamento de prompt (`promptVersion` salvo com cada item) | Rastreabilidade metodológica dos dados de pesquisa | M |
| 18 | **Reformatação de `trend.js`** em funções legíveis + mover estado de tela para o `store` | Manutenibilidade do fluxo mais complexo | M |
| 19 | **README + docs de arquitetura + LICENSE + metadados do `package.json`** | Onboarding e credibilidade do repositório | S |
| 20 | **Comparação de personas/estudos lado a lado** e “mesclar achados” de várias entrevistas | Sobe o nível de análise: 1 entrevista → síntese | L |
| 21 | **Custos e tokens por execução** (contador local) | Pesquisador entende o custo do estudo | S |

### P3 — Visão de produto (backlog exploratório)

| Ordem | Sugestão | Por quê | Esforço |
|---|---|---|---|
| 22 | **Backend opcional** (proxy serverless) para não expor a chave no navegador, permitir multiusuário e histórico compartilhado | Remove o maior limitador de adoção em times | L |
| 23 | **PWA / offline** (service worker + cache dos assets e do acervo) | Uso em campo e resiliência de rede | M |
| 24 | **Confiança calibrada**: cada insight com nível de confiança + evidência citada (já existe no prompt de tendências — falta na entrevista) e checklist de validação com usuários reais | Diferencial metodológico honesto | M |
| 25 | **i18n (pt-BR/en)**, temas alternativos, densidade de UI | Alcance | M |
| 26 | **Novos métodos**: teste de usabilidade sintético (tarefas + fricções), focus group com 3-4 personas, análise de concorrentes | Expande o “canivete” de pesquisa | L |

### Ordem recomendada de execução (sprints)

1. **Sprint 1 (P0)**: itens 2 → 3 → 6 → 5 → 4. Objetivo: link público seguro e estável.
2. **Sprint 2 (P1)**: 7 → 10 → 9 → 8 → 14. Objetivo: velocidade percebida e acervo confiável.
3. **Sprint 3 (P1/P2)**: 11 → 12 → 13 → 15 → 16 → 17. Objetivo: entregável de pesquisa + base de engenharia.
4. **Sprint 4 (P2/P3)**: 18 → 19 → 20 → 21 → 22.

---

## 6. Deploy no GitHub Pages

### Como está configurado

- `vite.config.js` usa `base: './'` → os assets saem com caminho **relativo**, então o build
  funciona em `usuario.github.io/personacraft/`, em domínio próprio ou em qualquer subpasta, sem
  editar config ao renomear o repositório.
- `.github/workflows/deploy.yml`: em cada push em `master` (ou execução manual via
  *workflow_dispatch*) → `npm ci` → `npm run build` → `actions/configure-pages` (tenta habilitar o
  Pages com source “GitHub Actions”) → `upload-pages-artifact` → `deploy-pages`.
- **URL publicada: https://lucasrangel89.github.io/personacraft/** (repositório público,
  Pages com source *GitHub Actions*).

### Requisitos / observações importantes

1. **Habilitar o Pages uma única vez** (Settings → Pages → *Build and deployment* →
   Source **GitHub Actions**). O `GITHUB_TOKEN` do Actions **não** tem permissão para criar o
   site do Pages (`Resource not accessible by integration`) — o primeiro run falhou exatamente
   nesse ponto, por isso o workflow não usa mais `enablement: true`.
2. **Repositório privado**: o GitHub Pages para repositórios **privados** exige plano pago
   (Pro/Team/Enterprise). Se, com o Pages habilitado, o deploy reclamar que o site não pode ser
   publicado, a saída é **tornar o repositório público** (Settings → General → Danger Zone →
   Change visibility) ou usar um host estático alternativo (Netlify/Cloudflare Pages/Vercel) —
   o `dist/` é 100% estático.
3. **A chave de API não vai para o servidor**: é digitada na barra lateral e guardada no
   `localStorage` do visitante. Cada pessoa usa a própria chave da OpenRouter — logo, o site pode
   ser público sem custo de tokens para o dono do repositório.
4. **Roteamento**: o app usa hash (`#/persona`), então não precisa de `404.html` nem de regra de
   rewrite no Pages.

### Checklist pós-deploy

- [ ] Habilitar Pages (Settings → Pages → Source: GitHub Actions) e rodar o workflow.
- [ ] Abrir a URL raiz e confirmar que o dashboard carrega (sem 404 de `assets/`).
- [ ] Colar uma chave OpenRouter e verificar “✓ Chave configurada”.
- [ ] Gerar 1 proto-persona (fluxo rápido) e salvar na Biblioteca.
- [ ] Rodar 1 entrevista com 2 perguntas e gerar relatório.
- [ ] Recarregar a página e confirmar que o acervo persiste.
- [ ] Testar no celular (sidebar mobile, chat, scroll).

---

## 7. Definição de pronto (proposta)

- **Build + deploy automáticos** em cada merge (feito).
- **Nenhum erro de console** nas 5 rotas e nos 4 fluxos (smoke test automatizado no CI).
- **Nenhum `innerHTML` com texto de IA sem escape** (item 2).
- **Todo fluxo de IA** tem timeout, retry e mensagem de erro acionável (itens 4 e 5).
- **Backup restaurável**: importar o JSON exportado (item 7).
- **Cobertura mínima de testes** nos módulos puros (prompts, markdown, store) (item 15).
