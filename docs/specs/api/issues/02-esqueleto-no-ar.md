# 02: Esqueleto no ar

**What to build:** um push na `main` publica a API no AWS Lambda e `curl <url>/health` responde 200, conectado ao Postgres do Neon. Se a versão nova não responder, a anterior volta sozinha. A partir daqui, todo ticket já sai no ar.

**Blocked by:** 01.

**Status:** ready-for-agent

- [x] Planta de bootstrap do Terraform cria o bucket do estado, com versionamento, criptografia e trava (`OPS-37`).
- [x] Terraform em `us-east-1` cria o Lambda (Lambda Web Adapter), a Function URL, o alias `live`, a role do Lambda e as duas roles OIDC: leitura para PRs e escrita só para a `main` (`OPS-15`, `OPS-19`, `OPS-38` a `OPS-40`, `OPS-42`).
- [x] O Terraform ignora o código e a versão do alias, e o `plan` fica limpo depois de um deploy (`OPS-36`).
- [x] Em PR que mexe na infra, o pipeline roda o `terraform plan` com a role de leitura.
- [x] Na `main`, o pipeline roda os testes, as migrations pela conexão direta, publica a versão, vira o alias e chama o `/health` (`API-23`, `OPS-18`, `OPS-24`, `OPS-44`).
- [x] Verificado na mão: um deploy com o `/health` quebrado de propósito volta o alias para a versão anterior. O resultado fica nos comentários deste ticket.
- [x] A configuração do Lambda vem de variáveis (banco pelo pooler, `FRONT_URL`), sem segredo no repositório nem no estado do Terraform em texto aberto, ou com o motivo registrado se não der.
- [x] `curl <url>/health` responde 200 depois de um push na `main`. A URL fica no README.
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`.

## Comments

**2026-12-07, verificação no ar.** O deploy do merge (run `47704808612`) passou nos três jobs. A migration foi pulada com aviso porque ainda não existe nenhuma. `curl https://fhu6cjbjehxjw3nxiexdvrpjzi0efktm.lambda-url.us-east-1.on.aws/health` respondeu 200 com `X-Request-Id`, e o mesmo id apareceu no log JSON do CloudWatch. Depois do deploy, o `terraform plan` local e o do PR com a role de leitura deram "No changes".

**2026-12-07, teste de rollback.** Quebrei sem mexer no código: troquei a variável `FRONT_URL` do GitHub para `http://x/`, que a API recusa ao ligar (`OPS-11`), e rodei o deploy pelo botão (`OPS-57`, run `47807883100`). O pipeline publicou a versão 5, com o alias saindo da 4. O teste de fumaça recebeu 502 nas seis tentativas, e o passo Rollback voltou o alias: "/health falhou na versão 5. Alias voltou para a 4." O job terminou vermelho, e o `/health` respondeu 200 logo depois, pela versão 4. No CloudWatch, o log da versão 5 mostra a API saindo ao ligar: `FRONT_URL "http://x/" must be an origin like https://front.example, without path or trailing slash`. Restaurei a `FRONT_URL` e rodei o deploy de novo (run `47808322844`): versão 6 no ar e `/health` 200. Os três deploys desse teste rodaram o `terraform apply` com "No changes", então nem as variáveis nem as versões novas aparecem como diferença (`OPS-36`).
