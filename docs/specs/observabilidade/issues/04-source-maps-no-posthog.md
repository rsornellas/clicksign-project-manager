# 04: Source maps no PostHog

**What to build:** o stack de um erro do front aparece no PostHog com o nome do arquivo e a linha do código-fonte, em vez do JavaScript minificado.

**Blocked by:** 03.

**Status:** wontfix

- [ ] O build da Vercel gera os source maps sem servi-los ao navegador e sobe para o PostHog com uma chave pessoal de escopo `error_tracking:write`, guardada como segredo da Vercel e nunca no repositório.
- [ ] Sem a chave, o build continua passando e só pula o upload.
- [ ] `npm test`, `npm run lint`, `npm run format:check` e `npm run build` passam.
- [ ] Verificado no ar: um erro forçado aparece no PostHog com o stack legível. O print fica na Evidence do PR.
- [ ] Status do `OPS-76` atualizado no `docs/DECISOES.md`.

## Comments

**2026-12-08, cortado.** Saiu pelo prazo da entrega, como a spec previa (primeiro corte). O stack do front chega minificado ao PostHog, mas o `request_id`, o status, o método e a rota já levam ao log da request no CloudWatch. Fica como evolução (`OPS-76`).
