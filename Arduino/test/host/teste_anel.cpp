// Teste executado no computador (sem placa):
//   g++ -std=c++11 -Wall -Iinclude test/host/teste_anel.cpp -o teste_anel && ./teste_anel
#include <assert.h>
#include <stdio.h>
#include <initializer_list>
#include "anel.h"

int main() {
  // descida, apagado, subida e repetição
  assert(ledsAcesos(30, 30) == 8); assert(ledsAcesos(30, 29) == 7); assert(ledsAcesos(30, 22) == 0);
  assert(ledsAcesos(30, 21) == 1); assert(ledsAcesos(30, 14) == 8); assert(ledsAcesos(30, 13) == 7);
  assert(ledsAcesos(15, 0) == 7);  assert(ledsAcesos(30, 0) == 6);  assert(ledsAcesos(5, 0) == 3);
  assert(ledsAcesos(300, 300 - 16 * 7) == 8); assert(ledsAcesos(15, 20) == 8);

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
