# PRD — State-Space Lab

Status: **escopo aprovado e implementado** (ver [README](../../README.md)). Este documento registra o escopo e os critérios de aceite.

## 1. Ideia em uma frase

Um laboratório web onde o grafo **não existe no disco**: cada configuração de um quebra-cabeça é um vértice, cada movimento é uma aresta, e o BFS **descobre o grafo enquanto o explora**. O usuário vê o espaço de estados crescer, a solução ótima aparecer e a fase **mais difícil possível** ser encontrada.

## 2. Por que é diferente

- Nenhum dos 54 repos de grafos da turma usa **grafo implícito** nem **espaço de estados**. Todos partem de um grafo já cadastrado (mapa, grade, rede).
- O grafo aqui é uma **consequência das regras do jogo**, não um dado de entrada.
- Resultados verificáveis por teoria (ver §6), o que dá credibilidade à demo.

## 3. Modos (escopo)

| Modo | Vértice | Aresta | Pergunta que responde |
| ---- | ------- | ------ | --------------------- |
| **Hanoi** (d = 3..8) | posição de cada disco | mover um disco | "Por que a solução ótima tem 2^d − 1 passos?" Mostra o grafo virar um **triângulo de Sierpinski**. |
| **8-puzzle** | tabuleiro 3x3 | deslizar uma peça | Solução ótima, estados inalcançáveis (metade das permutações) e **pior caso (31 passos)**. |
| **Rush Hour** | posição de cada carro | mover um carro 1 casa | Solução mínima e **gerador de fases** com dificuldade provada. |

Extras (só se sobrar tempo, nesta ordem): comparação BFS × DFS em um mesmo puzzle; modo "desafio": o usuário joga e o sistema mostra a distância ótima até a meta em tempo real.

## 4. Algoritmos e ligação com o Cap. 3

| Algoritmo | Uso no produto | Complexidade |
| --------- | -------------- | :----------: |
| **BFS** | Solução ótima (menor nº de movimentos) | O(V + E) |
| **BFS reverso a partir da meta** | Distância de todo estado até a meta; o estado de maior distância é a fase mais difícil | O(V + E) |
| **Componentes conexos** | Prova que metade dos tabuleiros do 8-puzzle é inalcançável (2 componentes) | O(V + E) |
| **DFS** | Comparação: acha uma solução, mas não a ótima; mostra o custo extra | O(V + E) |
| **Lista de adjacência + graus** | Grafo materializado só para a visualização de Hanoi (≤ 3^6 vértices) e para o grau de cada estado | O(V + E) |

Todos grafos **não ponderados**, dentro do escopo do Cap. 3.

## 5. Funcionalidades (visão do usuário)

1. Escolher o puzzle e a configuração inicial.
2. **Resolver** e ver a solução passo a passo, com o grafo explorado crescendo em camadas (cada camada do BFS = uma cor).
3. **Estatísticas ao vivo:** estados visitados, fila, profundidade, tempo.
4. **Encontrar a fase mais difícil** (BFS reverso) e carregá-la no tabuleiro.
5. **Comparar BFS × DFS:** nº de estados e comprimento da solução lado a lado.
6. **Mapa do espaço de estados** (Hanoi): grafo completo com a solução destacada.

## 6. Critérios de aceite (oráculos externos)

| # | Critério | Como é provado |
| - | -------- | -------------- |
| AC1 | Hanoi com d discos tem 3^d estados e solução ótima 2^d − 1 | Teste automatizado (valores conhecidos) |
| AC2 | 8-puzzle alcança exatamente 181.440 estados a partir da meta, profundidade máxima 31 | Teste automatizado (valores publicados) |
| AC3 | Rush Hour: toda solução devolvida é válida (replay dos movimentos termina com o carro X na saída) | Teste de replay |
| AC4 | A solução do BFS nunca é maior que a do DFS | Teste de propriedade |
| AC5 | Telas funcionam no Chrome atual sem backend | Verificação manual com `/qa` no navegador |

## 7. Fora do escopo

Ponderação de arestas, A\*, heurísticas, multiplayer, contas de usuário, backend, qualquer persistência remota.

## 8. Riscos

| Risco | Prob. | Mitigação |
| ----- | :---: | --------- |
| Explosão de estados no 15-puzzle | Alta | **Não incluir** o 15-puzzle (1,78 mi de estados cortados já levou 3,4 s). Limite de 5e5 estados com aviso na UI. |
| Visualizar 181 mil nós trava o navegador | Média | Desenhar **agregado por camada** (histograma de profundidade) e só materializar o grafo de Hanoi (≤ 729 nós). |
| Rush Hour: gerar fases válidas | Média | Começar com 6 a 10 fases fixas conferidas pelo BFS; gerador aleatório só como extra. |
| Pouco "visual" parecer uma tabela | Média | Direção visual definida em [design-state-space-lab.md](design-state-space-lab.md) e conferida em capturas de tela. |

## 9. Entregáveis da disciplina

README no padrão da turma, vídeo de apresentação, tabela de complexidade, screenshots em `Prints/`, tempo de execução medido.
