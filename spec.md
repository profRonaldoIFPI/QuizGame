# Especificação Técnica: Quiz Game (Electron + Arduino)

Este documento especifica o funcionamento do hardware (Arduino Uno) e do software (Aplicativo Desktop Electron), bem como o protocolo de comunicação serial entre ambos.

---

## 1. Funcionamento Geral do Sistema

O sistema é um jogo de Quiz rápido para dois jogadores ou times, um por botão (**botão 1** e **botão 2**). A cor de cada um (vermelho, azul, amarelo ou verde, sem repetir; padrão: vermelho e azul) é escolhida no painel de conexão e dá nome ao time. A sequência de funcionamento é a seguinte:

  1. **Configuração dos Tempos:** O apresentador pode configurar previamente (ou durante a partida) dois tempos através do menu `Jogo`, da tela inicial (`inicio.html`) ou dos badges no rodapé da tela de jogo (`index.html`):
     - **Tempo de Leitura (Aguardando):** Padrão de `5 segundos` (configurável de 1 a 60s).
     - **Tempo de Resposta:** Padrão de `30 segundos` (configurável de 5 a 300s).
  2. **Estado Aguardando (Leitura da Pergunta):** Quando uma pergunta é exibida, o jogo entra em fase de leitura pelo tempo configurado (ex: 5s). Durante esse período:
     - O aplicativo oculta as alternativas, exibe a contagem de leitura, pinta o fundo com um **gradiente pastel** entre as cores dos times e envia `"AGUARDAR"`.
     - O **anel de LED** exibe uma **animação multicolorida** e os **botões físicos permanecem travados**.
  3. **Disputa Liberada:** Ao fim da leitura:
     - O aplicativo revela as alternativas, dispara um **clarão branco**, deixa a borda do relógio branca com contorno escuro e envia `"LIBERAR"`. O fundo continua em gradiente.
     - O anel fica **branco** (um pulso e depois fixo), os botões são destravados e o Arduino responde `"PRONTO"`.
  4. **Acionamento do Botão:** O primeiro a pressionar (ou as teclas `1`/`2` na simulação):
     - Trava imediatamente o hardware contra novos apertos.
     - Acende o LED individual do botão e o anel inteiro na cor dele; o Arduino envia `"B1"` ou `"B2"`.
     - No aplicativo, toca a sirene, o fundo assume a **cor vibrante** do time e começa a contagem de resposta (com alerta `tictac.mp3` nos 10 segundos finais).
     - O app envia `"TURNO:equipe:restante:total"` no início e a cada segundo. O anel apaga **um LED por segundo** no sentido horário até apagar todos e depois acende um por segundo, na mesma ordem e sentido, repetindo o ciclo de 16 s **qualquer que seja o tempo configurado**.
  5. **Avaliação e Repassagem:** O jogador seleciona uma alternativa e o apresentador clica em `Confirma a resposta`:
     - **Resposta correta:** som de acerto, alternativa em verde, 1 ponto para o time e `"AGUARDAR"`.
     - **Erro ou tempo esgotado na 1ª tentativa (repassagem):** som de repassagem, fundo na cor do adversário e `"TURNO"` para o outro botão, com o anel recomeçando cheio.
     - **Erro ou tempo esgotado na 2ª tentativa:** ninguém pontua, a resposta correta é revelada e o app envia `"AGUARDAR"`.
  6. **Rodapé e Placar em Tempo Real:** Durante toda a partida, a barra inferior exibe o placar de cada equipe (com ajuste manual por clique esquerdo `+1` e clique direito `-1`), o cronômetro geral da partida e os indicadores de tempo de leitura, tempo de resposta, status serial e som (`Mute`).
  7. **Tela Final e Desempate (`placar.html`):** Após a última pergunta, o aplicativo exibe o placar final em tela cheia na cor do vencedor, com música de vitória (`sons/vitoria.mp3`) e animação contínua de confetes. Em caso de empate na pontuação, o desempate ocorre automaticamente por **menor tempo acumulado de resposta** e, persistindo o empate, por **menor número de erros**.

---

## 2. Especificação do Hardware (Arduino Uno)

O código roda em um **Arduino Uno** (ATmega328P) e reflete `Arduino/diagram.json`. Os botões operam por **interrupções de hardware**. O firmware não conhece nomes de cores: recebe os valores RGB do app.

### 2.1. Pinagem Utilizada (`Arduino/diagram.json` e `src/main.cpp`)
| Componente | ID no Wokwi | Pino Arduino | Tipo de Sinal | Notas / Configuração |
| :--- | :---: | :---: | :---: | :--- |
| **Botão 1** | `btn1` | `A0` | Entrada (`INPUT_PULLUP`) | Interrupção por mudança de pino `PCINT8` (`PCINT1_vect`) |
| **Botão 2** | `btn2` | `2` | Entrada (`INPUT_PULLUP`) | Interrupção externa `INT0` (`FALLING`) |
| **LED do botão 1** | `led1` | `A1` | Saída Digital | Resistor `r2` de 1kΩ |
| **LED do botão 2** | `led2` | `3` | Saída Digital | Resistor `r1` de 1kΩ |
| **Anel WS2812 (8 LEDs)** | `anel1:DIN` | `6` | Saída de dados | Alimentado por 5V/GND; brilho limitado a 60 de 255 |

Biblioteca: **Adafruit NeoPixel**. Animações não bloqueantes (`millis()`).

> **Nota sobre Áudio:** O circuito não utiliza buzzer físico; todos os efeitos sonoros são reproduzidos pelo aplicativo Desktop (`AppDesktop/sons/`).

