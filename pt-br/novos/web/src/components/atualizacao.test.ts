import { expect, it } from "vitest"
import { textoVersoes } from "./atualizacao"

it("mostra as duas versões", () => {
  expect(textoVersoes("0.3.59", "0.3.59")).toBe("Você está na versão 0.3.59, a mesma versão que está no GitHub.")
  expect(textoVersoes("0.3.59", "0.3.60")).toBe("Você está na versão 0.3.59 e no GitHub está a versão 0.3.60.")
  expect(textoVersoes("0.3.59", undefined)).toContain("GitHub")
})
