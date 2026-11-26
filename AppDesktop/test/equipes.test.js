const test = require("node:test");
const assert = require("node:assert");
const E = require("../equipes.js");

// Imita o localStorage do navegador
function fake(inicial) {
  let valor = inicial;
  return { getItem: () => valor, setItem: (_chave, v) => { valor = v; } };
}

test("padrão quando vazio ou inválido", () => {
  for (const salvo of [null, "{", '"azul"', '["azul"]', '["azul","azul"]', '["roxo","azul"]', '["toString","azul"]'])
    assert.deepStrictEqual(E.carregar(fake(salvo)), ["vermelho", "azul"]);
});

test("salva par válido e recusa repetido", () => {
  const s = fake(null);
  assert.equal(E.salvar(s, ["amarelo", "verde"]), true);
  assert.equal(E.salvar(s, ["verde", "verde"]), false);
  assert.deepStrictEqual(E.carregar(s), ["amarelo", "verde"]);
});

test("comando e nomes", () => {
  assert.equal(E.comandoCores(["amarelo", "verde"]), "CORES:255,160,0,0,255,0");
  assert.equal(E.nomeTime("amarelo"), "Time Amarelo");
  assert.equal(E.gradientePastel(["amarelo", "verde"]), "linear-gradient(135deg, #fff3b8, #ccf2d5)");
  assert.equal(E.CORES.amarelo.texto, "#1e272e");
});
