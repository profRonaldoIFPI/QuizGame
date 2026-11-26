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
const Equipes = window.Equipes;

// Cores escolhidas no painel de conexão: [equipe 1, equipe 2]
let coresEquipes = Equipes.carregar(localStorage);
Equipes.aplicarTema(document.documentElement, coresEquipes);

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

// Dados das equipes, indexados pelo número do botão (1 ou 2)
const placar = { 1: 0, 2: 0 };

// Estatísticas para critério de desempate:
const tempoAcumulado = { 1: 0, 2: 0 };
const erros = { 1: 0, 2: 0 };

// Tempo total do turno em andamento (não muda se o apresentador alterar o ajuste)
let totalTurno = 0;

// Fase usada para pintar o fundo: "leitura", "liberado" ou "turno"
let faseFundo = "leitura";

// Timestamp para cronometrar a duração exata da resposta no turno ativo
let inicioTurnoTimestamp = null;

// Temporizadores
let timerPerguntaInterval = null;
let timerLeituraInterval = null;
let timerJogoInterval = null;
let emFaseLeitura = false;

// Pausa (Esc) e intervalo entre o erro e a repassagem da vez
let pausado = false;
let inicioPausaTimestamp = null;
let repassePendente = false;

const TEMPO_LEITURA_PADRAO = 5;
function obterTempoLeituraConfigurado() {
  const salvo = parseInt(localStorage.getItem("quizTempoLeitura"), 10);
  return !isNaN(salvo) && salvo >= 1 ? salvo : TEMPO_LEITURA_PADRAO;
}
let tempoMaximoLeitura = obterTempoLeituraConfigurado();
let tempoLeituraRestante = tempoMaximoLeitura;

