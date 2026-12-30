/**
 * Tradução pt-BR do Magnitude (fork por Borges Tecnologias).
 *
 *   bun pt-br/traduzir.ts pendentes        grava pt-br/pendentes.json com as frases ainda sem tradução
 *   bun pt-br/traduzir.ts mesclar          leva pendentes.json para catalogo.json e remove frases que sumiram do código
 *   bun pt-br/traduzir.ts verificar        falha se houver frase pendente ou tradução com marcadores errados
 *   bun pt-br/traduzir.ts aplicar <pasta>  traduz os fontes de uma CÓPIA do repositório
 *
 * No catálogo, `null` significa "manter em inglês" e {0}, {1}… são as expressões do template original.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import ts from "typescript"
import { aplicarAjustes } from "./ajustes"

type Frases = Record<string, string | null>
type Catalogo = Record<string, Frases>

const RAIZ = resolve(import.meta.dir, "..")
const CATALOGO = join(import.meta.dir, "catalogo.json")
const PENDENTES = join(import.meta.dir, "pendentes.json")
/** Onde há texto de interface. Pasta nova no upstream com texto visível entra aqui. */
const ESCOPO = ["web/src", "desktop/src", "packages/client-common/src"]
const ARQUIVOS_EXTRAS = ["packages/acn/src/server-settings.ts", "packages/acn/src/custom-model-commands.ts", "packages/daemon-management/src/application-update/application-update.ts"]
const IGNORAR = /\.test\.|\/fixtures\/|\/test\/|\.d\.ts$/

const ATRIBUTOS_TECNICOS = /^(className|class|id|key|type|role|variant|size|side|align|href|src|rel|target|value|data-.*|d|viewBox|fill|stroke.*|style|testId|htmlFor|autoComplete|severity|.*ClassName)$/
const CHAMADAS_TECNICAS = /^(cn|clsx|cva|require|Symbol|querySelector|querySelectorAll|getElementById|addEventListener|removeEventListener|getAttribute|setAttribute|includes|startsWith|endsWith|has|get|Literal|TaggedError|TaggedClass|TaggedStruct|transition|supports|Set|useState|Tag|GenericTag|annotateLogs|log|logInfo|logWarning|logError|logDebug|warn|catchTag|fn|withSpan|tag|is|make.*Atom)$/

