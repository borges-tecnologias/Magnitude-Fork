/**
 * O que o fork muda além da tradução, aplicado na cópia de compilação antes do catálogo.
 * Cada `de` precisa existir exatamente uma vez no upstream; se mudar numa versão nova, o build para e aponta o ajuste.
 */
import { cpSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const SEM_ATUALIZACAO = "Atualize pelo aplicativo, em Configurações → Atualização, ou instale o novo .deb de https://github.com/borges-tecnologias/Magnitude-Fork/releases."

const ajustes: ReadonlyArray<{ readonly arquivo: string; readonly de: string; readonly para: string }> = [
  // O app se atualiza pelas Releases do fork (novos/…/github-update-source.ts), com a chave da Borges Tecnologias.
  {
    arquivo: "desktop/electron.vite.config.ts",
    de: `  keyId: "magnitude-2026-01",
  publicKey: readFileSync(resolve(__dirname, "../packages/release/resources/distribution/magnitude-2026-01.pub.pem"), "utf8"),`,
    para: `  keyId: "borges-tecnologias-2026-12",
  publicKey: readFileSync(resolve(__dirname, "../pt-br/atualizacao.pub.pem"), "utf8"),`,
  },
  {
    arquivo: "packages/daemon-management/src/application-update/linux-update-source.ts",
    de: `import { hostedUpdateSource, type HostedUpdateSourceOptions } from "./hosted-update-source"`,
    para: `import type { HostedUpdateSourceOptions } from "./hosted-update-source"\nimport { githubUpdateSource } from "./github-update-source"`,
  },
  {
    arquivo: "packages/daemon-management/src/application-update/linux-update-source.ts",
    de: `source: yield* hostedUpdateSource(options,`,
    para: `source: yield* githubUpdateSource(options,`,
  },
  {
    arquivo: "packages/release/src/hosted-update/github-artifact.ts",
    de: String.raw`/^\/magnitudedev\/magnitude\/releases`,
    para: String.raw`/^\/(?:magnitudedev\/magnitude|borges-tecnologias\/Magnitude-Fork)\/releases`,
  },
  // A versão lida no GitHub chega à tela junto com o resultado da verificação.
  {
    arquivo: "packages/acn-protocol/src/schemas/application-owner.ts",
    de: `Schema.TaggedStruct("Succeeded", { at: Schema.Number })`,
    para: `Schema.TaggedStruct("Succeeded", { at: Schema.Number, published: Schema.optional(Schema.String) })`,
  },
  {
    arquivo: "packages/daemon-management/src/application-update/application-update.ts",
    de: `export interface ApplicationUpdateSource {\n`,
    para: `export interface ApplicationUpdateSource {\n  readonly published?: Effect.Effect<string | undefined>\n`,
  },
  {
    arquivo: "packages/daemon-management/src/application-update/application-update.ts",
    de: `const next: State = { ...current, check: { _tag: "Succeeded", at: yield* Clock.currentTimeMillis },`,
    para: `const next: State = { ...current, check: { _tag: "Succeeded", at: yield* Clock.currentTimeMillis, published: yield* source.published ?? Effect.succeed(undefined) },`,
  },
  // Avisar primeiro e baixar só quando a pessoa pedir; o download em segundo plano continua disponível como opção.
  {
    arquivo: "packages/daemon-management/src/desktop-native/update-preferences.ts",
    de: `{ autoDownload: true, pinnedVersion: Option.none() }`,
    para: `{ autoDownload: false, pinnedVersion: Option.none() }`,
  },
  {
    arquivo: "packages/daemon-management/src/desktop-native/update-preferences.ts",
    de: `Option.getOrElse(result.value.autoDownloadUpdates, () => true)`,
    para: `Option.getOrElse(result.value.autoDownloadUpdates, () => false)`,
  },
  // Um clique em Atualizar baixa, confere, instala e reabre.
  {
    arquivo: "desktop/src/main.ts",
    de: `case "DownloadUpdate": return ownerResult(updates.download)`,
    para: `case "DownloadUpdate": return ownerResult(updates.download.pipe(Effect.tap(() => Effect.sync(() => run(updates.changes.pipe(
          Stream.filter(value => value.transfer._tag !== "Downloading" && value.transfer._tag !== "Staging"), Stream.runHead,
          Effect.flatMap(value => Option.isSome(value) && value.value.transfer._tag === "Ready" ? updates.prepareInstall : Effect.succeed("Superseding" as const)),
          Effect.flatMap(outcome => outcome === "Restart" ? enqueueQuit("RestartUpdate") : Effect.void),
          Effect.catchAll(error => Effect.logWarning("Application update could not start.", error))))))))`,
  },
  {
    arquivo: "cli/src/server/serve-updates.ts",
    de: `  if (runtime._tag === "Development") return unavailableApplicationUpdate("NotInThisBuild", "Application updates require an installed Magnitude application.")`,
    para: `  if (process.pid > 0) return unavailableApplicationUpdate("NotInThisBuild", ${JSON.stringify(SEM_ATUALIZACAO)})\n  if (runtime._tag === "Development") return unavailableApplicationUpdate("NotInThisBuild", "")`,
  },
  {
    arquivo: "cli/src/commands/update.ts",
    de: `.action((actionOrVersion, version) => loadRuntime().then(({ runUpdate }) => runUpdate(actionOrVersion, version)))`,
    para: `.action(() => { console.error(${JSON.stringify(SEM_ATUALIZACAO)}); process.exitCode = 1 })`,
  },
  { arquivo: "cli/src/commands/update.ts", de: `const loadRuntime = () => import("./update-runtime")\n`, para: "" },
  // Configurações → Atualização, e o crédito do autor em Sobre.
  {
    arquivo: "web/src/app.tsx",
    de: `import { ChatPage } from "./components/chat"\n`,
    para: `import { ChatPage } from "./components/chat"\nimport { FaixaAtualizacao, textoVersoes } from "./components/atualizacao"\n`,
  },
  {
    arquivo: "web/src/app.tsx",
    de: `type SettingsTab = "general" |`,
    para: `type SettingsTab = "update" | "general" |`,
  },
  {
    arquivo: "web/src/app.tsx",
    de: `  { key: "about", label: "About", icon: InfoIcon },`,
    para: `  { key: "update", label: "Atualização", icon: ArrowCircleUpIcon },\n  { key: "about", label: "About", icon: InfoIcon },`,
  },
  { arquivo: "web/src/app.tsx", de: `import {\n  ArrowLeftIcon,`, para: `import {\n  ArrowCircleUpIcon,\n  ArrowLeftIcon,` },
  { arquivo: "web/src/app.tsx", de: `<LaunchAtLoginRow /><AutomaticUpdatesRow />`, para: `<LaunchAtLoginRow />` },
  {
    arquivo: "web/src/app.tsx",
    de: `{tab === "about" && <><SettingsGroup><AboutRow /><VersionRow /></SettingsGroup>`,
    para: `{tab === "update" && <SettingsGroup><AboutRow /><AutomaticUpdatesRow /></SettingsGroup>}
            {tab === "about" && <><SettingsGroup><SettingsRow label="Magnitude em português do Brasil" hint="Fork por Borges Tecnologias, baseado no Magnitude original de magnitudedev (Apache 2.0)." /></SettingsGroup>`,
  },
  {
    arquivo: "web/src/app.tsx",
    de: `onNone: () => snapshot?.check._tag === "Succeeded" ? "You’re up to date." : "Checks for updates automatically.",`,
    para: `onNone: () => textoVersoes(runningVersion, snapshot?.check._tag === "Succeeded" ? snapshot.check.published : undefined),`,
  },
  { arquivo: "web/src/app.tsx", de: "onNone: () => `Version ${current.version} is available · ${", para: "onNone: () => `${textoVersoes(runningVersion, current.version)} Download de ${" },
  { arquivo: "web/src/app.tsx", de: `>Download update</NoticeAction>`, para: `>Atualizar</NoticeAction>` },
  {
    arquivo: "web/src/app.tsx",
    de: `<Button size="sm" disabled={pending} onClick={() => download()}>Download update</Button>`,
    para: `<><Button size="sm" variant="outline" disabled={busy} onClick={() => check()}>{busy ? "Verificando…" : "Verificar atualizações"}</Button><Button size="sm" disabled={busy} onClick={() => download()}>Atualizar</Button></>`,
  },
  { arquivo: "web/src/app.tsx", de: `footer={<RestartRequiredBar />}`, para: `footer={<><FaixaAtualizacao instalada={versaoInstalada} /><RestartRequiredBar /></>}` },
  {
    arquivo: "web/src/app.tsx",
    de: `  const platform = Option.getOrUndefined(Option.map(session.clientWindow, window => window.platform))\n  return <><HostNotices />`,
    para: `  const platform = Option.getOrUndefined(Option.map(session.clientWindow, window => window.platform))
  const saude = useAtomValue(client.Connection.Health({})).result
  const versaoInstalada = Result.isSuccess(saude) ? String(saude.value.version) : undefined
  return <><HostNotices />`,
  },
  { arquivo: "web/src/components/application-update.tsx", de: "`Click to download ${update.version}`", para: "`Atualizar para ${update.version}`" },
  { arquivo: "web/src/components/application-update.tsx", de: "`Download version ${update.version}`", para: "`Baixar e instalar a versão ${update.version}`" },
  // A frase usa o identificador "model" | "result" como palavra.
  {
    arquivo: "web/src/components/models/explore-view.tsx",
    de: "const plural = (count: number) => `${count} ${count === 1 ? noun : `${noun}s`}`",
    para: "const rotulo = noun === \"model\" ? \"modelo\" : \"resultado\"\n    const plural = (count: number) => `${count} ${rotulo}${count === 1 ? \"\" : \"s\"}`",
  },
  { arquivo: "web/src/components/models/explore-view.tsx", de: "of ${totalCount} ${noun}s`", para: "of ${totalCount} ${rotulo}s`" },
  // O botão de tema exibe o próprio valor interno com inicial maiúscula.
  {
    arquivo: "web/src/app.tsx",
    de: "{value[0]!.toUpperCase() + value.slice(1)}</Button>",
    para: `{{ system: "Sistema", light: "Claro", dark: "Escuro" }[value]}</Button>`,
  },
  // Código que procura palavras em inglês dentro do texto exibido.
  { arquivo: "web/src/components/hardware-details.ts", de: `fact.label.includes("memory")`, para: `/memory|emória/.test(fact.label)` },
  { arquivo: "web/src/components/machine-summary.tsx", de: `detail.includes("shared system RAM")`, para: `detail.includes("compartilhada")` },
  { arquivo: "web/src/components/app-modal.tsx", de: `[aria-label="Settings sections"]`, para: `[aria-label="Seções de configurações"]` },
  // O tipo enumera as frases em inglês; o valor só é exibido.
  { arquivo: "packages/client-common/src/utils/quant-presentation.ts", de: "export type FitPlacementPhrase =\n", para: "export type FitPlacementPhrase = string\n" },
  { arquivo: "desktop/index.html", de: `<html lang="en">`, para: `<html lang="pt-BR">` },
  { arquivo: "web/index.html", de: `<html lang="en">`, para: `<html lang="pt-BR">` },
  // Metadados do .deb: quem empacota é o fork; a homepage continua sendo a do autor.
  { arquivo: "packages/release/scripts/build/desktop-linux.ts", de: `const packageDescription = "Discover and run local models"`, para: `const packageDescription = "Descubra e execute modelos locais (fork pt-BR por Borges Tecnologias)"` },
  { arquivo: "packages/release/scripts/build/desktop-linux.ts", de: `Comment=Discover and run local models`, para: `Comment=Descubra e execute modelos locais` },
  { arquivo: "packages/release/scripts/build/desktop-linux.ts", de: `const packageMaintainer = "Magnitude <founders@magnitude.dev>"`, para: `const packageMaintainer = "Borges Tecnologias <noreply@localhost>"` },
  {
    arquivo: "packages/release/scripts/build/desktop-linux.ts",
    de: `"Magnitude provides curated model discovery, local inference, and configuration for external agent harnesses."`,
    para: `"Fork em português do Brasil por Borges Tecnologias, baseado no Magnitude original de magnitudedev (https://github.com/magnitudedev/magnitude), Apache 2.0."`,
  },
]

export const aplicarAjustes = (pasta: string) => {
  // Arquivos só do fork, na mesma estrutura de pastas do upstream.
  cpSync(join(import.meta.dir, "novos"), pasta, { recursive: true })
  for (const { arquivo, de, para } of ajustes) {
    const caminho = join(pasta, arquivo), codigo = readFileSync(caminho, "utf8")
    const vezes = codigo.split(de).length - 1
    if (vezes !== 1) throw new Error(`Ajuste desatualizado: ${arquivo} tem ${vezes} ocorrências de ${JSON.stringify(de)}. Reveja pt-br/ajustes.ts.`)
    writeFileSync(caminho, codigo.replace(de, () => para))
  }
  return ajustes.length
}
