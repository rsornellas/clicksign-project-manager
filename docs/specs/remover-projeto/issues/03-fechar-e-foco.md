# 03: Fechar o modal e foco

**What to build:** o modal de Remoção fecha também com Esc e com clique no fundo, e o foco fica sempre num lugar previsível para quem usa teclado: abre em "Cancelar", volta aos três pontos ao cancelar e vai para o título da página depois da Remoção.

**Blocked by:** 02 (Remover Projeto com confirmação).

**Status:** ready-for-agent

- [x] Ao abrir, o foco está em "Cancelar".
- [x] Esc fecha sem remover, pelo mesmo fechamento animado (evento `cancel` com o padrão cancelado).
- [x] Clique no fundo escuro fecha sem remover. Clique dentro da caixa não fecha.
- [x] Ao cancelar por qualquer caminho, o foco volta aos três pontos do card de origem, com o menu fechado.
- [x] Depois de remover, o foco vai para o `h1` da página atual ("Projetos", "Nenhum projeto" ou "Resultado da busca"), focável por script.
- [x] Testes do menu com dois itens: setas, Home e End movem o item ativo entre "Editar" e "Remover" (pendência do ticket 05 da spec de edição).
- [x] Testes pelo seam do app.

## Comments

O happy-dom não dispara o evento `cancel` no Esc, então o teste dispara o `cancel` direto no `<dialog>`, que é o que o navegador faz. No Chrome foram conferidos: Esc fechando e devolvendo o foco aos três pontos, clique no fundo fechando sem remover, foco inicial em "Cancelar" e foco no título "Projetos" depois de confirmar pelo teclado.

Os testes de setas, Home e End do menu passaram de primeira, porque a navegação já era genérica. Eles fecham a pendência do ticket 05 da spec de edição.