const TEMPO_RESPOSTA_PADRAO = 30;
function obterTempoRespostaConfigurado() {
  const salvo = parseInt(localStorage.getItem("quizTempoResposta"), 10);
  return !isNaN(salvo) && salvo >= 5 ? salvo : TEMPO_RESPOSTA_PADRAO;
}
let tempoMaximoPergunta = obterTempoRespostaConfigurado();
let tempoRestante = tempoMaximoPergunta;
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
const pontosTexto = {
  1: document.querySelector(".pontos.time1"),
  2: document.querySelector(".pontos.time2"),
};
const badgeSerial = document.getElementById("badge-serial");
const badgeTempoLeitura = document.getElementById("badge-tempo-leitura");
const badgeTempo = document.getElementById("badge-tempo");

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
    background-color: rgba(87, 101, 116, 0.12);
  }
  .respostas ol li a.selecionado {
    background-color: rgba(87, 101, 116, 0.24);
    border-color: #576574;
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
  .respostas.oculto-leitura ol {
    display: none;
  }
  .respostas.oculto-leitura::after {
    content: "⏳ Aguarde a leitura da pergunta... Os botões serão liberados quando o sinal ficar BRANCO!";
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    height: 100%;
    padding: 20px;
    font-size: 2rem;
    font-weight: 700;
    color: #d35400;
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
    badgeSerial.innerText = `⌨️ ${status.portaNome || "Simulação (1/2)"}`;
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

  if (msg === "B1" || msg === "B2") {
    if (pausado || emFaseLeitura || !hardwarePronto || botaoPressionado || perguntaConcluida) return;
    ativarTurnoEquipe(msg === "B1" ? 1 : 2);
  }
}

function atualizarBadgeTempoUI() {
  if (badgeTempoLeitura) {
    badgeTempoLeitura.innerText = `📖 Leitura: ${tempoMaximoLeitura}s`;
  }
  if (badgeTempo) {
    badgeTempo.innerText = `⏱️ Resposta: ${tempoMaximoPergunta}s`;
  }
}

if (badgeTempoLeitura) {
  badgeTempoLeitura.addEventListener("click", () => {
    const atual = tempoMaximoLeitura;
    const entrada = prompt("Defina o tempo de leitura da pergunta antes de liberar os botões (em segundos, de 1 a 60s):", atual);
    if (entrada !== null) {
      const novo = parseInt(entrada, 10);
      if (!isNaN(novo) && novo >= 1 && novo <= 60) {
        localStorage.setItem("quizTempoLeitura", novo);
        tempoMaximoLeitura = novo;
        atualizarBadgeTempoUI();
        mostrarToastTempo(`📖 Tempo de leitura: ${tempoMaximoLeitura}s`);
      } else if (entrada.trim() !== "") {
        alert("Por favor, informe um tempo válido entre 1 e 60 segundos.");
      }
    }
  });
}

if (badgeTempo) {
  badgeTempo.addEventListener("click", () => {
    const atual = tempoMaximoPergunta;
    const entrada = prompt("Defina o tempo de contagem regressiva para cada pergunta (em segundos, mínimo 5s):", atual);
    if (entrada !== null) {
      const novo = parseInt(entrada, 10);
      if (!isNaN(novo) && novo >= 5 && novo <= 300) {
        localStorage.setItem("quizTempoResposta", novo);
        tempoMaximoPergunta = novo;
        atualizarBadgeTempoUI();
        if (!emFaseLeitura && (!botaoPressionado || confirmado || perguntaConcluida)) {
          tempoRestante = tempoMaximoPergunta;
          tempoPerguntaText.innerText = tempoRestante;
        }
        mostrarToastTempo(`⏱️ Tempo de resposta: ${tempoMaximoPergunta}s`);
      } else if (entrada.trim() !== "") {
        alert("Por favor, informe um tempo válido entre 5 e 300 segundos.");
      }
    }
  });
}

if (api) {
  api.onSerialMensagem(processarMensagemSerial);
  api.onStatusAtualizado(atualizarBadgeSerial);
  api.obterStatus().then(atualizarBadgeSerial);

  if (api.onConfigurarTempoLeitura) {
    api.onConfigurarTempoLeitura((novoTempo) => {
      const segundos = parseInt(novoTempo, 10);
      if (!isNaN(segundos) && segundos >= 1) {
        localStorage.setItem("quizTempoLeitura", segundos);
        tempoMaximoLeitura = segundos;
        atualizarBadgeTempoUI();
        mostrarToastTempo(`📖 Tempo de leitura: ${tempoMaximoLeitura}s`);
      }
    });
  }

  if (api.onConfigurarTempo) {
    api.onConfigurarTempo((novoTempo) => {
      const segundos = parseInt(novoTempo, 10);
      if (!isNaN(segundos) && segundos >= 5) {
        localStorage.setItem("quizTempoResposta", segundos);
        tempoMaximoPergunta = segundos;
        atualizarBadgeTempoUI();
        if (!emFaseLeitura && (!botaoPressionado || confirmado || perguntaConcluida)) {
          tempoRestante = tempoMaximoPergunta;
          tempoPerguntaText.innerText = tempoRestante;
        }
        mostrarToastTempo(`⏱️ Tempo de resposta: ${tempoMaximoPergunta}s`);
      }
    });
  }
}

function mostrarToastTempo(msg) {
  let toast = document.getElementById("toast-tempo");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast-tempo";
    toast.style.position = "fixed";
    toast.style.top = "20px";
    toast.style.right = "20px";
    toast.style.background = "#2c3e50";
    toast.style.color = "#ffffff";
    toast.style.padding = "10px 18px";
    toast.style.borderRadius = "8px";
    toast.style.fontWeight = "bold";
    toast.style.fontSize = "1.5rem";
    toast.style.boxShadow = "0 4px 12px rgba(0,0,0,0.3)";
    toast.style.zIndex = "9999";
    toast.style.transition = "opacity 0.3s ease";
    document.body.appendChild(toast);
  }
  toast.innerText = msg;
  toast.style.opacity = "1";
  clearTimeout(toast.timeoutId);
  toast.timeoutId = setTimeout(() => {
    toast.style.opacity = "0";
  }, 2000);
}

/**
 * Atalhos de teclado:
 * - '1' / '2': antes do turno, simulam os botões físicos (uso sem hardware)
 * - 'A', 'B', 'C'... ou '1', '2', '3'...: no turno, selecionam a alternativa
 * - Enter: confirma a resposta
 * - Ctrl+Enter: vai para a próxima pergunta (depois de concluída a atual)
 * - Esc: pausa o jogo (ou continua, se já estiver pausado)
 */
