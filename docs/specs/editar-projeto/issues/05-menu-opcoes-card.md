# 05: Menu de opções do card com "Editar"

**What to build:** os três pontos do card abrem um menu, como no Figma, com o item "Editar", que leva à edição daquele Projeto. Isso vale na listagem e no resultado da busca.

**Blocked by:** 03 (Editar nome, Cliente e datas pela URL).

**Status:** ready-for-agent

- [x] Clicar nos três pontos abre o menu, e clicar de novo fecha.
- [x] O menu tem o item "Editar" com o ícone de lápis, no visual do frame "Menu Opções Aberto": card branco com sombra, abrindo abaixo dos três pontos, alinhado à direita.
- [x] O menu aparece por cima do card de baixo, sem ser cortado pela capa.
- [x] Clicar fora fecha o menu.
- [x] Abrir o menu de outro card fecha o anterior.
- [x] Teclado (padrão menu button do APG): Enter, Espaço ou seta para baixo abrem com foco no primeiro item. As setas, Home e End movem o item ativo. Enter ativa. Esc fecha e devolve o foco aos três pontos.
- [x] O item ativo tem fundo `background`.
- [x] Os três pontos têm `aria-haspopup="menu"` e `aria-expanded`, e os itens têm `role="menuitem"`.
- [x] "Editar" navega para `/projects/:id/edit`, também a partir dos cards do resultado da busca.

## Comments

Com um item só, setas, Home e End não têm como mudar o foco de lugar, então não ganharam teste próprio. O teste entra quando "Remover" chegar ao menu, na spec de remoção.

Clique fora, "Editar" levando à edição, voltar com o menu fechado e o teclado (Enter, Esc) foram conferidos no navegador.
