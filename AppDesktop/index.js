/**
 * ============================================================================
 * PROJETO: Quiz Game Desktop (Electron + Arduino)
 * ARQUIVO: index.js (Processo Principal / Main Process)
 * ============================================================================
 * 
 * OBJETIVO DIDÁTICO / CONTEÚDO DE AULA:
 * O Processo Principal (Main Process) é o ponto de entrada da aplicação Electron.
 * Ele executa em um ambiente Node.js completo e possui privilégios para:
 * 1. Criar e gerenciar o ciclo de vida das janelas nativas (BrowserWindow).
 * 2. Acessar o sistema operacional, arquivos (fs) e hardware externo (SerialPort / Arduino).
 * 3. Definir menus nativos da aplicação (Menu) e caixas de diálogo do sistema (dialog).
 * 4. Atuar como servidor central de eventos via IPC (ipcMain), trocando dados
 *    de forma segura com o processo de renderização através do Preload Script (preload.js).
 * ============================================================================
 */

// Módulos nativos do Electron
const { app, BrowserWindow, Menu, dialog, ipcMain } = require("electron");

// Módulos para comunicação via porta serial (USB/Arduino)
const { SerialPort } = require("serialport");
const { ReadlineParser } = require("@serialport/parser-readline");

// Módulos nativos do Node.js para leitura de arquivos e resolução de caminhos
const fs = require("fs");
const path = require("path");

// ============================================================================
// 1. VARIÁVEIS GLOBAIS DE ESTADO DO PROCESSO PRINCIPAL
// ============================================================================

// Referência global da janela principal (evita que o Garbage Collector feche a janela)
let mainWindow = null;

// Objeto da porta serial ativa conectada ao Arduino
let port = null;

// Comando com as cores dos botões e último estado enviado (reenviados em "ONLINE")
let comandoCores = null;
let ultimoEstado = "AGUARDAR";

// Flag que indica se a conexão serial está estabelecida (física ou simulada)
let portaConectada = false;

// Nome ou caminho da porta serial selecionada (ex: "COM3" no Windows, "/dev/ttyUSB0" no Linux ou "Simulada")
let portaNome = "Simulada (Teclas 1 / 2)";

// Armazena em memória o array com as perguntas carregadas do arquivo JSON
let perguntasCarregadas = null;

// Nome do arquivo de perguntas atualmente carregado
let arquivoPerguntasNome = "";

/**
 * Carrega automaticamente o arquivo local `perguntas.json` como fallback padrão
 * caso nenhum arquivo externo tenha sido selecionado pelo usuário.
 */
function carregarPerguntasPadrao() {
  try {
    const caminhoPadrao = path.join(__dirname, "perguntas.json");
    if (fs.existsSync(caminhoPadrao)) {
      const conteudo = fs.readFileSync(caminhoPadrao, "utf-8");
      const parsed = JSON.parse(conteudo);
      if (Array.isArray(parsed) && parsed.length > 0) {
        perguntasCarregadas = parsed;
        arquivoPerguntasNome = "perguntas.json (Padrão)";
        console.log(`Perguntas padrão carregadas automaticamente (${parsed.length} questões).`);
      }
    }
  } catch (err) {
    console.warn("Não foi possível carregar o perguntas.json padrão:", err.message);
  }
}

/**
 * Retorna um objeto resumindo o estado atual da conexão serial e das perguntas.
 */
function obterStatusAtual() {
  return {
    portaConectada,
    portaNome,
    fisicaAberta: Boolean(port && port.isOpen),
    totalPerguntas: Array.isArray(perguntasCarregadas) ? perguntasCarregadas.length : 0,
    arquivoPerguntasNome: arquivoPerguntasNome || "Nenhum",
  };
}

/**
 * Notifica a janela de renderização sobre mudanças no status da conexão ou perguntas.
 */
function notificarStatus() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("status-atualizado", obterStatusAtual());
  }
}

// ============================================================================
// 2. FUNÇÃO DE TRANSMISSÃO SERIAL (ELECTRON -> ARDUINO)
// ============================================================================

/**
 * Envia uma mensagem de texto (string) para o Arduino através da porta serial.
 * Adiciona o terminador "\r\n" ao final para que a leitura no Arduino (Serial.readStringUntil) funcione.
 * 
 * @param {string} mensagem - Comando a ser enviado (ex: "LIBERAR", "AGUARDAR", "TURNO:1:12:30").
 */