window.addEventListener("keydown", (e) => {
  const proximaPergunta = e.key === "Enter" && (e.ctrlKey || e.metaKey);
  if (!proximaPergunta && (e.ctrlKey || e.metaKey || e.altKey)) return;
  // defaultPrevented: o Esc já foi usado para fechar o painel de conexão
  if (e.defaultPrevented) return;
  if (window.painelConexao && window.painelConexao.estaAberto()) return;

  if (e.key === "Escape") {
    e.preventDefault();
    if (e.repeat) return;
    if (pausado) continuarJogo();
    else pausarJogo();
    return;
  }

  if (pausado) {
    // Enter só vale nos botões da própria caixa de pausa
    if (e.key === "Enter" && !(e.target.closest && e.target.closest("#pausa-jogo"))) {
      e.preventDefault();
    }
    return;
  }

  if (proximaPergunta) {
    e.preventDefault();
    // O botão fica desativado até a pergunta ser concluída
    if (!e.repeat) btnProximo.click();
  } else if (e.key === "Enter") {
    // Evita que o Enter também acione o botão ou link que estiver com foco
    e.preventDefault();
    if (!e.repeat) btnConfirmar.click();
  } else if (botaoPressionado && /^[1-9]$/.test(e.key)) {
    selecionarAlternativa(Number(e.key) - 1);
  } else if (e.key === "1") {
    processarMensagemSerial("B1");
  } else if (e.key === "2") {
    processarMensagemSerial("B2");
  } else if (/^[a-z]$/i.test(e.key)) {
    selecionarAlternativa(e.key.toLowerCase().charCodeAt(0) - "a".charCodeAt(0));
  }
});

/** Marca a alternativa pela posição (0 = A), com as mesmas regras do clique. */
function selecionarAlternativa(indice) {
  const alternativa = document.querySelectorAll(".respostas ol li a")[indice];
  if (alternativa) alternativa.click();
}

// ============================================================================
// PAUSA DO JOGO
// ============================================================================

/** Botões liberados, aguardando qual equipe vai apertar primeiro. */
function aguardandoDisputa() {
  return !emFaseLeitura && !botaoPressionado && !perguntaConcluida;
}

/** Congela cronômetros e sons e abre a caixa de diálogo de pausa. */
function pausarJogo() {
  // No intervalo da repassagem, ou com o jogo já terminando, não há o que pausar
  const ultimaConcluida = perguntaConcluida && indicePerguntaAtual >= perguntas.length - 1;
  if (pausado || repassePendente || ultimaConcluida) return;

  pausado = true;
  inicioPausaTimestamp = Date.now();
  clearInterval(timerPerguntaInterval);
  clearInterval(timerLeituraInterval);
  clearInterval(timerJogoInterval);
  if (audio) audio.pausar();

  // Trava os botões físicos. Durante um turno eles já estão travados.
  if (api && aguardandoDisputa()) {
    hardwarePronto = false;
    api.enviarSerial("AGUARDAR");
  }

  abrirCaixaPausa();
}

/** Fecha a caixa de diálogo e retoma a partida de onde parou. */
function continuarJogo() {
  if (!pausado) return;
  pausado = false;
  fecharCaixaPausa();
  if (audio) audio.retomar();

  // O tempo parado não conta no tempo de resposta da equipe
  if (inicioTurnoTimestamp) inicioTurnoTimestamp += Date.now() - inicioPausaTimestamp;

  iniciarTimerJogo();
  if (emFaseLeitura) {
    iniciarTimerLeitura();
  } else if (aguardandoDisputa()) {
    if (api) api.enviarSerial("LIBERAR");
  } else if (!perguntaConcluida) {
    enviarTurno();
    iniciarTimerPergunta();
  }
}

function abrirCaixaPausa() {
  const caixa = document.createElement("div");
  caixa.id = "pausa-jogo";
  caixa.className = "pausa-fundo";
  caixa.innerHTML = `
    <div class="pausa-caixa" role="dialog" aria-modal="true" aria-labelledby="pausa-titulo">
      <h2 id="pausa-titulo">⏸️ Jogo pausado</h2>
      <button type="button" id="pausa-continuar">Continuar o jogo</button>
      <button type="button" id="pausa-finalizar">Finalizar o jogo</button>
    </div>`;
  document.body.appendChild(caixa);

  const botoes = caixa.querySelectorAll("button");
  botoes[0].addEventListener("click", continuarJogo);
  botoes[1].addEventListener("click", finalizarJogo);

  // Mantém o Tab dentro da caixa
  caixa.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    (document.activeElement === botoes[0] ? botoes[1] : botoes[0]).focus();
  });

  botoes[0].focus();
}

