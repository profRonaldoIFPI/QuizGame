#include <Arduino.h>
// lado azul
const int btn_azul = 3; // Pino 3 possui interrupção (INT1) no Arduino Uno
const int led_azul = 4;

// lado vermelho
//  IMPORTANTE: Mudei o pino do botão vermelho do 12 para o 2.
//  O Arduino Uno só suporta interrupções externas (attachInterrupt) nos pinos 2
//  e 3!
const int btn_vermelho = 2; // Pino 2 possui interrupção (INT0)
const int led_vermelho = 13;

// outros componentes
const int rgb_vermelho = 11;
const int rgb_verde = 9;
const int rgb_azul = 10;
const int buzzer = 8;

// Variáveis voláteis (necessárias pois são alteradas dentro da interrupção)
volatile bool vencedor_azul = false;
volatile bool vencedor_vermelho = false;
volatile bool jogo_travado =
    false; // Evita que um jogador aperte após o outro já ter ganhado
volatile unsigned long ultimo_disparo_isr = 0;
const unsigned long DEBOUNCE_ISR_MS = 50;

// Controle assíncrono da sirene (sem bloquear o loop principal)
bool sirene_ativa = false;
unsigned long sirene_inicio_ms = 0;
unsigned long sirene_duracao_ms = 0;
unsigned long sirene_ultimo_passo_ms = 0;
int sirene_freq = 440;
int sirene_passo = 5;

void iniciarSirene(unsigned long tempoTotalMs);
void atualizarSirene();
void pararSirene();
void definirCorEquipe(bool azul, bool vermelho);
void processarSerial();
void transicaoSuave();

// Rotina de Interrupção do Azul
void ISR_azul() {
  unsigned long agora = millis();
  if (!jogo_travado && (agora - ultimo_disparo_isr > DEBOUNCE_ISR_MS)) {
    vencedor_azul = true;
    jogo_travado = true;
    ultimo_disparo_isr = agora;
  }
}

// Rotina de Interrupção do Vermelho
void ISR_vermelho() {
  unsigned long agora = millis();
  if (!jogo_travado && (agora - ultimo_disparo_isr > DEBOUNCE_ISR_MS)) {
    vencedor_vermelho = true;
    jogo_travado = true;
    ultimo_disparo_isr = agora;
  }
}

void setup() {
  Serial.begin(9600);

  pinMode(btn_azul, INPUT_PULLUP);
  pinMode(btn_vermelho, INPUT_PULLUP);

  pinMode(led_azul, OUTPUT);
  pinMode(led_vermelho, OUTPUT);
  pinMode(rgb_vermelho, OUTPUT);
  pinMode(rgb_verde, OUTPUT);
  pinMode(rgb_azul, OUTPUT);
  pinMode(buzzer, OUTPUT);

  // Configurando as interrupções de hardware
  // FALLING significa que a interrupção dispara quando o sinal vai de HIGH para
  // LOW (botão pressionado)
  attachInterrupt(digitalPinToInterrupt(btn_azul), ISR_azul, FALLING);
  attachInterrupt(digitalPinToInterrupt(btn_vermelho), ISR_vermelho, FALLING);
}

void loop() {
  // 1. Processa comandos recebidos pela porta Serial imediatamente (sem bloqueio)
  processarSerial();

  // 2. Atualiza a máquina de estados da sirene caso esteja ativa
  atualizarSirene();

  // 3. Verifica se houve disparo de botão físico
  if (vencedor_azul) {
    vencedor_azul = false; // Limpa a flag imediata, mantendo jogo_travado = true
    Serial.println("AZUL");
    definirCorEquipe(true, false);
    iniciarSirene(2000);
  } else if (vencedor_vermelho) {
    vencedor_vermelho = false; // Limpa a flag imediata, mantendo jogo_travado = true
    Serial.println("VERMELHO");
    definirCorEquipe(false, true);
    iniciarSirene(2000);
  } else if (!jogo_travado) {
    // Só roda o efeito de transição se o jogo estiver liberado (jogo_travado = false)
    transicaoSuave();
  }
}

