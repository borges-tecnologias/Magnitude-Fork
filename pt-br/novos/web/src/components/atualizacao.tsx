import { ArrowCircleUpIcon } from "@phosphor-icons/react"
import { useState } from "react"
import { useApplicationUpdateObservation, useSidebarUpdate } from "./application-update"
import { Button } from "./ui/button"

/** As duas versões, sempre com o mesmo texto. */
export const textoVersoes = (instalada: string | undefined, noGithub: string | undefined): string =>
  instalada === undefined || noGithub === undefined ? "Verifica se há versão nova no GitHub ao abrir."
    : instalada === noGithub ? `Você está na versão ${instalada}, a mesma versão que está no GitHub.`
    : `Você está na versão ${instalada} e no GitHub está a versão ${noGithub}.`

const DISPENSADA = "magnitude-fork:atualizacao-dispensada"
const lerDispensada = () => { try { return localStorage.getItem(DISPENSADA) } catch { return null } }

/** Avisa uma vez por versão; depois de "Agora não", o botão da barra lateral e o de Configurações continuam. */
export function FaixaAtualizacao({ instalada }: { instalada: string | undefined }) {
  const { update, busy, download, restart } = useSidebarUpdate()
  const { snapshot } = useApplicationUpdateObservation()
  const [dispensada, setDispensada] = useState(lerDispensada)
  if ((update._tag !== "Available" && update._tag !== "Ready") || dispensada === update.version || snapshot === null) return null
  const versao = update.version
  const dispensar = () => {
    try { localStorage.setItem(DISPENSADA, versao) } catch { /* sem armazenamento, vale só até fechar */ }
    setDispensada(versao)
  }
  return <div role="status" data-faixa-atualizacao="" className="shrink-0 border-t border-blue-200 bg-blue-50 px-4 py-3 dark:border-blue-400/20 dark:bg-blue-400/10 md:px-10">
    <div className="mx-auto flex max-w-[min(100%,72rem)] flex-wrap items-center gap-3">
      <ArrowCircleUpIcon weight="fill" aria-hidden="true" className="size-5 shrink-0 text-blue-600 dark:text-blue-400" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{textoVersoes(instalada, versao)}</p>
        <p className="text-xs text-slate-600 dark:text-slate-400">Ao atualizar, o Magnitude fecha, instala e abre de novo sozinho. O modelo em uso é interrompido.</p>
      </div>
      <Button size="sm" variant="ghost" onClick={dispensar}>Agora não</Button>
      <Button size="sm" disabled={busy} onClick={update._tag === "Ready" ? restart : download}>Atualizar</Button>
    </div>
  </div>
}
