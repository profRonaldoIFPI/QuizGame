/**
 * ============================================================================
 * PROJETO: Quiz Game Desktop (Electron + Arduino)
 * ARQUIVO: placar.js (Lógica, Estatísticas e Animação da Tela de Placar Final)
 * ============================================================================
 * 
 * CONCEITO DIDÁTICO / CONTEÚDO DE AULA:
 * Separar a lógica JavaScript em um arquivo próprio (.js) desacopla o comportamento
 * da marcação (HTML) e do design (CSS), seguindo o princípio da Separação de
 * Responsabilidades (Separation of Concerns).
 * 
 * CRITÉRIOS HIERÁRQUICOS DE DESEMPATE:
 * 1º Critério: Pontuação no placar (número de respostas corretas).
 * 2º Critério (em caso de empate): Menor tempo total acumulado que a equipe
 *    gastou durante seus turnos de resposta.
 * 3º Critério (se o tempo também for idêntico): Menor número de erros cometidos.
 * 4º Critério final: Empate absoluto.
 * ============================================================================
 */

// ============================================================================
// 1. EXTRAÇÃO DE PARÂMETROS DA PARTIDA (URL OU LOCALSTORAGE)
// ============================================================================

const params = new URLSearchParams(window.location.search);

let placarVermelho = parseInt(params.get("vermelho"), 10);
let placarAzul = parseInt(params.get("azul"), 10);
let tempoJogoTotal = parseInt(params.get("tempo"), 10);
let tempoVermelho = parseInt(params.get("tempoV"), 10);
let tempoAzul = parseInt(params.get("tempoA"), 10);
let errosVermelho = parseInt(params.get("errosV"), 10);
let errosAzul = parseInt(params.get("errosA"), 10);

// Fallback de segurança: caso os parâmetros não estejam na URL, busca no localStorage
if (isNaN(placarVermelho) || isNaN(placarAzul)) {
  const dadosSalvos = localStorage.getItem("dadosPlacar");
  if (dadosSalvos) {
    try {
      const parsed = JSON.parse(dadosSalvos);
      placarVermelho = parsed.placarVermelho || 0;
      placarAzul = parsed.placarAzul || 0;
      tempoJogoTotal = parsed.tempoJogoTotal || 0;
      tempoVermelho = parsed.tempoVermelho || 0;
      tempoAzul = parsed.tempoAzul || 0;
      errosVermelho = parsed.errosVermelho || 0;
      errosAzul = parsed.errosAzul || 0;
    } catch (e) {
      console.error("Erro ao ler dados do localStorage:", e);
      placarVermelho = 0;
      placarAzul = 0;
      tempoJogoTotal = 0;
      tempoVermelho = 0;
      tempoAzul = 0;
      errosVermelho = 0;
      errosAzul = 0;
    }
  } else {
    placarVermelho = 0;
    placarAzul = 0;
    tempoJogoTotal = 0;
    tempoVermelho = 0;
    tempoAzul = 0;
    errosVermelho = 0;
    errosAzul = 0;
  }
}

// Garante que valores nulos ou inválidos sejam tratados como zero
if (isNaN(tempoJogoTotal)) tempoJogoTotal = 0;
if (isNaN(tempoVermelho)) tempoVermelho = 0;
if (isNaN(tempoAzul)) tempoAzul = 0;
if (isNaN(errosVermelho)) errosVermelho = 0;
if (isNaN(errosAzul)) errosAzul = 0;

// ============================================================================
// 2. ATUALIZAÇÃO DOS ELEMENTOS DO DOM (INTERFACE)
// ============================================================================

const tituloVencedor = document.getElementById("titulo-vencedor");
const subtituloCriterio = document.getElementById("subtitulo-criterio");
const elPlacarVermelho = document.getElementById("placar-vermelho");
const elPlacarAzul = document.getElementById("placar-azul");
const elTempoJogo = document.getElementById("tempo-jogo");
const elTempoRespVermelho = document.getElementById("tempo-resp-vermelho");
const elTempoRespAzul = document.getElementById("tempo-resp-azul");
const elErrosVermelho = document.getElementById("erros-vermelho");
const elErrosAzul = document.getElementById("erros-azul");

