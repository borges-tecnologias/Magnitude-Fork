<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/icon-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/icon-light.svg">
    <img alt="Ícone do Magnitude" src="assets/brand/icon-light.svg" width="120">
  </picture>
</p>

<h1 align="center">Magnitude em português do Brasil</h1>

<p align="center"><strong>Execute modelos abertos poderosos no hardware que você já tem</strong></p>

> **Este é um fork por Borges Tecnologias** do [Magnitude](https://github.com/magnitudedev/magnitude), criado e mantido por
> [magnitudedev](https://github.com/magnitudedev). Todo o crédito pelo aplicativo e pelo motor de inferência é dos autores
> originais. O fork traduz a interface e não é um produto oficial do Magnitude.

O Magnitude é um motor de inferência de código aberto que distribui os modelos entre GPU, RAM e SSD para que funcionem em
computadores comuns. Funciona com Apple Silicon, NVIDIA, AMD, Intel ou só com a CPU, e se conecta a agentes como OpenCode,
Claude Code, Codex, Hermes e Pi.

## Instalar no Ubuntu/Debian

```sh
sudo apt install ./magnitude-desktop_<versão>_amd64.deb
```

Baixe o `.deb` em [Releases](https://github.com/borges-tecnologias/Magnitude-Fork/releases).

O pacote tem o mesmo nome do oficial (`magnitude-desktop`) e o substitui. Modelos e configurações em `~/.magnitude` são
mantidos. Na primeira abertura, o app baixa o motor de inferência oficial da mesma versão.

## O que muda em relação ao original

- Interface, menus, bandeja e mensagens do aplicativo em português do Brasil.
- Atualização pelas [Releases deste repositório](https://github.com/borges-tecnologias/Magnitude-Fork/releases): o app verifica
  ao abrir, avisa na tela e o botão **Atualizar** baixa, confere, instala e reabre. Também em Configurações → Atualização.
- Identificação do fork em Configurações → Sobre e nos dados do pacote.

Continuam em inglês: os comandos de terminal, a [documentação oficial](https://docs.magnitude.dev), as especificações
técnicas de hardware e parte das mensagens de erro do serviço.

## Compilar

Requisitos: Linux, Bun 1.4+, Node.js 24, gcc, git e `dpkg-deb`, com cerca de 5 GB livres. Não é preciso compilar o motor em Rust.

```sh
bun install --frozen-lockfile
pt-br/compilar.sh        # gera pt-br/dist/*.deb
```

## Atualizar para uma nova versão

```sh
pt-br/atualizar.sh --verificar   # só verifica
pt-br/atualizar.sh               # traz a versão nova e lista apenas as frases novas
```

O passo a passo está em [AGENTS.md](AGENTS.md); basta pedir ao Claude Code ou ao OpenCode: "verifique se há versão nova".

## Publicar uma versão

```sh
pt-br/publicar.sh    # compila, assina e cria a Release vX.Y.Z
```

Exige a chave de assinatura em `~/.config/magnitude-pt-br/`. O aplicativo só instala pacotes assinados com ela.

## Documentos

- [AGENTS.md](AGENTS.md): instruções para agentes (o `CLAUDE.md` aponta para ele)
- [ARQUITETURA.md](ARQUITETURA.md): como o fork e a tradução funcionam
- [ESPECIFICACAO.md](ESPECIFICACAO.md): o que o fork deve garantir
- [CHANGELOG.md](CHANGELOG.md): histórico do fork
- [README original](https://github.com/magnitudedev/magnitude#readme)

## Licença

[Apache 2.0](LICENSE), a mesma do projeto original. O nome e a marca Magnitude pertencem aos seus autores.
# Magnitude-Fork
# Magnitude-Fork
