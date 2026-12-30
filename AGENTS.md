# Fork pt-BR (Borges Tecnologias)

Este repositório é um fork em português do Brasil do [Magnitude](https://github.com/magnitudedev/magnitude), criado por
magnitudedev. Esta seção vale para o fork; o restante do arquivo, a partir de `# Magnitude`, é do projeto original.
`CLAUDE.md` é um link para este arquivo, então Claude Code e OpenCode leem as mesmas instruções. Responda em português.

## Regras

- **Não edite os arquivos do upstream** para traduzir ou personalizar. Tudo que é do fork fica em `pt-br/`, mais
  `README.md`, `CHANGELOG.md`, `ARQUITETURA.md`, `ESPECIFICACAO.md` e esta seção. É isso que mantém as
  atualizações sem conflito.
- Texto traduzido vai em `pt-br/catalogo.json`. Qualquer outra mudança de comportamento vai em `pt-br/ajustes.ts`;
  arquivo novo do fork vai em `pt-br/novos/`, na mesma estrutura de pastas do upstream e já em português.
- Mantenha os créditos do autor original e o arquivo `LICENSE`.
- Trabalhe na branch `main`. Não faça push nem publique Release sem o usuário pedir.
- A chave privada `~/.config/magnitude-pt-br/chave-atualizacao.pem` nunca entra no repositório nem é exibida.

## "Verifique se há versão nova"

1. `pt-br/atualizar.sh --verificar` só informa se existe versão nova.
2. `pt-br/atualizar.sh` aplica a diferença entre a versão atual e a última estável do original e grava em `pt-br/pendentes.json` **apenas as frases novas ou
   alteradas**. Exige a árvore de trabalho sem mudanças pendentes.
3. Preencha `pt-br/pendentes.json`. Veja no código como cada frase é usada:
   - texto visível: a tradução, com os mesmos marcadores `{0}`, `{1}` (a ordem pode mudar) e os mesmos espaços nas pontas;
   - valor interno, marca ou comando: `null`. Palavras soltas como `Ready` costumam ser valor interno;
   - valor já preenchido é sugestão vinda de outro arquivo: confira.
4. `bun pt-br/traduzir.ts mesclar`
5. `pt-br/compilar.sh` verifica, compila e gera `pt-br/dist/*.deb`.
6. Acrescente a seção `## X.Y.Z — data` no `CHANGELOG.md` e faça commit.

Nunca retraduza o que já está no catálogo.

## Publicar uma versão

Só quando o usuário pedir. Depois do commit e do `git push`, `pt-br/publicar.sh` compila, assina e cria a Release `vX.Y.Z` em
`borges-tecnologias/Magnitude-Fork` com o `.deb`, a assinatura e o código-fonte. Sem a Release ninguém é avisado da versão.
O número é o do Magnitude original: uma correção só do fork espera a próxima versão dele.

## Quando o build falha

- `error TS…` nos logs de typecheck: uma frase traduzida também é valor interno. Troque a tradução por `null` no catálogo.
- `Ajuste desatualizado: …`: o upstream mudou um trecho usado em `pt-br/ajustes.ts`. Leia o código novo e refaça o ajuste.
- `N frases pendentes`: rode `bun pt-br/traduzir.ts pendentes` e siga do passo 3.
- Procure também comparações com texto exibido (`label.includes("memory")`): elas quebram em silêncio e pedem um ajuste.

## Glossário

drafter, quant, finetune, kernel, expert, token, skill, prompt e chat ficam em inglês. harness = agente; weights = pesos;
context window = janela de contexto; streamed = transmitido; fits = cabe; Retry = Tentar de novo.

Leia também `ARQUITETURA.md` (como funciona) e `ESPECIFICACAO.md` (o que o fork garante).

---

# Magnitude

Magnitude runs AI models locally. Most work is the inference engine in `inference/`: the Rust engine,
the Seismic kernel language and compiler, native kernels for Metal, CUDA, Vulkan and CPU, and `mrig`
for checks and measurements on hardware. See `inference/AGENTS.md` for engine work.

## Engineering principles

These must hold for every design and every change.

1. **Widest first.** Solve a problem at the widest scope it actually has.
   - The root cause, never the symptom.
   - The class of issues, not the one instance observed.
   - Structure before detail: detail built on structure that changes is
     wasted work.
2. **Minimal entropy.** The system holds no more parts, and no more ways of
   doing the same thing, than it needs.
   - Responsibilities that should have a single owner have a single owner,
     never competing or separately maintained implementations.
   - What can be a clean abstraction is built as one, with deliberate
     ownership, dependencies and surface area, and integrated so that it
     fully eliminates competing authorities.
   - Logic and data must earn their existence.
3. **Correct by construction.** States that should not be valid have no
   representation, in data, logical paths or errors.
   - Invariants live in the fundamental structure — types, ownership,
     logic and control flow. Layers of validation, guards or ceremony must
     not exist where the structure itself can forbid the state.
   - Paths believed impossible are eliminated by construction as far as
     possible. Where their existence is outside our control, they are
     treated as invariant violations (panic), never swept away or hidden.
4. **Strict upgrade.** Every change is equal or better on every axis it
   touches: correctness, performance, cleanliness.
   - Trade-offs are presumed avoidable until proven otherwise; most are an
     engineering problem not yet solved, not a choice with a downside.
   - The only exception is an exchange the change's stated requirements
     explicitly call for, which is rare.

## Running checks and measurements

Hardware checks and measurements run only through `mrig` (`uv run --project inference/evaluation mrig …`;
`mrig --help` lists the instruments). Run each in the background with `--purpose` and `--estimate`,
and keep working while it runs.

- **Only run to decide.** Run a check only when you need information to decide the next step (or to
  verify a completed change) and reading, arithmetic, or existing results (`mrig runs`) cannot answer
  it. Make sure the run actually exercises the changed path and can resolve the effect above noise.
- **Use the cheapest check that answers the question.** Move up the cost ladder only as far as the
  question requires:
  `read/reason → compile → unit test → kernel bench → model step → whole model`.
  Scope to what changed — one representative case per affected path, model, and backend. Never run
  broad suites or sweeps.
- **Validate in batches, correctness before timing.** Don't re-run after every small edit, and don't
  measure performance until correctness is established. Check `mrig runs` first to avoid duplicate
  runs or busy hosts.
- **React to failures and overruns.** Read a failure fully before running anything again. If a run
  exceeds its estimate, re-evaluate whether it is the right check rather than blindly waiting it out.
