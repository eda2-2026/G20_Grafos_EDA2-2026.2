# Viabilidade e stack — State-Space Lab

Medição inicial (script descartado) feita em Node com BFS puro, sem otimização, na máquina de desenvolvimento do usuário. Serviu para decidir o escopo e a stack.

## 1. Medições

| Puzzle | Estados | Prof. máx. | Tempo | Observação |
| ------ | ------: | ---------: | ----: | ---------- |
| 8-puzzle | 181.440 | 31 | 356 ms | Bate com o valor publicado (9!/2 e pior caso 31) |
| Hanoi d=6 | 729 | — | 2 ms | Solução ótima 63 = 2^6 − 1 |
| Hanoi d=9 | 19.683 | — | 27 ms | Solução ótima 511 |
| Hanoi d=12 | 531.441 | — | 475 ms | Solução ótima 4.095 |
| Rush Hour (1 layout) | 43.052 | 29 | 266 ms | Layout montado à mão para a medição; não é fase oficial |
| 15-puzzle | > 1.780.637 | — | 3,4 s (cortado) | **Inviável** como modo completo |

**Conclusão:** os três modos propostos cabem com folga. Sem backend. O 15-puzzle fica fora.

## 2. Decisão de stack

| Camada | Escolha | Por quê |
| ------ | ------- | ------- |
| Lógica dos algoritmos | **JavaScript puro (ES modules)** | Roda no Node (testes) e no navegador (produto) com o mesmo código. Sem tradução entre linguagens. |
| Interface | **HTML + CSS + JS puro, SVG/Canvas** | Igual ao padrão dos seus trabalhos 1 e 2 (Genome Search, Ranking Consensus); sem build obrigatório. |
| Grafo de Hanoi | SVG com layout calculado (Sierpinski é determinístico, sem força física) | Sem biblioteca; posição exata por fórmula. |
| Barras por camada e estatísticas | Canvas 2D | Leve para 181 mil estados agregados. |
| Processamento pesado | **Web Worker** | BFS do 8-puzzle (356 ms) não trava a UI e permite barra de progresso. |
| Testes | `node --test` | Já usado pelo harness; sem dependência. |
| Dependências externas | **Nenhuma** | Menos risco, instalação trivial para o professor. |

Alternativa descartada: C com interface web (como o G15). Mais trabalho de ponte e nenhum ganho, já que o BFS cabe em JS.

## 3. Arquitetura (como ficou)

```
src/
├── css/             # tokens.css, app.css
└── js/
    ├── core.js      # sem DOM: roda em Node, no Worker e na UI (BFS, DFS, componentes, 3 puzzles)
    ├── worker.js    # ponte Worker <-> UI
    └── *.js         # telas e visualizações (Canvas)
test/                # node --test (npm test), oráculos do PRD
```

Ideia central: **um BFS só**, que recebe uma função `neighbors(estado)`; cada estado é um número inteiro (a chave). Cada puzzle só fornece a codificação e essa função. Isso é o que torna o grafo "implícito".

## 4. Estimativa de entrega (planejada)

| Item | Estimativa (dupla) |
| ---- | :----------------: |
| Núcleo + testes (BFS, DFS, componentes, 3 puzzles) | 1 sessão |
| UI do modo Hanoi + Sierpinski | 1 sessão |
| UI 8-puzzle e Rush Hour + fase mais difícil | 1 a 2 sessões |
| README, prints, roteiro do vídeo | 1 sessão |

## 5. Decisões do usuário (2026-12-05)

1. **Escopo aprovado:** 3 modos (Hanoi, 8-puzzle, Rush Hour), sem 15-puzzle.
2. **Entrega: segunda-feira 2026-12-07.** O vídeo é gravado pela dupla (Italo e José Eduardo).
3. **Direção visual:** a primeira proposta de interface foi considerada simples demais; a direção "Atlas" foi definida em [design-state-space-lab.md](design-state-space-lab.md).

Consequência de prazo: restavam ~2 dias, então a estimativa da §4 foi comprimida (núcleo + testes primeiro, Rush Hour por último).
