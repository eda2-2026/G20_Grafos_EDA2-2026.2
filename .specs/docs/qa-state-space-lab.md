# QA ponta a ponta — State-Space Lab

Data: 2026-12-05 · Navegador: Chrome (headless, Playwright) · Servidor: `python -m http.server 8088`.

Limite desta revisão: foi feita pelo mesmo Maestro que integrou o produto, não por um agente independente (a delegação ao `@qa-engineer` e ao `@code-reviewer` foi recusada pelo classificador do ambiente). Os scripts não ficam no repositório.

## Resultado

| Área | Cenários verificados | Resultado |
| ---- | -------------------- | --------- |
| Hanói | d = 2, 3, 5, 8: "A conta fecha" com 4 `confere` (3^d, arestas, 2^d − 1, camadas); percorrer a solução; fio do caminho; teste com 12 discos mostra o limite de 500.000; duelo BFS × DFS | PASS |
| 8-puzzle | 181.440 estados, profundidade 31 e 2 componentes (3 selos `confere`); fase mais difícil; dica; resolver até o fim e parar no meio; trocar duas peças (componente B); embaralhar; BFS pensando; duelo BFS ≤ DFS; clique e setas movem peças deslizáveis, peça bloqueada não move | PASS |
| Rush Hour | 6 fases com mínimos 5, 9, 14, 19, 34 e 58, todas resolvidas até "Saída livre" (2 s a 22 s); reiniciar, pior posição, dica; arrastar com mouse e com toque emulado (390 px); trocar de fase durante "Resolver" | PASS |
| Transversais | 3 portas da home, botão voltar, `#/inexistente` cai na home, modo apresentação (`P`), atalhos (`?` e `Esc`), pausar animações, `prefers-reduced-motion`, trocar de carta no meio do BFS pesado e voltar, foco visível ao `Tab` | PASS |
| Layout | Sem rolagem horizontal em 1440, 1024, 768, 626 e 390 px | PASS |
| Rede e console | Nenhuma requisição externa; 0 erros ou avisos de console | PASS |
| Testes | `npm test`: 31 de 31 | PASS |

## Bugs encontrados e corrigidos antes do commit final

- `src/css/app.css`: o carro do Rush Hour, ao sair do tabuleiro na animação de vitória, estourava a largura da página (rolagem horizontal). Corrigido com `.view { overflow-x: clip; }`.
- `src/js/atlas.js`: `draw()` chamava `arc` com raio negativo quando o canvas tinha largura quase zero (17 erros de console). Corrigido com guarda `if (!(R > 4)) return;`.

## Observação de comportamento (não é bug)

- Com o foco no controle deslizante de discos de Hanói, a tecla `P` ainda liga o modo apresentação. O controle não é campo de texto; os atalhos são ignorados em campos de texto.

## Não verificado

- Firefox e Safari. Toque real em dispositivo (só toque emulado). Contraste de cores medido por ferramenta. Leitor de tela real.
