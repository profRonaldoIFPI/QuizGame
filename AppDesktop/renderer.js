/**
 * ============================================================================
 * PROJETO: Quiz Game Desktop (Electron + Arduino)
 * ARQUIVO: renderer.js (Processo de Renderização / Interface do Usuário)
 * ============================================================================
 * 
 * OBJETIVO DIDÁTICO / CONTEÚDO DE AULA:
 * No Electron, a aplicação é dividida em processos:
 * 1. Processo Principal (Main Process - index.js):
 *    - Gerencia janelas (BrowserWindow), menus e hardware (Porta Serial/Arduino).
 * 2. Script de Preload (preload.js):
 *    - Expõe de maneira segura a ponte `window.quizAPI` via `contextBridge`.
 * 3. Processo de Renderização (Renderer Process - renderer.js):
 *    - Executa no contexto da página web (DOM), controlando as regras da partida,
 *      temporizadores, animações visuais e efeitos sonoros MP3 (audio.js).
 * ============================================================================
 */

const api = window.quizAPI;
const audio = window.gerenciadorAudio;

// ============================================================================
// 1. VARIÁVEIS DE ESTADO DO JOGO
// ============================================================================

let perguntas = [];
let indicePerguntaAtual = 0;
let respostaSelecionada = null;
let confirmado = false;

// Controle de rodada e vez:
let timeAtivo = null;
let tentativaNumero = 1;
let botaoPressionado = false;
let hardwarePronto = false;
let perguntaConcluida = false;

// Placar das equipes
let placarVermelho = 0;
let placarAzul = 0;

// Estatísticas para critério de desempate:
let tempoVermelho = 0;
let tempoAzul = 0;
let errosVermelho = 0;
let errosAzul = 0;

// Timestamp para cronometrar a duração exata da resposta no turno ativo
let inicioTurnoTimestamp = null;

// Temporizadores
let timerPerguntaInterval = null;
let timerJogoInterval = null;
let tempoRestante = 30;
let tempoJogoTotal = 0;

// ============================================================================
// 2. MAPEAMENTO DOS ELEMENTOS DO DOM (DOCUMENT OBJECT MODEL)
// ============================================================================

const perguntaBox = document.querySelector(".pergunta");
const perguntaText = document.querySelector(".pergunta p");
const respostasOl = document.querySelector(".respostas ol");
const respostasContainer = document.querySelector(".respostas");

const tempoContainer = document.querySelector(".tempo");
const tempoPerguntaText = document.querySelector(".tempo p");
const gameTimerText = document.getElementById("cronometro-geral");
const pontosVermelhoText = document.querySelector(".pontos.vermelho");
const pontosAzulText = document.querySelector(".pontos.azul");
const badgeSerial = document.getElementById("badge-serial");

const btnConfirmar = document.querySelector(".botoes button:nth-child(1)");
const btnProximo = document.querySelector(".botoes button:nth-child(2)");

// ============================================================================
// 3. ESTILOS CSS DINÂMICOS DAS ALTERNATIVAS
// ============================================================================

const style = document.createElement("style");
style.innerHTML = `
  .respostas ol li {
    margin-bottom: 10px;
  }
  .respostas ol li a {
    display: block;
    padding: 10px 15px;
    border-radius: 8px;
    color: #333;
    transition: all 0.2s ease;
    border: 2px solid transparent;
    font-size: 2rem;
  }
  .respostas ol li a:hover {
    background-color: rgba(52, 152, 219, 0.12);
  }
  .respostas ol li a.selecionado {
    background-color: rgba(52, 152, 219, 0.24);
    border-color: #3498db;
    font-weight: bold;
  }
  .respostas ol li a.correta {
    background-color: rgba(46, 204, 113, 0.35) !important;
    border-color: #2ecc71 !important;
    color: #1e8449 !important;
    font-weight: bold;
  }
  .respostas ol li a.incorreta {
    background-color: rgba(231, 76, 60, 0.35) !important;
    border-color: #e74c3c !important;
    color: #922b21 !important;
  }
  .pontos {
    cursor: pointer;
    user-select: none;
    transition: transform 0.12s ease;
  }
  .pontos:active {
    transform: scale(0.95);
  }
`;
document.head.appendChild(style);

