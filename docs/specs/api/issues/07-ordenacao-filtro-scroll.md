# 07: Ordenação, Filtro de Favoritos e scroll infinito

**What to build:** o usuário rola a listagem e as próximas páginas carregam sozinhas, em qualquer Ordenação e com ou sem o Filtro de Favoritos. Criar ou remover um Projeto no meio da rolagem não faz nenhum item pular nem repetir.

**Blocked by:** 03.

**Status:** ready-for-agent

- [x] Teste HTTP: as três Ordenações com o desempate nome → id, os encerrados no fim de "Próximos da finalização" (do encerrado mais recentemente para o mais antigo) e "hoje" em UTC (`API-06`, `API-10`, `API-11`, `API-39`).
- [x] Teste HTTP: `favorite=true` filtra sem mudar o `meta.total` (`API-12`).
- [x] Teste HTTP: percorrer todas as páginas por `next_cursor` devolve cada Projeto uma vez, inclusive com um Projeto criado e outro removido entre duas páginas (`API-02`).
- [x] Teste HTTP: `sort` desconhecido dá 422 (o cursor inválido já vem do 03).
- [x] Front: um sentinela no fim da grade pede a próxima página. Trocar a Ordenação ou o filtro recomeça do início (`FRT-44`).
- [x] Front: o contador vem de `meta.total`.
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
