# Design: anel WS2812 e cores configuráveis das equipes

## Objetivo
Substituir o LED RGB, pouco visível, por um anel WS2812 de 8 LEDs e permitir o uso de conjuntos de botões com diferentes pares de cores (ex.: vermelho/azul e amarelo/verde).

**Fora do escopo:** mais de duas equipes, cores livres (seletor RGB) e mudanças nos sons ou nas regras de pontuação e desempate.

## Abordagens consideradas
| Decisão | Escolhida | Descartada |
| :--- | :--- | :--- |
| Onde escolher porta e cores | **Painel único** com prévia | Janelas nativas em sequência: três janelas, sem prévia |
| Quem controla a contagem no anel | **App** envia restante e total a cada segundo; acompanha o relógio da tela | Arduino conta sozinho: permite transições mais suaves, mas os relógios podem se desencontrar |

## Equipes e cores
- Cores disponíveis: vermelho, azul, amarelo e verde. Os dois botões não podem ter a mesma cor.
- **Botão 1** = `btn1` (pino A0, LED em A1). **Botão 2** = `btn2` (pino 2, LED no pino 3).
- Padrão: botão 1 vermelho, botão 2 azul. A escolha fica salva.
- Nomes ("Time Amarelo"), tela inicial, jogo, rodapé, placar final e confetes seguem a escolha. Internamente, o código usa equipe 1 e equipe 2.
- Simulação: teclas **1** e **2**, no lugar de V/A (as iniciais se repetem: verde/vermelho, azul/amarelo).

## Painel de conexão
- Abre pelo botão "Conectar Botões", por F2 ou pelo menu. Substitui a janela nativa atual.
- Contém porta (incluindo simulação), botão para atualizar a lista, cor de cada botão, prévia do gradiente, Cancelar e Conectar.
- F2 durante a partida abre o mesmo painel sem sair do jogo. Placar e estado da rodada continuam ligados a cada botão; as cores mudam na hora e o anel é atualizado.

## Visual da tela
| Momento | Fundo | Anel |
| :--- | :--- | :--- |
| Leitura | Gradiente pastel das duas cores | Animação multicolorida giratória |
| Liberado | Mesmo gradiente, um clarão branco, relógio com borda branca e contorno escuro | Branco, com pulso curto e depois fixo |
| Vez da equipe | Cor da equipe, vibrante | Contagem na cor da equipe |

- O texto sobre cores claras (amarelo) é escuro.
- O destaque da alternativa selecionada passa a ser neutro, para não parecer a cor de uma equipe. Verde e vermelho continuam indicando resposta certa e errada nas alternativas.
- Textos que citam "arco-íris", "LED RGB" ou "sinal VERDE" são atualizados.

## Contagem no anel
O ritmo é fixo, de **um LED por segundo**, qualquer que seja o tempo configurado. O ciclo de 16 segundos se repete até o tempo acabar: desce de 8 LEDs acesos até nenhum e sobe de volta até 8.

Com `t = T - r` (segundos decorridos; `T` = tempo total, `r` = restante), acendem `|8 - (t mod 16)|` LEDs.

A descida e a subida usam a cor da equipe. Quando o anel fica todo apagado, o LED individual continua indicando a equipe. Com T = 15, a contagem termina com 7 LEDs acesos; com T = 30, termina com 6. Na repassagem, recomeça com os 8 LEDs na outra cor. Ao confirmar a resposta final ou encerrar a pergunta, volta a animação multicolorida.

## Hardware
- Anel no pino **6** (DIN), alimentado por 5V e GND. Os pinos 9, 10 e 11 e o resistor `r3` ficam livres.
- Biblioteca Adafruit NeoPixel (`lib_deps` no `platformio.ini`).
- Brilho limitado no código (inicialmente 60 de 255), em uma constante fácil de ajustar, para poupar a alimentação USB.
- Animações sem `delay()`. Os botões continuam por interrupção.
- `diagram.json` passa a usar o anel do Wokwi.

## Protocolo serial (9600 bps)
| Direção | Mensagem | Efeito |
| :--- | :--- | :--- |
| Arduino → App | `ONLINE` | Placa pronta (no boot ou em resposta a `OLA`) |
| Arduino → App | `PRONTO` | Disputa liberada |
| Arduino → App | `B1` / `B2` | Botão que chegou primeiro; o anel já acende na cor dele |
| App → Arduino | `OLA` | Pede `ONLINE`, caso a placa não reinicie ao conectar |
| App → Arduino | `CORES:r,g,b,r,g,b` | Cores dos botões 1 e 2 |
| App → Arduino | `AGUARDAR` | Trava botões e inicia a animação multicolorida |
| App → Arduino | `LIBERAR` | Libera botões e acende branco |
| App → Arduino | `TURNO:equipe:restante:total` | Trava botões, acende o LED da equipe e desenha a contagem |

- `SET_AZUL`, `SET_VERMELHO`, `AZUL` e `VERMELHO` deixam de existir. App e firmware precisam ser atualizados juntos.
- O app envia as cores a cada `ONLINE` recebido, e ao mudá-las com a placa já conectada. Ao receber `ONLINE`, também reenvia o estado atual da rodada.
- O app envia valores RGB; as quatro cores são definidas somente no app.

## Verificação
- Compilar o firmware com PlatformIO.
- Testar a fórmula do anel com T = 5, 15, 30 e 300, incluindo a repetição do ciclo.
- Jogar em simulação com os pares vermelho/azul e amarelo/verde: aperto, repassagem, tempo esgotado e placar final.
- Teste na placa física ou no Wokwi: feito por quem montar o circuito.

## Também atualizar
`spec.md`, `Arduino/README.md` e os textos de instrução da tela inicial.
