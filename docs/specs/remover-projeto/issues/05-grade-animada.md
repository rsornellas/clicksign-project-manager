# 05: Grade animada

**What to build:** os cards da grade animam ao entrar, sair e mudar de lugar, em qualquer mudança da lista: Remoção, criação, favoritar com o filtro ligado e mudança de ordenação, na listagem e no resultado da busca.

**Blocked by:** 01 (Infra de animação + seam de teste do app).

**Status:** ready-for-agent

- [x] Card entrando e saindo faz fade com scale, em 150ms.
- [x] Cards restantes deslizam para a nova posição (animação de layout), em 150ms.
- [x] Com `prefers-reduced-motion`, sobra só o fade.
- [x] A grade continua com as mesmas colunas, espaçamentos e estado "Nenhum projeto encontrado".
- [x] Os testes existentes da grade e do menu do card continuam verdes.
- [x] Animação conferida no navegador, inclusive com movimento reduzido ligado.

## Comments

Conferido no Chrome: mudar a ordenação faz os cards deslizarem, e na Remoção o card sai enquanto os vizinhos ocupam o lugar. Com `prefers-reduced-motion: reduce` emulado pelo DevTools, o reposicionamento e o scale pulam direto para o fim e só a opacidade anima. Em repouso o card fica com `transform: none`, então o menu de opções continua aparecendo por cima.

Sem teste próprio de animação. Os testes de Remoção montam a grade sem stub de `TransitionGroup`, então garantem que o card sai de fato depois da animação.
