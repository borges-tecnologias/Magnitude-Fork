import { FetchHttpClient, FileSystem, HttpClient, HttpClientRequest, Path } from "@effect/platform"
import { isNewerVersion } from "@magnitudedev/release"
import { downloadUpdateArtifact, releaseTargetOf, updateInstallerFilename, verifyUpdateRelease } from "@magnitudedev/release/hosted-update"
import { Effect, Layer, Option, Ref, Schema } from "effect"
import { join } from "node:path"
import { ApplicationUpdateFailed, ApplicationUpdateSource } from "./application-update"
import type { HostedUpdateSourceOptions } from "./hosted-update-source"

export const REPOSITORIO = "borges-tecnologias/Magnitude-Fork"
const ULTIMA_RELEASE = `https://api.github.com/repos/${REPOSITORIO}/releases/latest`

const Release = Schema.Struct({
  tag_name: Schema.String,
  assets: Schema.Array(Schema.Struct({
    name: Schema.String,
    size: Schema.Number,
    digest: Schema.optional(Schema.NullOr(Schema.String)),
    browser_download_url: Schema.String,
  })),
})
const falha = (message: string) => new ApplicationUpdateFailed({ message })

/**
 * Lê a última Release do fork. O SHA-256 calculado pelo GitHub precisa bater com o assinado pela Borges Tecnologias:
 * o instalador do sistema roda como root sem pedir senha e só confia na assinatura.
 */
export const githubUpdateSource = (options: HostedUpdateSourceOptions, stage: ApplicationUpdateSource["stage"]) => Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const fetch = yield* Effect.serviceOption(FetchHttpClient.Fetch)
  const http = Option.match(fetch, {
    onNone: () => FetchHttpClient.layer,
    onSome: valor => FetchHttpClient.layer.pipe(Layer.provide(Layer.succeed(FetchHttpClient.Fetch, valor))),
  })
  const publicada = yield* Ref.make<string | undefined>(undefined)
  const enderecos = new Map<string, string>()

  const ler = (url: string) => HttpClient.HttpClient.pipe(
    Effect.flatMap(client => client.execute(HttpClientRequest.get(url, { headers: { accept: "application/vnd.github+json, application/json", "user-agent": "Magnitude-Fork" } }))),
    Effect.mapError(() => falha("Não foi possível falar com o GitHub. Verifique sua conexão com a internet e tente de novo.")),
  )
  const invalida = () => falha("O GitHub respondeu de um jeito inesperado. Tente de novo mais tarde.")

  const verificar = Effect.gen(function* () {
    yield* Ref.set(publicada, undefined)
    const resposta = yield* ler(ULTIMA_RELEASE)
    if (resposta.status === 404) return yield* falha("Ainda não há nenhuma versão publicada no GitHub.")
    if (resposta.status === 403 || resposta.status === 429) return yield* falha("O GitHub limitou as consultas desta rede. Tente de novo em uma hora.")
    if (resposta.status !== 200) return yield* invalida()
    const release = yield* resposta.json.pipe(Effect.flatMap(Schema.decodeUnknown(Release)), Effect.mapError(invalida))
    const versao = /^v(\d+\.\d+\.\d+)$/.exec(release.tag_name)?.[1]
    if (versao === undefined) return yield* falha(`A última Release no GitHub tem a tag “${release.tag_name}”, que não segue o formato vX.Y.Z.`)
    yield* Ref.set(publicada, versao)
    if (!isNewerVersion(versao, options.metadata.version)) return Option.none()

    const alvo = yield* releaseTargetOf(options.metadata).pipe(Effect.mapError(() => falha("Este sistema não tem atualização pelo aplicativo.")))
    const arquitetura = alvo.arch === "x64" ? "amd64" : "arm64"
    const instalador = alvo.package !== "deb" ? undefined
      : release.assets.find(({ name }) => name.startsWith(`magnitude-desktop_${versao}-`) && name.endsWith(`_${arquitetura}.deb`))
    const assinatura = instalador && release.assets.find(({ name }) => name === `${instalador.name}.assinatura.json`)
    // Sem instalador para este sistema, a tela mostra as duas versões e nenhum botão Atualizar.
    if (!instalador || !assinatura || assinatura.size > 4096) return Option.none()

    const assinado = yield* ler(assinatura.browser_download_url)
    if (assinado.status !== 200) return yield* invalida()
    const candidata = yield* assinado.json.pipe(
      Effect.flatMap(dados => verifyUpdateRelease(dados, alvo, options.trustedPublishers)),
      Effect.mapError(() => falha(`A assinatura da versão ${versao} não é válida, então ela não será instalada.`)))
    if (candidata.version !== versao || candidata.bytes !== instalador.size || instalador.digest !== `sha256:${candidata.sha256}`) {
      return yield* falha(`O instalador da versão ${versao} no GitHub não é o que foi assinado, então ele não será instalado.`)
    }
    enderecos.set(versao, instalador.browser_download_url)
    return Option.some(candidata)
  })

  return ApplicationUpdateSource.of({
    published: Ref.get(publicada),
    check: () => verificar.pipe(
      Effect.timeoutFail({ duration: "15 seconds", onTimeout: () => falha("O GitHub demorou demais para responder. Tente de novo.") }),
      Effect.tapError(erro => Effect.logWarning("Application update check failed.", erro)),
      Effect.provide(http)),
    download: (candidata, progresso) => Effect.gen(function* () {
      const url = enderecos.get(candidata.version)
      if (url === undefined) return yield* falha("Verifique as atualizações de novo antes de baixar.")
      const pasta = join(options.dataDirectory, "update-downloads")
      yield* fs.makeDirectory(pasta, { recursive: true, mode: 0o700 })
      const destino = yield* fs.makeTempDirectoryScoped({ directory: pasta, prefix: "desktop-update-" })
      const baixado = yield* downloadUpdateArtifact({
        url, release: candidata,
        destination: join(destino, updateInstallerFilename(yield* releaseTargetOf(options.metadata))),
        onProgress: Option.some(valor => progresso(valor.acceptedBytes, candidata.bytes)),
      })
      return baixado.destination
    }).pipe(
      Effect.tapError(erro => Effect.logWarning(`Update download failed for Magnitude ${candidata.version}.`, erro)),
      Effect.mapError(erro => erro instanceof ApplicationUpdateFailed ? erro
        : falha(`Não foi possível baixar a versão ${candidata.version}. Verifique sua conexão e o espaço livre em disco.`)),
      Effect.provideService(FileSystem.FileSystem, fs),
      Effect.provideService(Path.Path, path),
      Effect.provide(http)),
    stage,
  })
})
