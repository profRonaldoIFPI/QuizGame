const assert = require("node:assert");
const { abrir, arduinoFalso, dormir } = require("./app");
(async () => {
  const ard = arduinoFalso(); const porta = await ard.porta(); const app = await abrir();
  const turnos = () => ard.linhas.filter((l) => l.startsWith("TURNO"));
  const esperar = async (cond, ms, nome) => { const fim = Date.now() + ms; while (!(await cond())) { if (Date.now() > fim) throw new Error("não ocorreu: " + nome + " | " + ard.linhas.slice(-6)); await dormir(50); } };
  const fundo = () => app.js(`document.body.style.background`);
  try {
    await app.js(`localStorage.setItem('quizTempoResposta','15'); localStorage.setItem('quizTempoLeitura','2');
      localStorage.setItem('quizCoresEquipes','["amarelo","verde"]'); location.reload()`);
    await dormir(1200);
    assert.deepStrictEqual(await app.js(`[...document.querySelectorAll('.time-pill')].map(e=>e.innerText.toUpperCase())`), ["TIME AMARELO", "TIME VERDE"]);
    await app.foto("inicio.png");
    await app.js(`quizAPI.conectar(${JSON.stringify(porta)},Equipes.comandoCores(["amarelo","verde"]))`);
    await app.js(`quizAPI.executarAcaoMenu('iniciar-jogo')`); await dormir(700);

    // leitura: gradiente pastel e teclas sem efeito
    assert.match(await fundo(), /linear-gradient.*255, 243, 184.*204, 242, 213/);
    await app.tecla("1"); assert.equal(turnos().length, 0);
    await app.foto("leitura.png");
    await esperar(() => ard.linhas.includes("LIBERAR"), 4000, "LIBERAR");
    ard.enviar("PRONTO"); await dormir(300);
    assert.match(await fundo(), /linear-gradient/);

    // painel aberto: teclas não disparam
    await app.js(`painelConexao.abrir()`); await app.tecla("1"); await dormir(200);
    assert.equal(turnos().length, 0);
    await app.js(`document.getElementById('conexao-cancelar').click()`);

    ard.enviar("B1"); await dormir(300);
    assert.equal(turnos()[0], "TURNO:1:15:15");
    assert.equal(await fundo(), "rgb(255, 208, 0)");
    await app.foto("turno.png");

    // mudar o tempo configurado no meio do turno não altera o total do turno
    await app.js(`tempoMaximoPergunta = 45`);
    await esperar(() => turnos().includes("TURNO:1:13:15"), 4000, "tique");

    // trocar as cores no meio do turno repinta e reenvia o turno
    await app.js(`painelConexao.abrir()`); await app.js(`new Promise(r=>{const t=setInterval(()=>{if(!document.getElementById('conexao-conectar').disabled){clearInterval(t);r()}},50)})`);
    await app.js(`document.querySelector('input[name=cor-botao1][value=vermelho]').click()`);
    const antes = ard.linhas.length;
    await app.js(`document.getElementById('conexao-conectar').click()`); await dormir(400);
    const novas = ard.linhas.slice(antes);
    assert.equal(novas.find((l) => !l.startsWith("TURNO")), "CORES:255,0,0,0,255,0");
    assert.match(novas.at(-1), /^TURNO:1:\d+:15$/);
    assert.equal(await fundo(), "rgb(229, 57, 53)");

    // tempo esgotado: zero e repassagem só com TURNO
    await esperar(() => turnos().includes("TURNO:2:15:15"), 20000, "repassagem");
    assert.ok(turnos().includes("TURNO:1:0:15"));
    assert.equal(await fundo(), "rgb(22, 163, 74)");
    assert.ok(!ard.linhas.some((l) => l.startsWith("SET_")));

    await app.js(`document.querySelectorAll('.respostas ol li a')[perguntas[0].respostaCorreta].click(); document.querySelector('.botoes button').click()`);
    await dormir(400);
    assert.equal(ard.linhas.at(-1), "AGUARDAR");
    assert.deepStrictEqual(await app.js(`[...document.querySelectorAll('footer .pontos')].map(e=>e.innerText)`), ["0", "1"]);

    await app.js(`finalizarJogo()`); await dormir(1200);
    assert.match(await app.js(`document.getElementById('titulo-vencedor').innerText.toUpperCase()`), /TIME VERDE VENCEU/);
    assert.deepStrictEqual(await app.js(`['placar-1','placar-2','tempo-resp-1','erros-1','erros-2'].map(i=>document.getElementById(i).innerText)`), ["0", "1", "15s", "1", "0"]);
    await app.foto("placar.png");

    // vitória do amarelo (título escuro) e empate com desempate
    const ir = async (q) => { await app.js(`location.href='placar.html?${q}'`); await dormir(900); };
    await app.js(`localStorage.setItem('quizCoresEquipes','["amarelo","azul"]')`);
    await ir("p1=1&p2=1&tempo=9&tempo1=3&tempo2=8&erros1=0&erros2=0");
    assert.match(await app.js(`document.getElementById('titulo-vencedor').innerText.toUpperCase()`), /TIME AMARELO VENCEU/);
    assert.match(await app.js(`document.getElementById('subtitulo-criterio').innerText`), /Amarelo \(3s\) vs Azul \(8s\)/);
    assert.equal(await app.js(`document.getElementById('titulo-vencedor').style.color`), "rgb(30, 39, 46)");
    await app.foto("placar-amarelo.png");
    await ir("p1=0&p2=0&tempo=1&tempo1=0&tempo2=0&erros1=0&erros2=0");
    assert.match(await app.js(`document.getElementById('titulo-vencedor').innerText.toUpperCase()`), /EMPATE/);
    assert.deepStrictEqual(app.erros, []);
    console.log("E2E jogo: OK");
  } finally { app.fechar(); ard.fechar(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
