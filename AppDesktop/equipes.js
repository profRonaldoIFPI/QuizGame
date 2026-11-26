/**
 * ============================================================================
 * PROJETO: Quiz Game Desktop (Electron + Arduino)
 * ARQUIVO: equipes.js (Cores e nomes das equipes)
 * ============================================================================
 *
 * É o único lugar do projeto que conhece as cores. O jogo trabalha com
 * "equipe 1" e "equipe 2" (botão 1 e botão 2), e este módulo traduz cada uma
 * para a cor escolhida pelo apresentador.
 *
 * O mesmo arquivo funciona no navegador (window.Equipes) e no Node.js
 * (require), o que permite testá-lo com `npm test`.
 * ============================================================================
 */
(function () {
  // led: valor RGB enviado ao anel | vivo: fundo do turno | pastel: fundo neutro
  // texto: cor do texto sobre a cor viva
  const CORES = {
    vermelho: { nome: "Vermelho", led: [255, 0, 0], vivo: "#e53935", pastel: "#ffd1d1", texto: "#ffffff" },
    azul: { nome: "Azul", led: [0, 0, 255], vivo: "#1e6fe0", pastel: "#cfe2ff", texto: "#ffffff" },
    // No WS2812, 255,255,0 puxa para o verde; por isso o amarelo usa menos verde
    amarelo: { nome: "Amarelo", led: [255, 160, 0], vivo: "#ffd000", pastel: "#fff3b8", texto: "#1e272e" },
    verde: { nome: "Verde", led: [0, 255, 0], vivo: "#16a34a", pastel: "#ccf2d5", texto: "#ffffff" },
  };

  const PADRAO = ["vermelho", "azul"];
  const CHAVE = "quizCoresEquipes";

  function parValido(ids) {
    return Array.isArray(ids) && ids.length === 2 && ids[0] !== ids[1] &&
      ids.every((id) => Object.prototype.hasOwnProperty.call(CORES, id));
  }

  function carregar(storage) {
    try {
      const ids = JSON.parse(storage.getItem(CHAVE));
      if (parValido(ids)) return ids;
    } catch (_e) {
      // Valor corrompido: usa o padrão
    }
    return [...PADRAO];
  }

  function salvar(storage, ids) {
    if (!parValido(ids)) return false;
    storage.setItem(CHAVE, JSON.stringify(ids));
    return true;
  }

  function nomeTime(id) {
    return `Time ${CORES[id].nome}`;
  }

  function comandoCores(ids) {
    return `CORES:${ids.flatMap((id) => CORES[id].led).join(",")}`;
  }

  function gradientePastel(ids) {
    return `linear-gradient(135deg, ${CORES[ids[0]].pastel}, ${CORES[ids[1]].pastel})`;
  }

  // Publica as cores como variáveis CSS (--cor1, --texto2, --pastel1...)
  function aplicarTema(elementoRaiz, ids) {
    ids.forEach((id, indice) => {
      const n = indice + 1;
      elementoRaiz.style.setProperty(`--cor${n}`, CORES[id].vivo);
      elementoRaiz.style.setProperty(`--texto${n}`, CORES[id].texto);
      elementoRaiz.style.setProperty(`--pastel${n}`, CORES[id].pastel);
    });
  }

  const Equipes = { CORES, PADRAO, carregar, salvar, nomeTime, comandoCores, gradientePastel, aplicarTema };

  if (typeof module !== "undefined" && module.exports) module.exports = Equipes;
  else window.Equipes = Equipes;
})();