/**
 * Helper para aplicar uma classe de animação CSS temporária em um elemento.
 */
function dispararAnimacao(elemento, classeCss) {
  if (!elemento) return;
  elemento.classList.remove(classeCss);
  // Força reflow para reiniciar a animação caso já estivesse ativa
  void elemento.offsetWidth;
  elemento.classList.add(classeCss);
}

/**
 * Atualiza o indicador visual de status da porta serial no rodapé.
 */
function atualizarBadgeSerial(status) {
  if (!badgeSerial || !status) return;
  if (status.fisicaAberta) {
    badgeSerial.innerText = `🔌 Arduino: ${status.portaNome}`;
    badgeSerial.classList.add("conectado");
  } else {
    badgeSerial.innerText = `⌨️ ${status.portaNome || "Simulação (V/A)"}`;
    badgeSerial.classList.remove("conectado");
  }
}

// ============================================================================
// 4. INTEGRAÇÃO SERIAL COM ARDUINO E ATALHOS DE TECLADO
// ============================================================================

function processarMensagemSerial(data) {
  const msg = (data || "").toString().trim().toUpperCase();

  if (msg === "PRONTO") {
    hardwarePronto = true;
    console.log("Hardware pronto para disputa de botões.");
    return;
  }

  if (msg === "VERMELHO" || msg === "AZUL") {
    if (!hardwarePronto || botaoPressionado || perguntaConcluida) return;
    ativarTurnoEquipe(msg);
  }
}

if (api) {
  api.onSerialMensagem(processarMensagemSerial);
  api.onStatusAtualizado(atualizarBadgeSerial);
  api.obterStatus().then(atualizarBadgeSerial);
}

/**
 * Emulador de botões físicos via teclado (Didático para desenvolvimento sem hardware):
 * - Tecla 'V': Simula o botão da equipe Vermelha
 * - Tecla 'A': Simula o botão da equipe Azul
 */
window.addEventListener("keydown", (e) => {
  if (e.key === "v" || e.key === "V") {
    processarMensagemSerial("VERMELHO");
  } else if (e.key === "a" || e.key === "A") {
    processarMensagemSerial("AZUL");
  }
});

/**
 * Ativa o turno da equipe que acionou o botão físico (ou tecla de atalho):
 * - Toca o efeito de sirene (MP3) e anima o flash na tela.
 * - Muda o fundo da tela para a cor correspondente.
 * - Desbloqueia as opções de resposta e o botão de confirmar.
 * - Inicia a contagem regressiva de 30 segundos.
 */
function ativarTurnoEquipe(equipe) {
  botaoPressionado = true;
  timeAtivo = equipe;
  inicioTurnoTimestamp = Date.now();

  if (audio) {
    audio.ajustarVolume("tensao", 0.28);
    audio.tocar("sirene", 0.85);
  }
  dispararAnimacao(document.body, "animar-flash");

  if (equipe === "VERMELHO") {
    document.body.style.backgroundColor = "rgba(255, 0, 0, 0.8)";
  } else if (equipe === "AZUL") {
    document.body.style.backgroundColor = "rgba(0, 0, 255, 0.8)";
  }

  if (respostasContainer) respostasContainer.classList.remove("desativado");
  btnConfirmar.disabled = false;

  iniciarTimerPergunta();
}

// ============================================================================
// 5. INICIALIZAÇÃO E CARREGAMENTO DE PERGUNTAS
// ============================================================================

