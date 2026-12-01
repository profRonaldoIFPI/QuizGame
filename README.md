# Quiz Game: jogo de perguntas e respostas com botões físicos (Arduino + Electron)

Projeto desenvolvido na disciplina de **Tópicos Especiais em Inovação (TEI 4301_2026)** do Instituto Federal do Piauí (IFPI).

<table>
  <tr>
    <td align="center"><img src="QuizGame_v1.jpeg" width="600" alt="Prototipo do Quiz Game"></td>
    <td align="center"><img src="QuizGame_tela.png" width="400" alt="Tela da aplicação Quiz Game"></td>
  </tr>
</table>

---

## 📝 Resumo

O Quiz Game é um jogo educativo de perguntas e respostas, no estilo "passa ou repassa", para duas equipes. Ele integra um circuito eletrônico baseado em Arduino a um aplicativo de computador desenvolvido com Electron. Cada equipe disputa a vez por meio de um botão físico. O microcontrolador usa interrupções de hardware para identificar o primeiro acionamento e bloquear o adversário. O aplicativo apresenta as perguntas, controla os tempos, toca efeitos sonoros e apura o placar. Um anel com oito LEDs coloridos indica visualmente cada fase da rodada. Os dois lados se comunicam pela porta USB, por meio de um protocolo serial em formato de texto.

**Palavras-chave:** Arduino. Electron. Interrupção de hardware. Comunicação serial. Jogo educativo.

## 🎯 Objetivo

Oferecer uma ferramenta para dinâmicas de sala de aula que decida com rapidez qual equipe respondeu primeiro e que integre, em um único projeto, conteúdos de eletrônica, programação de sistemas embarcados e desenvolvimento de aplicativos.

---

## ⬇️ Baixar o jogo

> **Versão 0.8 (protótipo).** Para a versão 1.0, ainda está previsto um editor de perguntas e respostas, para criar bancos sem precisar escrever em JSON. O circuito usa uma placa Arduino UNO R3 comercial, e ainda será desenvolvida uma placa mais barata.

