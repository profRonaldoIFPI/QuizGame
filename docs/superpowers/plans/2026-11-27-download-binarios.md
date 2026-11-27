# Download dos executáveis: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que quem acessa o repositório baixe e execute o jogo no Windows ou no Linux.

**Architecture:** Os binários são anexados à release `v0.8` do GitHub. O `README.md` da raiz aponta para cada arquivo e explica como executá-lo.

**Tech Stack:** Markdown e GitHub Releases.

**Spec:** `docs/superpowers/specs/2026-11-27-download-binarios-design.md`

## Global Constraints

- `AppDesktop/dist/` continua fora do Git.
- Arquivos, sem renomear: `QuizGame-0.8.0-linux-x86_64.AppImage` e `QuizGame-0.8.0-windows-x64.exe`.
- Base dos links: `https://github.com/profRonaldoIFPI/QuizGame/releases/download/v0.8/` (não usar `latest`).
- Texto em português, no estilo do README atual.

## Review Focus

- Arquivo baixado pelo navegador no Linux chega sem permissão de execução: as instruções trazem o `chmod +x`.
- Usuário fora do grupo `dialout`: as instruções trazem o comando e avisam que é preciso encerrar a sessão e entrar de novo.
- SmartScreen bloqueia o `.exe`: as instruções dizem onde clicar.
- Computador sem Arduino ou com placa sem firmware: as instruções citam a simulação e a gravação do firmware.
- Link acessado antes da publicação da release: retorna 404; a entrega só termina após conferir os dois links.

---

### Task 1: Seção de download no README

**Files:**
- Modify: `README.md` (nova seção entre "🎯 Objetivo" e "🕹️ Como o jogo funciona")

- [ ] **Step 1: Inserir a seção `## ⬇️ Baixar o jogo`**, seguida de `---`, com:
  - Tabela `Sistema | Download`: "Windows (64 bits)" e "Linux (64 bits)", cada um com o link (base + arquivo) e o tamanho aproximado (80 MB e 100 MB, em MiB: 79,8 e 100,5). Informar que não há instalação nem necessidade de Node.js.
  - `### Windows`: baixar o `.exe` e abrir com dois cliques; se o SmartScreen avisar (o arquivo não tem assinatura digital), usar **Mais informações → Executar assim mesmo**.
  - `### Linux`: bloco `bash`, executado na pasta do download, com `chmod +x QuizGame-0.8.0-linux-x86_64.AppImage` e `./QuizGame-0.8.0-linux-x86_64.AppImage`; não precisa da `libfuse2`. Para usar a placa: `sudo usermod -aG dialout $USER`, depois encerrar a sessão e entrar de novo.
  - `### Primeiros passos`: `F2` conecta os botões ou ativa a simulação (teclas `1` e `2`); `F3` abre perguntas; `F5` inicia. Para os botões físicos, o firmware precisa estar gravado (link para a seção "Como executar"). O executável traz só o `perguntas.json`; os outros bancos ficam em [AppDesktop](AppDesktop/), para baixar e abrir com `F3`.

- [ ] **Step 2: Conferir links e nomes**

Run: `grep -o 'releases/download/v0.8/[^) ]*' README.md | sed 's#.*/##' | while read f; do test -f "AppDesktop/dist/$f" && echo "OK $f"; done`
Expected: uma linha `OK` para cada um dos dois arquivos.

Run: `git status --short`
Expected: apenas `README.md` e os dois documentos em `docs/superpowers/`; nada de `dist/`.

### Task 2: Publicar a release (feita pelo autor, no site)

- [ ] **Step 1:** Em <https://github.com/profRonaldoIFPI/QuizGame/releases/new>, criar a tag `v0.8`. Em **Target**, escolher `atalhos-teclado-pausa-anel` (ou `main`, após o merge). Os executáveis correspondem ao código do commit `536f6c2`; os commits seguintes não alteram `AppDesktop/`.
- [ ] **Step 2:** Título `Quiz Game v0.8`, anexar os dois arquivos de `AppDesktop/dist/`, esperar o envio terminar e clicar em **Publish release** (sem marcar como rascunho).
- [ ] **Step 3:** Conferir os dois links

Run: `for f in QuizGame-0.8.0-linux-x86_64.AppImage QuizGame-0.8.0-windows-x64.exe; do curl -sIL -o /dev/null -w "%{http_code} $f\n" "https://github.com/profRonaldoIFPI/QuizGame/releases/download/v0.8/$f"; done`
Expected: `200` nas duas linhas. Um `404` indica release não publicada, nome diferente ou repositório privado.

- [ ] **Step 4:** Fazer o commit e o merge no `main`, quando o autor pedir, para o README aparecer na página inicial.
