# 10: Capa na edição e na Remoção

**What to build:** o usuário troca ou tira a Capa na edição e vê a mudança depois do F5. A Capa antiga e a Capa de um Projeto removido deixam de existir no S3.

**Blocked by:** 05, 06, 09.

**Status:** ready-for-agent

- [x] Teste HTTP: `PATCH` com uma `cover_key` nova troca a Capa e apaga a antiga do S3 depois de gravar.
- [x] Teste HTTP: `PATCH` com `cover_key: null` tira a Capa e o card volta para a Capa padrão.
- [x] Teste HTTP: `DELETE` de um Projeto com Capa apaga a Capa do S3.
- [x] Teste pela costura de falha: se apagar a Capa antiga falhar, o Projeto continua salvo e a falha vai para o log.
- [x] Front: a edição envia os três estados da Capa (manter, tirar, trocar), como já faz o formulário.
- [x] Verificado no ar: trocar e tirar a Capa pela URL pública, ver a mudança depois do F5 e a Capa antiga sumir do S3.
- [x] Decisões do grilling: `API-83` a `API-89`.
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
