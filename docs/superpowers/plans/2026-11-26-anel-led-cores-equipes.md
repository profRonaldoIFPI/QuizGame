# Anel WS2812 e cores das equipes: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o LED RGB por um anel WS2812 de 8 LEDs e permitir escolher a cor de cada botão ao conectar o app ao Arduino.

**Architecture:** O firmware só conhece botão 1 e botão 2 e recebe as cores em RGB. O app é dono das cores (`equipes.js`) e comanda a contagem no anel, enviando um `TURNO` por segundo. A lógica pura do firmware fica em um cabeçalho testável no computador.

**Tech Stack:** Arduino Uno (PlatformIO, Adafruit NeoPixel), Electron 35, serialport 13, JavaScript sem framework, `node:test`, g++.

**Spec:** `docs/superpowers/specs/2026-11-26-anel-led-cores-equipes-design.md`

## Global Constraints
- Cores: `vermelho`, `azul`, `amarelo`, `verde`. Nunca a mesma nos dois botões. Padrão: `["vermelho","azul"]`.
- Botão 1 = A0 (LED em A1). Botão 2 = pino 2 (LED no pino 3). Anel: DIN no pino 6, 8 LEDs, brilho 60/255 em constante.
- Animações sem `delay()`. Botões continuam por interrupção.
- Contagem: 1 LED por segundo, `t = T - r`, acesos `|8 - (t mod 16)|`, independente de T.
- Liberação sempre com luz branca. Texto escuro sobre amarelo.
- Serial a 9600 bps. Mensagens exatamente como na tabela do spec.
- Interface, comentários e nomes em português, no estilo didático dos cabeçalhos existentes. Dentro do código, equipe é `1` ou `2`, nunca nome de cor.
- Nenhuma dependência npm nova.
- **Sem commits sem autorização do usuário.** A árvore já tem alterações não commitadas; não reverter nem sobrescrever. Cada tarefa termina na verificação.

## Review Focus
1. Mudar o tempo de resposta durante um turno: o anel deve continuar usando o total com que o turno começou (Tarefa 5).
2. `CORES` ou `TURNO` truncado, com valor fora da faixa ou texto sobrando: o firmware ignora (Tarefa 1).
3. Cores salvas corrompidas, desconhecidas ou iguais: o app usa o padrão (Tarefa 3).
4. Teclas 1/2 com o painel aberto: não disparam botão (Tarefas 4 e 5).
5. Falha ao abrir a porta (ocupada, sem permissão): o painel continua aberto e mostra o erro; o app não se declara conectado (Tarefa 4).

---

### Task 1: Lógica pura do firmware

**Files:** Create `Arduino/include/anel.h`, `Arduino/test/host/teste_anel.cpp`

**Interfaces — Produces** (só `<stdint.h>`, `<stdio.h>`; sem `Arduino.h`):
- `uint8_t ledsAcesos(int total, int restante)`; `restante > total` conta como `t = 0`.
- `bool lerCores(const char* cmd, uint8_t cores[6])`
- `bool lerTurno(const char* cmd, int& equipe, int& restante, int& total)`; exige equipe 1 ou 2, `0 <= restante <= total`, `total > 0`.
- Os dois leitores retornam `false` sem alterar as saídas quando a mensagem é inválida (use `sscanf` com `%n` para rejeitar sobras).

