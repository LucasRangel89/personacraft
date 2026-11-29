# PersonaCraft — Synthetic UX Research

Aplicativo web (SPA, 100% client-side) para gerar **personas sintéticas**, conduzir
**entrevistas com IA** e explorar **tendências emergentes** com base em psicologia
comportamental (OCEAN / Big Five).

> ⚠️ Dados sintéticos servem para **gerar hipóteses**, não como substituição de usuários reais.
> Todo relatório gerado traz esse alerta.

## Funcionalidades

| Fluxo | O que faz |
|---|---|
| **Nova Persona** | Gerador rápido (proto-persona) ou wizard em 5 passos com sliders OCEAN, JTBD, dores e motivações |
| **Entrevista Sintética** | Persona entrevistável com anti-sycophancy, chat em tempo real e relatório de insights |
| **Especulação de Tendências** | Painel de 5 arquétipos de adoção, entrevistas automáticas (3 técnicas) e mapa de consenso/fraturas |
| **Biblioteca** | Acervo local com busca, filtros, exclusão, **export/import de backup JSON** e export Markdown |

## Rodando localmente

```bash
npm install
npm run dev      # http://localhost:3000
npm run test     # Vitest (sanitização, Markdown, relatórios)
npm run build    # gera dist/
npm run preview  # serve o build em http://localhost:4173
```

Requer **Node 22.12+** (exigência do Vitest 5 / JSDOM 31 usados nos testes).

## Configuração da IA

