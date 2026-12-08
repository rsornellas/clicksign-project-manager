# 03: PostHog no front

**What to build:** um erro de JavaScript ou uma falha de API no navegador de qualquer visitante fica registrado no PostHog. A falha de API leva junto o `X-Request-Id`, que leva à história da request no CloudWatch. Pageviews e cliques são contados sem dado pessoal. Na tela, nada muda para o usuário.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Conferidos os limites grátis do PostHog (exceptions e eventos). O resultado fica nos comentários deste ticket.
- [x] O `posthog-js` num plugin próprio (`OPS-71`), carregado sob demanda (`OPS-77`), na região dos EUA, com a chave do projeto pela configuração pública do Nuxt. Sem chave, o PostHog não liga e nada sai do navegador, na máquina e nos testes (`OPS-71`).
- [x] Ligados: captura automática de exceptions, pageview e autocapture de cliques. Desligado: Session Replay. Com `persistence: 'memory'` e texto e atributos mascarados no autocapture (`OPS-72`).
- [x] O `$fetch` do store de Projetos manda ao PostHog cada 5xx e cada erro de rede, com `request_id`, `status`, `method` e `path`, sem corpo de request nem de resposta. Os 4xx não vão (`OPS-73`).
- [x] A API falsa dos testes passa a mandar o `X-Request-Id`.
- [x] Testes no app montado pela rota, com o PostHog como dublê. Um 500 numa action é capturado com o `request_id` daquela resposta, o status, o método e a rota. Um 422 não é capturado. Um erro de rede é capturado sem `request_id`. A mensagem na tela continua a de hoje.
- [x] O `OPS-45` continua valendo: o CORS da API expõe o `X-Request-Id`.
- [x] `npm test`, `npm run lint` e `npm run format:check` passam.
- [ ] Passos manuais feitos e registrados nos comentários: projeto criado no PostHog com "descartar IP do cliente" ligado, e chave pública cadastrada na Vercel.
- [ ] Verificado no ar, com prints na Evidence do PR: um clique num card aparece sem o nome do Projeto nem do Cliente, o evento chega sem IP, o navegador não grava cookie nem localStorage do PostHog, e um erro forçado de API aparece com o `request_id`, que é achado no log do CloudWatch.
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
