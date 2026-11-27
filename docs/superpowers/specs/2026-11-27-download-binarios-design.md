# Download dos executáveis pelo repositório (desenho aprovado em 2026-11-27)

**Intenção:** quem acessa o repositório baixa e executa o jogo no Windows ou no Linux, sem compilar.

**Objetivos:** atalhos de download no `README.md` da raiz, com instruções de execução para os dois sistemas.

**Fora do escopo:** automatizar a publicação (CI), assinar os executáveis, gerar uma nova versão e alterar o aplicativo.

**Restrição:** o AppImage tem 105.367.712 bytes, acima do limite de 100 MiB por arquivo em commits no GitHub. `AppDesktop/dist/` continua fora do Git.

## Abordagens

| Abordagem | Custo | Decisão |
| :--- | :--- | :--- |
| GitHub Releases | Cada versão exige uma nova release e a atualização dos links | **Escolhida:** aceita os arquivos e não aumenta o histórico |
| Git LFS | Configuração e cotas; o ZIP do código pode trazer só o ponteiro | Descartada |
| Compactar o AppImage e fazer commit | Tamanho final não testado; quase 200 MB no histórico por versão | Descartada |

## Desenho

- Release com a tag `v0.8`, contendo os dois arquivos de `AppDesktop/dist/`, renomeados pelo autor para `0.8.0` antes do envio. Quem publica é o autor, pelo site do GitHub (o `gh` não está instalado). A tag deve apontar para o código que gerou os executáveis.
- Links fixos na versão: `https://github.com/profRonaldoIFPI/QuizGame/releases/download/v0.8/<arquivo>`. O nome do arquivo contém a versão, por isso não se usa `latest`.
- Seção "Baixar o jogo" no `README.md`, depois de "Objetivo": tabela com um link por sistema e instruções para Linux (`chmod +x`, execução, grupo `dialout`) e Windows (versão portátil, SmartScreen). Também informa que o Arduino precisa do firmware gravado ou que se pode usar a simulação, e que o executável traz só o `perguntas.json`; os demais bancos são baixados à parte e abertos com `F3`.
- A seção "Como executar" continua voltada a quem vai rodar a partir do código-fonte.
- Os links só funcionam depois da publicação da release. O README só aparece na página inicial depois do merge no `main`.

**Revisão (2026-11-27):** a versão passou de 1.0.0 para 0.8 (protótipo), por decisão do autor. Faltam, para a 1.0, um editor de perguntas e respostas; uma placa mais barata que o Arduino UNO também está por desenvolver. O README informa essa condição.