O app usa exclusivamente a [OpenRouter](https://openrouter.ai). Não há backend:

1. Crie uma chave em <https://openrouter.ai/keys>.
2. Cole a chave na barra lateral do app (campo “Cole sua API key...”).
3. Escolha o modelo no seletor.

O **catálogo de modelos é carregado da OpenRouter** (`/api/v1/models`, endpoint público), com
gratuitos primeiro, selo `FREE`, tamanho de contexto e cache de 24 h em `localStorage`.
O botão **↻** ao lado do seletor força a atualização; sem rede, o app usa o último cache e,
na primeira visita offline, uma lista mínima embutida.

A chave fica **somente no `localStorage` do seu navegador** e é enviada direto do navegador
para a OpenRouter. Use uma chave com limite de crédito; nenhuma chave é enviada a este repositório.

## Segurança

- Todo conteúdo gerado pela IA é tratado como **não confiável**: passa por escape
  (`escapeHtml`/`escapeDeep`) ou pelo sanitizador `sanitizeHtml` antes de entrar no DOM
  (`src/utils/safe-html.js`). Isso evita XSS via resposta do modelo — que, num app client-side,
  poderia ler a chave da API.
- Não há `onclick` inline: handlers são registrados via `addEventListener`.
- **CSP estrita** injetada no build de produção (`src/core/csp.js`): `script-src 'self'`,
  `connect-src https://openrouter.ai`, `object-src 'none'` — bloqueia script inline e
  exfiltração para origens de terceiros. Em dev a política não é aplicada (HMR do Vite).
- Testes de regressão: `npm test` (Vitest + JSDOM).

> ⚠️ A chave da OpenRouter fica no `localStorage` do visitante (não há backend). Por isso:
> use uma chave com limite de crédito e nunca cole uma chave com permissões amplas.

## Backup e performance

- **Exportar/importar JSON**: o backup carrega metadados (`app`, `version`, `exportedAt`) e o
  import **mescla por padrão** (nada é apagado em silêncio), ignorando duplicados e gerando
  `id`/`savedAt` quando faltam. Arquivos inválidos recebem erro explicativo.
- **Aviso de armazenamento**: quando o `localStorage` enche, aparece um toast orientando a
  exportar um backup e remover itens antigos.
- **Painel de tendências em paralelo**: 5 personas × 9 perguntas (45 chamadas) rodam com teto de
  **6 requisições simultâneas**, progresso por card e retry apenas das personas que falharam.

## Card de persona compartilhado

- **Uma única fonte**: `src/components/persona-card.js` (`renderPersonaCardBody` /
  `renderPersonaCardHTML`) desenha o card na página **Persona** e na etapa 2 da
  **Entrevista** — antes eram duas cópias de ~150 linhas que divergiam a cada ajuste.
- **Escaping centralizado**: o componente recebe o objeto cru da IA e aplica
  `escapeDeep` internamente; campos ausentes/malformados não imprimem `undefined`
  nem quebram a renderização.
- **Consistência garantida por teste**: `tests/persona-card.test.js` cobre proto-persona ×
  persona detalhada, jornada (`stage`/`phase`), campos faltando e payloads XSS.

## Acessibilidade e calibração

- **Contraste AA** nos dois temas: textos de apoio passaram a 5,3–6,5:1 no escuro (eram 2,4–3,8:1)
  e 4,9–6,3:1 no claro; metadados sobem de 11 px para 12 px.
- **Teclado e leitores de tela**: `:focus-visible` global, `aria-label` nos botões de ícone, wizard
  como `role="dialog"` com foco inicial, foco preso, Esc e devolução do foco ao botão de origem.
- **OCEAN legível**: além do radar (agora decorativo), o card lista os cinco traços com faixa
  (baixa/média/alta) e valor — mesmos cortes usados no prompt da entrevista.
- **Rótulos honestos**: “Perfil detalhado” e “Esboço (hipótese)” substituem “High Confidence”/
  “Hipótese”; o card avisa que o perfil é sintético e não é medição psicométrica.
- **Movimento reduzido**: `prefers-reduced-motion` desliga animações decorativas e o cursor piscante.

## Calibração do método

- **OCEAN com origem declarada**: o perfil da entrevista passa por um **mini-IPIP** (20 itens
  respondidos em personagem) e o escore é calculado no cliente; o card e o export mostram
  `mini-ipip` (medido por inventário), `declarado` (sliders do wizard) ou `estimado` (fallback).
- **Premissas explícitas**: cada persona lista o que o modelo assumiu sem evidência, com aviso de
  que aquilo não é fato.
- **Heurísticas de Nielsen como risco de interface**, ligadas a uma dor — não como traço da persona.
- **Convergência, não confiança**: o relatório de tendências conta perfis que concordam com um
  padrão e avisa que isso não é probabilidade.
- **Jobs priorizados**: 2–3 jobs com importância/satisfação e *opportunity score* (1–9), ordenados
  no card e no export — hipótese do perfil, não medida de mercado.
- **Jornada com intensidade**: estágios livres e intensidade emocional 1–5 por etapa, com curva
  decorativa e o valor em texto (acessível).
- **Memória da entrevista**: fatos que a persona declara são extraídos, deduplicados (máx. 15) e
  reaparecem no prompt seguinte para evitar contradições.
- **Recorte declarado, não amostragem**: região, faixa de renda e acessibilidade são opcionais no
  wizard e na entrevista; o card e o export mostram o recorte (ou a ausência dele) com o aviso de
  que um perfil não representa a população.
- **Desenho do estudo**: a entrevista começa por uma pergunta de pesquisa e um roteiro editável
  (sugerido por IA ou escrito à mão). O plano orienta as perguntas, o relatório e o export — e o
  app declara o que falta em vez de fingir que o desenho existe.
- **Edição com versões**: corrigir nome, citação, bio, JTBD, listas e premissas não duplica a
  persona; cada salvamento guarda a versão anterior, que pode ser comparada e restaurada.
- **Afirmações e revisão**: o relatório pode ser triado para apontar o que não tem apoio na
  transcrição; cada afirmação recebe um carimbo do pesquisador (hipótese, aceita, rejeitada,
  precisa de evidência), com nota e data, e o estado vai para o export.
- **Síntese entre entrevistas**: codifique falas por tema e posição, veja convergências,
  divergências declaradas e temas de um só perfil, e exporte o pacote de estudo com planos e falas
  de origem.
- **Triangulação em tendências**: registre sinais externos (links e notas) e as condições que
  precisariam ser verdade no mundo real; o export separa o mapa do painel sintético da evidência
  externa declarada pelo pesquisador.
- **Comparar estudos de tendências**: a tela lista a convergência que cada mapa declarou, reabre um
  estudo sem passar pela biblioteca e permite reaproveitar um painel salvo para uma hipótese nova —
  com a origem registrada e o aviso de que os perfis não foram gerados para a hipótese atual.
- **Escolha informada entre as duas portas**: o gerador rápido e o wizard mostram badges (“Esboço”
  × “Perfil detalhado”) e uma tabela com tempo, saída e limites; nenhuma das duas é evidência.
- **Persona da biblioteca na entrevista**: carregue um perfil salvo sem gerar outro; a pergunta e o
  roteiro do estudo continuam valendo.
- **Custo visível, sem fingir medição**: durante a geração, o loader mostra um teto estimado de
  tokens e US$ com o preço do modelo selecionado; sem preço no catálogo, não aparece número. Ao
  salvar, o toast oferece o próximo passo (entrevistar a persona ou abrir a biblioteca).
- **Fluxo seguro**: wizard com rascunho local, validação por passo, valores escapados, Magic Fill
  que preserva o que você digitou e regeneração de um campo por vez (citação, bio ou JTBD).

A fila teórica e os itens de produto de `docs/ANALISE-PRODUTO.md` estão concluídos; o que falta é
executar o estudo de validade descrito em [`docs/pesquisa/`](docs/pesquisa/README.md), que depende
de coleta com usuários reais.

## Streaming das respostas

- **Token a token (SSE)**: a entrevista e os relatórios (entrevista e tendências) mostram o texto
  conforme ele chega — a primeira palavra aparece assim que o modelo começa a responder, em vez de
  10-40 s de spinner.
- **Parser incremental** (`src/utils/sse.js`): junta linhas `data:` cortadas entre chunks, aceita
  CRLF, ignora keepalive/comentários e para no `[DONE]`.
- **Botão “Parar”**: interrompe a geração e **mantém o parcial** já exibido (o relatório parcial
  pode ser salvo e exportado); as ações ficam travadas enquanto o texto está sendo gerado.
- **Retry seguro**: a requisição só é repetida se **nenhum** token tiver sido emitido — repetir
  depois disso duplicaria a resposta na tela.
- **Timeouts próprios**: até 5 min por relatório e 45 s de inatividade (modelo travado no meio do
  stream é cortado com mensagem clara).

## Resiliência das chamadas de IA

- **Timeout** de 60 s por requisição (`AbortController`), com mensagem clara e cancelamento externo.
- **Retries automáticos** (backoff exponencial com jitter) apenas para falhas transitórias —
  429/5xx/rede/timeout/resposta vazia; erros de chave (401), créditos (402) e acesso (403) nunca repetem.
- **JSON tolerante e validado**: `callAIJSON` aceita fences/vírgulas sobrando/aspas “inteligentes”,
  valida com contratos em `src/core/schemas.js` e, se necessário, **pede correção ao modelo**.
- **Erros acionáveis**: botão “Tentar de novo” em toast e em erro inline nos quatro fluxos.

## Deploy (GitHub Pages)

O deploy é automático via GitHub Actions em cada push na branch `master`
(workflow: [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).

**No ar em:** https://lucasrangel89.github.io/personacraft/ (repositório público, Pages com
source **GitHub Actions** — configurado).

### Passo único de configuração (já realizado neste repositório)

O GitHub **não permite** que o `GITHUB_TOKEN` do Actions *crie* o site do Pages
(`Resource not accessible by integration`), então é preciso habilitar uma vez, no navegador:

1. Abra **Settings → Pages** do repositório.
2. Em *Build and deployment* → **Source**, selecione **GitHub Actions**.
3. Rode o workflow: aba **Actions** → *Deploy no GitHub Pages* → **Run workflow**
   (ou faça qualquer push em `master`).

Depois disso, todo push em `master` publica automaticamente.

> **Repositório privado:** GitHub Pages em repositório privado exige plano
> Pro/Team/Enterprise. Nesse caso, as alternativas são tornar o repositório público ou
> usar outro host estático (Netlify, Cloudflare Pages, Vercel) — o `dist/` gerado por
> `npm run build` é 100% estático e não precisa de build command especial além de
> `npm run build` com diretório de publicação `dist`.

### Alternativa rápida (sem Pages)

```bash
npm run build && npm run preview   # serve dist/ em http://localhost:4173
```

O `vite.config.js` usa `base: './'`, então o build funciona em subpasta
(`usuario.github.io/repo/`), em domínio próprio ou localmente, sem mudanças de configuração.

## Estrutura

```
src/
├─ core/          # router (hash), store + localStorage, cliente OpenRouter, schemas de validação
├─ prompts/       # engenharia de prompt (persona, entrevista, tendências, proto-persona)
├─ utils/safe-html.js  # escape e sanitização de conteúdo não confiável (IA)
├─ utils/concurrency.js # paralelismo com teto de concorrência
├─ pages/         # dashboard, persona-generator, interview, trend, library
├─ components/    # card de persona compartilhado, wizard modal, sliders OCEAN, radar SVG
├─ utils/         # markdown → HTML, export, helpers
└─ styles/        # tokens, reset, componentes e estilos por página
prototypes/       # protótipos HTML originais (referência histórica)
prints/           # capturas de tela das versões anteriores
docs/             # análise do projeto, roadmap e protocolo de pesquisa
tests/            # Vitest: sanitização, Markdown e relatórios
```

## Análise e roadmap

O diagnóstico completo do projeto (dívidas técnicas, riscos, sugestões priorizadas) está em
[`docs/ANALISE-E-ROADMAP.md`](docs/ANALISE-E-ROADMAP.md).

O parecer técnico sobre a **teoria aplicada** — personas, Big Five/OCEAN, JTBD, heurísticas de
Nielsen, jornada, foresight e validade dos usuários sintéticos, confrontados com os prompts e a UI —
está em [`docs/ANALISE-TEORICA.md`](docs/ANALISE-TEORICA.md). A análise de fundamentos, fluxo de
criação e fila de funcionalidades está em [`docs/ANALISE-PRODUTO.md`](docs/ANALISE-PRODUTO.md).
O desenho do estudo que compara personas sintéticas com entrevistas reais está em
[`docs/pesquisa/PROTOCOLO-VALIDADE.md`](docs/pesquisa/PROTOCOLO-VALIDADE.md).