void processarSerial() {
  if (Serial.available() > 0) {
    String input = Serial.readStringUntil('\n');
    input.trim(); // Remove espaços e quebras de linha (\r, \n)

    // Comandos de liberação/reset da rodada: "L", "LIBERAR" ou "REINICIAR"
    if (input.equalsIgnoreCase("L") ||
        input.equalsIgnoreCase("LIBERAR") ||
        input.equalsIgnoreCase("REINICIAR")) {
      pararSirene();
      definirCorEquipe(false, false);

      // Reseta todas as flags para permitir uma nova disputa de botões
      noInterrupts();
      vencedor_azul = false;
      vencedor_vermelho = false;
      jogo_travado = false;
      ultimo_disparo_isr = millis();
      interrupts();

      Serial.println("PRONTO"); // Retorna confirmação para o AppDesktop
    }
    // Comandos para repassagem de vez para o time Azul (mantém botões travados)
    else if (input.equalsIgnoreCase("SET_AZUL") ||
             input.equalsIgnoreCase("COR_AZUL")) {
      pararSirene();
      jogo_travado = true;
      definirCorEquipe(true, false);
    }
    // Comandos para repassagem de vez para o time Vermelho (mantém botões travados)
    else if (input.equalsIgnoreCase("SET_VERMELHO") ||
             input.equalsIgnoreCase("COR_VERMELHO")) {
      pararSirene();
      jogo_travado = true;
      definirCorEquipe(false, true);
    }
    // Comandos para silenciar a sirene e apagar LEDs sem destravar os botões
    else if (input.equalsIgnoreCase("APAGAR") ||
             input.equalsIgnoreCase("SILENCIAR")) {
      pararSirene();
      jogo_travado = true;
      definirCorEquipe(false, false);
      analogWrite(rgb_vermelho, 0);
      analogWrite(rgb_verde, 0);
      analogWrite(rgb_azul, 0);
    }
  }
}

void definirCorEquipe(bool azul, bool vermelho) {
  digitalWrite(led_azul, azul ? HIGH : LOW);
  digitalWrite(led_vermelho, vermelho ? HIGH : LOW);

  if (azul) {
    analogWrite(rgb_vermelho, 0);
    analogWrite(rgb_verde, 0);
    analogWrite(rgb_azul, 255);
  } else if (vermelho) {
    analogWrite(rgb_vermelho, 255);
    analogWrite(rgb_verde, 0);
    analogWrite(rgb_azul, 0);
  }
}

void iniciarSirene(unsigned long tempoTotalMs) {
  sirene_ativa = true;
  sirene_inicio_ms = millis();
  sirene_duracao_ms = tempoTotalMs;
  sirene_ultimo_passo_ms = millis();
  sirene_freq = 440;
  sirene_passo = 5;
  tone(buzzer, sirene_freq);
}

void atualizarSirene() {
  if (!sirene_ativa) return;

  unsigned long agora = millis();
  if (agora - sirene_inicio_ms >= sirene_duracao_ms) {
    pararSirene();
    return;
  }

  if (agora - sirene_ultimo_passo_ms >= 1) {
    sirene_ultimo_passo_ms = agora;
    sirene_freq += sirene_passo;
    if (sirene_freq >= 1000) {
      sirene_freq = 1000;
      sirene_passo = -5;
    } else if (sirene_freq <= 440) {
      sirene_freq = 440;
      sirene_passo = 5;
    }
    tone(buzzer, sirene_freq);
  }
}

void pararSirene() {
  sirene_ativa = false;
  noTone(buzzer);
}

// Função para criar um efeito arco-íris suave no LED RGB (não bloqueante)
void transicaoSuave() {
  static int hue = 0;
  static unsigned long ultimo_passo_rgb = 0;
  unsigned long agora = millis();

  if (agora - ultimo_passo_rgb < 5) {
    return;
  }
  ultimo_passo_rgb = agora;

  int r, g, b;

  // Converte a posição atual da "roda de cores" (0-255) em valores RGB
  if (hue < 85) {
    r = 255 - hue * 3;
    g = 0;
    b = hue * 3;
  } else if (hue < 170) {
    int pos = hue - 85;
    r = 0;
    g = pos * 3;
    b = 255 - pos * 3;
  } else {
    int pos = hue - 170;
    r = pos * 3;
    g = 255 - pos * 3;
    b = 0;
  }

  analogWrite(rgb_vermelho, r);
  analogWrite(rgb_verde, g);
  analogWrite(rgb_azul, b);

  hue++;
  if (hue > 255) {
    hue = 0;
  }
}