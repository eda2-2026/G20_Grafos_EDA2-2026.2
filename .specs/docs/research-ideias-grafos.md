# Pesquisa — o que a turma já fez em Grafos e ideias para o G20

Fonte: README de 54 repositórios públicos `Grafos` da org `eda2-2026` (2026.1 e 2026.2). Contagem por busca de palavra-chave nos READMEs (aproximada).

## O que a turma usou (nº de repos que citam)

| Algoritmo | Repos | Observação |
| --------- | :---: | ---------- |
| BFS | 41 | Quase universal: menor caminho em mapas, labirintos, "seis graus" |
| DFS | 34 | Labirintos, alcançabilidade, detecção de ciclo |
| Ordenação topológica | 10 | Grade curricular, dependências de tarefas/pacotes |
| Dijkstra | 11 | Fora do Cap. 3 (grafo ponderado), mas aparece |
| Componentes fortemente conexos (Kosaraju/Tarjan) | 7 | G15, G28, G35 |
| Coloração / bipartido | 4 | G34 (bipartido), G15 |
| Kruskal / Prim | 2 | |
| Pontes / articulação | 2 | G07, G16 |
| Bellman-Ford | 1 | G18 (arbitragem cripto) |
| **Euler / De Bruijn, Fluxo máximo, Floyd-Warshall, Hamilton, centralidade, comunidades** | **0** | Território livre |

## Domínios já saturados (evitar)

Mapa/rota de cidade ou campus · grade curricular / pré-requisitos (G11, G15, G19, 2026.1 G19, G21…) · dependências de tarefas · labirinto · Wikirace · campo minado · recomendador (filmes, músicas, drinks) · rede elétrica / evacuação.

## Escopo do trabalho (inferido)

Grafos **não ponderados**, Cap. 3 (3.1 lista de adjacência e graus · 3.2 DFS · BFS · 3.5/3.6 ciclos e topológica · Kosaraju). Os melhores trabalhos mostram **visualização interativa**, **tabela de complexidade**, **vídeo** e README completo. Algoritmos fora do Cap. 3 contam como extra, não como substituto.

## Ideias (verificadas: 0 repos tocam o tema)

Nota: Viabilidade = esforço para uma dupla; Wow = reação esperada de "nunca vi isso".

### 1. GenomeWeaver — montagem de genoma com grafo de De Bruijn + caminho euleriano
- **Grafo:** vértices = (k-1)-mers; arestas = k-mers lidos. Remontar a sequência = achar o caminho euleriano.
- **Algoritmos:** construção por lista de adjacência com graus de entrada/saída (3.1), conectividade/Kosaraju para validar, Hierholzer (DFS) para o caminho euleriano, BFS para "bolhas" de erro.
- **Gancho:** continua o Trabalho 1 (Genome Search, DNA do G20) — narrativa de portfólio coerente. Pode reutilizar o `genome_5mb.txt`.
- **Demo:** cortar um genoma em reads, embaralhar, mostrar o grafo se formando e a sequência original reaparecendo; slider de k mostrando quando a montagem fica ambígua (repetições).
- **Viabilidade:** alta (Hierholzer ~40 linhas). **Wow:** muito alto. **Risco:** repetições geram múltiplos caminhos — vira feature ("quantas montagens possíveis?").

### 2. State-Space Lab — BFS em grafos implícitos de quebra-cabeças (Rush Hour + Hanoi + 8-puzzle)
- **Grafo:** vértice = configuração do tabuleiro, aresta = um movimento. O grafo nunca é armazenado inteiro.
- **Algoritmos:** BFS (solução ótima), BFS reverso a partir da meta para achar o **estado mais distante = fase mais difícil**, componentes conexos (estados inalcançáveis), DFS (comparar com BFS).
- **Demo:** gerador de fases com dificuldade provada; visualização do grafo de Hanoi vira o triângulo de Sierpinski.
- **Viabilidade:** alta. **Wow:** alto (visual). **Risco:** explosão de estados — limitar tamanho (Rush Hour 6x6 tem ~milhares de estados por configuração).

### 3. GitGraph Lab — o histórico do Git como DAG
- **Grafo:** commits = vértices, pais = arestas (DAG). Dados reais: `git log --parents` dos próprios repos da turma.
- **Algoritmos:** DFS/BFS (alcançabilidade: "quais commits um bug contaminou?"), ordenação topológica, ancestral comum mais próximo (merge-base) por BFS duplo, simulador de `git bisect`.
- **Viabilidade:** alta; dados reais gratuitos. **Wow:** médio-alto (dev vai gostar). **Risco:** layout de DAG bonito exige cuidado.

### 4. GrafoSheet — mini planilha com recálculo por ordenação topológica
- **Grafo:** célula = vértice; `=A1+B2` cria aresta. Recalcular só os dependentes (DFS no grafo transposto), ordem de cálculo = topológica, `#CIRCULAR` = ciclo mostrado com o caminho destacado.
- **Demo:** digitar fórmulas e ver as setas de dependência acenderem; "blast radius" ao editar uma célula.
- **Viabilidade:** média (parser de fórmula mínimo). **Wow:** alto (todo mundo conhece Excel). **Risco:** escopo do parser — limitar a `+ - * / SUM` e referências.

### 5. Detetive de Paradoxos — consistência de linha do tempo
- **Grafo:** eventos de uma obra (ex.: *Dark*, De Volta para o Futuro) com relações "aconteceu antes de". Ciclo = paradoxo; DFS acha o ciclo e sugere a menor aresta a remover; componentes fortes = "loops temporais".
- **Viabilidade:** alta. **Wow:** médio-alto (depende da curadoria dos dados). **Risco:** montar o dataset à mão.

### 6. Deadlock Lab — grafo de espera de SO
- **Grafo:** processos e recursos; ciclo = deadlock. Simulador em que o usuário cria processos e vê o deadlock surgir e ser resolvido (matar vítima).
- **Viabilidade:** alta. **Wow:** médio (clássico de SO, mas pouco explorado aqui). Fecha bem com outras disciplinas.

## Ranking recomendado

| # | Ideia | Wow | Viabilidade | Alinha ao Cap. 3 | Veredito |
|---|-------|:---:|:-----------:|:----------------:|----------|
| 1 | GenomeWeaver | 5 | 4 | 4 (graus, DFS, conexidade) | **Principal** — história com o T1, algoritmo inédito na turma |
| 2 | State-Space Lab | 4 | 5 | 5 (BFS puro) | Plano B seguro, visual forte |
| 4 | GrafoSheet | 4 | 3 | 5 (topológica + ciclo) | Plano C, mais "produto" |
| 3 | GitGraph Lab | 4 | 4 | 4 | Boa se quiserem dados reais |
| 5 | Paradoxos | 3 | 4 | 5 | Divertida, depende de dataset |
| 6 | Deadlock Lab | 3 | 4 | 5 | Simples demais sozinha |

Decisão pendente do usuário: escolher a ideia (ou híbrido) e confirmar linguagem/stack da demo.