- [ ] **Step 1: Escrever o teste** (`main` com `assert`):
```cpp
// descida, apagado, subida e repetição
assert(ledsAcesos(30,30)==8); assert(ledsAcesos(30,29)==7); assert(ledsAcesos(30,22)==0);
assert(ledsAcesos(30,21)==1); assert(ledsAcesos(30,14)==8); assert(ledsAcesos(30,13)==7);
assert(ledsAcesos(15,0)==7);  assert(ledsAcesos(30,0)==6);  assert(ledsAcesos(5,0)==3);
assert(ledsAcesos(300,300-16*7)==8); assert(ledsAcesos(15,20)==8);

uint8_t c[6]={9,9,9,9,9,9};
assert(!lerCores("CORES:255,0,0,0,0",c));
assert(!lerCores("CORES:256,0,0,0,0,255",c));
assert(!lerCores("CORES:-1,0,0,0,0,255",c));
assert(!lerCores("CORES:255,0,0,0,0,255x",c));
assert(c[0]==9);
assert(lerCores("CORES:255,0,0,0,0,255",c) && c[0]==255 && c[5]==255);

int e=0,r=0,t=0;
assert(lerTurno("TURNO:2:12:30",e,r,t) && e==2 && r==12 && t==30);
for (const char* ruim : {"TURNO:3:12:30","TURNO:1:31:30","TURNO:1:-1:30","TURNO:1:0:0","TURNO:1:12","TURNO:1:12:30:9"})
  assert(!lerTurno(ruim,e,r,t));
assert(e==2 && r==12 && t==30);
```
- [ ] **Step 2: Rodar e ver falhar.** `cd Arduino && g++ -std=c++11 -Wall -Iinclude test/host/teste_anel.cpp -o /tmp/claude-1000/-home-rpb-Reposit-rios-QuizGame/49ab16cd-13fd-445b-a07d-26067127e3c8/scratchpad/teste_anel` → erro de compilação (`anel.h` não existe).
- [ ] **Step 3: Implementar `anel.h`.**
- [ ] **Step 4: Compilar e executar o binário** → saída 0.

### Task 2: Firmware e circuito

**Files:** Modify `Arduino/src/main.cpp`, `Arduino/platformio.ini`, `Arduino/diagram.json`, `Arduino/README.md`

**Interfaces — Consumes:** Tarefa 1. **Produces:** protocolo do spec (`ONLINE`, `PRONTO`, `B1`, `B2` / `OLA`, `CORES`, `AGUARDAR`, `LIBERAR`, `TURNO`).

- [ ] **Step 1:** `platformio.ini`: `lib_deps = adafruit/Adafruit NeoPixel@^1.12.0`.
- [ ] **Step 2:** `main.cpp`:
  - `PINO_ANEL = 6`, `NUM_LEDS = 8`, `BRILHO = 60`, tipo `NEO_GRB + NEO_KHZ800`. Remover pinos 9/10/11.
  - Renomear para `btn1=A0`, `led1=A1`, `btn2=2`, `led2=3`, ajustando as duas interrupções. Preservar debounce e a leitura de segurança no `loop()`.
  - `uint8_t cores[6]` com padrão vermelho/azul. `ONLINE` no fim do `setup()` e em resposta a `OLA`.
  - Aguardando: arco-íris com os 8 LEDs defasados em matiz, girando, passo por `millis()` (20 ms).
  - Liberado: branco subindo e descendo uma vez em cerca de 600 ms e depois fixo, sem bloquear.
  - Aperto: envia `B1`/`B2`, acende o LED da equipe e os 8 LEDs na cor dela.
  - `TURNO`: trava, acende o LED da equipe e desenha `ledsAcesos()` nos índices `0..n-1`.
  - `CORES`: atualiza `cores`; se estiver travado em um turno, redesenha com a mesma quantidade de LEDs.
  - Aceitar `L`/`REINICIAR` como `LIBERAR` e `APAGAR`/`SILENCIAR` como `AGUARDAR`, como hoje. Remover `SET_*`/`COR_*`.
  - Chamar `show()` só quando o quadro mudar ou no passo de animação.
- [ ] **Step 3:** `diagram.json`: remover `rgb1`, `r3` e suas conexões; adicionar `{"type":"wokwi-led-ring","id":"anel1","attrs":{"pixels":"8"}}` com `anel1:DIN`→`uno:6`, `anel1:VCC`→`uno:5V`, `anel1:GND`→GND.
- [ ] **Step 4:** Atualizar `Arduino/README.md` (pinagem, protocolo, animações, brilho e alimentação).
- [ ] **Step 5: Verificar.** `cd Arduino && ~/.platformio/penv/bin/pio run` → `SUCCESS`. `node -e "JSON.parse(require('fs').readFileSync('diagram.json'))"` → saída 0.

### Task 3: Módulo de equipes

**Files:** Create `AppDesktop/equipes.js`, `AppDesktop/test/equipes.test.js`; Modify `AppDesktop/package.json` (`"test": "node --test test/*.test.js"`)