async function init() {
  if (api) {
    perguntas = await api.obterPerguntas();
  }

  if (!perguntas || perguntas.length === 0) {
    alert("Nenhuma pergunta encontrada! Por favor, abra um arquivo JSON de perguntas (F3).");
    window.location.href = "inicio.html";
    return;
  }

  indicePerguntaAtual = 0;
  placarVermelho = 0;
  placarAzul = 0;
  tempoJogoTotal = 0;
  tempoVermelho = 0;
  tempoAzul = 0;
  errosVermelho = 0;
  errosAzul = 0;
  inicioTurnoTimestamp = null;

  pontosVermelhoText.innerText = placarVermelho;
  pontosAzulText.innerText = placarAzul;

  iniciarTimerJogo();
  carregarPergunta();
}

function carregarPergunta() {
  confirmado = false;
  respostaSelecionada = null;
  botaoPressionado = false;
  hardwarePronto = false;
  perguntaConcluida = false;
  tentativaNumero = 1;
  timeAtivo = null;
  inicioTurnoTimestamp = null;

  if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);
  if (audio) {
    audio.parar("tictac");
    audio.tocar("tensao", 0.42, true);
  }

  document.body.style.backgroundColor = "rgba(0, 255, 0, 0.2)";

  tempoRestante = 30;
  tempoPerguntaText.innerText = tempoRestante;
  if (tempoContainer) {
    tempoContainer.classList.remove("urgente");
    tempoContainer.style.borderColor = "greenyellow";
  }

  if (respostasContainer) respostasContainer.classList.add("desativado");
  btnConfirmar.disabled = true;
  btnProximo.disabled = true;

  // Solicita ao Arduino que destrave os botões para uma nova disputa
  if (api) api.enviarSerial("LIBERAR");

  const p = perguntas[indicePerguntaAtual];
  perguntaText.innerText = p.pergunta;

  respostasOl.innerHTML = "";
  p.respostas.forEach((resposta, index) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = "#";
    a.innerText = resposta;

    a.addEventListener("click", (e) => {
      e.preventDefault();
      if (confirmado || !botaoPressionado || perguntaConcluida) return;

      document.querySelectorAll(".respostas ol li a").forEach((el) => el.classList.remove("selecionado"));
      a.classList.add("selecionado");
      respostaSelecionada = index;
    });

    li.appendChild(a);
    respostasOl.appendChild(li);
  });
}

// ============================================================================
// 6. TEMPORIZADORES (COUNTDOWN DA PERGUNTA E CRONÔMETRO GERAL)
// ============================================================================

function iniciarTimerPergunta() {
  if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);

  timerPerguntaInterval = setInterval(() => {
    tempoRestante--;
    tempoPerguntaText.innerText = tempoRestante;

    // Alerta visual e sonoro ("Tic-Tac") nos últimos 10 segundos
    if (tempoRestante <= 10 && tempoRestante > 0) {
      if (tempoContainer) {
        tempoContainer.classList.add("urgente");
      }
      if (audio) audio.tocar("tictac", 0.75);
    }

    // Tempo esgotado
    if (tempoRestante <= 0) {
      clearInterval(timerPerguntaInterval);
      if (tempoContainer) tempoContainer.classList.remove("urgente");
      if (audio) audio.parar("tictac");
      tratarEstouroTempo();
    }
  }, 1000);
}

function tratarEstouroTempo() {
  if (audio) audio.tocar("timeout", 0.9);
  dispararAnimacao(perguntaBox, "animar-shake");

  if (timeAtivo === "VERMELHO") {
    errosVermelho++;
    tempoVermelho += 30;
  } else if (timeAtivo === "AZUL") {
    errosAzul++;
    tempoAzul += 30;
  }
  inicioTurnoTimestamp = null;

  if (tentativaNumero === 1) {
    setTimeout(() => repassarVez(), 650);
  } else {
    concluirPerguntaSemPontuar();
  }
}

