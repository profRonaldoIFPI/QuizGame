# TODO - Quiz Game AppElectron (Desktop)

Este documento lista as pendências de desenvolvimento, melhorias de interface e correções necessárias na integração com o hardware Arduino para o projeto localizado em `QuizGame/AppDesktop/Gabarito/AppElectron`.

---

## 🚨 1. Correções Críticas de Comunicação Serial (Desalinhamento com Arduino)

- [x] **Corrigir comando de liberação/reset**:
  - Padronizado o envio de `"LIBERAR"` em `index.js` e `renderer.js` (e suporte mútuo a `"L"`, `"LIBERAR"` e `"REINICIAR"` no Arduino).
- [x] **Implementar tratamento do sinal `"PRONTO"`**:
  - O `renderer.js` agora escuta `"PRONTO"` via IPC (`hardwarePronto = true`) antes de aceitar disparos de botões para a rodada (com suporte também ao modo de simulação em `index.js`).
- [x] **Sincronização na repassagem de pergunta e encerramento da rodada**:
  - Em `repassarVez()`, o app agora envia `"SET_VERMELHO"` ou `"SET_AZUL"` ao Arduino para acender o LED da equipe adversária sem destravar os botões físicos.
  - Em `concluirPergunta()` e `concluirPerguntaSemPontuar()`, o app envia `"APAGAR"` para silenciar a sirene e apagar os LEDs até a próxima pergunta.

---

## 🔊 2. Efeitos Sonoros (Áudio MP3) e Animações do Jogo

- [x] **Estrutura de diretório e gerenciador de áudio (`sons/` e `audio.js`)**:
  - Criado o módulo `audio.js` utilizando `HTMLAudioElement` (`new Audio(...)`) com pré-carregamento (`preload = "auto"`), persistência de *Mute* no `localStorage`, atalho `M` no menu `Opções > Ativar/Desativar Som` e badge interativo no rodapé.
- [x] **Trilha sonora de tensão durante a pergunta (`sons/tensao.mp3`)**:
  - Reproduzida automaticamente em loop contínuo ao carregar uma pergunta na tela (`carregarPergunta()`) e encerrada ao concluir a rodada.
- [x] **Som de sirene / buzzer ao apertar o botão (`sons/sirene.mp3`)**:
  - Reproduzido imediatamente em `ativarTurnoEquipe()` quando uma equipe conquista a vez, acompanhado da animação `.animar-flash`.
- [x] **Som de contagem regressiva ("Tic-Tac") nos 10 últimos segundos (`sons/tictac.mp3`)**:
  - Acionado a cada segundo quando `tempoRestante <= 10` em `iniciarTimerPergunta()`, acompanhado da classe `.urgente` (`@keyframes pulseUrgente`) no indicador `.tempo` e interrompido ao confirmar ou esgotar o tempo.
- [x] **Som e animação de resposta correta (`sons/acerto.mp3`)**:
  - Reproduzido ao confirmar a alternativa correta, aplicando `@keyframes bounceAcerto` (`.animar-acerto`) na alternativa e `@keyframes popPlacar` (`.animar-ponto`) no placar da equipe.
- [x] **Som e animação de resposta errada / tempo esgotado (`sons/erro.mp3` e `sons/timeout.mp3`)**:
  - Reproduzidos ao errar uma alternativa ou estourar o tempo (`tratarEstouroTempo()`), acompanhados da animação `@keyframes shakeErro` (`.animar-shake`).
- [x] **Som de transição / repassagem de vez (`sons/repassar.mp3`)**:
  - Efeito sonoro reproduzido em `repassarVez()` ao transferir o turno para a equipe adversária.
- [x] **Música/fanfarra na tela de placar final (`sons/vitoria.mp3`)**:
  - Reproduzida em `placar.js` sincronizada com a explosão de confetes.

---

## 🖥️ 3. Interface do Usuário (UI / UX)

- [x] **Completar a tela inicial (`inicio.html`)**:
  - Adicionados cabeçalho estilizado das equipes, painel de status em tempo real (Hardware, Banco de Perguntas e Som), botões visuais para Conectar Botões (`F2`), Abrir Perguntas (`F3`) e Iniciar Partida (`F5`), além do resumo das regras do jogo.
- [x] **Adicionar botão de reinício na tela final (`placar.html`)**:
  - Incluídos os botões `"🔄 Jogar Novamente"` (reinicia partida em `index.html`) e `"🏠 Voltar ao Início"` (`inicio.html`).
- [x] **Carregamento padrão automático de perguntas (`perguntas.json`)**:
  - Implementada `carregarPerguntasPadrao()` em `index.js`, carregando automaticamente `perguntas.json` na inicialização caso nenhum arquivo externo tenha sido escolhido via `F3`.
- [x] **Remover código órfão em `index.html`**:
  - Removida a `div#modal-vitoria` de `index.html` e as variáveis órfãs em `renderer.js`.
- [x] **Ajuste dinâmico do tamanho da fonte (`Ctrl++` / `Ctrl+-` / `Ctrl+0`)**:
  - Implementado controle de escala de fonte (`--escala-fonte`) com persistência em `localStorage`, feedback visual em *toast* (`🔤 Tamanho da Fonte: X%`) e atalhos no menu `Opções` e teclado.

---

## ⚙️ 4. Boas Práticas e Arquitetura

- [x] **Migração de `nodeIntegration: true` para Preload Script (`preload.js`)**:
  - Criado `preload.js` expondo `window.quizAPI` via `contextBridge.exposeInMainWorld`, e configurado `BrowserWindow` com `contextIsolation: true` e `nodeIntegration: false`.
- [x] **Indicador visual de status da conexão serial**:
  - Adicionados badges de status da conexão serial e do som na tela inicial (`inicio.html`) e no rodapé da partida (`index.html`).
