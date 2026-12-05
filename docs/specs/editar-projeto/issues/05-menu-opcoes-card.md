# 05: Menu de opções do card com "Editar"

**What to build:** os três pontos do card abrem um menu, como no Figma, com o item "Editar", que leva à edição daquele Projeto. Isso vale na listagem e no resultado da busca.

**Blocked by:** 03 (Editar nome, Cliente e datas pela URL).

**Status:** ready-for-agent

- [ ] Clicar nos três pontos abre o menu, e clicar de novo fecha.
- [ ] O menu tem o item "Editar" com o ícone de lápis, no visual do frame "Menu Opções Aberto": card branco com sombra, abrindo abaixo dos três pontos, alinhado à direita.
- [ ] O menu aparece por cima do card de baixo, sem ser cortado pela capa.
- [ ] Clicar fora fecha o menu.
- [ ] Abrir o menu de outro card fecha o anterior.
- [ ] Teclado (padrão menu button do APG): Enter, Espaço ou seta para baixo abrem com foco no primeiro item. As setas, Home e End movem o item ativo. Enter ativa. Esc fecha e devolve o foco aos três pontos.
- [ ] O item ativo tem fundo `background`.
- [ ] Os três pontos têm `aria-haspopup="menu"` e `aria-expanded`, e os itens têm `role="menuitem"`.
- [ ] "Editar" navega para `/projects/:id/edit`, também a partir dos cards do resultado da busca.