const CLASSE_CSS = /(^|\s)[a-z!*\[&][^\s]*[-:\[\]][^\s]*/

/** Texto que uma pessoa leria: começa com maiúscula ou tem mais de uma palavra, e não é lista de classes CSS. */
const pareceTexto = (texto: string): boolean => {
  const limpo = texto.replace(/\{\d+\}/g, " ").trim()
  if (!/[A-Za-z]{2}/.test(limpo) || /^(https?:|\.{0,2}\/|@|#|--)/.test(limpo)) return false
  if (/^[A-Z][a-z]+([A-Z][a-z]*)+$/.test(limpo) || /^[A-Z0-9_]+$/.test(limpo)) return false
  if (/^[A-Z]/.test(limpo)) return true
  // "{0} drafter", "in {0}": palavra separada por espaço de uma expressão.
  if (/\{\d+\} \(?[a-z]{2,}|[a-z]{2,} \(?\{\d+\}/.test(texto) && !/[-:\[\/=;|]/.test(texto)) return true
  return /[a-z’'…,.]\s+\S/i.test(limpo) && !CLASSE_CSS.test(limpo)
}

const nomeChamada = (no: ts.CallExpression | ts.NewExpression): string =>
  ts.isPropertyAccessExpression(no.expression) ? no.expression.name.text : no.expression.getText()

/** Posições em que o literal é dado do programa, nunca texto exibido. */
const posicaoTecnica = (no: ts.Node): boolean => {
  const pai = no.parent
  if (ts.isLiteralTypeNode(pai) || ts.isImportDeclaration(pai) || ts.isExportDeclaration(pai) || ts.isCaseClause(pai)
    || ts.isExternalModuleReference(pai) || ts.isElementAccessExpression(pai) || ts.isTaggedTemplateExpression(pai) || ts.isEnumMember(pai)) return true
  if (ts.isPropertyAssignment(pai) && pai.name === no) return true
  // Lista de palavras únicas é conjunto de valores, como ["Automatic", "Off"]; os dias da semana são a exceção.
  if (ts.isArrayLiteralExpression(pai) && /^["'][A-Za-z]+["']$/.test(no.getText()) && !(ts.isAsExpression(pai.parent) && ts.isVariableDeclaration(pai.parent.parent) && pai.parent.parent.name.getText() === "weekdays")) return true
  const alvo = destino(no).parent
  if (ts.isAsExpression(alvo) || (ts.isBinaryExpression(alvo) && /^[!=]==?$/.test(alvo.operatorToken.getText()) && !comparaRotulo(alvo))) return true
  for (let atual: ts.Node = no; atual.parent; atual = atual.parent) {
    const acima = atual.parent
    if (ts.isJsxAttribute(acima)) return ATRIBUTOS_TECNICOS.test(acima.name.getText())
    if (ts.isPropertyAssignment(acima) && atual === destino(no) && /^(_tag|className|id|type|key|value|role|variant|accelerator|channel)$/.test(acima.name.getText())) return true
    if ((ts.isCallExpression(acima) || ts.isNewExpression(acima)) && atual !== acima.expression) return CHAMADAS_TECNICAS.test(nomeChamada(acima))
    if (ts.isStatement(acima) || ts.isJsxElement(acima) || ts.isArrowFunction(acima)) return false
  }
  return false
}

/** Comparação com o próprio texto exibido (`fact.label === "Memory"`), que precisa ser traduzida junto com ele. */
const comparaRotulo = (comparacao: ts.BinaryExpression): boolean =>
  /(^|\.)(label|title)$/.test(comparacao.left.getText()) || comparacao.right.getText() === '"Saved"'

/** Sobe por ternários, parênteses e `??`/`||`, que só repassam o valor do literal. */
const destino = (no: ts.Node): ts.Node => {
  const pai = no.parent
  const repassa = ts.isParenthesizedExpression(pai) || (ts.isConditionalExpression(pai) && pai.condition !== no)
    || (ts.isBinaryExpression(pai) && /^(\?\?|\|\|)$/.test(pai.operatorToken.getText()))
  return repassa ? destino(pai) : no
}

/** Valor de `label:`/`title:`/`hint:` ou comparação com ele: é texto mesmo começando por número ou todo em maiúsculas. */
const ehRotulo = (no: ts.Node): boolean => {
  const pai = destino(no).parent
  return (ts.isPropertyAssignment(pai) && /^(label|title|hint)$/.test(pai.name.getText())) || (ts.isBinaryExpression(pai) && comparaRotulo(pai))
}

/** Palavra minúscula solta só é texto quando completa uma frase: ternário em JSX/template, plural(…), verb(…) ou `noun`. */
const completaFrase = (no: ts.Node): boolean => {
  const topo = destino(no), pai = topo.parent
  if (ts.isCallExpression(pai)) return /^(plural|verb|renderFilteredEmpty)$/.test(nomeChamada(pai))
  if (ts.isVariableDeclaration(pai)) return pai.name.getText() === "noun"
  if (topo === no) return false
  return ts.isTemplateSpan(pai) || (ts.isJsxExpression(pai) && !ts.isJsxAttribute(pai.parent))
}

/** Texto JSX com os espaços das pontas, que getText() descarta e o React exibe. */
const cru = (no: ts.JsxText) => no.getSourceFile().text.slice(no.pos, no.end)

/** Chave de catálogo do nó, ou undefined quando ele não é texto de interface. */
const chaveDe = (no: ts.Node): string | undefined => {
  if (ts.isJsxText(no)) {
    const texto = no.text.trim().replace(/\s+/g, " ")
    return /[A-Za-z]{2}/.test(texto) ? texto : undefined
  }
  let texto: string
  if (ts.isStringLiteral(no) || ts.isNoSubstitutionTemplateLiteral(no)) texto = no.text
  else if (ts.isTemplateExpression(no)) texto = no.head.text + no.templateSpans.map((parte, indice) => `{${indice}}${parte.literal.text}`).join("")
  else return undefined
  if (texto === " and ") return texto
  // " (default)", " tokens": sufixo de uma frase.
  if (/^ \(?[a-z]{3,}\)?$/.test(texto)) return posicaoTecnica(no) ? undefined : texto
  // "1 minute", " · compacting" escolhidos por ternário.
  if (/^(\d+ | · )[a-z]{3,}$/.test(texto) && destino(no) !== no) return posicaoTecnica(no) ? undefined : texto
  if (ehRotulo(no) && /[A-Za-z]{3}/.test(texto)) return posicaoTecnica(no) ? undefined : texto
  if (/^[a-z]+$/.test(texto)) return completaFrase(no) && !posicaoTecnica(no) ? texto : undefined
  return pareceTexto(texto) && !posicaoTecnica(no) ? texto : undefined
}

const escaparTemplate = (texto: string) => texto.replace(/[\\`]|\$\{/g, "\\$&")

/** Devolve o fonte do nó com as traduções aplicadas, inclusive nos literais dentro de templates. */
const renderizar = (no: ts.Node, traduzir: (chave: string) => string | null | undefined): string => {
  const chave = chaveDe(no)
  const traducao = chave === undefined ? undefined : traduzir(chave)
  if (typeof traducao === "string") {
    if (ts.isJsxText(no)) {
      const original = cru(no)
      const inicio = original.match(/^\s*/)![0], fim = original.match(/\s*$/)![0]
      return inicio + traducao.replace(/[{}<>]/g, sinal => `{${JSON.stringify(sinal)}}`) + fim
    }
    if (ts.isTemplateExpression(no)) {
      const expressoes = no.templateSpans.map(parte => renderizar(parte.expression, traduzir))
      return "`" + traducao.split(/(\{\d+\})/).map(parte => {
        const indice = /^\{(\d+)\}$/.exec(parte)
        return indice ? "${" + expressoes[Number(indice[1])] + "}" : escaparTemplate(parte)
      }).join("") + "`"
    }
    const literal = JSON.stringify(traducao)
    return ts.isJsxAttribute(no.parent) ? `{${literal}}` : literal
  }
  const fonte = no.getSourceFile().text
  let saida = "", posicao = no.getStart()
  if (ts.isJsxText(no)) return cru(no)
  ts.forEachChild(no, filho => {
    const inicio = ts.isJsxText(filho) ? filho.pos : filho.getStart()
    if (inicio < posicao) return
    saida += fonte.slice(posicao, inicio) + renderizar(filho, traduzir)
    posicao = filho.end
  })
  return saida + fonte.slice(posicao, no.end)
}

const analisar = (arquivo: string, codigo: string) =>
  ts.createSourceFile(arquivo, codigo, ts.ScriptTarget.Latest, true, arquivo.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS)

export const extrairDe = (arquivo: string, codigo: string): string[] => {
  const chaves = new Set<string>()
  const visitar = (no: ts.Node) => {
    const chave = chaveDe(no)
    if (chave !== undefined) chaves.add(chave)
    ts.forEachChild(no, visitar)
  }
  visitar(analisar(arquivo, codigo))
  return [...chaves]
}

export const aplicarEm = (arquivo: string, codigo: string, frases: Frases): string => {
  const fonte = analisar(arquivo, codigo)
  return codigo.slice(0, fonte.getStart()) + renderizar(fonte, chave => frases[chave])
}

const marcadores = (texto: string) => (texto.match(/\{\d+\}/g) ?? []).sort().join()
const lerJson = (caminho: string): Catalogo => existsSync(caminho) ? JSON.parse(readFileSync(caminho, "utf8")) : {}
const gravarJson = (caminho: string, dados: Catalogo) => writeFileSync(caminho, JSON.stringify(dados, null, 2) + "\n")

const extrairTudo = (raiz: string): Record<string, string[]> => {
  const arquivos = [...ESCOPO.flatMap(pasta => [...new Bun.Glob(`${pasta}/**/*.{ts,tsx}`).scanSync(raiz)]), ...ARQUIVOS_EXTRAS.filter(arquivo => existsSync(join(raiz, arquivo)))]
  return Object.fromEntries(arquivos.filter(arquivo => !IGNORAR.test(arquivo)).sort()
    .map(arquivo => [arquivo, extrairDe(arquivo, readFileSync(join(raiz, arquivo), "utf8"))] as const).filter(([, chaves]) => chaves.length > 0))
}

const calcularPendentes = (catalogo: Catalogo): Catalogo => {
  const memoria = new Map(Object.values(catalogo).flatMap(frases => Object.entries(frases)).filter(([, traducao]) => traducao))
  const pendentes: Catalogo = {}
  for (const [arquivo, chaves] of Object.entries(extrairTudo(RAIZ))) for (const chave of chaves) {
    // Frase já traduzida em outro arquivo chega como sugestão, para revisão.
    if (catalogo[arquivo]?.[chave] === undefined) (pendentes[arquivo] ??= {})[chave] = memoria.get(chave) ?? ""
  }
  return pendentes
}

const erros = (catalogo: Catalogo) => Object.entries(catalogo).flatMap(([arquivo, frases]) => Object.entries(frases)
  .filter(([chave, traducao]) => traducao !== null && (traducao === "" || marcadores(chave) !== marcadores(traducao)))
  .map(([chave]) => `${arquivo}: ${JSON.stringify(chave)}`))
const contar = (catalogo: Catalogo) => Object.values(catalogo).reduce((total, frases) => total + Object.keys(frases).length, 0)

const encerrar = (mensagem: string): never => { console.error(mensagem); process.exit(1) }

if (import.meta.main) {
  const [comando, pasta] = process.argv.slice(2)
  const catalogo = lerJson(CATALOGO)
  if (comando === "pendentes") {
    const pendentes = calcularPendentes(catalogo)
    if (contar(pendentes) === 0) rmSync(PENDENTES, { force: true })
    else gravarJson(PENDENTES, pendentes)
    console.log(`${contar(pendentes)} frases pendentes${contar(pendentes) ? " em pt-br/pendentes.json" : ""}`)
  } else if (comando === "mesclar") {
    const novas = lerJson(PENDENTES)
    const invalidas = erros(novas)
    if (invalidas.length) encerrar(`Sem tradução ou com marcadores {n} diferentes:\n${invalidas.join("\n")}`)
    const resultado: Catalogo = {}
    for (const [arquivo, chaves] of Object.entries(extrairTudo(RAIZ))) for (const chave of chaves) {
      const traducao = novas[arquivo]?.[chave] ?? catalogo[arquivo]?.[chave]
      if (traducao !== undefined || novas[arquivo]?.[chave] === null) (resultado[arquivo] ??= {})[chave] = novas[arquivo]?.[chave] === null ? null : traducao!
    }
    gravarJson(CATALOGO, resultado)
    rmSync(PENDENTES, { force: true })
    console.log(`Catálogo com ${contar(resultado)} frases`)
  } else if (comando === "verificar") {
    const pendentes = contar(calcularPendentes(catalogo)), invalidas = erros(catalogo)
    if (pendentes || invalidas.length) encerrar(`${pendentes} frases pendentes; ${invalidas.length} inválidas\n${invalidas.join("\n")}`)
    console.log(`Tradução completa: ${contar(catalogo)} frases`)
  } else if (comando === "aplicar" && pasta) {
    if (resolve(pasta) === RAIZ) encerrar("Aplique em uma cópia, nunca no repositório.")
    console.log(`${aplicarAjustes(pasta)} ajustes do fork aplicados`)
    for (const [arquivo, frases] of Object.entries(catalogo)) {
      const caminho = join(pasta, arquivo)
      writeFileSync(caminho, aplicarEm(arquivo, readFileSync(caminho, "utf8"), frases))
    }
    console.log(`${Object.keys(catalogo).length} arquivos traduzidos`)
  } else encerrar("Uso: bun pt-br/traduzir.ts pendentes | mesclar | verificar | aplicar <pasta>")
}
