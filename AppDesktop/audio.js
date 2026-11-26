/**
 * ============================================================================
 * PROJETO: Quiz Game Desktop (Electron + Arduino)
 * ARQUIVO: audio.js (Gerenciador de Áudio MP3 e Escala de Fonte da Tela)
 * ============================================================================
 *
 * 1. Gerencia o pré-carregamento e reprodução dos arquivos MP3 localizados na
 *    pasta `sons/` (incluindo a trilha sonora de tensão em loop), além do
 *    controle global de ativação/desativação de áudio (Mute).
 * 2. Gerencia o ajuste dinâmico do tamanho da fonte na tela via atalhos
 *    `Ctrl++` (`Ctrl+=`), `Ctrl+-` e `Ctrl+0`.
 * ============================================================================
 */

const SONS_PATHS = {
  tensao: "sons/tensao.mp3",
  sirene: "sons/sirene.mp3",
  tictac: "sons/tictac.mp3",
  acerto: "sons/acerto.mp3",
  erro: "sons/erro.mp3",
  timeout: "sons/timeout.mp3",
  repassar: "sons/repassar.mp3",
  vitoria: "sons/vitoria.mp3",
};

const audios = {};

// Pré-carrega todos os efeitos sonoros e trilhas
Object.entries(SONS_PATHS).forEach(([chave, caminho]) => {
  const elementoAudio = new Audio(caminho);
  elementoAudio.preload = "auto";
  if (chave === "tensao") {
    elementoAudio.loop = true;
  }
  audios[chave] = elementoAudio;
});

// Estado de ativação do som (persistido no localStorage)
let somAtivo = localStorage.getItem("quizSomAtivo") !== "false";

// Guarda se a trilha de tensão estava ativa quando o som foi silenciado
let trilhaTensaoDeveTocar = false;
let volumeTensaoAtual = 0.4;

// Pausa do jogo: nada toca, e guardamos o que estava tocando para retomar depois
let emPausa = false;
let sonsPausados = [];

function atualizarIndicadorSomUI() {
  const badgeSom = document.getElementById("badge-som");
  if (badgeSom) {
    badgeSom.innerText = somAtivo ? "🔊 Som: ON" : "🔇 Som: OFF";
    badgeSom.classList.toggle("mudo", !somAtivo);
  }
}

function alternarSom() {
  somAtivo = !somAtivo;
  localStorage.setItem("quizSomAtivo", String(somAtivo));
  if (!somAtivo) {
    const tinhaTensao = trilhaTensaoDeveTocar;
    pararTodosOsSons();
    trilhaTensaoDeveTocar = tinhaTensao;
  } else if (trilhaTensaoDeveTocar) {
    tocarSom("tensao", volumeTensaoAtual, true);
  }
  atualizarIndicadorSomUI();
  return somAtivo;
}

function tocarSom(nome, volume = 0.85, loop = false) {
  if (nome === "tensao") {
    trilhaTensaoDeveTocar = true;
    volumeTensaoAtual = volume;
  }
  if (!somAtivo || emPausa) return;
  const audio = audios[nome];
  if (!audio) return;

  try {
    audio.loop = Boolean(loop || nome === "tensao");
    audio.pause();
    audio.currentTime = 0;
    audio.volume = Math.max(0, Math.min(1, volume));
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        console.warn(`Não foi possível reproduzir o som '${nome}':`, err.message);
      });
    }
  } catch (err) {
    console.warn(`Erro ao reproduzir '${nome}':`, err);
  }
}

function ajustarVolume(nome, volume) {
  if (nome === "tensao") {
    volumeTensaoAtual = volume;
  }
  const audio = audios[nome];
  if (!audio) return;
  audio.volume = Math.max(0, Math.min(1, volume));
}

function pararSom(nome) {
  if (nome === "tensao") {
    trilhaTensaoDeveTocar = false;
  }
  const audio = audios[nome];
  if (!audio) return;
  try {
    audio.pause();
    audio.currentTime = 0;
  } catch (_e) {
    // Ignora erros ao pausar
  }
}

function pararTodosOsSons() {
  trilhaTensaoDeveTocar = false;
  Object.keys(audios).forEach((nome) => pararSom(nome));
}

/** Interrompe os sons em andamento sem voltar ao início. */
function pausarSons() {
  emPausa = true;
  sonsPausados = Object.keys(audios).filter((nome) => !audios[nome].paused);
  sonsPausados.forEach((nome) => audios[nome].pause());
}

/** Retoma os sons do ponto em que foram pausados. */
function retomarSons() {
  emPausa = false;
  if (!somAtivo) return;
  // A trilha pode ter sido reativada (tecla M) durante a pausa
  if (trilhaTensaoDeveTocar && !sonsPausados.includes("tensao")) sonsPausados.push("tensao");
  sonsPausados.forEach((nome) => audios[nome].play().catch(() => {}));
  sonsPausados = [];
}