function repassarVez() {
  if (inicioTurnoTimestamp) {
    const segundos = Math.max(1, Math.round((Date.now() - inicioTurnoTimestamp) / 1000));
    if (timeAtivo === "VERMELHO") tempoVermelho += segundos;
    else if (timeAtivo === "AZUL") tempoAzul += segundos;
  }

  tentativaNumero = 2;
  respostaSelecionada = null;
  timeAtivo = timeAtivo === "VERMELHO" ? "AZUL" : "VERMELHO";
  inicioTurnoTimestamp = Date.now();

  if (audio) audio.tocar("repassar", 0.85);
  dispararAnimacao(document.body, "animar-flash");

  document.querySelectorAll(".respostas ol li a").forEach((el) => {
    el.classList.remove("selecionado");
  });

  if (timeAtivo === "VERMELHO") {
    document.body.style.backgroundColor = "rgba(255, 0, 0, 0.8)";
    if (api) api.enviarSerial("SET_VERMELHO");
  } else {
    document.body.style.backgroundColor = "rgba(0, 0, 255, 0.8)";
    if (api) api.enviarSerial("SET_AZUL");
  }

  tempoRestante = 30;
  tempoPerguntaText.innerText = tempoRestante;
  if (tempoContainer) {
    tempoContainer.classList.remove("urgente");
    tempoContainer.style.borderColor = "greenyellow";
  }
  iniciarTimerPergunta();
}

function concluirPerguntaSemPontuar() {
  perguntaConcluida = true;
  confirmado = true;
  if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);
  if (tempoContainer) tempoContainer.classList.remove("urgente");
  if (audio) {
    audio.parar("tictac");
    audio.parar("tensao");
  }

  if (api) api.enviarSerial("APAGAR");

  revelarRespostaCorreta();

  if (respostasContainer) respostasContainer.classList.add("desativado");
  btnConfirmar.disabled = true;
  btnProximo.disabled = false;

  if (indicePerguntaAtual >= perguntas.length - 1) {
    btnProximo.innerText = "Ver Placar Final";
    setTimeout(() => {
      finalizarJogo();
    }, 1800);
  }
}

function iniciarTimerJogo() {
  if (timerJogoInterval) clearInterval(timerJogoInterval);

  timerJogoInterval = setInterval(() => {
    tempoJogoTotal++;
    const minutos = String(Math.floor(tempoJogoTotal / 60)).padStart(2, "0");
    const segundos = String(tempoJogoTotal % 60).padStart(2, "0");
    if (gameTimerText) gameTimerText.innerText = `${minutos}:${segundos}`;
  }, 1000);
}

function revelarRespostaCorreta() {
  const p = perguntas[indicePerguntaAtual];
  const links = document.querySelectorAll(".respostas ol li a");

  links.forEach((a, index) => {
    if (index === p.respostaCorreta) {
      a.classList.remove("selecionado");
      a.classList.add("correta");
      dispararAnimacao(a, "animar-acerto");
    } else if (index === respostaSelecionada) {
      a.classList.remove("selecionado");
      a.classList.add("incorreta");
    }
  });
}

// ============================================================================
// 7. LÓGICA DE CONFIRMAÇÃO E PONTUAÇÃO
// ============================================================================

btnConfirmar.addEventListener("click", () => {
  if (confirmado || perguntaConcluida || !botaoPressionado) return;

  if (respostaSelecionada === null) {
    alert("Selecione uma resposta antes de confirmar!");
    return;
  }

  if (audio) audio.parar("tictac");

  if (inicioTurnoTimestamp) {
    const segundos = Math.max(1, Math.round((Date.now() - inicioTurnoTimestamp) / 1000));
    if (timeAtivo === "VERMELHO") tempoVermelho += segundos;
    else if (timeAtivo === "AZUL") tempoAzul += segundos;
    inicioTurnoTimestamp = null;
  }

  const p = perguntas[indicePerguntaAtual];

  if (respostaSelecionada === p.respostaCorreta) {
    // ---- RESPOSTA CORRETA ----
    if (audio) audio.tocar("acerto", 0.9);
    revelarRespostaCorreta();

    if (timeAtivo === "VERMELHO") {
      placarVermelho++;
      pontosVermelhoText.innerText = placarVermelho;
      dispararAnimacao(pontosVermelhoText, "animar-ponto");
    } else if (timeAtivo === "AZUL") {
      placarAzul++;
      pontosAzulText.innerText = placarAzul;
      dispararAnimacao(pontosAzulText, "animar-ponto");
    }

    concluirPergunta();
  } else {
    // ---- RESPOSTA INCORRETA ----
    if (audio) audio.tocar("erro", 0.9);

    if (timeAtivo === "VERMELHO") {
      errosVermelho++;
    } else if (timeAtivo === "AZUL") {
      errosAzul++;
    }

    const links = document.querySelectorAll(".respostas ol li a");
    if (links[respostaSelecionada]) {
      links[respostaSelecionada].classList.add("incorreta");
      dispararAnimacao(links[respostaSelecionada], "animar-shake");
    }
    dispararAnimacao(perguntaBox, "animar-shake");

    if (tentativaNumero === 1) {
      if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);
      setTimeout(() => repassarVez(), 650);
    } else {
      concluirPerguntaSemPontuar();
    }
  }
});

