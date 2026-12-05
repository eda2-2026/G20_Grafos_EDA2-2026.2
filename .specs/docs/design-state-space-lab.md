# Design — State-Space Lab ("Atlas")

Implementação: `index.html` na raiz (servir a raiz do repositório por HTTP; ver [README](../../README.md)). Sem dependências, sem CDN, módulos ES, Web Worker.

## 1. Conceito
Um **atlas de universos possíveis**. Cada quebra-cabeça é uma "carta" (I Hanói, II 8-puzzle, III Rush Hour); o BFS é o cartógrafo que desenha o mapa enquanto o percorre. Frase-guia: *"Todo quebra-cabeça é um mapa que ninguém desenhou."*
Visual: papel de carta (`--paper`), tinta de nanquim, molduras duplas de prancha, grade de graticule, números em serifa; o oposto de dashboard escuro com cards.

## 2. Regra de cor (a lógica do produto)
| Cor | Significa SEMPRE |
|---|---|
| Escala **Maré** ouro → verde → verde-água → azul → índigo (`--c0..--c4`, `rampRGB` em util.js) | camada do BFS = distância até a meta (ouro = perto, índigo = longe). Vértices, barras do histograma, anéis do atlas, chips da fila, sublinhado do contador de distância |
| **Vermelho-carimbo** `#C8381E` | "você" e o caminho mínimo: fio da solução, carro X, marcador, ação primária |
| Tinta `#16212C` / hachura | algoritmos no duelo: BFS = sólido, DFS = hachurado (cor nunca é o único sinal) |
Carros do Rush Hour usam uma paleta terrosa à parte (identidade, com letra no carro); não carregam significado.

Tokens (`src/css/tokens.css`): paper `#F5F0E4`, paper-2 `#ECE5D2`, plate `#FBF8F0`, ink `#16212C`, ink-2 `#4A5560` (6,7:1 sobre paper), rule `#DDD4BE`, stamp `#C8381E` (texto branco 5,5:1), focus `#1B4FD8`; ok `#1B6B47`, warn `#7A4F00`, err `#A3231A`.
Tipografia (só do sistema): display serifa (Iowan Old Style / Palatino Linotype / Georgia), UI Segoe UI Variable/system-ui, mono Cascadia/Consolas para estados e pseudocódigo. Escala: 12/13/15/18/22/h1 clamp 1.9–2.75rem/hero clamp 2.1–3.7rem.
Espaço base 4 (4·8·12·16·24·32·48·72); raios 3/6/10; movimento: uma curva `cubic-bezier(.22,.8,.24,1)` ("desacelera ao chegar", como a frente de onda do BFS), 140/260/520 ms.

## 3. Inventário de telas
| Tela | Conteúdo | Estados |
|---|---|---|
| Início | headline, Hanói vivo (d=6, BFS em loop), chave da carta, índice com 3 portas e miniaturas vivas (grafo, tabuleiro resolvendo, Rush resolvendo), lista de algoritmos | animações pausáveis; reduced-motion = quadro final |
| I Hanói | slider d=2..8, Explorar/Percorrer, grafo Sierpinski em Canvas, torres animadas, transporte, "A conta fecha", pensador, duelo, teste de teto | vazio (duelo), reproduzindo, fim, erro de teto (d=12) |
| II 8-puzzle | tabuleiro jogável, distância ótima ao vivo, atlas radial (181.440 pontos), histograma, componente A/B, dica, resolver, difícil, trocar peças, BFS pensando, duelo | loading com progresso por camada, inalcançável (∞, componente B), erro/tentar de novo, vazio, sucesso |
| III Rush Hour | 6 fases, tabuleiro arrastável/teclado/clique em casa, atlas, histograma, dica, resolver, pior posição, fases conferidas, BFS pensando, duelo | loading indeterminado, erro de limite, vitória com comparação ao mínimo |
| Atalhos | diálogo `?` | |
| Apresentação | `P`: esconde ruído (`.noise`), fonte 118%, dica de saída | |

## 4. Mapa de interações
- Hanói: slider recalcula BFS na hora; scrubber = passos do BFS (fila/camada/linha do pseudocódigo sincronizados); modo Percorrer = passos do caminho 2^d−1 com disco levantando em arco; hover no vértice mostra estado e camada.
- 8-puzzle: clicar peça/setas movem; número ótimo e anel do atlas atualizam; clicar num anel/barra do histograma carrega um estado dessa camada; "BFS pensando" roda BFS direto do tabuleiro e pinta o descoberto sobre o atlas; duelo desenha o DFS tracejado.
- Rush Hour: arrastar (pointer events), setas no carro focado, clicar casa vazia; colisão por ocupação real.
- Teclado: ver diálogo (`P 0-3 Espaço ←→ Shift+←→ Início/Fim S D R ?`).

## 5. O que é calculado e o que é simplificação
**Real (calculado no navegador):** BFS genérico multi-origem, BFS reverso (8-puzzle: 181.440 estados, profundidade 31, 2 componentes de 181.440; Rush: atlas por fase), DFS, componentes conexos sobre as 9! permutações, replay independente das soluções de Rush Hour, fórmulas de Hanói conferidas contra o BFS (3^d, (3^(d+1)−3)/2, 2^d−1, 2^d camadas), teto de 500.000 estados.
**Simplificações:** posição angular dos pontos do atlas é decorativa (herda o ângulo do pai para que caminhos sejam curvas suaves; só o raio = distância é dado); as 6 fases de Rush Hour foram geradas por hill-climbing offline sobre este BFS (não são cartas oficiais; o tamanho da solução é calculado na página); passos de Rush Hour contam 1 casa por aresta (não "deslizes"); sem persistência; pseudocódigo é didático, não o código executado.

## 6. Decisões
- Canvas (não SVG) para Hanói até 6.561 vértices e para o atlas: um único desenho de 181 mil pontos via buffer de pixels (~10 ms).
- Atlas radial em vez de grafo de 181 mil nós: respeita o risco do PRD e é a imagem memorável.
- Worker módulo único com `core.js` compartilhado com a UI (o mesmo código é usado na UI, no Worker e em `node --test`).
- "Pausar animações" global (WCAG 2.2.2) além de `prefers-reduced-motion`.
- Fases e nomes de Rush Hour são decorativos; nada de números inventados na UI (todos derivados).

## 7. Verificação
Capturas em 1440/1024/768/390/320 e fluxos automatizados no Chrome headless (Playwright) sem erros de console. As capturas de 1440 px usadas no README estão em `Prints/`.
