/**
 * ============================================================================
 * PROJETO: Quiz Game Desktop (Electron + Arduino)
 * ARQUIVO: preload.js (Ponte Segura entre Processo Principal e Renderizador)
 * ============================================================================
 *
 * OBJETIVO DIDÁTICO / BOAS PRÁTICAS DO ELECTRON:
 * O script de Preload executa antes que a página web seja carregada na janela,
 * possuindo acesso controlado às APIs do Node.js/Electron. Através do módulo
 * `contextBridge`, expomos apenas funções específicas e seguras no objeto global
 * `window.quizAPI`, mantendo `contextIsolation: true` e `nodeIntegration: false`.
 * ============================================================================
 */

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("quizAPI", {
  // Solicita a lista de perguntas carregadas no processo principal
  obterPerguntas: () => ipcRenderer.invoke("obter-perguntas"),

  // Solicita o status atual da conexão serial e das perguntas carregadas
  obterStatus: () => ipcRenderer.invoke("obter-status"),

  // Aciona ações do menu diretamente pelos botões da interface (inicio.html)
  executarAcaoMenu: (acao) => ipcRenderer.invoke("acao-menu", acao),

  // Lista os caminhos das portas seriais disponíveis
  listarPortas: () => ipcRenderer.invoke("listar-portas"),

  // Conecta à porta (ou "SIMULACAO") e envia as cores dos botões
  conectar: (porta, comandoCores) => ipcRenderer.invoke("conectar", porta, comandoCores),

  // Escuta o menu/F2 pedindo a abertura do painel de conexão
  onAbrirPainelConexao: (callback) => {
    ipcRenderer.on("abrir-painel-conexao", () => callback());
  },

  // Envia um comando serial para o Arduino ("LIBERAR", "AGUARDAR", "TURNO:1:12:30")
  enviarSerial: (comando) => ipcRenderer.send("enviar-serial", comando),

  // Escuta mensagens vindas da porta serial do Arduino ("PRONTO", "B1", "B2")
  onSerialMensagem: (callback) => {
    ipcRenderer.on("serial-mensagem", (_event, dados) => callback(dados));
  },

  // Escuta atualizações de status da conexão serial ou arquivo de perguntas
  onStatusAtualizado: (callback) => {
    ipcRenderer.on("status-atualizado", (_event, status) => callback(status));
  },

  // Escuta comando do menu para ativar/desativar efeitos sonoros (Mute)
  onAlternarSom: (callback) => {
    ipcRenderer.on("alternar-som", () => callback());
  },

  // Escuta comandos do menu para aumentar, diminuir ou restaurar o tamanho da fonte
  onAjustarFonte: (callback) => {
    ipcRenderer.on("ajustar-fonte", (_event, acao) => callback(acao));
  },

  // Escuta alteração do tempo de contagem regressiva de resposta via Menu do Sistema
  onConfigurarTempo: (callback) => {
    ipcRenderer.on("configurar-tempo", (_event, segundos) => callback(segundos));
  },

  // Escuta alteração do tempo de leitura da pergunta via Menu do Sistema
  onConfigurarTempoLeitura: (callback) => {
    ipcRenderer.on("configurar-tempo-leitura", (_event, segundos) => callback(segundos));
  },
});


