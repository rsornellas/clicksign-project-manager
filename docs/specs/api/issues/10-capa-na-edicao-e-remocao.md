# 10: Capa na edição e na Remoção

**What to build:** o usuário troca ou remove a Capa na edição e vê a mudança depois do F5. A Capa antiga e a Capa de um Projeto removido deixam de existir no S3.

**Blocked by:** 05, 06, 09.

**Status:** ready-for-agent

- [ ] Teste HTTP: `PATCH` com uma `cover_key` nova troca a Capa e apaga a antiga do S3 depois de gravar.
- [ ] Teste HTTP: `PATCH` com `cover_key: null` remove a Capa e o card volta para a Capa padrão.
- [ ] Teste HTTP: `DELETE` de um Projeto com Capa apaga a Capa do S3.
- [ ] Teste pela costura de falha: se apagar a Capa antiga falhar, o Projeto continua salvo e a falha vai para o log.
- [ ] Front: a edição envia os três estados da Capa (manter, remover, trocar), como já faz o formulário.
- [ ] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
