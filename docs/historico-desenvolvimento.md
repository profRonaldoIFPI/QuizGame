# Histórico de desenvolvimento

Registro das tarefas concluídas e dos principais marcos do Quiz Game. O funcionamento atual está descrito no [README](../README.md) e na [especificação técnica](../spec.md).

---

## Linha do tempo

| Data | Marco |
| :--- | :--- |
| 05/11/2026 | Importação do projeto, a partir da turma TEI 2026.2, já com as listas de pendências do aplicativo e do firmware |
| 26/11/2026 | Anel WS2812 de 8 LEDs e cores configuráveis das equipes ([especificação](superpowers/specs/2026-11-26-anel-led-cores-equipes-design.md), [plano](superpowers/plans/2026-11-26-anel-led-cores-equipes.md)) |
| 26/11/2026 | Novos arquivos de perguntas e respostas |
| 26/11/2026 | Atalhos de teclado, pausa do jogo e anel em modo relógio |
| 26/11/2026 | Fechamento da versão do aplicativo e informações para o banner |
| 27/11/2026 | Downloads da versão 0.8 no README ([especificação](superpowers/specs/2026-11-27-download-binarios-design.md), [plano](superpowers/plans/2026-11-27-download-binarios.md)) |
| 27/11/2026 | Modelos das caixas para impressão 3D |
| 27/11/2026 | Pacote do Windows trocado de executável portátil para ZIP, para não ser bloqueado pelo Controle de Aplicativo Inteligente do Windows 11 |

---

## Tarefas concluídas

As listas abaixo vêm dos antigos arquivos `AppDesktop/TODO.md` e `Arduino/TODO.md`, removidos depois que todos os itens foram concluídos. Os textos originais continuam no histórico do Git.

Elas registram o que foi feito em cada etapa. Os itens marcados como **substituídos** não descrevem mais o comportamento atual.

### Aplicativo desktop

#### Comunicação serial

- Comando de liberação e reinício padronizado como `LIBERAR` no aplicativo. O Arduino também aceita `L` e `REINICIAR`.
- Tratamento do sinal `PRONTO` antes de aceitar os botões em cada rodada, inclusive no modo de simulação.
- Sincronização da repassagem e do fim da rodada com os comandos `SET_VERMELHO`, `SET_AZUL` e `APAGAR`. **Substituído:** a repassagem agora usa `TURNO:equipe:restante:total`, e o fim da rodada usa `AGUARDAR`.

#### Sons e animações

- Módulo `audio.js`, com pré-carregamento, opção de silenciar salva entre execuções, atalho `M` e indicador no rodapé.
- Trilha de tensão em repetição durante a pergunta.
- Sirene e animação de clarão quando uma equipe conquista a vez.
- Som de relógio e destaque do cronômetro nos 10 segundos finais.
- Som e animações de resposta correta, no texto da alternativa e no placar.
- Sons e animação de tremor para resposta errada e tempo esgotado.
- Som de repassagem.
- Música de vitória no placar final, junto com os confetes.

#### Interface

- Tela inicial com o estado do *hardware*, do banco de perguntas e do som, botões para `F2`, `F3` e `F5` e resumo das regras.
- Botões **Jogar Novamente** e **Voltar ao Início** no placar final.
- Carregamento automático de `perguntas.json` quando nenhum outro arquivo é escolhido.
- Remoção de código sem uso na tela do jogo.
- Ajuste do tamanho da fonte com `Ctrl` + `+`, `-` e `0`, salvo entre execuções.

#### Arquitetura

- Troca de `nodeIntegration: true` por um *script* de pré-carregamento (`preload.js`), com isolamento de contexto.
- Indicadores do estado da conexão serial e do som na tela inicial e no rodapé da partida.

### Firmware do Arduino

#### Protocolo serial

- Aceitação de `L`, `LIBERAR` e `REINICIAR`, com a resposta `PRONTO`.
- Comandos `SET_AZUL` (ou `COR_AZUL`), `SET_VERMELHO` (ou `COR_VERMELHO`) e `APAGAR` (ou `SILENCIAR`) para controlar a sinalização sem liberar os botões. **Substituído em parte:** os comandos de cor deram lugar a `CORES` e `TURNO`. `APAGAR` e `SILENCIAR` continuam aceitos como sinônimos de `AGUARDAR`.

#### Temporização e concorrência

- Sirene sem bloqueio do laço principal, com máquina de estados baseada em `millis()`. **Substituído:** o circuito não tem mais *buzzer*, e os sons são tocados pelo aplicativo. As animações continuam sem `delay()`.
- Tratamento de repique de 50 ms nas interrupções dos dois botões.