// Preenche os valores gigantes do placar e estatísticas detalhadas
if (elPlacarVermelho) elPlacarVermelho.innerText = placarVermelho;
if (elPlacarAzul) elPlacarAzul.innerText = placarAzul;
if (elTempoRespVermelho) elTempoRespVermelho.innerText = `${tempoVermelho}s`;
if (elTempoRespAzul) elTempoRespAzul.innerText = `${tempoAzul}s`;
if (elErrosVermelho) elErrosVermelho.innerText = errosVermelho;
if (elErrosAzul) elErrosAzul.innerText = errosAzul;

// Formata o cronômetro do tempo total em formato MM:SS
const minutos = String(Math.floor(tempoJogoTotal / 60)).padStart(2, "0");
const segundos = String(tempoJogoTotal % 60).padStart(2, "0");
if (elTempoJogo) elTempoJogo.innerText = `${minutos}:${segundos}`;

// ============================================================================
// 3. REGRAS DE VITÓRIA E APLICAÇÃO DOS CRITÉRIOS DE DESEMPATE
// ============================================================================

let vencedor = "EMPATE"; // Possíveis estados: 'VERMELHO', 'AZUL' ou 'EMPATE'
let textoCriterio = "";
let coresConfetes = ["#f1c40f", "#e67e22", "#2ecc71", "#9b59b6", "#3498db", "#e74c3c"];

if (placarVermelho > placarAzul) {
  // 1º Critério: Maior número de acertos
  vencedor = "VERMELHO";
  textoCriterio = "Vitória por Maior Pontuação!";
} else if (placarAzul > placarVermelho) {
  // 1º Critério: Maior número de acertos
  vencedor = "AZUL";
  textoCriterio = "Vitória por Maior Pontuação!";
} else {
  // EMPATE DE PONTOS! Aplicação dos critérios de desempate:
  // Critério A: Menor tempo acumulado nas respostas
  if (tempoVermelho < tempoAzul) {
    vencedor = "VERMELHO";
    textoCriterio = `⚡ Desempate por MENOR TEMPO: Vermelho (${tempoVermelho}s) vs Azul (${tempoAzul}s)!`;
  } else if (tempoAzul < tempoVermelho) {
    vencedor = "AZUL";
    textoCriterio = `⚡ Desempate por MENOR TEMPO: Azul (${tempoAzul}s) vs Vermelho (${tempoVermelho}s)!`;
  } else {
    // Critério B: Menor número de erros cometidos
    if (errosVermelho < errosAzul) {
      vencedor = "VERMELHO";
      textoCriterio = `🎯 Desempate por MENOS ERROS: Vermelho (${errosVermelho}) vs Azul (${errosAzul})!`;
    } else if (errosAzul < errosVermelho) {
      vencedor = "AZUL";
      textoCriterio = `🎯 Desempate por MENOS ERROS: Azul (${errosAzul}) vs Vermelho (${errosVermelho})!`;
    } else {
      // Empate absoluto em tudo
      vencedor = "EMPATE";
      textoCriterio = `🤝 Empate Absoluto em Pontos (${placarVermelho}), Tempo (${tempoVermelho}s) e Erros (${errosVermelho})!`;
    }
  }
}

// Aplicação das cores do vencedor no background e paleta dos confetes
if (vencedor === "VERMELHO") {
  document.body.style.backgroundColor = "#c0392b";
  if (tituloVencedor) {
    tituloVencedor.innerText = "🏆 Time Vermelho Venceu!";
    tituloVencedor.style.color = "#c0392b";
  }
  if (subtituloCriterio) subtituloCriterio.innerText = textoCriterio;
  coresConfetes = ["#e74c3c", "#c0392b", "#ff7675", "#f1c40f", "#ffffff"];
} else if (vencedor === "AZUL") {
  document.body.style.backgroundColor = "#2980b9";
  if (tituloVencedor) {
    tituloVencedor.innerText = "🏆 Time Azul Venceu!";
    tituloVencedor.style.color = "#2980b9";
  }
  if (subtituloCriterio) subtituloCriterio.innerText = textoCriterio;
  coresConfetes = ["#3498db", "#2980b9", "#74b9ff", "#f1c40f", "#ffffff"];
} else {
  document.body.style.backgroundColor = "#d35400";
  if (tituloVencedor) {
    tituloVencedor.innerText = "🤝 Grande Empate!";
    tituloVencedor.style.color = "#d35400";
  }
  if (subtituloCriterio) subtituloCriterio.innerText = textoCriterio;
  coresConfetes = ["#f1c40f", "#e67e22", "#2ecc71", "#9b59b6", "#3498db", "#e74c3c"];
}