**Interfaces — Produces:** objeto `Equipes` (`window.Equipes` no navegador e `module.exports` no Node):
- `CORES[id] = { nome, led:[r,g,b], vivo, pastel, texto }` (`vivo`, `pastel`, `texto` são cores CSS)
- `PADRAO`, `carregar(storage) -> [id1,id2]`, `salvar(storage, ids) -> boolean` (chave `quizCoresEquipes`, JSON)
- `nomeTime(id) -> "Time Amarelo"`, `comandoCores(ids) -> string`, `gradientePastel(ids) -> "linear-gradient(135deg, <pastel1>, <pastel2>)"`
- `aplicarTema(elementoRaiz, ids)`: define `--cor1`, `--cor2`, `--texto1`, `--texto2`, `--pastel1`, `--pastel2`

Valores: `led` vermelho `255,0,0`; azul `0,0,255`; amarelo `255,160,0` (255,255,0 puxa para o verde no WS2812); verde `0,255,0`. `vivo` `#e53935`, `#1e6fe0`, `#ffd000`, `#16a34a`. `pastel` `#ffd1d1`, `#cfe2ff`, `#fff3b8`, `#ccf2d5`. `texto` branco, exceto amarelo `#1e272e`.

- [ ] **Step 1: Escrever os testes** (`storage` falso com `getItem`/`setItem`):
```js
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
  assert.equal(E.gradientePastel(["amarelo","verde"]), "linear-gradient(135deg, #fff3b8, #ccf2d5)");
  assert.equal(E.CORES.amarelo.texto, "#1e272e");
});
```
- [ ] **Step 2:** `cd AppDesktop && npm test` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `equipes.js`.
- [ ] **Step 4:** `npm test` → PASS.

### Task 4: Conexão serial e painel

**Files:** Create `AppDesktop/conexao.js`; Modify `AppDesktop/index.js`, `preload.js`, `style.css`, `inicio.html`, `index.html`, `placar.html`

**Interfaces — Consumes:** `Equipes`. **Produces:**
- `quizAPI.listarPortas() -> Promise<string[]>`
- `quizAPI.conectar(porta, comandoCores) -> Promise<{ok:boolean, erro?:string, status}>`; `porta === "SIMULACAO"` simula
- `quizAPI.onAbrirPainelConexao(cb)`
- `window.painelConexao = { abrir(), estaAberto() }`
- Evento `equipes-alteradas` em `window`, `detail = [id1,id2]`

- [ ] **Step 1:** `index.js`: substituir `acaoConectarBotoes` (janelas nativas) pelos IPCs `listar-portas` e `conectar`. `conectar` espera o evento `open` ou o erro de abertura antes de responder `ok`; em falha, não marca como conectado. Guardar `comandoCores` e o último `AGUARDAR`/`LIBERAR`/`TURNO` enviado (mesmo sem porta aberta). Ao receber `ONLINE`, enviar as cores e depois esse último estado; não repassar `ONLINE` como botão. Enviar `OLA` 2 s após abrir. Fechar a porta anterior sem que o `close` dela sobrescreva o status da nova. O menu F2 envia `abrir-painel-conexao`.
- [ ] **Step 2:** `preload.js`: expor as três funções.
- [ ] **Step 3:** `conexao.js` + CSS: modal conforme o esboço do spec: porta (portas + "Simulação (teclas 1 / 2)"), atualizar lista, quatro opções por botão (a cor do outro botão fica desabilitada; para inverter, há o botão "⇄ Inverter"), prévia com `gradientePastel`, erro em vermelho no próprio painel, Cancelar (e Esc) e Conectar. "Conectar" desabilitado enquanto a conexão está em andamento. Só salva e dispara o evento se `ok`. Se a porta escolhida já é a aberta, não reabrir: só atualizar cores.
- [ ] **Step 4:** Incluir `equipes.js` e `conexao.js` nas três páginas; em `inicio.html`, o botão "Conectar Botões" chama `painelConexao.abrir()`. Enter/Espaço do placar ficam ignorados com o painel aberto.
- [ ] **Step 5: Verificar.** `node --check` nos `.js` alterados → saída 0. `npm start`: F2 abre o painel nas três telas; não é possível repetir cor; Cancelar não altera nada; simulação conecta e a escolha persiste após reiniciar.

### Task 5: Tela do jogo

**Files:** Modify `AppDesktop/renderer.js`, `index.html`, `style.css`

