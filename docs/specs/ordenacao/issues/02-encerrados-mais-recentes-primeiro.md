# 02: Encerrados do mais recente para o mais antigo em "Prazo mais próximo"

**What to build:** em "Prazo mais próximo", os Projetos encerrados continuam no fim da listagem, mas o encerrado mais recentemente aparece antes do mais antigo. Um Projeto com data final igual a hoje ainda conta como não encerrado.

**Blocked by:** 01 (Desempate por nome e ordem de criação nas três Ordenações).

**Status:** ready-for-human

- [ ] Teste montando `/` com o store real e "hoje" fixo com `vi.setSystemTime`, escolhendo "Prazo mais próximo" no select e conferindo a ordem dos nomes nos cards.
- [ ] Não encerrados vêm antes dos encerrados, da data final mais próxima para a mais distante.
- [ ] Encerrados vêm do que tem a data final mais recente para o que tem a mais antiga.
- [ ] Encerrados com a mesma data final seguem o desempate do ticket 01 (nome, depois ordem de criação).
- [ ] Projeto com data final igual a hoje aparece entre os não encerrados, antes de um com data final amanhã.
- [ ] Com "Apenas Favoritos" ligado, a lista filtrada segue a mesma Ordenação.
