# 01: Esqueleto local da API

**What to build:** a API em Go existe e roda na máquina com o Postgres do docker-compose. Ela responde se está saudável, recusa-se a ligar sem configuração e deixa rastro nos logs. Ainda não tem Projeto: é o esqueleto que os próximos tickets vão encher.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Módulo Go com a porta de entrada que só monta e liga as peças, e os pacotes por assunto (`API-14` a `API-17`).
- [ ] docker-compose sobe Postgres e MinIO para desenvolvimento e testes (`OPS-14`).
- [ ] Teste HTTP pela costura principal: `GET /health` responde 200 com o banco no ar e 503 quando o banco não responde em até 2 segundos (`OPS-23`).
- [ ] Teste: a API se recusa a ligar sem uma variável obrigatória e diz qual falta. `PORT` e `LOG_LEVEL` têm valor padrão (`OPS-10`, `OPS-11`).
- [ ] Teste: toda resposta traz `X-Request-Id`, e o mesmo id aparece nos logs JSON da request (`OPS-22`).
- [ ] Teste: o CORS libera só a origem do `FRONT_URL` (`OPS-12`).
- [ ] `.env.example` com os nomes das variáveis, sem valores.
- [ ] Workflow de CI do `api/` roda `go test ./...` com Postgres como serviço, só quando `api/**` muda (`OPS-05`).
- [ ] O pre-commit e o README cobrem os comandos da API, e o `--cwd web` do lint-staged sai se a API tiver config própria.
- [ ] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
