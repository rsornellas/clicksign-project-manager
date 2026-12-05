# 05: Grade animada

**What to build:** os cards da grade animam ao entrar, sair e mudar de lugar, em qualquer mudança da lista: Remoção, criação, favoritar com o filtro ligado e mudança de ordenação, na listagem e no resultado da busca.

**Blocked by:** 01 (Infra de animação + seam de teste do app).

**Status:** ready-for-agent

- [ ] Card entrando e saindo faz fade com scale, em 150ms.
- [ ] Cards restantes deslizam para a nova posição (animação de layout), em 150ms.
- [ ] Com `prefers-reduced-motion`, sobra só o fade.
- [ ] A grade continua com as mesmas colunas, espaçamentos e estado "Nenhum projeto encontrado".
- [ ] Os testes existentes da grade e do menu do card continuam verdes.
- [ ] Animação conferida no navegador, inclusive com movimento reduzido ligado.
