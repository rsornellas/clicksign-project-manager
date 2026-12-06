# 01: Desempate por nome e ordem de criação nas três Ordenações

**What to build:** quando dois Projetos empatam no critério da Ordenação escolhida, a listagem desempata pelo nome (mesma regra da ordem alfabética) e depois pela ordem de criação. Os cards não trocam mais de lugar por causa da ordem em que os Projetos entraram.

**Blocked by:** None (can start immediately).

**Status:** ready-for-human

- [x] Teste montando `/` com o store real, Projetos criados pelas actions do store, escolhendo a opção no select "Ordenar projetos" e conferindo a ordem dos nomes nos cards.
- [x] Ordem alfabética: dois Projetos com o mesmo nome, ignorando acento e caixa ("Ação" e "acao"), aparecem na ordem de criação, mesmo quando o mais novo é criado com o nome que viria antes.
- [x] Iniciados mais recentes: Projetos com a mesma data de início aparecem em ordem alfabética.
- [x] Iniciados mais recentes: mesma data de início e mesmo nome aparecem na ordem de criação.
- [x] Prazo mais próximo: Projetos não encerrados com a mesma data final aparecem em ordem alfabética, e com o mesmo nome na ordem de criação.
- [x] Editar a data de um Projeto o leva para a posição certa da Ordenação escolhida, com o desempate valendo.
- [x] Testes de Ordenação do store que já existem continuam verdes, sem duplicar casos.