### 2.2. Máquina de Estados do Arduino
* **Aguardando (`ESTADO_AGUARDANDO`)**: na inicialização, durante a leitura e após cada pergunta. LEDs individuais apagados, arco multicolorido girando no anel e botões travados.
* **Disputa Liberada (`ESTADO_LIBERADO`)**: após `"LIBERAR"`. Anel branco, botões destravados; responde `"PRONTO"`.
* **Travado / Turno (`ESTADO_TRAVADO`)**: após o primeiro aperto ou um `"TURNO"`. LED individual do time aceso e anel na cor dele. Com `p = (total - restante) mod 16`: se `p ≤ 8`, ficam acesos os LEDs de `p` a 7; senão, os de 0 a `p - 9` (`include/anel.h`).

---

## 3. Protocolo de Comunicação Serial

A comunicação ocorre via cabo USB (UART) com isolamento seguro no Electron (`preload.js` + `ipcMain`).

* **Configuração da Porta:** 9600 bps, 8 data bits, sem paridade, 1 stop bit; linhas terminadas em `\r\n`.
* **Conexão:** como o Uno costuma reiniciar ao abrir a porta, o app só envia as cores quando recebe `ONLINE` (e pede `OLA` 2 s após abrir). A cada `ONLINE`, reenvia as cores e o estado atual da rodada.

### 3.1. Mensagens Enviadas pelo Arduino (Saídas)
| Mensagem | Descrição |
| :--- | :--- |
| `ONLINE` | Placa pronta (boot ou resposta a `OLA`). |
| `PRONTO` | Disputa liberada. |
| `B1` / `B2` | Botão que foi pressionado primeiro. |

### 3.2. Mensagens Recebidas pelo Arduino (Entradas)
Mensagens incompletas ou fora da faixa são ignoradas.

| Comando | Ação no Arduino | Resposta |
| :--- | :--- | :--- |
| `OLA` | Apresenta-se. | `ONLINE` |
| `CORES:r,g,b,r,g,b` | Define as cores dos botões 1 e 2. | |
| `AGUARDAR` (ou `APAGAR`, `SILENCIAR`) | Trava os botões e inicia a animação multicolorida. | |
| `LIBERAR` (ou `L`, `REINICIAR`) | Destrava os botões e acende o anel em branco. | `PRONTO` |
| `TURNO:equipe:restante:total` | Trava os botões, acende o LED da equipe (1 ou 2) e desenha a contagem. | |

---

```mermaid
sequenceDiagram
    autonumber
    actor Jogador
    participant Arduino
    participant App as Aplicativo Desktop

    Note over App, Arduino: 0. Conexão
    Arduino->>App: "ONLINE"
    App->>Arduino: "CORES:r,g,b,r,g,b" e estado atual

    Note over App, Arduino: 1. Fase de Leitura da Pergunta (Aguardando)
    App->>Arduino: "AGUARDAR"
    Note over Arduino: Trava botões e anima o anel
    Note over App: Fundo em gradiente pastel, alternativas ocultas

    Note over App, Arduino: 2. Liberação da Disputa
    App->>Arduino: "LIBERAR"
    Note over Arduino: Destrava botões e acende branco
    Arduino->>App: "PRONTO"

    Note over Jogador, Arduino: 3. Disputa pelo Botão
    Jogador->>Arduino: Pressiona botão 1 (A0) ou 2 (pino 2)
    Arduino->>App: "B1" ou "B2"
    loop A cada segundo do turno
        App->>Arduino: "TURNO:equipe:restante:total"
    end

    Note over App, Arduino: 4. Conclusão ou Repassagem
    alt Erro na 1ª tentativa (repassagem)
        App->>Arduino: "TURNO" da equipe adversária
    else Acerto ou 2º erro
        App->>Arduino: "AGUARDAR"
    end
```

---

## 4. Especificação do Aplicativo (Desktop Electron)

### 4.1. Integração Serial e Modo Simulação (`index.js` e `preload.js`)
- **Teclado na partida:** durante o turno, `A`, `B`, `C`... ou `1`, `2`, `3`... selecionam a alternativa (antes dele, `1` e `2` simulam os botões); `Enter` confirma; `Ctrl+Enter` avança depois de concluída a pergunta; `Esc` pausa (cronômetros e sons congelados, botões ignorados), com **Continuar o jogo** ou **Finalizar o jogo** (placar final com os pontos atuais).
1. **Painel de Conexão (`F2`, `conexao.js`):** Disponível em todas as telas, inclusive durante a partida. Reúne a porta serial (ou **Simulação, teclas `1` e `2`**), a cor de cada botão (sem repetir) e a prévia do fundo. As cores são salvas quando a conexão dá certo; nomes, telas, placar final e anel seguem a escolha (`equipes.js`).
2. **Isolamento de Contexto:** Toda comunicação entre o processo principal (`index.js`) e as páginas (`inicio.html`, `index.html`, `placar.html`) passa pela ponte segura `window.quizAPI` exposta via `contextBridge` em `preload.js`.

### 4.2. Formato do Arquivo de Perguntas (`perguntas.json`)
As perguntas e respostas são carregadas automaticamente do arquivo `perguntas.json` na inicialização (ou de qualquer arquivo JSON selecionado via `F3`):

```json
[
  {
    "pergunta": "Qual é a capital do Brasil?",
    "respostas": [
      "São Paulo",
      "Rio de Janeiro",
      "Brasília",
      "Salvador"
    ],
    "respostaCorreta": 2
  }
]
```

**Requisitos do arquivo:**
- A chave `respostaCorreta` deve conter o índice (`0-based`) da resposta correta no array `respostas`.
