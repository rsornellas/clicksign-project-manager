# 08: Busca pela API

**What to build:** o usuário busca a partir de 3 caracteres, sem se preocupar com acento ou maiúsculas, e vê o resultado em ordem alfabética, carregando mais ao rolar. O destaque e o histórico continuam como hoje.

**Blocked by:** 07.

**Status:** ready-for-agent

- [ ] Teste HTTP: `q` encontra pelo nome sem acento e sem diferenciar maiúsculas, em ordem alfabética, e ignora `favorite` (`API-08`, `API-09`).
- [ ] Teste HTTP: `q` com menos de 3 caracteres dá 422 `too_short`.
- [ ] Teste HTTP: o resultado da Busca pagina pelo mesmo cursor.
- [ ] Front: a página de resultado busca pela API e carrega mais com o sentinela. O destaque e o histórico das 5 buscas continuam funcionando.
- [ ] Front: ganham teste automatizado o histórico das 5 buscas e a regra dos 3 caracteres no Topbar, as duas lacunas apontadas no `ARQUITETURA.md`.
- [ ] Status das decisões implementadas atualizado no `docs/DECISOES.md`, e as lacunas fechadas no `ARQUITETURA.md`.
