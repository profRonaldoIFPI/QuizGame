# PeR Game - Quiz Game Desktop (Electron + Arduino)

Este projeto é um jogo de perguntas e respostas estilo *"Passa ou Repassa"*, projetado para disputas entre duas equipes (uma por botão, com as cores escolhidas no painel de conexão: vermelho, azul, amarelo ou verde). O sistema integra uma interface gráfica desktop desenvolvida em **Electron (HTML5, CSS3, JavaScript)** com um sistema de controle físico microcontrolado via **Arduino (Serial/USB)**.

---

## 1. Visão Geral da Arquitetura do Sistema

A aplicação é dividida em dois processos fundamentais conforme o padrão arquitetural do Electron:

1. **Processo Principal (`index.js`)**:
   - Executa no runtime do Node.js.
   - Gerencia a janela nativa (`BrowserWindow`), menus (`Menu`) e diálogos nativos (`dialog`).
   - Gerencia a comunicação serial física com o Arduino (`SerialPort` e `ReadlineParser`).
   - Atua como ponte IPC (`ipcMain`), ouvindo comandos da interface e encaminhando sinais do Arduino para as páginas.

2. **Processos de Renderização (`index.html` / `renderer.js` e `placar.html` / `placar.js`)**:
   - Executam no contexto web/DOM.
   - **`index.html` + `renderer.js`**: Gerencia o loop de perguntas, contagem regressiva, placar em tempo real, repassagem e cronometragem individual.
   - **`placar.html` + `placar.js` + `placar.css`**: Tela final de premiação, exibição do placar gigante, resolução de critérios de desempate e animação contínua de confetes em Canvas.

---

## 2. Diagrama de Sequência Geral do Sistema

O diagrama abaixo ilustra a comunicação completa entre o hardware (Arduino), o processo principal e os processos de renderização:

```mermaid
sequenceDiagram
    autonumber
    actor Jogador as Jogador / Arduino
    participant Main as Processo Principal (index.js)
    participant Quiz as Tela do Quiz (index.html / renderer.js)
    participant Placar as Tela Final (placar.html / placar.js)

    Note over Main,Quiz: 1. Inicialização do Jogo
    Main->>Quiz: mainWindow.loadFile("index.html")
    Quiz->>Main: ipcRenderer.invoke("obter-perguntas")
    Main-->>Quiz: Retorna lista JSON de perguntas
    Quiz->>Quiz: carregarPergunta() (Fundo em gradiente pastel)
    Quiz->>Main: ipcRenderer.send("enviar-serial", "AGUARDAR")
    Quiz->>Main: Fim da leitura: "LIBERAR"
    Main->>Jogador: Serial: "LIBERAR" (anel branco, botões valendo)

    Note over Jogador,Quiz: 2. Disputa pelo Botão Físico
    Jogador->>Main: Serial envia "B1" ou "B2"
    Main->>Quiz: mainWindow.webContents.send("serial-mensagem", "B1")
    Quiz->>Quiz: ativarTurnoEquipe(1)
    Quiz->>Main: "TURNO:equipe:restante:total" a cada segundo
    Quiz->>Quiz: Inicia timer 30s & Inicia cronometragem da equipe
    Quiz->>Quiz: Fundo da tela muda para a cor da equipe ativa

    Note over Quiz: 3. Resposta e Avaliação
    alt Resposta Correta
        Quiz->>Quiz: btnConfirmar clicado (Acerto!)
        Quiz->>Quiz: Revela resposta verde, credita ponto
        Quiz->>Quiz: concluirPergunta()
    else Resposta Errada / Estouro de Tempo (1ª Tentativa)
        Quiz->>Quiz: repassarVez() (2ª tentativa)
        Quiz->>Quiz: timeAtivo muda para o adversário
        Quiz->>Main: ipcRenderer.send("enviar-serial", "TURNO:2:30:30")
        Quiz->>Quiz: Reinicia tempo de 30s para o adversário
    else Resposta Errada / Estouro de Tempo (2ª Tentativa)
        Quiz->>Quiz: concluirPerguntaSemPontuar()
        Quiz->>Quiz: Revela gabarito, nenhum ponto é somado
    end

    Note over Quiz,Placar: 4. Encerramento na Última Pergunta
    Quiz->>Quiz: btnProximo vira "Ver Placar Final"
    Quiz->>Quiz: finalizarJogo()
    Quiz->>Placar: Redireciona via URLSearchParams & localStorage
    Placar->>Placar: Avalia vencedor e critérios de desempate
    Placar->>Placar: Aplica background da equipe vencedora
    Placar->>Placar: Inicia explosão de confetes (Canvas 60 FPS)
```

