# 08: Busca pela API

**What to build:** o usuário busca a partir de 3 caracteres, sem se preocupar com acento ou maiúsculas, e vê o resultado em ordem alfabética, carregando mais ao rolar. O destaque e o histórico continuam como hoje. Favoritar e remover no resultado também valem para a listagem.

**Blocked by:** 07.

**Status:** ready-for-agent

API

- [x] Teste HTTP: `q` encontra pelo nome, sem acento e sem diferenciar maiúsculas, em ordem alfabética, e ignora `favorite` e `sort`, mesmo com `sort` inválido (`API-08`, `API-09`, `API-65`, `API-67`).
- [x] Teste HTTP: `q` com 1 ou 2 runes depois do `trim` dá 422 `too_short`; "çã" é curto (`API-64`).
- [x] Teste HTTP: `q` vazio ou só com espaços devolve a listagem normal (`API-63`).
- [x] Teste HTTP: `%` e `_` no termo casam como texto literal (`API-65`).
- [x] Teste HTTP: o resultado da Busca pagina pelo mesmo cursor, sem pular nem repetir (`API-08`).
- [x] Teste HTTP: cursor de outro termo, cursor da listagem na Busca e cursor da Busca na listagem dão 422 `invalid_cursor` (`API-68`).
- [x] Query sqlc própria para a Busca, com a chave `(name_key, id)` (`API-69`).

Front

- [x] A página de resultado busca pela API, com estado próprio no store, e carrega mais com o sentinela. Uma resposta atrasada de outro termo é descartada. "Voltar" mostra a listagem sem request (`FRT-117`).
- [x] Falha da Busca mostra a mensagem de falha da listagem (`FRT-118`).
- [x] Favoritar no resultado um Projeto que não está carregado na listagem funciona e marca a listagem como desatualizada (`FRT-119`, `FRT-120`).
- [x] Remover no resultado tira o card das duas listas e desconta o total uma vez (`FRT-122`).
- [x] Topbar e `busca.vue` contam os 3 caracteres por code point (`FRT-121`).
- [x] Ganham teste automatizado o histórico das 5 buscas e a regra dos 3 caracteres no Topbar, as duas lacunas apontadas no `ARQUITETURA.md`.
- [x] O destaque e o histórico das 5 buscas continuam funcionando.

Ambos

- [x] A mesma tabela de normalização (acentos, ç, maiúsculas, emoji, "İ") em `name_test.go` e `highlight.test.ts` (`FRT-124`).
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`, e as lacunas fechadas no `ARQUITETURA.md`.