function fecharCaixaPausa() {
  const caixa = document.getElementById("pausa-jogo");
  if (caixa) caixa.remove();
  if (document.activeElement) document.activeElement.blur();
}

/**
 * Pinta o fundo conforme a fase: gradiente pastel entre as duas cores enquanto
 * a pergunta é neutra; cor vibrante da equipe durante o turno dela.
 */
function pintarFundo() {
  document.body.style.background = faseFundo === "turno"
    ? Equipes.CORES[coresEquipes[timeAtivo - 1]].vivo
    : Equipes.gradientePastel(coresEquipes);
}

/** Clarão branco que acompanha a liberação dos botões. */
function dispararClarao() {
  const clarao = document.createElement("div");
  clarao.className = "clarao-branco";
  clarao.addEventListener("animationend", () => clarao.remove());
  document.body.appendChild(clarao);
}

function atualizarNomesEquipes() {
  [1, 2].forEach((n) => {
    pontosTexto[n].title = `${Equipes.nomeTime(coresEquipes[n - 1])} | Clique esq: +1 | Clique dir: -1`;
  });
}

/** Envia ao Arduino a situação do turno para o anel desenhar a contagem. */
function enviarTurno() {
  if (api) api.enviarSerial(`TURNO:${timeAtivo}:${Math.max(0, tempoRestante)}:${totalTurno}`);
}

window.addEventListener("equipes-alteradas", (e) => {
  coresEquipes = e.detail;
  Equipes.aplicarTema(document.documentElement, coresEquipes);
  atualizarNomesEquipes();
  pintarFundo();
  if (botaoPressionado && !perguntaConcluida) enviarTurno();
});

/**
 * Ativa o turno da equipe que acionou o botão físico (ou tecla de atalho):
 * - Toca o efeito de sirene (MP3) e anima o flash na tela.
 * - Muda o fundo da tela para a cor correspondente.
 * - Desbloqueia as opções de resposta e o botão de confirmar.
 * - Inicia a contagem regressiva na tela e no anel de LED.
 */
function ativarTurnoEquipe(equipe) {
  botaoPressionado = true;
  timeAtivo = equipe;
  totalTurno = tempoRestante;
  inicioTurnoTimestamp = Date.now();

  if (audio) {
    audio.ajustarVolume("tensao", 0.28);
    audio.tocar("sirene", 0.85);
  }
  dispararAnimacao(document.body, "animar-flash");

  faseFundo = "turno";
  pintarFundo();
  if (tempoContainer) {
    tempoContainer.classList.remove("liberado");
    tempoContainer.style.borderColor = "#1e272e";
  }

  if (respostasContainer) respostasContainer.classList.remove("desativado");
  btnConfirmar.disabled = false;

  enviarTurno();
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
  [1, 2].forEach((n) => {
    placar[n] = 0;
    tempoAcumulado[n] = 0;
    erros[n] = 0;
    pontosTexto[n].innerText = 0;
  });
  tempoJogoTotal = 0;
  inicioTurnoTimestamp = null;

  atualizarNomesEquipes();
  iniciarTimerJogo();
  atualizarBadgeTempoUI();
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
  emFaseLeitura = true;

  if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);
  if (timerLeituraInterval) clearInterval(timerLeituraInterval);
  if (audio) {
    audio.parar("tictac");
    audio.tocar("tensao", 0.42, true);
  }

  // Fundo neutro (gradiente pastel das equipes) durante a leitura
  faseFundo = "leitura";
  pintarFundo();

  tempoMaximoLeitura = obterTempoLeituraConfigurado();
  tempoLeituraRestante = tempoMaximoLeitura;
  tempoMaximoPergunta = obterTempoRespostaConfigurado();
  tempoRestante = tempoMaximoPergunta;

  tempoPerguntaText.innerText = tempoLeituraRestante;
  if (tempoContainer) {
    tempoContainer.classList.remove("urgente", "liberado");
    tempoContainer.style.borderColor = "#576574";
  }

  if (respostasContainer) {
    respostasContainer.classList.add("desativado");
    respostasContainer.classList.add("oculto-leitura");
  }
  btnConfirmar.disabled = true;
  btnProximo.disabled = true;

  // Coloca o Arduino em estado AGUARDANDO (anel multicolorido e botões travados)
  if (api) api.enviarSerial("AGUARDAR");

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

  iniciarTimerLeitura();
}