---

## 3. Fluxo de Execução em `index.html` (`renderer.js`)

A tela do quiz funciona como uma máquina de estados finitos que reage a eventos do Arduino, temporizadores e cliques na interface.

### Máquina de Estados da Pergunta

```mermaid
stateDiagram-v2
    [*] --> AguardandoBotao: carregarPergunta()
    AguardandoBotao --> TurnoEquipe1: Arduino envia "B1" / "B2"
    
    state TurnoEquipe1 {
        [*] --> Contagem30s
        Contagem30s --> ConfirmouResposta: Usuário clica em confirmar
        Contagem30s --> EstouroTempo1: 30 segundos esgotados
    }

    ConfirmouResposta --> PerguntaConcluida: Acertou (Soma Ponto)
    ConfirmouResposta --> RepassagemVez: Errou (1ª tentativa)
    EstouroTempo1 --> RepassagemVez: Repassa para adversário

    state RepassagemVez {
        [*] --> ContagemAdversario: timeAtivo inverte + 30s
        ContagemAdversario --> ConfirmouRepassagem
        ContagemAdversario --> EstouroTempo2: 30 segundos esgotados
    }

    ConfirmouRepassagem --> PerguntaConcluida: Acertou (Soma Ponto Adversário)
    ConfirmouRepassagem --> SemPontuacao: Errou (2ª tentativa)
    EstouroTempo2 --> SemPontuacao: Tempo esgotado (2ª tentativa)

    SemPontuacao --> ProximaPergunta: concluirPerguntaSemPontuar()
    PerguntaConcluida --> ProximaPergunta: concluirPergunta()

    state ProximaPergunta {
        [*] --> ValidarIndice
        ValidarIndice --> AguardandoBotao: indice < perguntas.length
        ValidarIndice --> TelaPlacar: indice == ultimaPergunta (Abre placar.html)
    }

    TelaPlacar --> [*]
```

### Funções Principais de `renderer.js`:

| Função | Finalidade |
| :--- | :--- |
| `init()` | Pede as perguntas ao Processo Principal via `ipcRenderer.invoke("obter-perguntas")`, zera contadores e inicia o cronômetro do jogo. |
| `carregarPergunta()` | Monta o HTML das alternativas (`<ol><li><a>`), pinta o gradiente pastel, trava alternativas e notifica o Arduino (`AGUARDAR`). |
| `ativarTurnoEquipe(equipe)` | Acionada quando o Arduino envia `"B1"` ou `"B2"`. Muda o fundo da tela para a cor da equipe, inicia a contagem de 30s e marca o timestamp inicial de resposta. |
| `iniciarTimerPergunta()` | Intervalo de 1s que decrementa o contador. Sinaliza visualmente com borda vermelha quando faltam menos de 10s. |
| `tratarEstouroTempo()` | Acionada ao zerar os 30s. Computa erro e 30s de tempo para a equipe ativa. Se for a 1ª vez, repassa a vez; se for a 2ª, encerra a pergunta. |
| `repassarVez()` | Transfere a vez para o adversário (`tentativaNumero = 2`), inverte a cor do fundo, reseta o tempo e envia o `TURNO` do adversário ao Arduino. |
| `revelarRespostaCorreta()` | Aplica classes CSS `.correta` (verde) e `.incorreta` (vermelho) nas alternativas. |
| `concluirPergunta()` | Trava as alternativas, para o timer e habilita o avanço. Se for a última pergunta, agenda a abertura de `placar.html` após 1,8s. |
| `concluirPerguntaSemPontuar()` | Conclui a pergunta sem pontuação quando ambas as equipes erram ou deixam o tempo estourar. |
| `finalizarJogo()` | Para todos os timers, salva o pacote de dados no `localStorage` e redireciona a janela para `placar.html` com todos os parâmetros via URL. |

---

## 4. Fluxo de Execução em `placar.html` (`placar.js` e `placar.css`)

A tela de placar final foi completamente desacoplada em três arquivos dedicados:
- **`placar.html`**: Estrutura semântica limpa.
- **`placar.css`**: Estilização com Glassmorphism, placar gigante e animações.
- **`placar.js`**: Leitura de dados, critérios de desempate e animação balística de confetes em Canvas.

### Fluxograma dos Critérios de Vitória e Desempate

