# G20_Grafos_EDA2-2026.2

**Número do trabalho:** 4 <br>
**Conteúdo do Módulo:** Grafos <br>
**Disciplina:** Estrutura de Dados 2 (2026.2)

## Alunos

| Matrícula |          Nome Completo           |
| :-------: | :------------------------------: |
| 232037937 | Italo Alves Sampaio de Oliveira  |
| 221008202 | José Eduardo Vieira do Prado     |

## Apresentação

> [Apresentação G20 - Grafos 2026.2](https://youtu.be/BHWAYy2KMDs)

## Sobre o trabalho

**State-Space Lab** — um laboratório web onde o grafo **não existe no disco**: cada configuração de um quebra-cabeça é um vértice, cada movimento é uma aresta, e a busca em largura (BFS) **descobre o grafo enquanto o explora**. O sistema mostra o espaço de estados de três puzzles (Torre de Hanói, 8-puzzle e Rush Hour), a solução com o menor número de movimentos e a configuração mais difícil possível.

### Modelagem do grafo

| Elemento | Representação |
| -------- | ------------- |
| Vértices | Uma configuração do quebra-cabeça, codificada como um número inteiro: Hanói = pino de cada disco, em base 3; 8-puzzle = posto (rank) da permutação do tabuleiro 3x3; Rush Hour = posição de cada carro ao longo da sua pista, em base 6 |
| Arestas | Um movimento legal (mover um disco, deslizar uma peça, mover um carro 1 casa). **Não dirigidas** (todo movimento é desfazível) e **não ponderadas** |
| Estrutura | **Grafo implícito:** a lista de adjacência de um vértice é calculada sob demanda por `neighbors(estado)`. A lista é materializada só para o grafo de Hanói desenhado na tela (até 3^8 = 6.561 vértices). Não há grafo transposto: como o grafo é não dirigido, o BFS "reverso" parte da meta no mesmo grafo |

Números do espaço de estados (calculados no navegador e conferidos nos testes):

| Puzzle | Vértices | Resultado |
| ------ | -------- | --------- |
| Torre de Hanói (d discos, d = 2..8) | 3^d | Arestas: (3^(d+1) − 3)/2. Solução ótima: 2^d − 1 movimentos. O grafo é um triângulo de Sierpinski |
| 8-puzzle | 9! = 362.880 permutações, das quais 181.440 alcançam a meta | 2 componentes conexos de 181.440 vértices cada (metade dos tabuleiros é inalcançável). Pior caso: profundidade 31 |
| Rush Hour (6 fases) | No máximo 6^n por fase (n = carros); só os alcançáveis são explorados | Solução mínima por fase: 5, 9, 14, 19, 34 e 58 movimentos (1 casa por aresta) |

### Algoritmos aplicados

| Algoritmo | Onde aparece no sistema | Complexidade |
| --------- | ----------------------- | :----------: |
| **BFS** | `bfs` em `src/js/core.js`: solução com o menor número de movimentos nos três modos; a linha do tempo mostra o grafo crescendo camada por camada (cada camada = uma cor) | O(V + E) |
| **BFS reverso / multi-origem** | `eightAtlas` e `rushAtlas`: parte da meta (ou de todas as saídas, no Rush Hour) e mede a distância de todo estado até ela. Alimenta a dica do próximo movimento ótimo, o atlas radial, o histograma por camada e a "fase mais difícil" (estado de maior distância) | O(V + E) |
| **DFS** | `dfs`, usado em `compareSearch`: o "duelo" BFS × DFS mostra que o DFS acha uma solução, mas não a mais curta, e quantos estados visita | O(V + E) |
| **Componentes conexos** | `eightComponents`: varre as 9! permutações e prova que existem 2 componentes (tabuleiro inalcançável aparece como componente B, distância ∞) | O(V + E) |
| **Lista de adjacência e graus** | `neighbors` de cada puzzle (lista de adjacência implícita); o grau de cada vértice (`deg`) é registrado pelo BFS e exibido no painel "BFS pensando"; o grafo de Hanói é materializado e desenhado | O(V + E) |

Todos os grafos são não ponderados, no escopo do Capítulo 3. O espaço extra é O(V) (mapa de estados visitados, fila e pais).

### Objetivo

- Mostrar que um grafo pode ser **consequência das regras de um jogo**, e não um dado de entrada.
- Encontrar a solução ótima de cada quebra-cabeça e **provar** propriedades pelo grafo: 2^d − 1 passos em Hanói, metade dos tabuleiros do 8-puzzle inalcançável, pior caso de 31 movimentos.
- Comparar BFS e DFS no mesmo problema (menor caminho × primeiro caminho).
- Funcionar offline, sem backend e sem dependências externas.

## Como usar

### Pré-requisitos

- Um navegador atual (verificado no Chrome).
- Um servidor HTTP estático local. O Web Worker é carregado como módulo ES, o que não funciona abrindo `index.html` direto do disco (`file://`). O comando abaixo usa o Python 3.
- Node.js (com `node --test`) apenas para rodar os testes. Não há `npm install`: o projeto não tem dependências.

### Passo a passo

1. Clone o repositório:
   ```bash
   git clone https://github.com/eda2-2026/G20_Grafos_EDA2-2026.2.git
   cd G20_Grafos_EDA2-2026.2
   ```

2. Sirva a raiz do repositório:
   ```bash
   python -m http.server 8088
   ```

3. Abra <http://127.0.0.1:8088/> no navegador.

4. Escolha uma carta: **I Hanoi**, **II 8-puzzle** ou **III Rush Hour**. Dentro do app, a tecla `?` lista os atalhos (`P` = modo apresentação, `Espaço` = reproduzir/pausar, `←` `→` = passo, `S` = resolver, `D` = dica).

### O que cada tela faz

- **Hanói:** controle de 2 a 8 discos; "Explorar com BFS" mostra o grafo sendo descoberto, "Percorrer a solução" anda pelos 2^d − 1 passos; a seção "A conta fecha" compara 3^d, arestas e 2^d − 1 com o que o BFS mediu; um botão testa 12 discos (531.441 estados), que passa do teto de 500.000 estados da interface e mostra o aviso.
- **8-puzzle:** tabuleiro jogável com a distância ótima até a meta ao vivo, atlas radial dos 181.440 estados, histograma por camada, componente A/B (estados inalcançáveis), dica, resolver, "Fase mais difícil", "Trocar duas peças" e duelo BFS × DFS.
- **Rush Hour:** 6 fases, peças arrastáveis (mouse, teclado ou clique na casa), atlas e histograma por fase, dica, resolver, pior posição e duelo BFS × DFS. As soluções são conferidas por um replay independente do BFS.

### Dados de exemplo

Não há arquivo de dados: tudo é gerado pelas regras dos puzzles. Para ver rápido:

- **Hanói:** com 5 discos (243 estados), "Explorar com BFS" e reproduzir; a solução ótima tem 31 passos.
- **8-puzzle:** "Fase mais difícil" (31 movimentos) e "Resolver"; "Trocar duas peças" gera um tabuleiro inalcançável.
- **Rush Hour:** a fase "Labirinto" (6ª) tem a solução mínima mais longa, de 58 movimentos.

As 6 fases de Rush Hour estão em `RUSH_LEVELS` (`src/js/core.js`). Foram geradas por busca local (hill-climbing) sobre o mesmo BFS; não são cartas oficiais do jogo.

## Screenshots (demonstração)

| Início | Torre de Hanói |
| ------ | -------------- |
| ![Tela inicial](Prints/home.png) | ![Torre de Hanói](Prints/hanoi.png) |

| 8-puzzle | Rush Hour |
| -------- | --------- |
| ![8-puzzle](Prints/8puzzle.png) | ![Rush Hour](Prints/rush.png) |

## Estrutura do projeto

```
G20_Grafos_EDA2-2026.2/
├── README.md
├── index.html            # página única (rotas por hash: #/hanoi, #/8puzzle, #/rush)
├── package.json          # só define "npm test" (sem dependências)
├── Prints/               # screenshots usados neste README
├── src/
│   ├── css/              # tokens.css (cores, tipografia) e app.css
│   └── js/
│       ├── core.js       # BFS, DFS, componentes, regras dos 3 puzzles, fases (sem DOM)
│       ├── worker.js     # Web Worker: roda o BFS pesado fora da thread da interface
│       ├── app.js        # roteador, modo apresentação, atalhos
│       ├── home.js, hanoi.js, eight.js, rush.js        # telas
│       └── atlas.js, compare.js, think.js, trace.js, util.js, icons.js   # visualizações e apoio
├── test/
│   └── core.test.mjs     # testes do core.js com node --test
└── .specs/docs/          # PRD, viabilidade, design e pesquisa de ideias
```

Documentação de apoio: [PRD](.specs/docs/prd-state-space-lab.md) · [viabilidade e stack](.specs/docs/viabilidade-state-space-lab.md) · [design](.specs/docs/design-state-space-lab.md) · [pesquisa de ideias](.specs/docs/research-ideias-grafos.md).

## Testes

```bash
npm test
```

Roda `node --test` sobre `test/core.test.mjs` (31 testes, cerca de 2,5 s), com o mesmo `core.js` do navegador:

| Critério | O que é verificado |
| -------- | ------------------ |
| AC1 Hanói | d = 2..8: 3^d estados, (3^(d+1) − 3)/2 arestas, caminho ótimo de 2^d − 1 passos |
| AC2 8-puzzle | 181.440 estados e profundidade máxima 31 a partir da meta; 2 componentes de 181.440; `rank9`/`unrank9` inversos |
| AC3 Rush Hour | Em cada uma das 6 fases, a solução mínima é válida por replay independente e consistente com o BFS; o replay rejeita saltos inválidos |
| AC4 BFS × DFS | A solução do BFS nunca é maior que a do DFS (Hanói, 8-puzzle e as 6 fases) |
| BFS | `limit` marca `truncated`; `pathTo` na origem |

A interface (telas, arrastar peças, responsividade) não tem teste automatizado no repositório; foi verificada manualmente no navegador.
