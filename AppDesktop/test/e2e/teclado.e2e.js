const assert = require("node:assert");
const { abrir, arduinoFalso, dormir } = require("./app");
(async () => {
  const ard = arduinoFalso(); const porta = await ard.porta(); const app = await abrir();
  const esperar = async (cond, ms, nome) => { const fim = Date.now() + ms; while (!(await cond())) { if (Date.now() > fim) throw new Error("não ocorreu: " + nome + " | " + ard.linhas.slice(-6)); await dormir(50); } };
  const tecla = async (k) => { await app.tecla(k); await dormir(150); };
  const marcadas = () => app.js(`[...document.querySelectorAll('.respostas ol li a')].map((a,i)=>a.classList.contains('selecionado')?i:-1).filter(i=>i>=0)`);
  const pausaVisivel = () => app.js(`Boolean(document.getElementById('pausa-jogo'))`);
  const relogios = () => app.js(`[document.getElementById('relogio').innerText, document.getElementById('cronometro-geral').innerText]`);
  const congelado = async (fase) => { const antes = await relogios(); const n = ard.linhas.length; await dormir(2300); assert.deepStrictEqual(await relogios(), antes, "relógios parados: " + fase); assert.equal(ard.linhas.length, n, "sem serial na pausa: " + fase + " " + ard.linhas.slice(n)); };
  try {
    await app.js(`localStorage.setItem('quizTempoResposta','15'); localStorage.setItem('quizTempoLeitura','3'); location.reload()`);
    await dormir(1200);
    await app.js(`quizAPI.conectar(${JSON.stringify(porta)},Equipes.comandoCores(["vermelho","azul"]))`);
    await esperar(() => ard.linhas.includes("OLA"), 4000, "OLA");
    await app.js(`quizAPI.executarAcaoMenu('iniciar-jogo')`); await dormir(700);

    // pausa na leitura
    await tecla("a"); assert.deepStrictEqual(await marcadas(), []);
    await tecla("Escape"); assert.ok(await pausaVisivel());
    assert.deepStrictEqual(await app.js(`[...document.querySelectorAll('#pausa-jogo button')].map(b=>b.innerText)`), ["Continuar o jogo", "Finalizar o jogo"]);
    assert.equal(await app.js(`document.activeElement.innerText`), "Continuar o jogo");
    await app.foto("pausa.png");
    await congelado("leitura");
    await tecla("Escape"); assert.ok(!(await pausaVisivel()));
    await esperar(() => ard.linhas.includes("LIBERAR"), 5000, "LIBERAR");
    ard.enviar("PRONTO"); await dormir(300);

    // pausa com os botões liberados: trava a placa e libera de novo ao continuar
    await tecla("Escape"); assert.equal(ard.linhas.at(-1), "AGUARDAR");
    ard.enviar("B1"); await tecla("2");
    assert.ok(!ard.linhas.some((l) => l.startsWith("TURNO")));
    await app.js(`document.getElementById('pausa-continuar').click()`); await dormir(300);
    assert.equal(ard.linhas.at(-1), "LIBERAR");
    ard.enviar("PRONTO"); await dormir(300);
    ard.enviar("B1"); await dormir(300);
    assert.equal(ard.linhas.at(-1), "TURNO:1:15:15");

    // letras selecionam (minúsculas e maiúsculas); fora do intervalo não faz nada
    await tecla("a"); assert.deepStrictEqual(await marcadas(), [0]);
    await tecla("D"); assert.deepStrictEqual(await marcadas(), [3]);
    await tecla("z"); assert.deepStrictEqual(await marcadas(), [3]);

    // durante o turno, 1 a 4 também selecionam; os demais números não fazem nada
    for (const [k, i] of [["1", 0], ["2", 1], ["3", 2], ["4", 3]]) { await tecla(k); assert.deepStrictEqual(await marcadas(), [i], "tecla " + k); }
    await tecla("0"); await tecla("5"); assert.deepStrictEqual(await marcadas(), [3]);
    assert.equal(await app.js(`timeAtivo`), 1, "números não trocam a equipe da vez");

    // Ctrl+Enter não pula uma pergunta em andamento
    const ctrlEnter = async (extra = "") => { await app.js(`window.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",ctrlKey:true,cancelable:true${extra}}))`); await dormir(150); };
    await ctrlEnter();
    assert.deepStrictEqual(await app.js(`[indicePerguntaAtual, perguntaConcluida, erros[1]]`), [0, false, 0]);

    // pausa no turno: nada anda nem responde ao teclado
    const decorrido = () => app.js(`Date.now()-inicioTurnoTimestamp`);
    const antesDaPausa = await decorrido();
    await tecla("Escape"); await tecla("b"); await tecla("Enter");
    assert.deepStrictEqual(await marcadas(), [3]);
    await congelado("turno");
    await app.js(`painelConexao.abrir()`); await tecla("Escape");
    assert.ok(!(await app.js(`painelConexao.estaAberto()`)));
    assert.ok(await pausaVisivel(), "Esc fecha só o painel");
    await tecla("Escape"); assert.match(ard.linhas.at(-1), /^TURNO:1:\d+:15$/);
    await app.js(`painelConexao.abrir()`); await tecla("Escape");
    assert.ok(!(await pausaVisivel()), "Esc fecha o painel sem pausar");
    assert.ok((await decorrido()) - antesDaPausa < 1500, "pausa não conta no tempo da equipe");

    // Enter confirma; Enter repetido durante a repassagem não conta outro erro
    const errada = await app.js(`(perguntas[0].respostaCorreta+1)%4`);
    await tecla("abcd"[errada]);
    await app.js(`for (let i=0;i<3;i++) window.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter"}))`);
    await tecla("Escape"); assert.ok(!(await pausaVisivel()), "sem pausa no meio da repassagem");
    await dormir(900);
    assert.deepStrictEqual(await app.js(`[erros[1], erros[2], timeAtivo]`), [1, 0, 2]);
    await tecla("abcd"[await app.js(`perguntas[0].respostaCorreta`)]); await tecla("Enter");
    assert.deepStrictEqual(await app.js(`[placar[1], placar[2], perguntaConcluida]`), [0, 1, true]);
    await tecla("Enter"); assert.equal(await app.js(`indicePerguntaAtual`), 0, "Enter não avança");

    // Ctrl+Enter avança depois de concluída; pausado ou segurando a tecla, não
    await tecla("Escape"); await ctrlEnter(); assert.equal(await app.js(`indicePerguntaAtual`), 0); await tecla("Escape");
    await ctrlEnter(",repeat:true"); assert.equal(await app.js(`indicePerguntaAtual`), 0);
    await ctrlEnter(); assert.equal(await app.js(`indicePerguntaAtual`), 1);
    await ctrlEnter(); assert.equal(await app.js(`indicePerguntaAtual`), 1, "não pula a pergunta nova");

    // finalizar leva ao placar com os pontos atuais
    await tecla("Escape");
    await app.js(`document.getElementById('pausa-finalizar').click()`); await dormir(1200);
    assert.match(await app.js(`location.href`), /placar\.html\?p1=0&p2=1&/);
    assert.equal(ard.linhas.at(-1), "AGUARDAR");
    assert.deepStrictEqual(app.erros, []);
    console.log("E2E teclado: OK");
  } finally { app.fechar(); ard.fechar(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
