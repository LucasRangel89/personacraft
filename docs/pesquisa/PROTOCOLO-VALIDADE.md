# Protocolo — validação sintético × real

> **Versão:** 1.0 · **Data:** 29/11/2026 · **Status:** protocolo para execução (T12)
>
> Este documento é pré-registro. Alterações depois do início da coleta devem ser registradas com
> data e motivo; resultados só podem ser publicados com o protocolo efetivamente usado.

## 1. Pergunta de pesquisa

Em um mesmo recorte e com o mesmo roteiro, **quais temas, tensões e prioridades aparecem nas
entrevistas reais que o painel sintético reproduz, inventa ou deixa de fora** — e com que
consequência para o uso da ferramenta como geradora de hipóteses?

Não é pergunta sobre “precisão de persona” nem sobre previsão individual.

## 2. Hipóteses e critério de decisão

- **H1 — cobertura:** a maioria dos temas codificados nas entrevistas reais também aparece no
  material sintético do mesmo recorte.
- **H2 — excesso:** o material sintético produz afirmações generalizantes ou causais sem apoio nas
  falas reais; a triagem de “afirmações não sustentadas” deve capturar parte delas.
- **H3 — ausência:** há temas relevantes que só aparecem nos reais (ex.: restrição operacional,
  medo de exposição, custo indireto).

**Decisão pré-registrada (sem “score de precisão”):**

| Resultado observado | Leitura permitida | Leitura proibida |
|---|---|---|
| H1 apoiada e H2 limitada | uso como **gerador de hipóteses** no recorte estudado | “personas representam usuários” |
| H1 parcial e H3 forte | uso para **explorar linguagem e hipóteses**, com revisão humana obrigatória | generalizar para o segmento |
| H1 não apoiada ou H2 forte | uso apenas **exploratório**, com aviso explícito no produto | apresentar como evidência |

Não haverá cálculo de significância ou margem de erro com amostra qualitativa pequena. Contagens
são descritivas; o relatório deve dizer isso.

## 3. Desenho

- **Unidade:** um recorte declarado (ex.: professoras da rede pública, Nordeste urbano, 30–45 anos,
  acesso por celular).
- **Condições:** (a) entrevistas reais do recorte; (b) entrevistas sintéticas com personas geradas
  no app para o **mesmo recorte**, usando o campo “Recorte do estudo” e o mesmo roteiro.
- **Pareamento:** não é 1:1. O material sintético pode ter 5–8 personas; o real, 8–12 pessoas.
- **Roteiro idêntico:** o roteiro do app (pergunta → recorte → roteiro) é congelado antes da coleta
  e usado literalmente nos dois braços. Sondagens permitidas: “pode dar um exemplo?”,
  “o que mais?”. Sondagens novas devem ser registradas e, se mudarem o roteiro, aplicadas aos dois
  braços ou tratadas como desvio.
- **Cegamento:** quem codifica recebe transcrições sem identificação de origem (sintética × real).
  A revelação ocorre só depois do codebook fechado.

## 4. Amostra real

- **n mínimo:** 8 entrevistas reais por recorte; alvo 10–12.
- **Seleção:** conveniência com critérios explícitos do recorte; registrar como as pessoas foram
  convidadas e quem recusou.
- **Saturação:** registrar temas novos por entrevista; não declarar saturação apenas por contagem.
- **Consentimento:** TCLE com objetivo, gravação, uso interno, direito de retirada.
- **LGPD:** dados reais ficam fora do app e do `localStorage`; nomes e identificadores são
  removidos antes da codificação. Não inserir transcrição real no app sem base legal e contrato
  com o provedor do modelo.

## 5. Coleta sintética

- Modelo, provedor e data de cada geração.
- `promptVersion` e `version` da persona (o app registra; ver T17).
- Recorte (`study_frame`) e pergunta/roteiro (T18) iguais aos do braço real.
- Guardar o pacote exportado (T19): plano, relatório, afirmações e codificação.
- Não “consertar” manualmente a persona depois da geração; se editar, registrar a versão usada.

## 6. Codificação

1. **Codebook a priori:** 5–8 temas derivados da pergunta e do roteiro (ex.: rotina, custo,
   confiança, suporte, acessibilidade).
2. **Temas emergentes:** qualquer tema novo ganha definição, exemplo e critério de inclusão.
3. **Dois codificadores independentes**; cada fala pode ter mais de um tema.
4. **Concordância:** relatar concordância simples por tema e discordâncias resolvidas por consenso.
   Não usar kappa como selo de qualidade com n pequeno; se calcular, reportar o intervalo e a
   limitação.
5. **Unidade:** fala/trecho, não impressão geral do relatório.

## 7. Métricas de divergência (descritivas)

Para cada tema do codebook, montar a matriz **tema × condição**:

- **presente nos dois** (com ou sem posições opostas);
- **só no sintético** (possível estereótipo ou hipótese a validar);
- **só no real** (lacuna do painel);
- **posições opostas** entre condições (divergência declarada, como no app).

Derivadas:

- **Sobreposição de temas:** quantos temas do braço real aparecem no sintético / total de temas
  reais. Reportar contagem e lista, não percentual de “acurácia”.
- **Alegações sem apoio:** afirmações do relatório sintético que a transcrição sintética não
  sustenta; quantas sobrevivem à checagem contra as falas reais.
- **Ausências relevantes:** temas só reais, com pelo menos uma fala ilustrativa.
- **Tensões preservadas:** decisões/contradições que aparecem nos dois braços, com exemplo.

Nenhuma métrica será chamada de “acurácia”, “probabilidade” ou “validade psicométrica”.

## 8. Análise e relatório

- Publicar no formato de [`TEMPLATE-RELATORIO-COMPARATIVO.md`](TEMPLATE-RELATORIO-COMPARATIVO.md).
- Toda afirmação sobre o sintético deve citar fala e origem.
- Seções obrigatórias: desvios do protocolo, limitações, decisão de uso.
- Publicar mesmo com resultado desfavorável; o valor do estudo está em delimitar o uso.

## 9. Limitações a declarar sempre

- Persona sintética não é pessoa; o modelo não tem experiência vivida.
- Amostra real pequena e de conveniência: não representa a população.
- Um recorte, um roteiro, uma versão de modelo e prompt; resultados não se transferem
  automaticamente para outro contexto.
- Expectativa do pesquisador e do codificador pode influenciar temas e cortes.
- Codificação e triagem são julgamento humano; concordância não elimina subjetividade.
- O app não coleta evidência externa: sinais externos em tendências são declarações do pesquisador.

## 10. Pré-requisitos e cronograma

| Etapa | Entregável | Responsável |
|---|---|---|
| 0 | protocolo congelado + TCLE + codebook inicial | pesquisa |
| 1 | 8–12 entrevistas reais + 5–8 sintéticas | pesquisa |
| 2 | codificação cega dupla + consenso | dois codificadores |
| 3 | relatório comparativo + decisão de uso | pesquisa + produto |
| 4 | atualização dos avisos do produto, se necessário | engenharia |

## 11. O que este protocolo não autoriza

- Dizer que o app “substitui” entrevistas reais.
- Estimar prevalência, intenção de compra ou tamanho de mercado a partir do painel.
- Usar o resultado de um recorte para validar outro segmento.
- Publicar apenas os casos em que o sintético acertou.