function enviarSerial(mensagem) {
  const cmd = (mensagem || "").trim().toUpperCase();

  // Memoriza o estado da rodada para reenviá-lo caso a placa reinicie
  if (cmd === "AGUARDAR" || cmd === "LIBERAR" || cmd.startsWith("TURNO:")) {
    ultimoEstado = cmd;
  }

  // Se existir uma porta física aberta, escreve diretamente nela
  if (port && port.isOpen) {
    port.write(cmd + "\r\n", (err) => {
      if (err) {
        console.error("Erro ao enviar via serial:", err.message);
      } else {
        console.log("Enviado via serial:", cmd);
      }
    });
  } 
  // Caso esteja no modo de simulação/teste (sem hardware físico aberto)
  else {
    if (portaConectada) {
      console.log("[SIMULAÇÃO SERIAL] Enviado:", cmd);
    }
    // Simula o retorno de confirmação "PRONTO" do Arduino ao liberar a rodada
    if (cmd === "L" || cmd === "LIBERAR" || cmd === "REINICIAR") {
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("serial-mensagem", "PRONTO");
        }
      }, 30);
    }
  }
}

/**
 * Trata uma linha recebida do Arduino.
 * "ONLINE" significa que a placa acabou de ligar (ou respondeu a "OLA"):
 * reenviamos as cores e o estado atual. As demais linhas vão para a interface.
 */
function tratarLinhaArduino(msg) {
  if (msg === "ONLINE") {
    if (comandoCores) enviarSerial(comandoCores);
    enviarSerial(ultimoEstado);
    return;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("serial-mensagem", msg);
  }
}

/** Fecha a porta física atual (se houver) sem alterar o status exibido. */
function fecharPortaAtual() {
  const antiga = port;
  port = null;
  if (antiga && antiga.isOpen) antiga.close();
}

/**
 * Conecta à porta escolhida no painel (ou ativa a simulação) e envia as cores.
 * @param {string} caminho - Caminho da porta serial ou "SIMULACAO".
 * @param {string} cores - Comando "CORES:r,g,b,r,g,b".
 */
async function conectarPorta(caminho, cores) {
  if (caminho === "SIMULACAO") {
    fecharPortaAtual();
    comandoCores = cores;
    portaConectada = true;
    portaNome = "Simulada (Teclas 1 / 2)";
  } else if (port && port.isOpen && port.path === caminho) {
    // Mesma porta: não reabre (isso reiniciaria a placa), apenas troca as cores
    comandoCores = cores;
    enviarSerial(cores);
  } else {
    let nova;
    try {
      nova = new SerialPort({ path: caminho, baudRate: 9600, autoOpen: false });
      await new Promise((resolve, reject) => nova.open((err) => (err ? reject(err) : resolve())));
    } catch (err) {
      return { ok: false, erro: err.message, status: obterStatusAtual() };
    }

    fecharPortaAtual();
    port = nova;
    comandoCores = cores;

    // Eventos de uma porta já substituída são ignorados
    nova.on("error", (err) => {
      if (port !== nova) return;
      dialog.showErrorBox("Erro na Porta Serial", err.message);
      portaConectada = false;
      portaNome = "Erro / Desconectada";
      notificarStatus();
    });
    nova.on("close", () => {
      if (port !== nova) return;
      portaConectada = false;
      portaNome = "Desconectada";
      notificarStatus();
    });
    nova.pipe(new ReadlineParser({ delimiter: "\r\n" })).on("data", (data) => {
      if (port === nova) tratarLinhaArduino(data.toString().trim());
    });

    // Se a placa não reiniciar ao abrir a porta, pedimos que ela se apresente
    setTimeout(() => {
      if (port === nova) enviarSerial("OLA");
    }, 2000);

    portaConectada = true;
    portaNome = caminho;
  }

  notificarStatus();
  return { ok: true, status: obterStatusAtual() };
}

// ============================================================================
// 3. CRIAÇÃO E CONFIGURAÇÃO DA JANELA PRINCIPAL
// ============================================================================

/**
 * Cria a instância da janela do navegador (BrowserWindow) onde as páginas HTML
 * serão renderizadas, utilizando Preload Script e isolamento de contexto.
 */
