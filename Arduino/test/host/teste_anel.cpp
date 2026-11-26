// Teste executado no computador (sem placa):
//   g++ -std=c++11 -Wall -Iinclude test/host/teste_anel.cpp -o teste_anel && ./teste_anel
#include <assert.h>
#include <stdio.h>
#include <initializer_list>
#include "anel.h"

int main() {
  // relógio: apaga do LED 0 ao 7, depois reacende na mesma ordem (bit i = LED i)
  const uint8_t ciclo[16] = {0xFF, 0xFE, 0xFC, 0xF8, 0xF0, 0xE0, 0xC0, 0x80,
                             0x00, 0x01, 0x03, 0x07, 0x0F, 0x1F, 0x3F, 0x7F};
  for (int s = 0; s <= 300; s++) assert(mascaraAnel(300, 300 - s) == ciclo[s % 16]);
  assert(mascaraAnel(15, 20) == 0xFF);

  uint8_t c[6] = {9, 9, 9, 9, 9, 9};
  assert(!lerCores("CORES:255,0,0,0,0", c));
  assert(!lerCores("CORES:256,0,0,0,0,255", c));
  assert(!lerCores("CORES:-1,0,0,0,0,255", c));
  assert(!lerCores("CORES:255,0,0,0,0,255x", c));
  assert(c[0] == 9);
  assert(lerCores("CORES:255,0,0,0,0,255", c) && c[0] == 255 && c[5] == 255);

  int e = 0, r = 0, t = 0;
  assert(lerTurno("TURNO:2:12:30", e, r, t) && e == 2 && r == 12 && t == 30);
  for (const char* ruim : {"TURNO:3:12:30", "TURNO:1:31:30", "TURNO:1:-1:30",
                           "TURNO:1:0:0", "TURNO:1:12", "TURNO:1:12:30:9"})
    assert(!lerTurno(ruim, e, r, t));
  assert(e == 2 && r == 12 && t == 30);

  // pulso branco: sobe, desce, volta a subir e fica fixo, sem saltos
  assert(nivelPulso(0) == 0); assert(nivelPulso(300) == 255); assert(nivelPulso(600) == 60);
  assert(nivelPulso(900) == 255); assert(nivelPulso(5000) == 255);
  for (unsigned long ms = 0; ms < 1200; ms += 20) {
    int salto = (int)nivelPulso(ms + 20) - (int)nivelPulso(ms);
    assert(salto <= 20 && salto >= -20);
  }

  puts("OK");
  return 0;
}
