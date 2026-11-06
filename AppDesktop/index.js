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

// Parser responsável por quebrar os bytes recebidos em linhas de texto (\r\n)
let parser = null;

// Flag que indica se a conexão serial está estabelecida (física ou simulada)
let portaConectada = false;

// Nome ou caminho da porta serial selecionada (ex: "COM3" no Windows, "/dev/ttyUSB0" no Linux ou "Simulada")
let portaNome = "Simulada (Teclado V/A)";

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
 * @param {string} mensagem - Texto do comando a ser enviado (ex: "LIBERAR", "SET_AZUL", "SET_VERMELHO", "APAGAR").
 */
function enviarSerial(mensagem) {
  const cmd = (mensagem || "").trim().toUpperCase();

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

async function acaoConectarBotoes() {
  try {
    const ports = await SerialPort.list();
    const portPaths = ports.map((p) => p.path);

    const options = [
      ...portPaths,
      "Simular Conexão (Modo Teste)",
      "Cancelar",
    ];

    const { response } = await dialog.showMessageBox(mainWindow, {
      type: "question",
      buttons: options,
      defaultId: 0,
      title: "Conectar botões",
      message:
        ports.length > 0
          ? "Selecione a porta serial do Arduino:"
          : "Nenhuma porta serial física encontrada. Selecione uma opção:",
    });

    // Se o usuário selecionou uma porta serial física existente
    if (response < portPaths.length) {
      const selectedPath = portPaths[response];

      if (port && port.isOpen) {
        port.close();
      }

      port = new SerialPort({ path: selectedPath, baudRate: 9600 });
      parser = port.pipe(new ReadlineParser({ delimiter: "\r\n" }));

      port.on("error", (err) => {
        dialog.showErrorBox("Erro na Porta Serial", err.message);
        portaConectada = false;
        portaNome = "Erro / Desconectada";
        notificarStatus();
      });

      port.on("close", () => {
        portaConectada = false;
        portaNome = "Desconectada";
        notificarStatus();
      });

      parser.on("data", (data) => {
        const msg = data.toString().trim();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("serial-mensagem", msg);
        }
      });

      portaConectada = true;
      portaNome = selectedPath;
      notificarStatus();

      await dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "Conexão Estabelecida",
        message: `Botões conectados com sucesso na porta ${portaNome}!`,
      });
    }
    // Se o usuário optou pelo Modo Simulação
    else if (options[response] === "Simular Conexão (Modo Teste)") {
      if (port && port.isOpen) {
        port.close();
      }
      port = null;
      portaConectada = true;
      portaNome = "Simulada (Teclas V / A)";
      notificarStatus();

      await dialog.showMessageBox(mainWindow, {
        type: "info",
        title: "Modo Simulação",
        message:
          "Conexão de botões simulada ativada com sucesso!\nUse as teclas 'V' (Vermelho) e 'A' (Azul) para jogar.",
      });
    }
  } catch (err) {
    dialog.showErrorBox("Erro ao listar portas seriais", err.message);
  }
  return obterStatusAtual();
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
    portaNome = "Simulada (Teclas V / A)";
  }
  mainWindow.loadFile("index.html");
  enviarSerial("LIBERAR");
  return obterStatusAtual();
}

const menuTemplate = [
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
  if (acao === "conectar-botoes") return await acaoConectarBotoes();
  if (acao === "abrir-perguntas") return await acaoAbrirPerguntas();
  if (acao === "iniciar-jogo") return acaoIniciarJogo();
  return obterStatusAtual();
});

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