const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 720,
    backgroundColor: "#1e272e",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Inicia carregando a tela de boas-vindas com instruções e controles (inicio.html)
  mainWindow.loadFile("inicio.html");
};

// ============================================================================
// 4. AÇÕES DE MENU E CONTROLE DA APLICAÇÃO
// ============================================================================

// A escolha de porta e cores é feita no painel da própria interface (conexao.js)
function acaoConectarBotoes() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("abrir-painel-conexao");
  }
}

async function acaoAbrirPerguntas() {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Abrir arquivo de perguntas JSON",
      filters: [{ name: "JSON Files", extensions: ["json"] }],
      properties: ["openFile"],
    });

    if (!result.canceled && result.filePaths.length > 0) {
      const filePath = result.filePaths[0];
      const fileContent = fs.readFileSync(filePath, "utf-8");
      const parsed = JSON.parse(fileContent);

      if (Array.isArray(parsed) && parsed.length > 0) {
        perguntasCarregadas = parsed;
        arquivoPerguntasNome = path.basename(filePath);
        notificarStatus();

        await dialog.showMessageBox(mainWindow, {
          type: "info",
          title: "Perguntas Carregadas",
          message: `${perguntasCarregadas.length} perguntas carregadas com sucesso de "${arquivoPerguntasNome}"!`,
        });
      } else {
        dialog.showErrorBox(
          "Formato Inválido",
          "O arquivo JSON deve conter uma lista (array) não vazia de perguntas.",
        );
      }
    }
  } catch (err) {
    dialog.showErrorBox("Erro ao carregar perguntas", err.message);
  }
  return obterStatusAtual();
}

function acaoIniciarJogo() {
  if (!perguntasCarregadas || perguntasCarregadas.length === 0) {
    carregarPerguntasPadrao();
  }
  if (!portaConectada) {
    portaConectada = true;
    portaNome = "Simulada (Teclas 1 / 2)";
  }
  mainWindow.loadFile("index.html");
  enviarSerial("AGUARDAR");
  return obterStatusAtual();
}

/**
 * Permite ao apresentador definir o tempo da contagem regressiva de resposta (em segundos)
 * através do menu nativo da aplicação.
 */
async function acaoConfigurarTempo(segundosPredefinido) {
  let tempoEscolhido = segundosPredefinido;

  if (!tempoEscolhido) {
    const opcoes = ["15 segundos", "20 segundos", "30 segundos (Padrão)", "45 segundos", "60 segundos", "Cancelar"];
    const valores = [15, 20, 30, 45, 60];

    const { response } = await dialog.showMessageBox(mainWindow, {
      type: "question",
      buttons: opcoes,
      defaultId: 2,
      cancelId: 5,
      title: "Configurar Tempo de Resposta",
      message: "Selecione o tempo da contagem regressiva para cada resposta:",
    });

    if (response >= 0 && response < valores.length) {
      tempoEscolhido = valores[response];
    } else {
      return;
    }
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("configurar-tempo", tempoEscolhido);
  }
}

/**
 * Permite ao apresentador definir o tempo de leitura da pergunta (botões travados e anel multicolorido)
 * através do menu nativo da aplicação.
 */
async function acaoConfigurarTempoLeitura(segundosPredefinido) {
  let tempoEscolhido = segundosPredefinido;

  if (tempoEscolhido === undefined) {
    const opcoes = ["3 segundos", "5 segundos (Padrão)", "8 segundos", "10 segundos", "15 segundos", "Cancelar"];
    const valores = [3, 5, 8, 10, 15];

    const { response } = await dialog.showMessageBox(mainWindow, {
      type: "question",
      buttons: opcoes,
      defaultId: 1,
      cancelId: 5,
      title: "Configurar Tempo de Leitura",
      message: "Selecione o tempo de leitura da pergunta (botões travados antes de liberar):",
    });

    if (response >= 0 && response < valores.length) {
      tempoEscolhido = valores[response];
    } else {
      return;
    }
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("configurar-tempo-leitura", tempoEscolhido);
  }
}