| Sistema | Download | Tamanho |
| :--- | :--- | :---: |
| Windows (64 bits) | [QuizGame-0.8.0-windows-x64.zip](https://github.com/profRonaldoIFPI/QuizGame/releases/download/v0.8/QuizGame-0.8.0-windows-x64.zip) | cerca de 112 MB |
| Linux (64 bits) | [QuizGame-0.8.0-linux-x86_64.AppImage](https://github.com/profRonaldoIFPI/QuizGame/releases/download/v0.8/QuizGame-0.8.0-linux-x86_64.AppImage) | cerca de 100 MB |

Não é preciso instalar o aplicativo nem o Node.js.

### Windows

1. Baixe o arquivo `.zip`.
2. Clique nele com o botão direito, escolha **Extrair Tudo** e confirme. Não abra o jogo de dentro do `.zip`.
3. Na pasta extraída, abra `Quiz Game.exe` com dois cliques. Mantenha o arquivo nessa pasta, junto dos demais.
4. O arquivo não tem assinatura digital. Se o Windows SmartScreen exibir um aviso, clique em **Mais informações** e depois em **Executar assim mesmo**.

Em computadores com o **Controle de Aplicativo Inteligente** do Windows 11 ativado, use o pacote `.zip` deste projeto sem renomear nem modificar o conteúdo dos arquivos. O antigo executável portátil (`.exe`) era bloqueado por esse recurso. Não é preciso desativar a proteção.

### Linux

Abra um terminal na pasta do download, dê permissão de execução ao arquivo e execute-o:

```bash
chmod +x QuizGame-0.8.0-linux-x86_64.AppImage
./QuizGame-0.8.0-linux-x86_64.AppImage
```

Não é necessário instalar a `libfuse2`.

Para usar os botões físicos, o usuário precisa de acesso à porta USB. Adicione-o ao grupo `dialout` com o comando abaixo, depois encerre a sessão e entre novamente:

```bash
sudo usermod -aG dialout $USER
```

### Primeiros passos

1. Tecle `F2` para conectar os botões ou escolher a simulação. Na simulação, as teclas `1` e `2` fazem o papel dos botões, e o circuito não é necessário.
2. Tecle `F3` para abrir um arquivo de perguntas.
3. Tecle `F5` para iniciar o jogo.

Para jogar com o circuito, o firmware precisa estar [gravado no Arduino](#1-gravar-o-arduino).

Os pacotes trazem apenas o conjunto de perguntas padrão (`perguntas.json`). Os outros arquivos `.json` de perguntas estão na pasta [AppDesktop](AppDesktop/): baixe o que quiser usar e abra-o com `F3`. Os arquivos `package.json` e `package-lock.json` não são bancos de perguntas.

---

## 🕹️ Como o jogo funciona

| Etapa | O que acontece na tela | O que mostra o anel de LED |
| :--- | :--- | :--- |
| 1. Leitura | A pergunta aparece com as alternativas ocultas (padrão: 5 s) | Arco-íris girando; botões travados |
| 2. Liberação | As alternativas aparecem | Pulso branco e depois branco fixo; botões liberados |
| 3. Disputa | O primeiro botão acionado define a equipe da vez; toca uma sirene | Cor da equipe |
| 4. Resposta | Contagem regressiva (padrão: 30 s) sobre um fundo na cor da equipe | Contagem em forma de relógio, um LED por segundo |
| 5. Repassagem | Se houver erro ou o tempo acabar, a vez passa à outra equipe | Cor da equipe adversária |
| 6. Resultado | Ao final, o placar aponta a equipe vencedora | Arco-íris |

**Critérios de vitória, nesta ordem:** maior pontuação; menor tempo acumulado de resposta; menor número de erros. Se tudo for igual, há empate.

**Cores das equipes:** vermelho, azul, amarelo ou verde, em qualquer par sem repetição.

### Atalhos de teclado

| Tecla | Função |
| :--- | :--- |
| `A` a `D` ou `1` a `4` | Selecionam a alternativa (durante a vez de uma equipe) |
| `Enter` | Confirma a resposta |
| `Ctrl` + `Enter` | Avança para a próxima pergunta, depois de concluída a atual |
| `Esc` | Pausa o jogo, com as opções de continuar ou finalizar |
| `1` e `2` (antes do turno) | Simulam os botões físicos, para jogar sem o circuito |
| `F2` / `F3` / `F5` | Conectar os botões / abrir perguntas / iniciar o jogo |
| `M` | Liga ou desliga o som |
| `Ctrl` + `+` / `-` / `0` | Aumenta, diminui ou restaura o tamanho da fonte |
| `F11` / `F12` | Tela cheia / sair |

---

## 🧩 Arquitetura do sistema

```mermaid
flowchart LR
    B["2 botões físicos"] --> A["Arduino UNO R3<br/>firmware em C++"]
    A --> L["2 LEDs e anel WS2812"]
    A <-->|"USB serial, 9600 bps"| M["Processo principal<br/>Electron + Node.js"]
    M <-->|"IPC pelo preload"| R["Interface<br/>HTML + CSS + JavaScript"]
    Q["Perguntas em JSON"] --> M
```

---

## 🔧 Tecnologias utilizadas

### 1. Hardware

| Componente | Quantidade | Função |
| :--- | :---: | :--- |
| Placa Arduino UNO R3 (microcontrolador ATmega328P) | 1 | Lê os botões, controla os LEDs e se comunica com o computador |
| Botão de pressão (*push button*) | 2 | Acionamento de cada equipe |
| LED comum | 2 | Indica a equipe da vez |
| Resistor de 1 kΩ | 2 | Limita a corrente de cada LED comum |
| Anel de 8 LEDs endereçáveis WS2812 | 1 | Mostra as fases do jogo e a contagem do tempo |
| *Protoboard*, fios de ligação e cabo USB | — | Montagem, alimentação e comunicação |

A placa Arduino UNO R3 é baseada no microcontrolador ATmega328P (Arduino, 2026), de 8 bits, da família AVR (Atmel Corporation, 2015). Cada LED do modelo WS2812B reúne o circuito de controle e os elementos vermelho, verde e azul no mesmo encapsulamento. Os LEDs são ligados em cascata e comandados por uma única linha de dados (Worldsemi, [2013?]). Por isso, o anel inteiro usa apenas um pino do Arduino.

| Ligação | Pino do Arduino |
| :--- | :---: |
| Botão 1 / LED 1 | `A0` / `A1` |
| Botão 2 / LED 2 | `2` / `3` |
| Entrada de dados do anel (DIN) | `6` |

As [caixas impressas em 3D](Caixas3D/README.md) dos botões são um *remix*, feito com o OpenSCAD, do modelo *Arcade Button Box* (Gesichtsschnitzel, [2026?]). Na caixa do controlador (Arduino), foram aproveitados apenas os mesmos raios dos cantos, para formar um conjunto.

### 2. Firmware (programa gravado no Arduino)

| Tecnologia | Versão | Uso no projeto |
| :--- | :--- | :--- |
| C++ com o *framework* Arduino | AVR 5.3.0 | Linguagem e bibliotecas básicas do firmware |
| PlatformIO | Core 6.2.0; plataforma `atmelavr` 5.2.0 | Compilação, dependências e gravação na placa |
| Biblioteca Adafruit NeoPixel | 1.15.5 | Controle do anel WS2812 |
| Wokwi | — | Esquema do circuito virtual (`diagram.json`) para simulação |

* **Interrupções de hardware:** o botão 2 usa a interrupção externa `INT0`, configurada com `attachInterrupt()` (Arduino, [2026?]). O botão 1 usa a interrupção por mudança de pino (`PCINT8`) do ATmega328P (Atmel Corporation, 2015). No primeiro acionamento, o programa trava a disputa e impede o registro do outro botão. Como reforço, o laço principal também lê os botões enquanto a disputa está liberada.
* **Tratamento de repique (*debounce*):** o programa exige um intervalo mínimo de 50 ms entre disparos.
* **Máquina de estados:** o firmware alterna entre *aguardando*, *liberado* e *travado*.
* **Animações sem bloqueio:** o tempo é medido com `millis()`, sem a função `delay()`, para que a placa continue atendendo aos botões e à porta serial.
* **Programação do anel:** a biblioteca Adafruit NeoPixel (Adafruit Industries, [2026?]) define a cor de cada LED. O brilho é limitado a 60, em uma escala de 0 a 255, para reduzir o consumo pela USB (Burgess, 2013).
* **Ferramentas:** o projeto é compilado com o PlatformIO (PlatformIO, [2026?]) e inclui o circuito para o simulador Wokwi (Wokwi, [2026?]).

### 3. Comunicação serial

A placa e o computador trocam mensagens de texto pela USB, a **9600 bps**. No computador, a biblioteca Node SerialPort abre a porta e separa as mensagens recebidas linha por linha (SerialPort, [2026?]).

| Sentido | Mensagem | Significado |
| :--- | :--- | :--- |
| Arduino → aplicativo | `ONLINE` | Placa pronta |
| Arduino → aplicativo | `PRONTO` | Disputa liberada |
| Arduino → aplicativo | `B1` / `B2` | Botão acionado primeiro |
| Aplicativo → Arduino | `OLA` | Pede que a placa se identifique |
| Aplicativo → Arduino | `CORES:r,g,b,r,g,b` | Cores das duas equipes |
| Aplicativo → Arduino | `AGUARDAR` | Trava os botões e exibe o arco-íris |
| Aplicativo → Arduino | `LIBERAR` | Libera a disputa |
| Aplicativo → Arduino | `TURNO:equipe:restante:total` | Atualiza a contagem no anel |

O Arduino não precisa conhecer o nome das cores: o aplicativo envia os valores RGB. Assim, é possível trocar as cores das equipes sem regravar a placa.

### 4. Aplicativo de computador

| Tecnologia | Versão | Uso no projeto |
| :--- | :--- | :--- |
| Electron | 35.0.0 (Chromium 134 e Node.js 22.14.0) | Criação do aplicativo para computador com tecnologias da *web* |
| Node.js | 22.14.0, incluído no Electron | Acesso a arquivos e à porta serial |
| `serialport` e `@serialport/parser-readline` | 13.0.0 | Comunicação com o Arduino |
| HTML | HTML5 | Estrutura das telas |
| CSS | CSS3 | Leiaute, cores das equipes, gradientes e animações |
| JavaScript | — | Regras do jogo e interação |
| JSON | — | Arquivos de perguntas e respostas |
| npm | — | Gerenciamento das dependências e execução de comandos |

**Arquitetura de processos.** No Electron, o processo principal roda em ambiente Node.js e gerencia janelas e menus; os processos de renderização exibem a interface com tecnologias da *web* (Electron, [2026?]b). Os dois se comunicam por mensagens (IPC). Um *script* de pré-carregamento (*preload*) usa o isolamento de contexto para oferecer à interface apenas as funções necessárias (Electron, [2026?]a). No projeto, a porta serial e os arquivos ficam no processo principal (OpenJS Foundation, [2026?]; SerialPort, [2026?]).

**Interface.** As telas são construídas com HTML (MDN Web Docs, [2026?]c), CSS (MDN Web Docs, [2026?]b) e JavaScript (MDN Web Docs, [2026?]e), com os seguintes recursos:

* **Áudio:** oito arquivos MP3, reproduzidos com o elemento `HTMLAudioElement` (MDN Web Docs, [2026?]d).
* **Confetes na tela final:** desenhados com a Canvas API (MDN Web Docs, [2026?]a).
* **Preferências:** cores, tempos, som e tamanho da fonte são salvos com `localStorage` (MDN Web Docs, [2026?]f).

**Banco de perguntas.** As perguntas ficam em arquivos JSON, formato de texto para troca de dados estruturados (Bray, 2017). Cada pergunta tem o enunciado, a lista de alternativas e a posição da resposta correta, contada a partir de zero:

```json
[
  {
    "pergunta": "Qual conceito sociológico descreve a condição em que o trabalhador não se reconhece no produto do seu trabalho?",
    "respostas": ["Mais-valia", "Alienação", "Luta de classes", "Fetichismo da mercadoria"],
    "respostaCorreta": 1
  }
]
```

### 5. Testes e distribuição

| Tecnologia | Uso no projeto |
| :--- | :--- |
| `node:test` (módulo do Node.js) | Testes das cores e dos nomes das equipes |
| Testes de ponta a ponta | Controlam o aplicativo pelo protocolo de depuração do Chrome |
| Python, com o módulo `pty` | Simula um Arduino por uma porta serial virtual, no Linux (Python Software Foundation, [2026?]) |
| Compilador `g++` | Testa no computador a lógica do anel de LED, sem a placa |
| electron-builder 26.18.0 | Gera os pacotes de distribuição (electron-builder, [2026?]) |
| Git e GitHub | Controle de versões (Chacon; Straub, 2014) e hospedagem do código |

O npm (npm, [2026?]) instala as dependências. São gerados um arquivo **AppImage** para Linux e um arquivo **ZIP** com o aplicativo para Windows, ambos de 64 bits. Nenhum deles precisa ser instalado.

---

## 📂 Estrutura do projeto

```text
QuizGame/
├── README.md              # Este documento
├── spec.md                # Especificação técnica
├── docs/                  # Documentos de desenvolvimento
│   ├── historico-desenvolvimento.md  # Marcos e tarefas concluídas
│   └── superpowers/       # Especificações e planos
├── Caixas3D/              # Modelos das caixas para impressão 3D
├── Arduino/               # Firmware
│   ├── src/main.cpp       # Interrupções, estados, animações e serial
│   ├── include/anel.h     # Lógica do anel e leitura dos comandos
│   ├── test/host/         # Teste executado no computador
│   ├── platformio.ini     # Configuração do PlatformIO
│   ├── diagram.json       # Circuito virtual do Wokwi
│   └── README.md          # Documentação do circuito
└── AppDesktop/            # Aplicativo Electron
    ├── index.js           # Processo principal e porta serial
    ├── preload.js         # Ponte segura entre os processos
    ├── inicio.html        # Tela inicial
    ├── index.html         # Tela do jogo (lógica em renderer.js)
    ├── placar.html        # Placar final (lógica em placar.js)
    ├── conexao.js         # Painel de porta serial e cores
    ├── equipes.js         # Cores e nomes das equipes
    ├── audio.js           # Sons e tamanho da fonte
    ├── sons/              # Efeitos sonoros em MP3
    ├── *.json             # Bancos de perguntas e arquivos do npm
    ├── test/              # Testes automatizados
    └── README.md          # Documentação do aplicativo
```

---

## 🚀 Como executar

### 1. Gravar o Arduino
Com o PlatformIO instalado e a placa conectada:
```bash
cd Arduino
pio run --target upload
```
A pinagem completa e a simulação estão no [README do Arduino](Arduino/README.md).

### 2. Abrir o aplicativo
Com o Node.js instalado:
```bash
cd AppDesktop
npm install
npm start
```

No aplicativo, use `F2` para conectar os botões (ou escolher a simulação), `F3` para abrir um arquivo de perguntas e `F5` para iniciar. No Linux, o usuário precisa estar no grupo `dialout` para acessar a placa.

### 3. Gerar os pacotes de distribuição
```bash
cd AppDesktop
npm run dist
```
São criados o AppImage do Linux e o ZIP do Windows em `AppDesktop/dist/`. Para gerar só um deles, use `npm run dist:linux` ou `npm run dist:win`. Veja os detalhes no [README do aplicativo](AppDesktop/README.md).

---

## 🗒️ Histórico de desenvolvimento

Os marcos do projeto e as tarefas concluídas estão no [histórico de desenvolvimento](docs/historico-desenvolvimento.md).

---

## 📚 Referências

ADAFRUIT INDUSTRIES. **Adafruit_NeoPixel**: Arduino library for controlling single-wire LED pixels (NeoPixel, WS2812, etc.). [*S. l.*]: GitHub, [2026?]. Disponível em: https://github.com/adafruit/Adafruit_NeoPixel. Acesso em: 26 nov. 2026.

ARDUINO. **Arduino UNO R3**: user manual: SKU A000066. [*S. l.*]: Arduino, 2026. Disponível em: https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf. Acesso em: 26 nov. 2026.

ARDUINO. **attachInterrupt()**. [*S. l.*]: Arduino, [2026?]. Disponível em: https://docs.arduino.cc/language-reference/en/functions/external-interrupts/attachInterrupt/. Acesso em: 26 nov. 2026.

ATMEL CORPORATION. **ATmega328P**: 8-bit AVR microcontroller with 32K bytes in-system programmable flash: datasheet. Rev. 7810D. San Jose: Atmel, 2015. Disponível em: https://ww1.microchip.com/downloads/en/DeviceDoc/Atmel-7810-Automotive-Microcontrollers-ATmega328P_Datasheet.pdf. Acesso em: 26 nov. 2026.

BRAY, Tim (ed.). **RFC 8259**: the JavaScript Object Notation (JSON) data interchange format. [*S. l.*]: Internet Engineering Task Force, 2017. Disponível em: https://www.rfc-editor.org/rfc/rfc8259.html. Acesso em: 26 nov. 2026.

BURGESS, Phillip. **Adafruit NeoPixel Überguide**. [*S. l.*]: Adafruit Learning System, 2013. Disponível em: https://learn.adafruit.com/adafruit-neopixel-uberguide. Acesso em: 26 nov. 2026.

CHACON, Scott; STRAUB, Ben. **Pro Git**. 2. ed. [*S. l.*]: Apress, 2014. Disponível em: https://git-scm.com/book/en/v2. Acesso em: 26 nov. 2026.

ELECTRON. **Context isolation**. [*S. l.*]: OpenJS Foundation, [2026?]a. Disponível em: https://www.electronjs.org/docs/latest/tutorial/context-isolation. Acesso em: 26 nov. 2026.

ELECTRON. **Process model**. [*S. l.*]: OpenJS Foundation, [2026?]b. Disponível em: https://www.electronjs.org/docs/latest/tutorial/process-model. Acesso em: 26 nov. 2026.

ELECTRON-BUILDER. **electron-builder**. [*S. l.*], [2026?]. Disponível em: https://www.electron.build/. Acesso em: 26 nov. 2026.

GESICHTSSCHNITZEL. **Arcade button box**. [*S. l.*]: MakerWorld, [2026?]. Disponível em: https://makerworld.com/pt/models/2773704-arcade-button-box?from=search#profileId-3081542. Acesso em: 27 nov. 2026.

MDN WEB DOCS. **Canvas API**. [*S. l.*]: Mozilla, [2026?]a. Disponível em: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API. Acesso em: 26 nov. 2026.

MDN WEB DOCS. **CSS**: Cascading Style Sheets. [*S. l.*]: Mozilla, [2026?]b. Disponível em: https://developer.mozilla.org/en-US/docs/Web/CSS. Acesso em: 26 nov. 2026.

MDN WEB DOCS. **HTML**: HyperText Markup Language. [*S. l.*]: Mozilla, [2026?]c. Disponível em: https://developer.mozilla.org/en-US/docs/Web/HTML. Acesso em: 26 nov. 2026.

MDN WEB DOCS. **HTMLAudioElement**. [*S. l.*]: Mozilla, [2026?]d. Disponível em: https://developer.mozilla.org/en-US/docs/Web/API/HTMLAudioElement. Acesso em: 26 nov. 2026.

MDN WEB DOCS. **JavaScript**. [*S. l.*]: Mozilla, [2026?]e. Disponível em: https://developer.mozilla.org/en-US/docs/Web/JavaScript. Acesso em: 26 nov. 2026.

MDN WEB DOCS. **Window**: localStorage property. [*S. l.*]: Mozilla, [2026?]f. Disponível em: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage. Acesso em: 26 nov. 2026.

NPM. **About npm**. [*S. l.*]: npm, [2026?]. Disponível em: https://docs.npmjs.com/about-npm. Acesso em: 26 nov. 2026.

OPENJS FOUNDATION. **About Node.js®**. [*S. l.*]: OpenJS Foundation, [2026?]. Disponível em: https://nodejs.org/en/about. Acesso em: 26 nov. 2026.

PLATFORMIO. **What is PlatformIO?** [*S. l.*]: PlatformIO, [2026?]. Disponível em: https://docs.platformio.org/en/latest/what-is-platformio.html. Acesso em: 26 nov. 2026.

PYTHON SOFTWARE FOUNDATION. **pty**: pseudo-terminal utilities. [*S. l.*]: Python Software Foundation, [2026?]. Disponível em: https://docs.python.org/3/library/pty.html. Acesso em: 26 nov. 2026.

SERIALPORT. **About SerialPort**. [*S. l.*]: Node SerialPort, [2026?]. Disponível em: https://serialport.io/docs/. Acesso em: 26 nov. 2026.

WOKWI. **Welcome to Wokwi!** [*S. l.*]: Wokwi, [2026?]. Disponível em: https://docs.wokwi.com/. Acesso em: 26 nov. 2026.

WORLDSEMI. **WS2812B**: intelligent control LED integrated light source. [*S. l.*]: Worldsemi, [2013?]. Disponível em: https://cdn-shop.adafruit.com/datasheets/WS2812B.pdf. Acesso em: 26 nov. 2026.
