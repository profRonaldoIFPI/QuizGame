// ============================================================================
// Lógica pura do anel de LED e da leitura de comandos seriais.
// Não depende de Arduino.h, por isso pode ser testada no computador
// (veja test/host/teste_anel.cpp).
// ============================================================================
#pragma once
#include <stdint.h>
#include <stdio.h>

// Contagem regressiva em "relógio", um LED por segundo e sempre no mesmo sentido:
// apaga do LED 0 ao 7 e, com o anel apagado, reacende na mesma ordem
// (ciclo de 16 segundos). Retorna uma máscara: bit i ligado = LED i aceso.
inline uint8_t mascaraAnel(int total, int restante) {
  int decorrido = total - restante;
  if (decorrido < 0) decorrido = 0;
  int passo = decorrido % 16;
  if (passo <= 8) return (uint8_t)(0xFF << passo);
  return (uint8_t)(0xFF >> (16 - passo));
}

// Brilho do pulso branco da liberação (0..255) após "ms" milissegundos:
// sobe até 255, desce até 60, volta a 255 e permanece fixo.
const unsigned long FIM_PULSO_MS = 900;
inline uint8_t nivelPulso(unsigned long ms) {
  if (ms < 300) return (uint8_t)(ms * 255 / 300);
  if (ms < 600) return (uint8_t)(255 - (ms - 300) * 195 / 300);
  if (ms < FIM_PULSO_MS) return (uint8_t)(60 + (ms - 600) * 195 / 300);
  return 255;
}

// "CORES:r,g,b,r,g,b" -> cores do botão 1 (0..2) e do botão 2 (3..5).
inline bool lerCores(const char* cmd, uint8_t cores[6]) {
  int v[6];
  int lidos = -1;
  if (sscanf(cmd, "CORES:%d,%d,%d,%d,%d,%d%n",
             &v[0], &v[1], &v[2], &v[3], &v[4], &v[5], &lidos) != 6) return false;
  if (lidos < 0 || cmd[lidos] != '\0') return false;
  for (int i = 0; i < 6; i++) {
    if (v[i] < 0 || v[i] > 255) return false;
  }
  for (int i = 0; i < 6; i++) cores[i] = (uint8_t)v[i];
  return true;
}

// "TURNO:equipe:restante:total"
inline bool lerTurno(const char* cmd, int& equipe, int& restante, int& total) {
  int e, r, t;
  int lidos = -1;
  if (sscanf(cmd, "TURNO:%d:%d:%d%n", &e, &r, &t, &lidos) != 3) return false;
  if (lidos < 0 || cmd[lidos] != '\0') return false;
  if ((e != 1 && e != 2) || t <= 0 || r < 0 || r > t) return false;
  equipe = e;
  restante = r;
  total = t;
  return true;
}
