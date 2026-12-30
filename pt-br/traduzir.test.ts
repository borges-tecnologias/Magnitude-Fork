import { expect, test } from "bun:test"
import { aplicarEm, extrairDe } from "./traduzir"

const codigo = [
  `type Estado = { _tag: "Ready" }`,
  `const a = (n: number, s: string) => s === "Ready" ? "Ready now" : \`Loaded \${n === 1 ? "line" : "lines"} of \${n}\``,
  `const modos = ["Automatic", "Off"]`,
  `const b = <p className="flex Big" title="Close it">Hello <b>big world</b> {x}</p>`,
].join("\n")

test("extrai só o texto visível", () => {
  expect(extrairDe("a.tsx", codigo).sort()).toEqual(["Close it", "Hello", "Loaded {0} of {1}", "Ready now", "big world", "line", "lines"])
})

test("traduz sem tocar em valores internos, reordena expressões e escapa JSX", () => {
  const saida = aplicarEm("a.tsx", codigo, { "Ready now": "Pronto", "Loaded {0} of {1}": "De {1}, {0} `ok`", line: "linha", lines: "linhas", "Close it": 'Fechar "já"', Hello: "Olá {a}", "big world": null })
  expect(saida).toContain(`s === "Ready" ? "Pronto" : \`De \${n}, \${n === 1 ? "linha" : "linhas"} \\\`ok\\\`\``)
  expect(saida).toContain(`_tag: "Ready"`)
  expect(saida).toContain(`["Automatic", "Off"]`)
  expect(saida).toContain(`title={"Fechar \\"já\\""}>Olá {"{"}a{"}"} <b>big world</b> {x}`)
})
