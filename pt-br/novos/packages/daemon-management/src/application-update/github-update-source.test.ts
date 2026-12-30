import { FetchHttpClient } from "@effect/platform"
import { NodeContext } from "@effect/platform-node"
import { Effect, Either, Option } from "effect"
import { createHash, generateKeyPairSync, type KeyObject } from "node:crypto"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { signUpdateRelease } from "../../../release/src/hosted-update/release"
import { githubUpdateSource, REPOSITORIO } from "./github-update-source"

const chave = generateKeyPairSync("ed25519")
const deb = Buffer.from("conteúdo do pacote")
const sha256 = createHash("sha256").update(deb).digest("hex")
const nome = "magnitude-desktop_0.3.60-131_amd64.deb"
const base = `https://github.com/${REPOSITORIO}/releases/download/v0.3.60`
const pastas: string[] = []
afterAll(() => Promise.all(pastas.map(pasta => rm(pasta, { recursive: true, force: true }))))

const testar = async (opcoes: { instalada?: string; status?: number; tag?: string; digest?: string; semDeb?: boolean; chave?: KeyObject; baixar?: boolean } = {}) => {
  const dataDirectory = await mkdtemp(join(tmpdir(), "github-update-"))
  pastas.push(dataDirectory)
  const assinado = await Effect.runPromise(signUpdateRelease({ version: "0.3.60", bytes: deb.length, sha256 },
    { os: "linux", arch: "x64", package: "deb" }, opcoes.chave ?? chave.privateKey))
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.startsWith("https://api.github.com/")) {
      expect(url).toBe(`https://api.github.com/repos/${REPOSITORIO}/releases/latest`)
      return new Response(JSON.stringify({ tag_name: opcoes.tag ?? "v0.3.60", assets: opcoes.semDeb ? [] : [
        { name: nome, size: deb.length, digest: opcoes.digest ?? `sha256:${sha256}`, browser_download_url: `${base}/${nome}` },
        { name: `${nome}.assinatura.json`, size: 300, digest: null, browser_download_url: `${base}/${nome}.assinatura.json` },
      ] }), { status: opcoes.status ?? 200 })
    }
    if (url.endsWith(".json")) return new Response(JSON.stringify(assinado))
    const faixa = /bytes=(\d+)-(\d+)/.exec(new Headers(init?.headers).get("range") ?? "")
    if (!faixa) return new Response(deb)
    const inicio = Number(faixa[1]), fim = Math.min(Number(faixa[2]), deb.length - 1)
    return new Response(deb.subarray(inicio, fim + 1), { status: 206, headers: { "content-range": `bytes ${inicio}-${fim}/${deb.length}` } })
  }) as typeof globalThis.fetch
  return Effect.runPromise(Effect.scoped(Effect.gen(function* () {
    const fonte = yield* githubUpdateSource({
      origin: "https://magnitude.dev", userAgent: "teste", dataDirectory, sign: () => Effect.succeed(""),
      trustedPublishers: new Map([["teste", chave.publicKey]]),
      metadata: { version: opcoes.instalada ?? "0.3.59", os: "linux", arch: "x64", package: "deb" } as never,
    }, () => Effect.void)
    const resultado = yield* fonte.check("manual").pipe(Effect.either)
    const conteudo = opcoes.baixar && Either.isRight(resultado) && Option.isSome(resultado.right)
      ? yield* fonte.download(resultado.right.value, () => Effect.void).pipe(Effect.flatMap(arquivo => Effect.promise(() => readFile(arquivo)))) : undefined
    return { publicada: yield* fonte.published!, conteudo,
      versao: Either.isRight(resultado) ? Option.getOrUndefined(Option.map(resultado.right, valor => valor.version)) : undefined,
      erro: Either.isLeft(resultado) ? resultado.left.message : undefined }
  })).pipe(Effect.provideService(FetchHttpClient.Fetch, fetch), Effect.provide(NodeContext.layer)))
}

describe("atualização pelo GitHub", () => {
  it("oferece e baixa a versão nova assinada", async () => {
    const { conteudo, ...resto } = await testar({ baixar: true })
    expect(resto).toEqual({ publicada: "0.3.60", versao: "0.3.60", erro: undefined })
    expect(conteudo?.equals(deb)).toBe(true)
  })
  it("não oferece nada quando a versão é igual, é antiga ou não tem instalador", async () => {
    for (const opcoes of [{ instalada: "0.3.60" }, { instalada: "0.3.61" }, { semDeb: true }]) {
      expect(await testar(opcoes)).toEqual({ publicada: "0.3.60", versao: undefined, erro: undefined, conteudo: undefined })
    }
  })
  it("recusa assinatura de outra chave e SHA-256 diferente do assinado", async () => {
    expect((await testar({ chave: generateKeyPairSync("ed25519").privateKey })).erro).toContain("assinatura")
    expect((await testar({ digest: `sha256:${"0".repeat(64)}` })).erro).toContain("não é o que foi assinado")
  })
  it("explica Release ausente, limite de consultas e tag fora do padrão", async () => {
    expect((await testar({ status: 404 })).erro).toContain("Ainda não há")
    expect((await testar({ status: 403 })).erro).toContain("limitou")
    expect((await testar({ tag: "versao-nova" })).erro).toContain("vX.Y.Z")
  })
})
