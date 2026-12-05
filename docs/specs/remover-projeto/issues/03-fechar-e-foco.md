# 03: Fechar o modal e foco

**What to build:** o modal de Remoção fecha também com Esc e com clique no fundo, e o foco fica sempre num lugar previsível para quem usa teclado: abre em "Cancelar", volta aos três pontos ao cancelar e vai para o título da página depois da Remoção.

**Blocked by:** 02 (Remover Projeto com confirmação).

**Status:** ready-for-agent

- [ ] Ao abrir, o foco está em "Cancelar".
- [ ] Esc fecha sem remover, pelo mesmo fechamento animado (evento `cancel` com o padrão cancelado).
- [ ] Clique no fundo escuro fecha sem remover. Clique dentro da caixa não fecha.
- [ ] Ao cancelar por qualquer caminho, o foco volta aos três pontos do card de origem, com o menu fechado.
- [ ] Depois de remover, o foco vai para o `h1` da página atual ("Projetos", "Nenhum projeto" ou "Resultado da busca"), focável por script.
- [ ] Testes do menu com dois itens: setas, Home e End movem o item ativo entre "Editar" e "Remover" (pendência do ticket 05 da spec de edição).
- [ ] Testes pelo seam do app.
