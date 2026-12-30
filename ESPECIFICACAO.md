# Especificação do fork

## Objetivo

Oferecer o aplicativo Magnitude em português do Brasil, acompanhando as versões do projeto original com o menor trabalho
possível.

## Requisitos

1. A interface do aplicativo desktop e da versão web aparece em português do Brasil.
2. O comportamento é o mesmo do original, exceto pela atualização, que vem das Releases do fork.
3. Uma versão nova exige traduzir somente as frases novas ou alteradas.
4. Os arquivos do upstream não são modificados no repositório, exceto `README.md` e a seção do fork em `AGENTS.md`.
5. O build falha se houver frase sem tradução, marcador `{n}` divergente, ajuste desatualizado ou erro de tipos.
6. O resultado é um pacote `.deb` instalável, com o mesmo nome e a mesma versão do oficial.
7. O autor original é creditado no README, em Configurações → Sobre e na descrição do pacote, com a licença preservada.
8. Ao abrir, o app consulta a última Release do fork e avisa na tela, uma vez por versão, se houver versão nova.
9. Configurações → Atualização mostra a versão instalada e a do GitHub, com **Verificar atualizações** e **Atualizar**.
10. **Atualizar** baixa, confere, instala e reabre o app. Pacote sem assinatura válida do fork nunca é instalado.
11. Cada versão é uma Release `vX.Y.Z` com o `.deb`, a assinatura e o código-fonte.

## Fora do escopo

- Seletor de idiomas dentro do app.
- Tradução dos comandos de terminal, dos registros (logs) e da documentação oficial.
- Mudanças no motor de inferência.
- Pacotes para Windows, macOS, RPM e Arch.

## Aceitação de uma versão

- [ ] `pt-br/compilar.sh` termina sem erro e gera o `.deb`.
- [ ] O app abre, detecta o hardware e lista os modelos.
- [ ] As telas Chat, Modelos, Conexões e Configurações aparecem em português.
- [ ] Configurações → Atualização mostra as duas versões.
- [ ] Configurações → Sobre mostra o fork e o autor original.