// ============================================================================
// CONTROLE DE TAMANHO DA FONTE (Ctrl++ / Ctrl+- / Ctrl+0)
// ============================================================================

const ESCALA_MIN = 0.6;
const ESCALA_MAX = 2.2;
const ESCALA_PASSO = 0.1;

let escalaFonte = parseFloat(localStorage.getItem("quizEscalaFonte") || "1.0");
if (isNaN(escalaFonte) || escalaFonte < ESCALA_MIN || escalaFonte > ESCALA_MAX) {
  escalaFonte = 1.0;
}

let toastTimeout = null;
let ultimoAjusteTimestamp = 0;

function aplicarEscalaFonte(exibirAviso = false) {
  document.documentElement.style.setProperty("--escala-fonte", escalaFonte.toFixed(2));
  localStorage.setItem("quizEscalaFonte", escalaFonte.toFixed(2));

  if (exibirAviso) {
    mostrarToastFonte();
  }
}

function mostrarToastFonte() {
  let toast = document.getElementById("toast-escala-fonte");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast-escala-fonte";
    Object.assign(toast.style, {
      position: "fixed",
      top: "18px",
      right: "18px",
      background: "rgba(30, 39, 46, 0.92)",
      color: "#ffffff",
      padding: "10px 20px",
      borderRadius: "30px",
      fontSize: "18px",
      fontWeight: "800",
      boxShadow: "0 6px 20px rgba(0,0,0,0.35)",
      zIndex: "9999",
      pointerEvents: "none",
      transition: "opacity 0.25s ease, transform 0.25s ease",
    });
    document.body.appendChild(toast);
  }

  const percentual = Math.round(escalaFonte * 100);
  toast.innerText = `🔤 Tamanho da Fonte: ${percentual}%`;
  toast.style.opacity = "1";
  toast.style.transform = "translateY(0)";

  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-8px)";
  }, 1300);
}

function ajustarEscalaFonte(acao) {
  // Evita disparo duplicado caso o menu nativo e o evento keydown ocorram juntos
  const agora = Date.now();
  if (agora - ultimoAjusteTimestamp < 60) return;
  ultimoAjusteTimestamp = agora;

  if (acao === "aumentar") {
    escalaFonte = Math.min(ESCALA_MAX, Math.round((escalaFonte + ESCALA_PASSO) * 10) / 10);
  } else if (acao === "diminuir") {
    escalaFonte = Math.max(ESCALA_MIN, Math.round((escalaFonte - ESCALA_PASSO) * 10) / 10);
  } else if (acao === "resetar") {
    escalaFonte = 1.0;
  }
  aplicarEscalaFonte(true);
}

// Aplica imediatamente a escala salva ao carregar o script
aplicarEscalaFonte(false);

// Escuta atalhos de teclado Ctrl++ / Ctrl+= / Ctrl+- / Ctrl+0 diretamente na página
window.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;

  if (
    e.key === "+" ||
    e.key === "=" ||
    e.code === "Equal" ||
    e.code === "NumpadAdd"
  ) {
    e.preventDefault();
    ajustarEscalaFonte("aumentar");
  } else if (
    e.key === "-" ||
    e.key === "_" ||
    e.code === "Minus" ||
    e.code === "NumpadSubtract"
  ) {
    e.preventDefault();
    ajustarEscalaFonte("diminuir");
  } else if (
    e.key === "0" ||
    e.code === "Digit0" ||
    e.code === "Numpad0"
  ) {
    e.preventDefault();
    ajustarEscalaFonte("resetar");
  }
});

// Vincula eventos vindos do menu do Electron via Preload
if (window.quizAPI) {
  if (typeof window.quizAPI.onAlternarSom === "function") {
    window.quizAPI.onAlternarSom(() => alternarSom());
  }
  if (typeof window.quizAPI.onAjustarFonte === "function") {
    window.quizAPI.onAjustarFonte((acao) => ajustarEscalaFonte(acao));
  }
}

// Atualiza o badge de som quando o DOM terminar de carregar
window.addEventListener("DOMContentLoaded", () => {
  aplicarEscalaFonte(false);
  atualizarIndicadorSomUI();
  const badgeSom = document.getElementById("badge-som");
  if (badgeSom) {
    badgeSom.addEventListener("click", () => alternarSom());
  }
});

window.gerenciadorAudio = {
  tocar: tocarSom,
  ajustarVolume,
  parar: pararSom,
  pararTodos: pararTodosOsSons,
  pausar: pausarSons,
  retomar: retomarSons,
  alternarSom,
  ajustarEscalaFonte,
  isSomAtivo: () => somAtivo,
  atualizarUI: atualizarIndicadorSomUI,
};