```mermaid
flowchart TD
    Inicio([Abertura de placar.html]) --> LerDados[Lê Pontos, Tempo de Resposta e Erros de cada equipe]
    LerDados --> CompPontos{Pontos diferentes?}
    CompPontos -- Sim --> Vitoria[🏆 Vence quem tem mais pontos]
    CompPontos -- Não --> Criterio1{Tempos diferentes?}
    Criterio1 -- Sim --> VitTempo[⚡ Vence o menor tempo]
    Criterio1 -- Não --> Criterio2{Erros diferentes?}
    Criterio2 -- Sim --> VitErros[🎯 Vence quem errou menos]
    Criterio2 -- Não --> EmpateGeral[🤝 Grande Empate Absoluto]

    Vitoria --> Tema[Fundo e confetes na cor do time vencedor]
    VitTempo --> Tema
    VitErros --> Tema
    EmpateGeral --> TemaEmpate[Gradiente pastel + confetes multicoloridos]

    Tema --> AnimacaoConfetes[Executa loop de Confetes no Canvas a 60 FPS]
    TemaEmpate --> AnimacaoConfetes
    AnimacaoConfetes --> Fim([Exibição Permanente do Placar])
```

---

## 5. Detalhamento dos Pipelines de Dados

### 5.1 Como as perguntas vão do arquivo (`perguntas.json`) até o `index.html`

O carregamento das perguntas percorre quatro camadas distintas: **Armazenamento em Disco** $\rightarrow$ **Processo Principal (Node.js)** $\rightarrow$ **Canal IPC** $\rightarrow$ **Processo de Renderização (DOM)**.

```mermaid
flowchart TD
    subgraph DISCO["1. Armazenamento em Disco"]
        JSONFile["Arquivo perguntas.json<br/>(Array de objetos estruturados)"]
    end

    subgraph MAIN["2. Processo Principal (index.js)"]
        MenuF3["Atalho F3 / Diálogo Nativo<br/>dialog.showOpenDialog()"]
        FSRead["Leitura com Node.js<br/>fs.readFileSync(caminho, 'utf-8')"]
        JSONParse["Desserialização em Memória<br/>JSON.parse(conteudo)"]
        IPCHandler["Registrador IPC<br/>ipcMain.handle('obter-perguntas', ...)"]
    end

    subgraph RENDERER["3. Processo de Renderização (renderer.js / index.html)"]
        IPCInvoke["Requisição Assíncrona<br/>await ipcRenderer.invoke('obter-perguntas')"]
        StatePerguntas["Armazenamento no Estado<br/>let perguntas = [...]"]
        CarregarPergunta["Função carregarPergunta()"]
        DOMUpdate["Manipulação do DOM<br/>perguntaText.innerText = p.pergunta<br/>Criação de &lt;li&gt;&lt;a&gt; para cada resposta"]
    end

    JSONFile --> MenuF3
    MenuF3 --> FSRead
    FSRead --> JSONParse
    JSONParse --> IPCHandler
    IPCHandler -.->|"Canal IPC (invoke / handle)"| IPCInvoke
    IPCInvoke --> StatePerguntas
    StatePerguntas --> CarregarPergunta
    CarregarPergunta --> DOMUpdate
```

#### Passo a passo detalhado:
1. **Seleção do Arquivo (Main Process)**:
   - Ao teclar `F3` no menu, o Electron executa `dialog.showOpenDialog(mainWindow, { filters: [{ name: 'JSON Files', extensions: ['json'] }] })`.
   - O usuário escolhe o arquivo `perguntas.json` na janela nativa do sistema operacional.
2. **Leitura e Parse (Main Process)**:
   - O Node.js lê o arquivo de texto bruto via `fs.readFileSync(filePath, "utf-8")`.
   - O método `JSON.parse(fileContent)` converte o texto puro em um array de objetos JavaScript e o salva na variável global `perguntasCarregadas`.
3. **Ponte IPC (Main $\rightarrow$ Renderer)**:
   - O processo principal expõe o handler:
     ```javascript
     ipcMain.handle("obter-perguntas", () => perguntasCarregadas);
     ```
4. **Requisição do Renderer (`renderer.js`)**:
   - Quando `mainWindow.loadFile("index.html")` é acionado (`F5`), o script `renderer.js` executa `init()`:
     ```javascript
     perguntas = await ipcRenderer.invoke("obter-perguntas");
     ```
   - O Electron realiza a clonagem estruturada dos dados entre processos de forma segura e assíncrona.
5. **Injeção no DOM (`index.html`)**:
   - A função `carregarPergunta()` acessa `perguntas[indicePerguntaAtual]`.
   - Define o texto da pergunta em `document.querySelector(".pergunta p").innerText`.
   - Limpa o contêiner `<ol>` e itera sobre `p.respostas`, criando nós `<li>` e `<a>` com listeners de seleção para cada alternativa.

