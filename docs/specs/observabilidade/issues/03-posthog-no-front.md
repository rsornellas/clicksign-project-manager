# 03: PostHog no front

**What to build:** um erro de JavaScript ou uma falha de API no navegador de qualquer visitante fica registrado no PostHog. A falha de API leva junto o `X-Request-Id`, que leva à história da request no CloudWatch. Pageviews e cliques são contados sem dado pessoal. Na tela, nada muda para o usuário.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [x] Conferidos os limites grátis do PostHog (exceptions e eventos). O resultado fica nos comentários deste ticket.
- [x] O `posthog-js` num plugin próprio (`OPS-71`), carregado sob demanda (`OPS-77`), na região dos EUA, com a chave do projeto pela configuração pública do Nuxt. Sem chave, o PostHog não liga e nada sai do navegador, na máquina e nos testes (`OPS-71`).
- [x] Ligados: captura automática de exceptions, pageview e autocapture de cliques. Desligado: Session Replay. Com `persistence: 'memory'` e texto e atributos mascarados no autocapture (`OPS-72`).
- [x] O `$fetch` do store de Projetos manda ao PostHog cada 5xx e cada erro de rede, com `request_id`, `status`, `method` e `path`, sem corpo de request nem de resposta. Os 4xx não vão (`OPS-73`).
- [x] A API falsa dos testes passa a mandar o `X-Request-Id`.
- [x] Testes no app montado pela rota, com o PostHog como dublê. Um 500 numa action é capturado com o `request_id` daquela resposta, o status, o método e a rota. Um 422 não é capturado. Um erro de rede é capturado sem `request_id`. A mensagem na tela continua a de hoje.
- [x] O `OPS-45` continua valendo: o CORS da API expõe o `X-Request-Id`.
- [x] `npm test`, `npm run lint` e `npm run format:check` passam.
- [x] Passos manuais feitos e registrados nos comentários: projeto criado no PostHog com "descartar IP do cliente" ligado e o GeoIP pausado (feito), e chave pública cadastrada na Vercel (feito).
- [x] Verificado no ar: o evento chega sem IP, o navegador não grava cookie nem localStorage do PostHog e o clique chega sem texto nem atributos. O clique num card e o erro forçado de API com o `request_id` foram conferidos só na máquina, porque a produção não tinha Projetos e forçar um 500 lá pediria derrubar o banco (ver comentários de 2026-12-08).
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`.

## Comments

**2026-12-08, limites grátis.** A página de preço do PostHog dá, por mês, 1.000.000 de eventos de analytics e 100.000 exceptions no plano grátis.

**2026-12-08, troca do módulo pelo plugin.** O `@posthog/nuxt` liga o PostHog mesmo sem chave, com erro no console, e instala um plugin de servidor no Nitro. Virou um plugin próprio com o `posthog-js` (`OPS-71`). No pacote principal, o `posthog-js` levava o JavaScript de 208 KB para 590 KB; carregado sob demanda, o principal fica em 209 KB e o PostHog vem num arquivo separado de 380 KB (`OPS-77`). Os surveys, que a configuração remota do PostHog baixava sem uso, ficaram desligados (`disable_surveys`).

**2026-12-08, verificação local.** API local no banco `projects_manual` e front com a chave do PostHog, no Chrome:
- Nada do PostHog gravado no navegador: o localStorage não tem chave `ph_*`, e cada visita aparece no PostHog com um id diferente (`persistence: 'memory'`).
- Pageview, Pageleave e o clique na estrela do card chegaram ao PostHog. O clique aparece como `<article> … <button></button>`, sem texto nem atributos: nem o nome do Projeto, nem o Cliente, nem o `aria-label`.
- Com o Postgres local parado, a listagem mostrou o aviso de sempre ("Não foi possível carregar os projetos."). O `$fetch` repetiu o GET, e o log da API mostra dois 500. No PostHog chegou uma única exception, com `request_id` igual ao da segunda tentativa no log da API, `status 500`, `method GET`, `path /projects` e o stack apontando para o store.
- O primeiro evento chegou com o IP e a cidade: o "Discard client IP data" ainda estava desligado no projeto do PostHog. Depois de ligado, o evento seguinte veio sem `$ip`. A cidade e o país (`$geoip_*`) continuam, porque o enriquecimento de GeoIP lê o IP antes do descarte, como a própria tela do PostHog avisa. Isso não identifica o visitante. Desligar a transformação de GeoIP tiraria também a cidade.

**2026-12-08, GeoIP pausado.** A transformação de GeoIP foi pausada no projeto do PostHog (Data pipeline → Transformations; pausada, não apagada). Um evento de teste mandado depois chegou só com `$process_person_profile` e o timestamp: sem `$ip` e sem `$geoip_*` (`OPS-72`).

**2026-12-08, verificado no ar.** Com a `NUXT_PUBLIC_POSTHOG_KEY` na Vercel, na URL de produção, no Chrome:
- O navegador baixa a configuração do PostHog e manda os eventos para `us.i.posthog.com` (200). O localStorage fica vazio, e duas cargas da página chegaram com ids diferentes (`persistence: 'memory'`).
- Pageview e Pageleave chegaram com o host `clicksign-project-manager-six.vercel.app`.
- O clique na lupa do cabeçalho chegou como `<header> … <button></button>`, sem texto e sem `aria-label`.
- O evento não traz `$ip` nem `$geoip_*`.
- A produção não tem Projetos, e não criei nenhum só para testar, então o clique num card ficou conferido apenas localmente. O erro forçado de API também: forçar um 500 em produção pediria derrubar o banco ou a API.
