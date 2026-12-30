/**
 * Assinatura das atualizações. O aplicativo instalado só aceita pacotes assinados com esta chave.
 *   bun pt-br/assinar.ts criar-chave   uma única vez; nunca sobrescreve
 *   bun pt-br/assinar.ts <pacote.deb>  grava <pacote.deb>.assinatura.json
 */
import { Effect } from "effect"
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync } from "node:crypto"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { basename, dirname, join } from "node:path"
import { signUpdateRelease, verifyUpdateRelease } from "../packages/release/src/hosted-update/release"

const PRIVADA = join(homedir(), ".config/magnitude-pt-br/chave-atualizacao.pem")
const PUBLICA = join(import.meta.dir, "atualizacao.pub.pem")
const argumento = process.argv[2]

if (argumento === "criar-chave") {
  const par = generateKeyPairSync("ed25519")
  mkdirSync(dirname(PRIVADA), { recursive: true, mode: 0o700 })
  writeFileSync(PRIVADA, par.privateKey.export({ type: "pkcs8", format: "pem" }), { flag: "wx", mode: 0o600 })
  writeFileSync(PUBLICA, par.publicKey.export({ type: "spki", format: "pem" }))
  console.log(`Chave privada em ${PRIVADA}. Faça uma cópia segura e nunca a publique.`)
} else {
  const nome = /^magnitude-desktop_(\d+\.\d+\.\d+)-\d+_(amd64|arm64)\.deb$/.exec(basename(argumento ?? ""))
  if (!argumento || !nome) throw new Error("Uso: bun pt-br/assinar.ts criar-chave | <magnitude-desktop_X.Y.Z-N_arquitetura.deb>")
  const deb = readFileSync(argumento)
  const alvo = { os: "linux", arch: nome[2] === "amd64" ? "x64" : "arm64", package: "deb" } as const
  const conteudo = { version: nome[1]!, bytes: deb.length, sha256: createHash("sha256").update(deb).digest("hex") }
  const assinado = await Effect.runPromise(signUpdateRelease(conteudo, alvo, createPrivateKey(readFileSync(PRIVADA))))
  // A chave privada precisa ser o par da pública embutida no aplicativo.
  await Effect.runPromise(verifyUpdateRelease(assinado, alvo, new Map([["fork", createPublicKey(readFileSync(PUBLICA))]])))
  writeFileSync(`${argumento}.assinatura.json`, JSON.stringify(assinado))
  console.log(`Assinado: ${argumento}.assinatura.json`)
}
