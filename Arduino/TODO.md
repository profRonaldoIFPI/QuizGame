# TODO - Quiz Game Firmware (Arduino)

Este documento lista as pendências, melhorias de firmware e ajustes no protocolo serial para o circuito de botões localizado em `QuizGame/Arduino`.

---

## 🚨 1. Alinhamento de Protocolo Serial com o AppDesktop (Electron)

- [x] **Compatibilidade de comandos de liberação/reset**:
  - Suporte adicionado em `processarSerial()` (`src/main.cpp`) para `"L"`, `"LIBERAR"` e `"REINICIAR"`, retornando `"PRONTO\r\n"`.
- [x] **Comandos para controle direto de sinalização (Repassagem de Pergunta)**:
  - Implementados comandos seriais em `processarSerial()` (`src/main.cpp`):
    - `"SET_AZUL"` / `"COR_AZUL"`: Acende o LED azul e ajusta o LED RGB para azul estático (mantendo botões travados).
    - `"SET_VERMELHO"` / `"COR_VERMELHO"`: Acende o LED vermelho e ajusta o LED RGB para vermelho estático (mantendo botões travados).
    - `"APAGAR"` / `"SILENCIAR"`: Interrompe a sirene e apaga os LEDs sem liberar a disputa.

---

## ⚡ 2. Melhorias de Temporização e Concorrência

- [x] **Desbloquear o loop durante o toque da sirene**:
  - Sirene refatorada para máquina de estados assíncrona baseada em `millis()` (`iniciarSirene()`, `atualizarSirene()`, `pararSirene()`) e `transicaoSuave()` sem `delay()`, permitindo leitura serial imediata a qualquer momento.
- [x] **Filtro anti-repique (Debounce) aprimorado nas interrupções**:
  - Adicionado controle de timestamp (`DEBOUNCE_ISR_MS = 50`) via `millis()` nas rotinas `ISR_azul()` e `ISR_vermelho()`.
