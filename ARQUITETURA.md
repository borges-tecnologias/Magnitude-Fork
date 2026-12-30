# Arquitetura

## O Magnitude original

| Pasta | Função |
|---|---|
| `desktop/` | Aplicativo Electron: janela, menus, bandeja e ciclo de vida |
| `web/` | Interface em React, usada no desktop e no navegador |
| `packages/client-common/` | Estado e textos compartilhados pela interface |
| `packages/acn/` | Serviço local (`magnitude-service`), que também serve a interface web |
| `cli/` | Comando `magnitude` |
| `inference/` | Motor de inferência em Rust |
| `packages/release/` | Empacotamento e publicação |

O motor não vai dentro do `.deb`: o serviço baixa o binário oficial da release com o mesmo número de versão. Por isso o
fork acompanha as **tags estáveis** `@magnitudedev/cli@X.Y.Z`, e não a branch `main`.

## A camada do fork

O Magnitude não tem sistema de idiomas; os textos estão escritos no código. Em vez de editar esses arquivos, o que geraria
conflito a cada versão, o fork traduz uma cópia descartável na hora de compilar.

```
código do upstream (intacto)
   │ cópia em ~/.cache/magnitude-pt-br/build
   ▼
ajustes.ts  →  catalogo.json  →  typecheck  →  empacotador do upstream  →  pt-br/dist/*.deb
```

| Arquivo em `pt-br/` | Função |
|---|---|
| `catalogo.json` | Traduções por arquivo. `null` = manter em inglês |
| `traduzir.ts` | Extrai as frases com o parser do TypeScript, aponta pendências e aplica o catálogo |
| `ajustes.ts` | Mudanças que não são tradução: atualizador, créditos, dados do pacote |
| `novos/` | Arquivos só do fork, copiados por cima da cópia de compilação |
| `assinar.ts`, `atualizacao.pub.pem` | Assinatura do `.deb` e a chave pública embutida no aplicativo |
| `publicar.sh` | Compila, assina e cria a Release |
| `compilar.sh` | Build completo |
| `empacotar.ts` | Chama os scripts de empacotamento do upstream |
| `atualizar.sh` | Aplica a diferença até a última versão estável e lista as frases novas |
| `traduzir.test.ts` | Testes do extrator |

## Decisões

- **Catálogo por arquivo:** a mesma palavra pode ser texto em um arquivo e valor interno em outro.
- **Posição no código:** o extrator ignora tipos, comparações, `_tag`, classes CSS e afins. O que ele não distingue recebe
  `null` no catálogo, e o typecheck da cópia acusa a maioria dos enganos.
- **Ajustes estritos:** cada trecho precisa existir exatamente uma vez; se o upstream mudar, o build para.
- **`LC_ALL=C.UTF-8` no build:** o empacotador lê a saída em inglês de `readelf` e falha em sistemas em português.
- **Atualizar sem histórico comum:** o repositório do fork não contém o histórico do original, então `atualizar.sh` aplica a
  diferença entre as duas tags (`git apply --3way`), exceto `README.md` e `.github`.

## Atualização do aplicativo

O fork usa o atualizador do upstream (download, conferência, instalação, reabertura) e troca só a origem:
`novos/…/github-update-source.ts` lê `releases/latest` de `borges-tecnologias/Magnitude-Fork`, 3 segundos depois de o serviço
ficar pronto e a cada hora.

1. A tag `vX.Y.Z` é comparada com a versão instalada; a tela mostra sempre as duas.
2. **Atualizar** só aparece se a Release tiver o `.deb` da arquitetura e o `.deb.assinatura.json`.
3. O SHA-256 do GitHub (`digest`) precisa ser igual ao assinado, e o arquivo baixado é conferido contra ele.
4. O instalador do sistema confere a assinatura de novo, instala com `apt-get` e reabre o aplicativo.

A assinatura Ed25519 é obrigatória porque a regra do Polkit do upstream deixa esse instalador rodar como root **sem pedir
senha**. Só o SHA-256 não bastaria: qualquer programa do usuário poderia instalar um pacote próprio como root.
Quem perder a chave privada precisa gerar outra, e os usuários terão de instalar o próximo `.deb` à mão.

## Limites

- O extrator cobre `web/`, `desktop/`, `packages/client-common/` e três arquivos de serviço listados em `ARQUIVOS_EXTRAS`.
- Os comandos do terminal ficam em inglês, para não quebrar scripts e agentes que leem a saída.
- A versão do fork é a do original, usada também para baixar o motor. Uma correção só do fork espera a próxima versão dele.
- `magnitude update` e `magnitude serve` não se atualizam sozinhos.
- O `.deb` é gerado para a arquitetura da máquina que compila.