function iniciarTimerLeitura() {
  if (timerLeituraInterval) clearInterval(timerLeituraInterval);

  timerLeituraInterval = setInterval(() => {
    tempoLeituraRestante--;
    tempoPerguntaText.innerText = tempoLeituraRestante;

    if (tempoLeituraRestante <= 0) {
      clearInterval(timerLeituraInterval);
      timerLeituraInterval = null;
      liberarDisputaBotoes();
    }
  }, 1000);
}

function liberarDisputaBotoes() {
  emFaseLeitura = false;
  faseFundo = "liberado";
  pintarFundo();
  dispararClarao();

  if (respostasContainer) {
    respostasContainer.classList.remove("oculto-leitura");
  }

  tempoMaximoPergunta = obterTempoRespostaConfigurado();
  tempoRestante = tempoMaximoPergunta;
  tempoPerguntaText.innerText = tempoRestante;

  if (tempoContainer) {
    tempoContainer.classList.remove("urgente");
    tempoContainer.classList.add("liberado");
    tempoContainer.style.borderColor = "";
  }

  // Solicita ao Arduino que acenda o anel em BRANCO e destrave os botões
  if (api) api.enviarSerial("LIBERAR");
}

// ============================================================================
// 6. TEMPORIZADORES (COUNTDOWN DA PERGUNTA E CRONÔMETRO GERAL)
// ============================================================================

function iniciarTimerPergunta() {
  if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);

  timerPerguntaInterval = setInterval(() => {
    tempoRestante--;
    tempoPerguntaText.innerText = tempoRestante;
    enviarTurno();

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

  erros[timeAtivo]++;
  tempoAcumulado[timeAtivo] += totalTurno;
  inicioTurnoTimestamp = null;

  if (tentativaNumero === 1) {
    agendarRepasse();
  } else {
    concluirPerguntaSemPontuar();
  }
}

/** Dá um instante para a turma ver o erro antes de passar a vez. */
function agendarRepasse() {
  repassePendente = true;
  setTimeout(() => repassarVez(), 650);
}

function repassarVez() {
  repassePendente = false;
  if (inicioTurnoTimestamp) {
    const segundos = Math.max(1, Math.round((Date.now() - inicioTurnoTimestamp) / 1000));
    tempoAcumulado[timeAtivo] += segundos;
  }

  tentativaNumero = 2;
  respostaSelecionada = null;
  timeAtivo = timeAtivo === 1 ? 2 : 1;
  inicioTurnoTimestamp = Date.now();

  if (audio) audio.tocar("repassar", 0.85);
  dispararAnimacao(document.body, "animar-flash");

  document.querySelectorAll(".respostas ol li a").forEach((el) => {
    el.classList.remove("selecionado");
  });

  faseFundo = "turno";
  pintarFundo();

  tempoMaximoPergunta = obterTempoRespostaConfigurado();
  tempoRestante = tempoMaximoPergunta;
  totalTurno = tempoRestante;
  tempoPerguntaText.innerText = tempoRestante;
  if (tempoContainer) {
    tempoContainer.classList.remove("urgente");
    tempoContainer.style.borderColor = "#1e272e";
  }
  enviarTurno();
  iniciarTimerPergunta();
}

function concluirPerguntaSemPontuar() {
  perguntaConcluida = true;
  confirmado = true;
  emFaseLeitura = false;
  if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);
  if (timerLeituraInterval) clearInterval(timerLeituraInterval);
  if (tempoContainer) tempoContainer.classList.remove("urgente");
  if (audio) {
    audio.parar("tictac");
    audio.parar("tensao");
  }

  // Retorna o Arduino para o estado Aguardando (anel multicolorido + botões travados)
  if (api) api.enviarSerial("AGUARDAR");

  revelarRespostaCorreta();

  if (respostasContainer) {
    respostasContainer.classList.remove("oculto-leitura");
    respostasContainer.classList.add("desativado");
  }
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
  if (confirmado || perguntaConcluida || !botaoPressionado || repassePendente) return;

  if (respostaSelecionada === null) {
    alert("Selecione uma resposta antes de confirmar!");
    return;
  }

  if (audio) audio.parar("tictac");

  if (inicioTurnoTimestamp) {
    const segundos = Math.max(1, Math.round((Date.now() - inicioTurnoTimestamp) / 1000));
    tempoAcumulado[timeAtivo] += segundos;
    inicioTurnoTimestamp = null;
  }

  const p = perguntas[indicePerguntaAtual];

  if (respostaSelecionada === p.respostaCorreta) {
    // ---- RESPOSTA CORRETA ----
    if (audio) audio.tocar("acerto", 0.9);
    revelarRespostaCorreta();

    placar[timeAtivo]++;
    pontosTexto[timeAtivo].innerText = placar[timeAtivo];
    dispararAnimacao(pontosTexto[timeAtivo], "animar-ponto");

    concluirPergunta();
  } else {
    // ---- RESPOSTA INCORRETA ----
    if (audio) audio.tocar("erro", 0.9);

    erros[timeAtivo]++;

    const links = document.querySelectorAll(".respostas ol li a");
    if (links[respostaSelecionada]) {
      links[respostaSelecionada].classList.add("incorreta");
      dispararAnimacao(links[respostaSelecionada], "animar-shake");
    }
    dispararAnimacao(perguntaBox, "animar-shake");

    if (tentativaNumero === 1) {
      if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);
      agendarRepasse();
    } else {
      concluirPerguntaSemPontuar();
    }
  }
});