function concluirPergunta() {
  perguntaConcluida = true;
  confirmado = true;
  if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);
  if (tempoContainer) tempoContainer.classList.remove("urgente");
  if (audio) {
    audio.parar("tictac");
    audio.parar("tensao");
  }

  if (api) api.enviarSerial("APAGAR");

  if (respostasContainer) respostasContainer.classList.add("desativado");
  btnConfirmar.disabled = true;
  btnProximo.disabled = false;

  if (indicePerguntaAtual >= perguntas.length - 1) {
    btnProximo.innerText = "Ver Placar Final";
    setTimeout(() => {
      finalizarJogo();
    }, 1800);
  }
}

// ============================================================================
// 8. NAVEGAÇÃO ENTRE PERGUNTAS E FINALIZAÇÃO DO JOGO
// ============================================================================

btnProximo.addEventListener("click", () => {
  if (indicePerguntaAtual >= perguntas.length - 1) {
    finalizarJogo();
    return;
  }

  if (!perguntaConcluida) {
    const querPular = confirm("A pergunta atual ainda não foi respondida. Deseja pular?");
    if (!querPular) return;
  }

  indicePerguntaAtual++;
  if (indicePerguntaAtual < perguntas.length) {
    carregarPergunta();
  } else {
    finalizarJogo();
  }
});

function finalizarJogo() {
  if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);
  if (timerJogoInterval) clearInterval(timerJogoInterval);
  if (audio) audio.pararTodos();

  const dadosPlacar = {
    placarVermelho,
    placarAzul,
    tempoJogoTotal,
    tempoVermelho,
    tempoAzul,
    errosVermelho,
    errosAzul,
  };
  localStorage.setItem("dadosPlacar", JSON.stringify(dadosPlacar));

  window.location.href = `placar.html?vermelho=${placarVermelho}&azul=${placarAzul}&tempo=${tempoJogoTotal}&tempoV=${tempoVermelho}&tempoA=${tempoAzul}&errosV=${errosVermelho}&errosA=${errosAzul}`;
}

// ============================================================================
// 9. AJUSTE MANUAL DO PLACAR (CONTROLE DO MEDIADOR)
// ============================================================================

pontosVermelhoText.addEventListener("click", () => {
  placarVermelho++;
  pontosVermelhoText.innerText = placarVermelho;
  dispararAnimacao(pontosVermelhoText, "animar-ponto");
});
pontosVermelhoText.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (placarVermelho > 0) {
    placarVermelho--;
    pontosVermelhoText.innerText = placarVermelho;
  }
});

pontosAzulText.addEventListener("click", () => {
  placarAzul++;
  pontosAzulText.innerText = placarAzul;
  dispararAnimacao(pontosAzulText, "animar-ponto");
});
pontosAzulText.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (placarAzul > 0) {
    placarAzul--;
    pontosAzulText.innerText = placarAzul;
  }
});

// Dispara o fluxo inicial do jogo
init();
