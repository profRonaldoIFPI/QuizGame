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

const Equipes = window.Equipes;

// Lê um número dos dados da partida (URL); NaN quando ausente
const lerParametro = (nome) => parseInt(params.get(nome), 10);

let dados = {
  placar1: lerParametro("p1"),
  placar2: lerParametro("p2"),
  tempoJogoTotal: lerParametro("tempo"),
  tempo1: lerParametro("tempo1"),
  tempo2: lerParametro("tempo2"),
  erros1: lerParametro("erros1"),
  erros2: lerParametro("erros2"),
};

// Fallback de segurança: caso os parâmetros não estejam na URL, busca no localStorage
if (isNaN(dados.placar1) || isNaN(dados.placar2)) {
  try {
    dados = JSON.parse(localStorage.getItem("dadosPlacar")) || {};
  } catch (e) {
    console.error("Erro ao ler dados do localStorage:", e);
    dados = {};
  }
}

// Garante que valores nulos ou inválidos sejam tratados como zero
const numero = (valor) => (Number.isFinite(valor) ? valor : 0);
const placar = { 1: numero(dados.placar1), 2: numero(dados.placar2) };
const tempoResposta = { 1: numero(dados.tempo1), 2: numero(dados.tempo2) };
const erros = { 1: numero(dados.erros1), 2: numero(dados.erros2) };
const tempoJogoTotal = numero(dados.tempoJogoTotal);

// ============================================================================
// 2. ATUALIZAÇÃO DOS ELEMENTOS DO DOM (INTERFACE)
// ============================================================================

const tituloVencedor = document.getElementById("titulo-vencedor");
const subtituloCriterio = document.getElementById("subtitulo-criterio");
const elTempoJogo = document.getElementById("tempo-jogo");

// Preenche os valores gigantes do placar e estatísticas detalhadas
[1, 2].forEach((n) => {
  document.getElementById(`placar-${n}`).innerText = placar[n];
  document.getElementById(`tempo-resp-${n}`).innerText = `${tempoResposta[n]}s`;
  document.getElementById(`erros-${n}`).innerText = erros[n];
});

// Formata o cronômetro do tempo total em formato MM:SS
const minutos = String(Math.floor(tempoJogoTotal / 60)).padStart(2, "0");
const segundos = String(tempoJogoTotal % 60).padStart(2, "0");
if (elTempoJogo) elTempoJogo.innerText = `${minutos}:${segundos}`;

// ============================================================================
// 3. REGRAS DE VITÓRIA E APLICAÇÃO DOS CRITÉRIOS DE DESEMPATE
// ============================================================================

/**
 * Aplica os critérios em ordem: mais pontos, menor tempo, menos erros.
 * Retorna o vencedor (1, 2 ou 0 para empate) e o texto do critério usado.
 */
function apurarVencedor(cores) {
  const nome = (n) => Equipes.CORES[cores[n - 1]].nome;
  const comparar = (valores) => {
    const melhor = valores[1] < valores[2] ? 1 : 2;
    const outro = melhor === 1 ? 2 : 1;
    return { melhor, texto: `${nome(melhor)} (${valores[melhor]}s) vs ${nome(outro)} (${valores[outro]}s)` };
  };

  if (placar[1] !== placar[2]) {
    return { vencedor: placar[1] > placar[2] ? 1 : 2, criterio: "Vitória por Maior Pontuação!" };
  }
  if (tempoResposta[1] !== tempoResposta[2]) {
    const { melhor, texto } = comparar(tempoResposta);
    return { vencedor: melhor, criterio: `⚡ Desempate por MENOR TEMPO: ${texto}!` };
  }
  if (erros[1] !== erros[2]) {
    const melhor = erros[1] < erros[2] ? 1 : 2;
    const outro = melhor === 1 ? 2 : 1;
    return {
      vencedor: melhor,
      criterio: `🎯 Desempate por MENOS ERROS: ${nome(melhor)} (${erros[melhor]}) vs ${nome(outro)} (${erros[outro]})!`,
    };
  }
  return {
    vencedor: 0,
    criterio: `🤝 Empate Absoluto em Pontos (${placar[1]}), Tempo (${tempoResposta[1]}s) e Erros (${erros[1]})!`,
  };
}

let coresConfetes = [];

// Aplica as cores do vencedor no fundo, no título e nos confetes
function exibirResultado(cores) {
  Equipes.aplicarTema(document.documentElement, cores);
  const { vencedor, criterio } = apurarVencedor(cores);
  let titulo = "🤝 Grande Empate!";
  let corTitulo = "#d35400";

  if (vencedor === 0) {
    document.body.style.background = Equipes.gradientePastel(cores);
    coresConfetes = ["#f1c40f", "#e67e22", "#2ecc71", "#9b59b6", "#3498db", "#e74c3c"];
  } else {
    const id = cores[vencedor - 1];
    const cor = Equipes.CORES[id];
    titulo = `🏆 ${Equipes.nomeTime(id)} Venceu!`;
    // Amarelo não tem contraste no cartão branco: o título fica escuro
    corTitulo = id === "amarelo" ? cor.texto : cor.vivo;
    document.body.style.background = cor.vivo;
    coresConfetes = [cor.vivo, cor.pastel, "#f1c40f", "#ffffff"];
  }

  if (tituloVencedor) {
    tituloVencedor.innerText = titulo;
    tituloVencedor.style.color = corTitulo;
  }
  if (subtituloCriterio) subtituloCriterio.innerText = criterio;
}

exibirResultado(Equipes.carregar(localStorage));
window.addEventListener("equipes-alteradas", (e) => exibirResultado(e.detail));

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
  if (window.painelConexao && window.painelConexao.estaAberto()) return;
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
