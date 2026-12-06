# 02: Esqueleto no ar

**What to build:** um push na `main` publica a API no AWS Lambda e `curl <url>/health` responde 200, conectado ao Postgres do Neon. Se a versão nova não responder, a anterior volta sozinha. A partir daqui, todo ticket já sai no ar.

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] Planta de bootstrap do Terraform cria o bucket do estado, com versionamento, criptografia e trava (`OPS-37`).
- [ ] Terraform em `us-east-1` cria o Lambda (Lambda Web Adapter), a Function URL, o alias `live`, a role do Lambda e as duas roles OIDC: leitura para PRs e escrita só para a `main` (`OPS-15`, `OPS-19`, `OPS-38` a `OPS-40`, `OPS-42`).
- [ ] O Terraform ignora o código e a versão do alias, e o `plan` fica limpo depois de um deploy (`OPS-36`).
- [ ] Em PR que mexe na infra, o pipeline roda o `terraform plan` com a role de leitura.
- [ ] Na `main`, o pipeline roda os testes, as migrations pela conexão direta, publica a versão, vira o alias e chama o `/health` (`API-23`, `OPS-18`, `OPS-24`, `OPS-44`).
- [ ] Verificado na mão: um deploy com o `/health` quebrado de propósito volta o alias para a versão anterior. O resultado fica nos comentários deste ticket.
- [ ] A configuração do Lambda vem de variáveis (banco pelo pooler, `FRONT_URL`), sem segredo no repositório nem no estado do Terraform em texto aberto, ou com o motivo registrado se não der.
- [ ] `curl <url>/health` responde 200 depois de um push na `main`. A URL fica no README.
- [ ] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