// Botões de navegação e atalhos de teclado (Enter ou Barra de Espaço)
const btnJogarNovamente = document.getElementById("btn-jogar-novamente");
const btnVoltarInicio = document.getElementById("btn-voltar-inicio");

if (btnJogarNovamente) {
  btnJogarNovamente.addEventListener("click", () => {
    window.location.href = "index.html";
  });
}

if (btnVoltarInicio) {
  btnVoltarInicio.addEventListener("click", () => {
    window.location.href = "inicio.html";
  });
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    window.location.href = "inicio.html";
  }
});

// Toca a fanfarra de vitória / encerramento da partida
if (window.gerenciadorAudio) {
  window.gerenciadorAudio.tocar("vitoria", 0.9);
}

// ============================================================================
// 4. ANIMAÇÃO BALÍSTICA DE CONFETES (HTML5 CANVAS)
// ============================================================================

const canvas = document.getElementById("confetti-canvas");
const ctx = canvas ? canvas.getContext("2d") : null;

if (canvas && ctx) {
  function ajustarTamanhoCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  ajustarTamanhoCanvas();
  window.addEventListener("resize", ajustarTamanhoCanvas);

  const particulas = [];
  const numParticulasPorExplosao = 160;

  /**
   * Dispara rajadas de confetes a partir de 3 canhões (esquerdo, central e direito)
   */
  function lancarConfetes() {
    for (let i = 0; i < numParticulasPorExplosao; i++) {
      const tipoOrigem = i % 3;
      let origemX, anguloBase;

      if (tipoOrigem === 0) {
        origemX = canvas.width * 0.15; // Canhão esquerdo
        anguloBase = -Math.PI / 3;     // Ângulo ~60° para cima e direita
      } else if (tipoOrigem === 1) {
        origemX = canvas.width * 0.85; // Canhão direito
        anguloBase = -2 * Math.PI / 3; // Ângulo ~120° para cima e esquerda
      } else {
        origemX = canvas.width * 0.5;  // Canhão central
        anguloBase = -Math.PI / 2;     // 90° direto para cima
      }

      const angulo = anguloBase + (Math.random() - 0.5) * 0.85;
      const velocidade = 15 + Math.random() * 20;

      particulas.push({
        x: origemX,
        y: canvas.height + 10,
        vx: Math.cos(angulo) * velocidade,
        vy: Math.sin(angulo) * velocidade,
        largura: 7 + Math.random() * 8,
        altura: 12 + Math.random() * 10,
        cor: coresConfetes[Math.floor(Math.random() * coresConfetes.length)],
        rotacao: Math.random() * 360,
        velocidadeRotacao: (Math.random() - 0.5) * 14,
        gravidade: 0.36 + Math.random() * 0.15,
        resistencia: 0.985,
        vida: 1.0,
        decaimento: 0.0025 + Math.random() * 0.0035,
        forma: Math.random() > 0.35 ? "retangulo" : "circulo",
      });
    }
  }

  /**
   * Loop principal de renderização da física dos confetes (60 FPS)
   */
  function loopAnimacao() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = particulas.length - 1; i >= 0; i--) {
      const p = particulas[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravidade;
      p.vx *= p.resistencia;
      p.rotacao += p.velocidadeRotacao;
      p.vida -= p.decaimento;

      // Remove partículas que saíram da tela ou perderam a visibilidade
      if (p.vida <= 0 || p.y > canvas.height + 60) {
        particulas.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotacao * Math.PI) / 180);
      ctx.globalAlpha = Math.max(0, p.vida);
      ctx.fillStyle = p.cor;

      if (p.forma === "circulo") {
        ctx.beginPath();
        ctx.arc(0, 0, p.largura / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.largura / 2, -p.altura / 2, p.largura, p.altura);
      }

      ctx.restore();
    }

    requestAnimationFrame(loopAnimacao);
  }

  // Lança a primeira explosão comemorativa
  lancarConfetes();
  requestAnimationFrame(loopAnimacao);

  // Mantém novas explosões comemorativas a cada 3,5 segundos
  setInterval(() => {
    lancarConfetes();
  }, 3500);
}
