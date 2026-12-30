/** Monta o .deb com os scripts do upstream. Roda dentro da cópia traduzida: bun pt-br/empacotar.ts <saída> */
import { NodeContext } from "@effect/platform-node"
import { Effect } from "effect"
import { join } from "node:path"
import { buildAcnBinary } from "../packages/release/scripts/build/acn"
import { buildCliBinary } from "../packages/release/scripts/build/cli"
import { buildDesktopApplication } from "../packages/release/scripts/build/desktop"
import { buildLinuxDesktopInstaller } from "../packages/release/scripts/build/desktop-linux"
import { ACN_COORDINATION_REVISION, MAGNITUDE_VERSION } from "../packages/version/src"

const saida = process.argv[2]
if (!saida) throw new Error("Informe a pasta de saída")
const arch = process.arch === "arm64" ? "arm64" : "x64"
await Effect.runPromise(Effect.gen(function* () {
  const service = yield* Effect.tryPromise(() => buildAcnBinary(`bun-linux-${arch}`))
  const cli = yield* Effect.tryPromise(() => buildCliBinary(`bun-linux-${arch}`))
  const opcoes = { version: MAGNITUDE_VERSION, revision: ACN_COORDINATION_REVISION }
  const apps = yield* buildDesktopApplication({ ...opcoes, service, cli, outputDirectory: join(import.meta.dir, "../.app-empacotado") })
  yield* buildLinuxDesktopInstaller({ ...opcoes, app: apps[0]!, format: "deb", arch, output: saida })
}).pipe(Effect.provide(NodeContext.layer)))
