# 04: Estados depois da Remoção

**What to build:** a listagem e o resultado da busca ficam coerentes depois da Remoção, inclusive quando ela esvazia a tela ou acontece com o filtro de Favoritos ligado.

**Blocked by:** 02 (Remover Projeto com confirmação).

**Status:** ready-for-agent

- [x] Remover o último Projeto na listagem mostra o estado vazio "Nenhum projeto".
- [x] Remover o último resultado da busca mostra "Nenhum projeto encontrado" e a rota continua em `/busca`.
- [x] Remover um Favorito com "Apenas Favoritos" ligado tira o card da lista filtrada, e o contador conta todos os Projetos restantes.
- [x] Ordenação e filtro escolhidos continuam os mesmos depois da Remoção.
- [x] Testes pelo seam do app.

## Comments

Os testes passaram de primeira, sem mudar código: a listagem, o contador, o filtro e a busca derivam da lista do store, e o título que recebe o foco é o da página que está na tela no fim da animação. Os testes ficam para travar esse comportamento.
