# 04: Estados depois da Remoção

**What to build:** a listagem e o resultado da busca ficam coerentes depois da Remoção, inclusive quando ela esvazia a tela ou acontece com o filtro de Favoritos ligado.

**Blocked by:** 02 (Remover Projeto com confirmação).

**Status:** ready-for-agent

- [ ] Remover o último Projeto na listagem mostra o estado vazio "Nenhum projeto".
- [ ] Remover o último resultado da busca mostra "Nenhum projeto encontrado" e a rota continua em `/busca`.
- [ ] Remover um Favorito com "Apenas Favoritos" ligado tira o card da lista filtrada, e o contador conta todos os Projetos restantes.
- [ ] Ordenação e filtro escolhidos continuam os mesmos depois da Remoção.
- [ ] Testes pelo seam do app.