---

### 5.2 Como os dados de placar vão do `index.html` para o `placar.html`

A transferência das métricas da partida (placar, tempo de resposta e erros) entre as duas telas web do Electron adota uma estratégia dupla: **URL Query Parameters** (comunicação direta de navegação) com fallback em **`localStorage`** (persistência em storage local do navegador).

```mermaid
flowchart TD
    subgraph QUIZ["1. Tela do Quiz (index.html / renderer.js)"]
        Acumuladores["Acumuladores de Estado:<br/>placar[1] / placar[2]<br/>tempoAcumulado[1] / [2]<br/>erros[1] / [2]<br/>tempoJogoTotal"]
        FinalizarJogo["Função finalizarJogo()<br/>(Última Pergunta Respondida)"]
        ArmazenarLocal["Mecanismo 1: localStorage<br/>localStorage.setItem('dadosPlacar', JSON.stringify(dados))"]
        NavegarURL["Mecanismo 2: Query String na URL<br/>window.location.href = 'placar.html?p1=...&amp;p2=...&amp;tempo=...'"]
    end

    subgraph PLACAR["2. Tela Final (placar.html / placar.js)"]
        LeituraURL["Extração via URLSearchParams<br/>const params = new URLSearchParams(window.location.search)"]
        FallbackLocal["Fallback: Leitura de localStorage<br/>JSON.parse(localStorage.getItem('dadosPlacar'))"]
        LogicaDesempate["Avaliação das Regras de Desempate<br/>1º Pontos -> 2º Menor Tempo -> 3º Menos Erros"]
        RenderizacaoDOM["Atualização do DOM:<br/>Números gigantes (9rem)<br/>Fundo da cor do vencedor<br/>Canvas de Confetes ativado"]
    end

    Acumuladores --> FinalizarJogo
    FinalizarJogo --> ArmazenarLocal
    FinalizarJogo --> NavegarURL
    NavegarURL -->|"Redirecionamento de Janela"| LeituraURL
    ArmazenarLocal -.->|"Caso a URL esteja vazia"| FallbackLocal
    LeituraURL --> LogicaDesempate
    FallbackLocal --> LogicaDesempate
    LogicaDesempate --> RenderizacaoDOM
```

#### Passo a passo detalhado:
1. **Acúmulo de Métricas em Tempo Real (`renderer.js`)**:
   - Durante toda a partida, `renderer.js` monitora o tempo que cada time gasta para responder (`Date.now() - inicioTurnoTimestamp`) acumulando em `tempoAcumulado[1]` ou `[2]`.
   - Se o time erra a resposta ou deixa o cronômetro de 30s estourar, incrementa `erros[1]` ou `erros[2]`.
2. **Disparo na Última Pergunta (`renderer.js`)**:
   - Ao concluir a última pergunta (`indicePerguntaAtual >= perguntas.length - 1`), a função `finalizarJogo()` é acionada:
     ```javascript
     function finalizarJogo() {
       clearInterval(timerPerguntaInterval);
       clearInterval(timerJogoInterval);

       const dadosPlacar = {
         placar1: placar[1], placar2: placar[2], tempoJogoTotal,
         tempo1: tempoAcumulado[1], tempo2: tempoAcumulado[2],
         erros1: erros[1], erros2: erros[2],
       };
       localStorage.setItem("dadosPlacar", JSON.stringify(dadosPlacar));

       window.location.href = `placar.html?p1=${placar[1]}&p2=${placar[2]}&tempo=${tempoJogoTotal}&tempo1=${tempoAcumulado[1]}&tempo2=${tempoAcumulado[2]}&erros1=${erros[1]}&erros2=${erros[2]}`;
     }
     ```
3. **Recepção e Processamento (`placar.js`)**:
   - A página `placar.html` carrega e executa `placar.js`.
   - `placar.js` obtém os valores numéricos com `new URLSearchParams(window.location.search)`. Se a página tiver sido aberta diretamente sem query string, lê o objeto salvo em `localStorage.getItem("dadosPlacar")`.
4. **Resolução de Vitória e Exibição (`placar.js` -> `placar.html`)**:
   - Compara os pontos. Se houver empate, compara o tempo de resposta. Se ainda empatar, compara os erros.
   - Define a cor de fundo do `body` (cor do time vencedor, definida em `equipes.js`; gradiente pastel no empate).
   - Injeta os pontos com `font-size: 9rem` nos elementos `#placar-1` e `#placar-2`.
   - Preenche o selo de critério (`#subtitulo-criterio`) detalhando o motivo da vitória para os alunos e jogadores.
   - Aciona a animação de confetes em Canvas nas cores do time campeão.