const menuTemplate = [
  {
    label: "Jogo",
    submenu: [
      {
        label: "Iniciar Jogo",
        accelerator: "F5",
        click: () => acaoIniciarJogo(),
      },
      {
        type: "separator",
      },
      {
        label: "Tempo de Leitura (Aguardando)",
        submenu: [
          {
            label: "3 segundos",
            click: () => acaoConfigurarTempoLeitura(3),
          },
          {
            label: "5 segundos (Padrão)",
            click: () => acaoConfigurarTempoLeitura(5),
          },
          {
            label: "8 segundos",
            click: () => acaoConfigurarTempoLeitura(8),
          },
          {
            label: "10 segundos",
            click: () => acaoConfigurarTempoLeitura(10),
          },
          {
            label: "15 segundos",
            click: () => acaoConfigurarTempoLeitura(15),
          },
          {
            type: "separator",
          },
          {
            label: "Selecionar tempo...",
            click: () => acaoConfigurarTempoLeitura(),
          },
        ],
      },
      {
        label: "Tempo de Resposta",
        submenu: [
          {
            label: "15 segundos",
            click: () => acaoConfigurarTempo(15),
          },
          {
            label: "20 segundos",
            click: () => acaoConfigurarTempo(20),
          },
          {
            label: "30 segundos (Padrão)",
            click: () => acaoConfigurarTempo(30),
          },
          {
            label: "45 segundos",
            click: () => acaoConfigurarTempo(45),
          },
          {
            label: "60 segundos",
            click: () => acaoConfigurarTempo(60),
          },
          {
            type: "separator",
          },
          {
            label: "Outro tempo...",
            click: () => acaoConfigurarTempo(),
          },
        ],
      },
    ],
  },
  {
    label: "Opções",
    submenu: [
      {
        label: "Conectar botões",
        accelerator: "F2",
        click: () => acaoConectarBotoes(),
      },
      {
        label: "Abrir perguntas",
        accelerator: "F3",
        click: () => acaoAbrirPerguntas(),
      },
      {
        label: "Iniciar jogo",
        accelerator: "F5",
        click: () => acaoIniciarJogo(),
      },
      {
        type: "separator",
      },
      {
        label: "Ativar/Desativar Som",
        accelerator: "M",
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("alternar-som");
          }
        },
      },
      {
        type: "separator",
      },
      {
        label: "Aumentar fonte",
        accelerator: "CommandOrControl+=",
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("ajustar-fonte", "aumentar");
          }
        },
      },
      {
        label: "Diminuir fonte",
        accelerator: "CommandOrControl+-",
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("ajustar-fonte", "diminuir");
          }
        },
      },
      {
        label: "Restaurar fonte padrão",
        accelerator: "CommandOrControl+0",
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("ajustar-fonte", "resetar");
          }
        },
      },
      {
        type: "separator",
      },
      {
        label: "Tela cheia",
        accelerator: "F11",
        click: () => {
          const win = BrowserWindow.getFocusedWindow();
          if (win) win.setFullScreen(!win.isFullScreen());
        },
      },
      {
        label: "Sair",
        accelerator: "F12",
        click: () => app.quit(),
      },
    ],
  },
];

// ============================================================================
// 5. CANAIS DE COMUNICAÇÃO IPC (INTER-PROCESS COMMUNICATION)
// ============================================================================

ipcMain.handle("obter-perguntas", () => {
  if (!perguntasCarregadas || perguntasCarregadas.length === 0) {
    carregarPerguntasPadrao();
  }
  return perguntasCarregadas;
});

ipcMain.handle("obter-status", () => {
  if (!perguntasCarregadas || perguntasCarregadas.length === 0) {
    carregarPerguntasPadrao();
  }
  return obterStatusAtual();
});

ipcMain.handle("acao-menu", async (_event, acao) => {
  if (acao === "abrir-perguntas") return await acaoAbrirPerguntas();
  if (acao === "iniciar-jogo") return acaoIniciarJogo();
  return obterStatusAtual();
});

ipcMain.handle("listar-portas", async () => (await SerialPort.list()).map((p) => p.path));

ipcMain.handle("conectar", (_event, caminho, cores) => conectarPorta(caminho, cores));

ipcMain.on("enviar-serial", (_event, msg) => {
  enviarSerial(msg);
});

// ============================================================================
// 6. CICLO DE VIDA DA APLICAÇÃO (INICIALIZAÇÃO DO APP)
// ============================================================================

app.whenReady().then(() => {
  carregarPerguntasPadrao();
  const menu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(menu);
  createWindow();
});
