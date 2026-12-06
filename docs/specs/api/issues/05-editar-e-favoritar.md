# 05: Editar e favoritar pela API

**What to build:** o usuário abre a edição de um Projeto, até depois de um F5, salva as mudanças e as vê na listagem. A estrela de Favorito continua marcada depois de recarregar. Um id que não existe volta para a listagem.

**Blocked by:** 03.

**Status:** ready-for-agent

- [ ] Teste HTTP: `GET /projects/:id` devolve o Projeto, ou 404.
- [ ] Teste HTTP: `PATCH /projects/:id` aceita qualquer subconjunto dos campos, valida o Projeto inteiro depois de juntar e responde 200, 404 ou 422 (`API-27`, `API-28`).
- [ ] Teste HTTP: favoritar e desfavoritar pelo `PATCH`.
- [ ] Front: a edição busca o Projeto pela API, e a página continua aberta depois do F5. Um 404 volta para a listagem.
- [ ] Front: a estrela chama a API. Desfavoritar com o filtro ligado continua tirando o card.
- [ ] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