---

## 6. Estrutura de Arquivos do Módulo Gabarito

```text
QuizGame/AppDesktop/Gabarito/AppElectron/
├── index.html        # Estrutura principal do Quiz (pergunta, alternativas, relógio, placar)
├── index.js          # Processo Principal do Electron (Janelas, Menus e Porta Serial)
├── inicio.html       # Tela inicial do app antes de carregar o jogo
├── placar.html       # Nova tela do placar final (sem estilos ou scripts inline)
├── placar.css        # Folha de estilos modular para o placar final
├── placar.js         # Lógica de desempate e animação de confetes em Canvas
├── renderer.js       # Processo de Renderização da partida e regras do quiz
├── style.css         # Estilos da tela de perguntas (index.html)
├── perguntas.json    # Banco de perguntas no formato JSON
└── package.json      # Configurações do projeto Electron
```

---

## 6. Como Executar o Projeto

1. Certifique-se de ter as dependências instaladas:
   ```bash
   cd "QuizGame/AppDesktop/Gabarito/AppElectron"
   npm install
   ```

2. Inicie a aplicação:
   ```bash
   npm start
   ```

3. **Atalhos do Teclado**:
   - **`F2`**: Painel de conexão: porta serial (ou simulação) e cor de cada botão.
   - **`F3`**: Selecionar e carregar o arquivo `perguntas.json`.
   - **`F5`**: Iniciar o jogo (abre `index.html`).
   - **`1` / `2`** (antes do turno): simulam o aperto do botão 1 ou do botão 2.
   - **`A` a `D`** ou **`1` a `4`** (durante a vez de uma equipe): selecionam a alternativa.
   - **`Ctrl+Enter`** (na partida): vai para a próxima pergunta, depois de concluída a atual.
   - **`Enter`** (na partida): confirma a resposta (não avança para a próxima pergunta).
   - **`Esc`** (na partida): pausa, com as opções **Continuar o jogo** (ou `Esc` de novo) e **Finalizar o jogo** (placar final com os pontos atuais). Congela cronômetros e sons e ignora os botões. Com o painel de conexão aberto, apenas o fecha.
   - **`Enter` / `Espaço` (na tela do placar)**: Reinicia a partida retornando à tela inicial.

4. **Testes**:
   - `npm test`: testes de cores e nomes das equipes (`test/equipes.test.js`).
   - `npm run test:e2e`: abre o app e joga com um Arduino falso (`test/e2e/`), cobrindo conexão, aperto, repassagem, tempo esgotado, atalhos de teclado, pausa e placar final. Requer Linux (porta serial virtual) e `python3`; leva cerca de 1 minuto. Para salvar capturas de tela, defina `QUIZ_FOTOS=/pasta/existente`.

---

## 📦 Gerar os executáveis

```bash
npm install
npm run dist          # Linux e Windows
npm run dist:linux    # só Linux
npm run dist:win      # só Windows
```

Os arquivos são criados em `dist/` (pasta fora do Git):

| Sistema | Arquivo | Como usar |
| :--- | :--- | :--- |
| Linux (64 bits) | `QuizGame-<versão>-linux-x86_64.AppImage` | Dê permissão de execução (`chmod +x`) e abra. Não precisa instalar nem da `libfuse2`. Para usar a placa, o usuário deve estar no grupo `dialout`. |
| Windows (64 bits) | `QuizGame-<versão>-windows-x64.zip` | Extraia a pasta inteira e abra `Quiz Game.exe`. Não precisa instalar. Como não tem assinatura digital, o SmartScreen pode avisar; use **Mais informações → Executar assim mesmo**. |

> **Não altere o formato do Windows sem testar com o Controle de Aplicativo Inteligente ativado.** Esse recurso do Windows 11 bloqueia programas sem assinatura e sem reputação, e não oferece a opção de executar assim mesmo. Com o alvo `portable`, o jogo era bloqueado. Com `zip`, `asar: false` e `signAndEditExecutable: false`, o `Quiz Game.exe` é uma cópia idêntica do `electron.exe` oficial, que o Windows aceita. Qualquer alteração no executável (ícone, metadados, assinatura própria ou o `app.asar`) muda esse arquivo. Para conferir, compare com `Get-FileHash` os arquivos `node_modules/electron/dist/electron.exe` e `dist/win-unpacked/Quiz Game.exe`.

O pacote leva apenas o `perguntas.json` como conjunto padrão. Os demais arquivos de perguntas devem ser copiados junto e abertos com **F3**.