function concluirPergunta() {
  perguntaConcluida = true;
  confirmado = true;
  emFaseLeitura = false;
  if (timerPerguntaInterval) clearInterval(timerPerguntaInterval);
  if (timerLeituraInterval) clearInterval(timerLeituraInterval);
  if (tempoContainer) tempoContainer.classList.remove("urgente");
  if (audio) {
    audio.parar("tictac");
    audio.parar("tensao");
  }

  // Retorna o Arduino para o estado Aguardando (anel multicolorido + botões travados)
  if (api) api.enviarSerial("AGUARDAR");

  if (respostasContainer) {
    respostasContainer.classList.remove("oculto-leitura");
    respostasContainer.classList.add("desativado");
  }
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
  if (timerLeituraInterval) clearInterval(timerLeituraInterval);
  if (timerJogoInterval) clearInterval(timerJogoInterval);
  if (audio) audio.pararTodos();
  if (api) api.enviarSerial("AGUARDAR");

  const dadosPlacar = {
    placar1: placar[1],
    placar2: placar[2],
    tempoJogoTotal,
    tempo1: tempoAcumulado[1],
    tempo2: tempoAcumulado[2],
    erros1: erros[1],
    erros2: erros[2],
  };
  localStorage.setItem("dadosPlacar", JSON.stringify(dadosPlacar));

  window.location.href = `placar.html?p1=${placar[1]}&p2=${placar[2]}&tempo=${tempoJogoTotal}&tempo1=${tempoAcumulado[1]}&tempo2=${tempoAcumulado[2]}&erros1=${erros[1]}&erros2=${erros[2]}`;
}

// ============================================================================
// 9. AJUSTE MANUAL DO PLACAR (CONTROLE DO MEDIADOR)
// ============================================================================

[1, 2].forEach((n) => {
  pontosTexto[n].addEventListener("click", () => {
    placar[n]++;
    pontosTexto[n].innerText = placar[n];
    dispararAnimacao(pontosTexto[n], "animar-ponto");
  });
  pontosTexto[n].addEventListener("contextmenu", (e) => {
    e.preventDefault();
    if (placar[n] > 0) {
      placar[n]--;
      pontosTexto[n].innerText = placar[n];
    }
  });
});

// Dispara o fluxo inicial do jogo
init();
