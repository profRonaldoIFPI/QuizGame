/**
 * ============================================================================
 * PROJETO: Quiz Game Desktop (Electron + Arduino)
 * ARQUIVO: conexao.js (Painel de conexão: porta serial e cores dos botões)
 * ============================================================================
 *
 * Painel usado nas três telas. Abre pelo botão "Conectar Botões", por F2 ou
 * pelo menu, sem sair da tela atual. As cores só são salvas quando a conexão
 * dá certo; então o evento "equipes-alteradas" avisa a página para se repintar.
 * ============================================================================
 */
(function () {
  const api = window.quizAPI;
  const Equipes = window.Equipes;
  let fundo = null;
  let escolha = null; // [cor do botão 1, cor do botão 2]
  let conectando = false;

  const estaAberto = () => fundo !== null;
  const el = (id) => document.getElementById(id);

  function opcoesDeCor(botao) {
    const opcoes = Object.entries(Equipes.CORES).map(([id, cor]) => `
      <label class="conexao-cor">
        <input type="radio" name="cor-botao${botao}" value="${id}" />
        <span class="conexao-amostra" style="background:${cor.vivo}"></span>${cor.nome}
      </label>`).join("");
    return `<fieldset><legend>Botão ${botao}</legend>${opcoes}</fieldset>`;
  }

  // Sincroniza os botões de opção e a prévia com a escolha atual
  function atualizarCores() {
    [0, 1].forEach((indice) => {
      fundo.querySelectorAll(`input[name=cor-botao${indice + 1}]`).forEach((radio) => {
        radio.checked = radio.value === escolha[indice];
        radio.disabled = radio.value === escolha[1 - indice];
      });
    });
    el("conexao-previa").style.background = Equipes.gradientePastel(escolha);
  }

  async function listarPortas() {
    const seletor = el("conexao-porta");
    if (!seletor) return;
    const anterior = seletor.value;
    let portas = [];
    let status = null;
    try {
      [portas, status] = await Promise.all([api.listarPortas(), api.obterStatus()]);
    } catch (err) {
      mostrarErro(`Não foi possível listar as portas: ${err.message}`);
    }
    if (!estaAberto()) return;

    // A porta em uso sempre aparece, mesmo que o sistema não a liste
    const conectada = status && status.fisicaAberta ? status.portaNome : null;
    if (conectada && !portas.includes(conectada)) portas.unshift(conectada);

    seletor.innerHTML = "";
    portas.forEach((porta) => seletor.add(new Option(porta, porta)));
    seletor.add(new Option("Simulação (teclas 1 / 2)", "SIMULACAO"));

    // Preferência: seleção anterior, porta já conectada, primeira porta física
    // Em simulação, a simulação vem selecionada (trocar só as cores não muda a porta)
    const emSimulacao = status && status.portaConectada && !status.fisicaAberta ? "SIMULACAO" : null;
    const preferidas = [anterior, conectada, emSimulacao, portas[0]];
    seletor.value = preferidas.find((p) => p && (p === "SIMULACAO" || portas.includes(p))) || "SIMULACAO";
    if (!conectando) el("conexao-conectar").disabled = false;
  }

  function mostrarErro(msg) {
    const alvo = el("conexao-erro");
    if (alvo) alvo.innerText = msg;
  }

  function definirOcupado(ocupado) {
    conectando = ocupado;
    el("conexao-conectar").disabled = ocupado;
    el("conexao-cancelar").disabled = ocupado;
    el("conexao-conectar").innerText = ocupado ? "Conectando..." : "Conectar";
  }

  async function conectar() {
    const porta = el("conexao-porta").value;
    if (conectando || !porta) return;
    const cores = [...escolha];
    definirOcupado(true);
    mostrarErro("");
    try {
      const resultado = await api.conectar(porta, Equipes.comandoCores(cores));
      if (!resultado.ok) {
        mostrarErro(`Falha ao conectar em ${porta}: ${resultado.erro}`);
        return;
      }
      Equipes.salvar(localStorage, cores);
      conectando = false;
      fechar();
      window.dispatchEvent(new CustomEvent("equipes-alteradas", { detail: cores }));
    } catch (err) {
      mostrarErro(`Falha ao conectar: ${err.message}`);
    } finally {
      if (estaAberto()) definirOcupado(false);
    }
  }

  function fechar() {
    if (!fundo || conectando) return;
    fundo.remove();
    fundo = null;
  }

  function abrir() {
    if (fundo || !api) return;
    escolha = Equipes.carregar(localStorage);

    fundo = document.createElement("div");
    fundo.className = "conexao-fundo";
    fundo.innerHTML = `
      <section class="conexao-painel" role="dialog" aria-modal="true" aria-label="Conectar botões">
        <h2>🔌 Conectar botões</h2>
        <p class="conexao-linha">
          <label for="conexao-porta">Porta:</label>
          <select id="conexao-porta"></select>
          <button type="button" id="conexao-atualizar" title="Atualizar lista de portas">↻</button>
        </p>
        ${opcoesDeCor(1)}
        ${opcoesDeCor(2)}
        <button type="button" id="conexao-inverter">⇄ Inverter</button>
        <div id="conexao-previa" title="Prévia do fundo da tela">Prévia do fundo</div>
        <p id="conexao-erro" role="alert"></p>
        <p class="conexao-acoes">
          <button type="button" id="conexao-cancelar">Cancelar</button>
          <button type="button" id="conexao-conectar" disabled>Conectar</button>
        </p>
      </section>`;
    // Painel anexado ao <html> para não herdar os estilos do <main> do jogo
    document.documentElement.appendChild(fundo);

    fundo.querySelectorAll("input[type=radio]").forEach((radio) => {
      radio.addEventListener("change", () => {
        escolha[radio.name === "cor-botao1" ? 0 : 1] = radio.value;
        atualizarCores();
      });
    });
    el("conexao-inverter").addEventListener("click", () => {
      escolha.reverse();
      atualizarCores();
    });
    el("conexao-atualizar").addEventListener("click", listarPortas);
    el("conexao-cancelar").addEventListener("click", fechar);
    el("conexao-conectar").addEventListener("click", conectar);

    atualizarCores();
    listarPortas();
    el("conexao-porta").focus();
  }

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !estaAberto()) return;
    e.preventDefault(); // avisa as demais telas que este Esc já foi usado
    fechar();
  });

  if (api && api.onAbrirPainelConexao) api.onAbrirPainelConexao(abrir);

  window.painelConexao = { abrir, estaAberto };
})();
