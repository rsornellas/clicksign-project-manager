# 06: Remover pela API

**What to build:** o usuário confirma a Remoção no modal, o card some, e o Projeto não volta depois do F5.

**Blocked by:** 03.

**Status:** ready-for-agent

- [x] Teste HTTP: `DELETE /projects/:id` responde 204, e o Projeto some da listagem e do `meta.total`. Um id inexistente responde 404 (`API-29`).
- [x] Front: o modal chama a API. Os testes atuais de Remoção continuam verdes com a API simulada.
- [x] Front: uma falha ao remover mantém o Projeto na tela e mostra um aviso.
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