**Interfaces — Consumes:** `Equipes`, evento `equipes-alteradas`, `painelConexao.estaAberto()`. **Produces:** `placar.html?p1=&p2=&tempo=&tempo1=&tempo2=&erros1=&erros2=` e `localStorage.dadosPlacar` com `{placar1, placar2, tempoJogoTotal, tempo1, tempo2, erros1, erros2}`.

- [ ] **Step 1:** Trocar o estado por equipe `1`/`2` (`timeAtivo`, placar, tempo, erros; classes `.pontos.time1/.time2`). `B1`/`B2` e teclas `1`/`2` ativam o turno; ignorar teclas com o painel aberto.
- [ ] **Step 2:** Guardar `totalTurno` no início de cada turno (aperto e repassagem). `enviarTurno()` envia `TURNO:${timeAtivo}:${tempoRestante}:${totalTurno}` no início e a cada tique, inclusive no zero. A repassagem usa só `TURNO` (sem `SET_*`). Penalidade de tempo esgotado também usa `totalTurno`.
- [ ] **Step 3:** Fundo por uma única função `pintarFundo()`, guiada pela fase: leitura e liberado = `gradientePastel`; turno = `vivo` da equipe; pergunta concluída mantém o fundo atual. Ao liberar, clarão branco curto (sobreposição com `pointer-events:none`) e relógio com borda branca e contorno escuro.
- [ ] **Step 4:** No evento `equipes-alteradas`: `aplicarTema`, `pintarFundo()` e, durante um turno, `enviarTurno()`. Placar do rodapé usa `--cor1/2` e `--texto1/2`. Alternativa selecionada e hover em cinza neutro (`#576574`). Mensagem de leitura: "...liberados quando o sinal ficar BRANCO!". Textos com "arco-íris" viram "animação multicolorida".
- [ ] **Step 5: Verificar.** `node --check renderer.js`; `grep -niE "vermelh|azul|SET_|arco-íris|VERDE" renderer.js index.html` → restam só os usos de resposta certa/errada. Em `npm start` (simulação, log do terminal): com T=15, aparecem `TURNO:1:15:15` até `TURNO:1:0:15` e depois `TURNO:2:15:15`; mudar o tempo no meio do turno não altera o terceiro campo.

### Task 6: Tela inicial e placar final

**Files:** Modify `AppDesktop/inicio.html`, `placar.html`, `placar.js`, `placar.css`, `style.css`

**Interfaces — Consumes:** `Equipes`, parâmetros da Tarefa 5.

- [ ] **Step 1:** `inicio.html`: etiquetas dos times com nome, cor e texto escolhidos, atualizadas no evento; regras citam teclas 1/2, anel de LED, animação multicolorida e sinal branco.
- [ ] **Step 2:** `placar.js`: variáveis e parâmetros `1`/`2`; `vencedor` é `1`, `2` ou `0` (empate), com os mesmos critérios de hoje; nomes e textos de desempate via `nomeTime`/`nome`; cartões via variáveis CSS. Fundo = `vivo` do vencedor (empate: gradiente pastel); título em `#1e272e` quando o vencedor for amarelo; confetes = `vivo`, `pastel`, `#f1c40f`, `#ffffff`.
- [ ] **Step 3: Verificar.** `node --check placar.js`; partida completa em simulação com `amarelo/verde` e `vermelho/azul`, incluindo empate: nomes, cores, números do cartão certo e texto legível.

### Task 7: Documentação e verificação final

**Files:** Modify `spec.md`, `AppDesktop/README.md`, `README.md`

- [ ] **Step 1:** Atualizar `spec.md` (hardware, máquina de estados, protocolo, diagrama mermaid, painel e cores) e os READMEs que citam LED RGB, V/A ou cores fixas.
- [ ] **Step 2: Verificar tudo:** comandos das Tarefas 1, 2 e 3; `grep -rniE "SET_AZUL|SET_VERMELHO|LED RGB|teclas? V" --exclude-dir={node_modules,.pio,docs,TODO.md} .` → nada (exceto arquivos TODO, que são do usuário).
- [ ] **Step 3:** Entregar ao usuário o roteiro do teste físico/Wokwi, que não é verificado aqui: arco-íris no boot; cores corretas após conectar; branco ao liberar; aperto real em cada botão; descida e subida; repassagem; reset da placa no meio da partida recupera cores e estado.
