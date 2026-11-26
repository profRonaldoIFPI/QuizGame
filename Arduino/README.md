# Módulo Hardware: Arduino Uno / Nano

Firmware do circuito de botões e sinalizadores do Quiz Game, em C++ com **PlatformIO**. Os botões físicos usam interrupções de hardware para decidir com imparcialidade quem apertou primeiro.

O Arduino **não conhece as cores dos botões**: ele trabalha com *botão 1* e *botão 2*, e as cores são enviadas pelo AppDesktop. Assim, dá para trocar o conjunto de botões (vermelho/azul, amarelo/verde ou qualquer outro par) sem regravar a placa.

---

## 🔌 Tabela de Pinagem e Ligações

| Componente | ID no Wokwi | Pino Arduino | Tipo | Notas |
| :--- | :---: | :---: | :---: | :--- |
| **Botão 1** | `btn1` | `A0` | Entrada com pull-up interno | Interrupção de mudança de pino `PCINT8` (`PCINT1_vect`) |
| **Botão 2** | `btn2` | `2` | Entrada com pull-up interno | Interrupção externa `INT0` (`FALLING`) |
| **LED do botão 1** | `led1` | `A1` | Saída digital | Com resistor `r2` de 1kΩ |
| **LED do botão 2** | `led2` | `3` | Saída digital | Com resistor `r1` de 1kΩ |
| **Anel WS2812 (8 LEDs)** | `anel1:DIN` | `6` | Saída de dados | `VCC` no 5V e `GND` no GND |

A cor dos LEDs individuais é a do LED que você montar; use a mesma cor escolhida no app para o botão. No `diagram.json` eles são vermelho (botão 1) e azul (botão 2).

### Alimentação do anel
O brilho é limitado pela constante `BRILHO` em `src/main.cpp` (60 de 255), para o anel poder ser alimentado pela USB. Aumente com cuidado: 8 LEDs em branco com brilho máximo podem consumir cerca de 480 mA. Alguns módulos identificam o pino de entrada como `IN` ou `DI`; use a entrada, nunca `DOUT`.

---

## 🌈 O que o anel mostra

| Momento | Animação |
| :--- | :--- |
| Aguardando (leitura da pergunta) | Arco multicolorido girando |
| Disputa liberada | Branco, com um pulso e depois fixo |
| Turno de uma equipe | Na cor do botão, como um relógio: apaga um LED por segundo e, com todos apagados, reacende um por segundo, na mesma ordem e sentido (ciclo de 16 s). Se girar no sentido anti-horário na sua montagem, mude `INVERTER_SENTIDO` em `src/main.cpp` |

A biblioteca usada é a **Adafruit NeoPixel** (baixada automaticamente pelo PlatformIO). Todas as animações usam `millis()`, sem `delay()`.

---

## ⚡ O conceito de Interrupção de Hardware

Ler os botões apenas por *polling* no `loop()` pode gerar atraso caso um botão seja pressionado enquanto o Arduino faz outra tarefa. Por isso o projeto usa interrupções:

* **`INT0` para o botão 2 (pino `2`)**: `attachInterrupt(digitalPinToInterrupt(btn2), ISR_btn2, FALLING)`.
* **`PCINT8` / `PCINT1_vect` para o botão 1 (pino `A0`)**: habilitada com `PCICR |= (1 << PCIE1)` e `PCMSK1 |= (1 << PCINT8)`.
* Na primeira interrupção, `jogo_travado` vira `true`, bloqueando o outro botão até a próxima liberação.

---

## 📨 Protocolo Serial (9600 bps)

### Mensagens enviadas pelo Arduino
| Mensagem | Significado |
| :--- | :--- |
| `ONLINE` | Placa pronta (no boot ou em resposta a `OLA`). O app responde com as cores. |
| `PRONTO` | Disputa liberada. |
| `B1` / `B2` | Botão que chegou primeiro. |

### Mensagens recebidas pelo Arduino
| Mensagem | Efeito |
| :--- | :--- |
| `OLA` | Responde `ONLINE`. |
| `CORES:r,g,b,r,g,b` | Define as cores dos botões 1 e 2. |
| `AGUARDAR` (ou `APAGAR`, `SILENCIAR`) | Trava os botões e mostra a animação multicolorida. |
| `LIBERAR` (ou `L`, `REINICIAR`) | Destrava os botões, acende branco e responde `PRONTO`. |
| `TURNO:equipe:restante:total` | Trava os botões, acende o LED da equipe (1 ou 2) e desenha a contagem. |

Mensagens incompletas ou com valores fora da faixa são ignoradas.

---

## 🧪 Teste da lógica no computador

```bash
g++ -std=c++11 -Wall -Iinclude test/host/teste_anel.cpp -o /tmp/teste_anel && /tmp/teste_anel
```

---

## 💻 Compilação e simulação no Wokwi

```bash
pio run                  # compila
pio run --target upload  # grava na placa
```

* `wokwi.toml`: aponta para o firmware compilado.
* `diagram.json`: circuito virtual com botões, LEDs e anel.

Com a extensão do Wokwi no VS Code, compile e inicie o simulador.
