// Abre o app com dados isolados e o controla pelo protocolo de depuração
const { spawn } = require("child_process");
const path = require("path"), fs = require("fs"), os = require("os");
const APP = path.resolve(__dirname, "..", "..");
// Capturas de tela só quando QUIZ_FOTOS aponta para uma pasta
const FOTOS = process.env.QUIZ_FOTOS;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function abrir() {
  const dados = fs.mkdtempSync(path.join(os.tmpdir(), "quiz-e2e-"));
  const eletron = require(APP + "/node_modules/electron");
  const proc = spawn(eletron, [APP, "--no-sandbox", "--remote-debugging-port=9333", "--user-data-dir=" + dados]);
  const log = [];
  proc.stdout.on("data", (d) => log.push(...String(d).split("\n").filter(Boolean)));
  proc.stderr.on("data", () => {});
  let alvo;
  for (let i = 0; i < 100 && !alvo; i++) {
    await dormir(200);
    try { alvo = (await (await fetch("http://127.0.0.1:9333/json")).json()).find((t) => t.type === "page"); } catch {}
  }
  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const pend = new Map(); const erros = [], dialogos = [];
  const cdp = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) pend.get(m.id)(m);
    else if (m.method === "Runtime.exceptionThrown") erros.push(m.params.exceptionDetails.exception?.description);
    else if (m.method === "Page.javascriptDialogOpening") { dialogos.push(m.params.message); cdp("Page.handleJavaScriptDialog", { accept: true }); }
  };
  await cdp("Runtime.enable"); await cdp("Page.enable"); await dormir(1000);
  const js = async (expression) => {
    const m = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.exception.description);
    return m.result.result.value;
  };
  const tecla = async (key) => { await js(`window.dispatchEvent(new KeyboardEvent("keydown",{key:${JSON.stringify(key)},cancelable:true}))`); };
  const foto = async (nome) => { if (!FOTOS) return; const m = await cdp("Page.captureScreenshot"); fs.writeFileSync(path.join(FOTOS, nome), Buffer.from(m.result.data, "base64")); };
  const fechar = () => { proc.once("exit", () => fs.rmSync(dados, { recursive: true, force: true })); ws.close(); proc.kill(); };
  return { js, tecla, foto, fechar, log, erros, dialogos, dormir };
}
function arduinoFalso() {
  const p = spawn("python3", [path.join(__dirname, "arduino_falso.py")]);
  const linhas = [];
  p.stdout.on("data", (d) => linhas.push(...String(d).split("\n").filter(Boolean)));
  return { linhas, porta: async () => { while (!linhas.length) await dormir(50); return linhas.shift(); },
    enviar: (t) => p.stdin.write(t + "\n"), fechar: () => p.kill() };
}
module.exports = { abrir, arduinoFalso, dormir };
