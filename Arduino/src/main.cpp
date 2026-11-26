#include <Arduino.h>
#include <Adafruit_NeoPixel.h>
#include "anel.h"

// ============================================================================
// PINAGEM CONFORME O ESQUEMA ELÉTRICO (Arduino/diagram.json)
// ----------------------------------------------------------------------------
// O Arduino não sabe a cor dos botões: ele conhece apenas "botão 1" e
// "botão 2". As cores de cada um são enviadas pelo AppDesktop.
// ============================================================================

// Botão 1
const int btn1 = A0; // Pino A0 (possui Pin Change Interrupt PCINT8)
const int led1 = A1; // Pino A1 (Saída digital com resistor para o LED do botão 1)

// Botão 2
const int btn2 = 2; // Pino 2 (possui interrupção externa INT0)
const int led2 = 3; // Pino 3 (Saída digital com resistor para o LED do botão 2)

// Anel de LED endereçável WS2812 (8 LEDs)
const int PINO_ANEL = 6;  // DIN do anel
const int NUM_LEDS = 8;
const uint8_t BRILHO = 60; // 0..255 - limitado para poupar a alimentação USB
// Mude para true se, na sua montagem, a contagem girar no sentido anti-horário
const bool INVERTER_SENTIDO = false;

Adafruit_NeoPixel anel(NUM_LEDS, PINO_ANEL, NEO_GRB + NEO_KHZ800);

// Cores dos botões: {r1, g1, b1, r2, g2, b2}. Padrão: vermelho e azul.
uint8_t cores[6] = {255, 0, 0, 0, 0, 255};

// Máquina de Estados do Jogo no Arduino
enum EstadoHardware {
  ESTADO_AGUARDANDO, // Animação multicolorida no anel e botões travados
  ESTADO_LIBERADO,   // Anel branco e botões destravados para disputa
  ESTADO_TRAVADO     // Turno de uma equipe (contagem regressiva no anel)
};

volatile EstadoHardware estado_atual = ESTADO_AGUARDANDO;

// Variáveis voláteis (alteradas dentro de rotinas de interrupção)
volatile bool venceu_btn1 = false;
volatile bool venceu_btn2 = false;
volatile bool jogo_travado = true; // Inicia travado (Aguardando)
volatile unsigned long ultimo_disparo_isr = 0;
const unsigned long DEBOUNCE_ISR_MS = 50;

// Dados do turno exibido no anel
int equipe_turno = 1;
uint8_t leds_turno = 0xFF; // bit i ligado = LED i aceso

// Controle das animações (sem delay)
const unsigned long PASSO_ANIMACAO_MS = 20;
unsigned long ultimo_passo_anel = 0;
unsigned long inicio_pulso = 0;
bool pulso_ativo = false;

void entrarModoAguardando();
void entrarModoLiberado();
void entrarModoTurno(int equipe, uint8_t leds);
void processarSerial();
void animarArcoIris();
void animarPulsoBranco();
void preencherAnel(uint32_t cor, uint8_t mascara);
void desenharTurno();

// Registra o primeiro aperto e trava a disputa (usada pelas ISRs e pelo loop)
void registrarDisparo(volatile bool &venceu) {
  unsigned long agora = millis();
  if (!jogo_travado && (agora - ultimo_disparo_isr > DEBOUNCE_ISR_MS)) {
    venceu = true;
    jogo_travado = true;
    estado_atual = ESTADO_TRAVADO;
    ultimo_disparo_isr = agora;
  }
}

// Rotina de Interrupção Externa do Botão 2 (Pino 2 - INT0)
void ISR_btn2() {
  registrarDisparo(venceu_btn2);
}

// Rotina de Interrupção de Mudança de Pino (PCINT1) para o Botão 1 (Pino A0 / PCINT8)
ISR(PCINT1_vect) {
  // Verifica se o pino A0 foi para nível baixo (botão pressionado com INPUT_PULLUP)
  if (digitalRead(btn1) == LOW) {
    registrarDisparo(venceu_btn1);
  }
}

void setup() {
  Serial.begin(9600);

  pinMode(btn1, INPUT_PULLUP);
  pinMode(btn2, INPUT_PULLUP);

  pinMode(led1, OUTPUT);
  pinMode(led2, OUTPUT);

  anel.begin();
  anel.setBrightness(BRILHO);
  anel.show();

  // 1. Interrupção Externa padrão para o Botão 2 (Pino 2 - INT0)
  attachInterrupt(digitalPinToInterrupt(btn2), ISR_btn2, FALLING);

  // 2. Interrupção por Mudança de Pino (PCINT) para o Botão 1 (Pino A0 / PCINT8)
  noInterrupts();
  PCICR |= (1 << PCIE1);   // Habilita o grupo PCINT1 (Port C: A0 a A5)
  PCMSK1 |= (1 << PCINT8); // Habilita interrupção especificamente no pino A0 (PCINT8)
  interrupts();

  // Inicia no estado Aguardando (animação multicolorida e botões travados)
  entrarModoAguardando();

  // Avisa o AppDesktop que a placa está pronta para receber as cores
  Serial.println("ONLINE");
}

