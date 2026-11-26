const assert = require("node:assert");
const { abrir, arduinoFalso, dormir } = require("./app");
(async () => {
  const ard = arduinoFalso(); const porta = await ard.porta(); const app = await abrir();
  try {
    // falha ao abrir: não se declara conectado
    const ruim = await app.js(`quizAPI.conectar("/dev/nao-existe","CORES:255,0,0,0,0,255")`);
    assert.equal(ruim.ok, false); assert.ok(ruim.erro); assert.equal(ruim.status.fisicaAberta, false);
    const bom = await app.js(`quizAPI.conectar(${JSON.stringify(porta)},"CORES:255,160,0,0,255,0")`);
    assert.equal(bom.ok, true); assert.equal(bom.status.fisicaAberta, true);
    await dormir(2500);
    assert.ok(ard.linhas.includes("OLA"), "enviou OLA");
    ard.linhas.length = 0; ard.enviar("ONLINE"); await dormir(400);
    assert.deepStrictEqual(ard.linhas, ["CORES:255,160,0,0,255,0", "AGUARDAR"]);
    await app.js(`quizAPI.enviarSerial("TURNO:2:9:30")`); await dormir(300);
    ard.linhas.length = 0; ard.enviar("ONLINE"); await dormir(400);
    assert.deepStrictEqual(ard.linhas, ["CORES:255,160,0,0,255,0", "TURNO:2:9:30"]);
    // mesma porta: só atualiza as cores
    ard.linhas.length = 0;
    assert.equal((await app.js(`quizAPI.conectar(${JSON.stringify(porta)},"CORES:255,0,0,0,0,255")`)).ok, true);
    await dormir(2500); assert.deepStrictEqual(ard.linhas, ["CORES:255,0,0,0,0,255"]);
    // painel: abre, não repete cor, cancelar não salva
    await app.js(`painelConexao.abrir()`); await app.js(`new Promise(r=>{const t=setInterval(()=>{if(!document.getElementById('conexao-conectar').disabled){clearInterval(t);r()}},50)})`);
    assert.equal(await app.js(`painelConexao.estaAberto()`), true);
    assert.equal(await app.js(`document.querySelector('input[name=cor-botao1][value=azul]').disabled`), true);
    await app.js(`document.querySelector('input[name=cor-botao1][value=amarelo]').click()`);
    await app.js(`document.getElementById('conexao-cancelar').click()`);
    assert.equal(await app.js(`localStorage.getItem('quizCoresEquipes')`), null);
    // conectar em simulação salva e avisa a página
    await app.js(`painelConexao.abrir()`); await app.js(`new Promise(r=>{const t=setInterval(()=>{if(!document.getElementById('conexao-conectar').disabled){clearInterval(t);r()}},50)})`);
    // em simulação, o painel deve vir com a simulação selecionada
    assert.equal((await app.js(`quizAPI.conectar('SIMULACAO','CORES:255,0,0,0,0,255')`)).ok, true);
    await app.js(`document.getElementById('conexao-cancelar').click()`);
    await app.js(`painelConexao.abrir()`); await app.js(`new Promise(r=>{const t=setInterval(()=>{if(!document.getElementById('conexao-conectar').disabled){clearInterval(t);r()}},50)})`);
    assert.equal(await app.js(`document.getElementById('conexao-porta').value`), 'SIMULACAO');
    await app.js(`window.__ev=null; addEventListener('equipes-alteradas',e=>window.__ev=e.detail);
      document.querySelector('input[name=cor-botao1][value=amarelo]').click();
      document.querySelector('input[name=cor-botao2][value=verde]').click();
      document.getElementById('conexao-porta').value='SIMULACAO'`);
    await app.foto("painel.png");
    await app.js(`document.getElementById('conexao-conectar').click()`); await dormir(600);
    assert.equal(await app.js(`painelConexao.estaAberto()`), false);
    assert.deepStrictEqual(await app.js(`window.__ev`), ["amarelo", "verde"]);
    assert.equal(await app.js(`localStorage.getItem('quizCoresEquipes')`), '["amarelo","verde"]');
    assert.deepStrictEqual(app.erros, []);
    console.log("E2E conexão: OK");
  } finally { app.fechar(); ard.fechar(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