void loop() {
  // 1. Processa comandos recebidos pela porta Serial
  processarSerial();

  // 2. Verifica por leitura direta de segurança caso o botão seja acionado durante ESTADO_LIBERADO
  if (!jogo_travado && estado_atual == ESTADO_LIBERADO) {
    noInterrupts();
    if (digitalRead(btn1) == LOW) {
      registrarDisparo(venceu_btn1);
    } else if (digitalRead(btn2) == LOW) {
      registrarDisparo(venceu_btn2);
    }
    interrupts();
  }

  // 3. Verifica se houve disparo de botão físico; senão, segue a animação do estado
  if (venceu_btn1) {
    venceu_btn1 = false; // Limpa a flag de evento, mantendo jogo_travado = true
    Serial.println("B1");
    entrarModoTurno(1, 0xFF);
  } else if (venceu_btn2) {
    venceu_btn2 = false;
    Serial.println("B2");
    entrarModoTurno(2, 0xFF);
  } else if (estado_atual == ESTADO_AGUARDANDO) {
    animarArcoIris();
  } else if (estado_atual == ESTADO_LIBERADO) {
    animarPulsoBranco();
  }
}

void entrarModoAguardando() {
  noInterrupts();
  venceu_btn1 = false;
  venceu_btn2 = false;
  jogo_travado = true;
  estado_atual = ESTADO_AGUARDANDO;
  interrupts();

  digitalWrite(led1, LOW);
  digitalWrite(led2, LOW);
}

void entrarModoLiberado() {
  digitalWrite(led1, LOW);
  digitalWrite(led2, LOW);

  // Inicia o pulso branco que indica que os botões estão valendo
  pulso_ativo = true;
  inicio_pulso = millis();
  ultimo_passo_anel = 0;

  noInterrupts();
  venceu_btn1 = false;
  venceu_btn2 = false;
  jogo_travado = false;
  estado_atual = ESTADO_LIBERADO;
  ultimo_disparo_isr = millis();
  interrupts();

  Serial.println("PRONTO"); // Retorna confirmação para o AppDesktop
}

void entrarModoTurno(int equipe, uint8_t leds) {
  noInterrupts();
  venceu_btn1 = false;
  venceu_btn2 = false;
  jogo_travado = true;
  estado_atual = ESTADO_TRAVADO;
  interrupts();

  equipe_turno = equipe;
  leds_turno = leds;
  digitalWrite(led1, equipe == 1 ? HIGH : LOW);
  digitalWrite(led2, equipe == 2 ? HIGH : LOW);
  desenharTurno();
}

void processarSerial() {
  if (Serial.available() > 0) {
    String input = Serial.readStringUntil('\n');
    input.trim(); // Remove espaços e quebras de linha (\r, \n)
    input.toUpperCase();

    int equipe, restante, total;

    if (input == "OLA") {
      Serial.println("ONLINE");
    }
    // Estado AGUARDANDO (animação multicolorida + botões travados)
    else if (input == "AGUARDAR" || input == "APAGAR" || input == "SILENCIAR") {
      entrarModoAguardando();
    }
    // Liberação da disputa (anel branco + botões destravados)
    else if (input == "L" || input == "LIBERAR" || input == "REINICIAR") {
      entrarModoLiberado();
    }
    // Contagem regressiva do turno: "TURNO:equipe:restante:total"
    else if (lerTurno(input.c_str(), equipe, restante, total)) {
      entrarModoTurno(equipe, mascaraAnel(total, restante));
    }
    // Cores dos botões: "CORES:r,g,b,r,g,b"
    else if (lerCores(input.c_str(), cores)) {
      if (estado_atual == ESTADO_TRAVADO) desenharTurno();
    }
  }
}

// Acende na cor indicada os LEDs marcados na máscara e apaga os demais
void preencherAnel(uint32_t cor, uint8_t mascara) {
  anel.clear();
  for (uint8_t i = 0; i < NUM_LEDS; i++) {
    if (mascara & (1 << i)) {
      anel.setPixelColor(INVERTER_SENTIDO ? NUM_LEDS - 1 - i : i, cor);
    }
  }
  anel.show();
}

void desenharTurno() {
  const uint8_t *c = &cores[(equipe_turno - 1) * 3];
  preencherAnel(anel.Color(c[0], c[1], c[2]), leds_turno);
}

// Arco de cores girando pelos 8 LEDs (não bloqueante)
void animarArcoIris() {
  static uint16_t matiz_inicial = 0;
  unsigned long agora = millis();
  if (agora - ultimo_passo_anel < PASSO_ANIMACAO_MS) return;
  ultimo_passo_anel = agora;

  for (int i = 0; i < NUM_LEDS; i++) {
    uint16_t matiz = matiz_inicial + i * (65536L / NUM_LEDS);
    anel.setPixelColor(i, anel.ColorHSV(matiz));
  }
  anel.show();
  matiz_inicial += 768; // velocidade do giro
}

// Pulso branco (sobe, desce e volta) e depois branco fixo
void animarPulsoBranco() {
  if (!pulso_ativo) return;
  unsigned long agora = millis();
  if (agora - ultimo_passo_anel < PASSO_ANIMACAO_MS) return;
  ultimo_passo_anel = agora;

  unsigned long decorrido = agora - inicio_pulso;
  if (decorrido >= FIM_PULSO_MS) pulso_ativo = false;
  uint8_t nivel = nivelPulso(decorrido);
  preencherAnel(anel.Color(nivel, nivel, nivel), 0xFF);
}
