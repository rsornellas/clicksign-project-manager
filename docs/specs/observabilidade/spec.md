# Observabilidade

Status: ready-for-agent
Base: `ARQUITETURA.md`, `docs/DECISOES.md` (`OPS-22`, `OPS-23`, `OPS-45`, `OPS-51`, `OPS-54`, `OPS-66` a `OPS-77`), ADR 0003

## Problem Statement

A API está no ar e o front também, mas ninguém fica sabendo quando algo quebra. Os logs em JSON com `X-Request-Id` existem, mas só servem depois que alguém já sabe que precisa olhar. O único alarme é o de custo, que vigia a conta e não a saúde da API.

Três cenários ficam invisíveis hoje:

- A API devolve 500 para o avaliador. O avaliador vê a tela de erro, fecha a aba, e eu não descubro.
- Ninguém usa o sistema por dois dias e, nesse meio-tempo, o banco cai ou a senha expira. O primeiro a descobrir é o próximo usuário.
- O JavaScript quebra no navegador do avaliador. O erro morre na aba dele, sem registro em lugar nenhum.

## Solution

Quatro peças, todas sem custo, que avisam por e-mail ou deixam registro:

- **Alarme de 500:** uma resposta 5xx da API em 5 minutos dispara um e-mail.
- **Vigia:** um Lambda pequeno, chamado a cada 30 minutos por um agendamento, chama o `/health`. Se a API não responder 200 depois de duas tentativas, um alarme dispara um e-mail. Ele pega a falha mesmo sem nenhum usuário.
- **Aviso por e-mail:** um tópico SNS manda os alarmes para o mesmo e-mail do alarme de custo.
- **PostHog no front:** captura os erros de JavaScript e as falhas de API, com o `X-Request-Id` anexado ao erro, e conta pageviews e cliques sem dado pessoal. O usuário não vê o id.

## User Stories

Alarmes da API
1. Como desenvolvedor, quero receber um e-mail quando a API devolver um 5xx, para saber do problema antes de alguém reclamar.
2. Como desenvolvedor, quero que um único 5xx em 5 minutos já dispare o alarme, porque, com o tráfego atual, cada 5xx é um avaliador vendo erro.
3. Como desenvolvedor, quero que o alarme fique em "ok" quando ninguém usa a API, para ele não ficar num estado indefinido a maior parte do tempo.
4. Como desenvolvedor, quero que um timeout ou uma queda do processo da API também conte como 5xx, para não depender só dos erros que a aplicação devolve.
5. Como desenvolvedor, quero receber outro e-mail quando o alarme voltar para "ok", para saber que o problema passou sem precisar abrir o console.

Vigia
6. Como desenvolvedor, quero que o `/health` seja chamado a cada 30 minutos mesmo sem usuários, para descobrir banco fora do ar, senha errada ou Lambda quebrado antes do próximo avaliador.
7. Como desenvolvedor, quero que o vigia tente duas vezes, com uns 5 segundos de intervalo, antes de dar erro, para um tropeço de rede ou o Neon acordando devagar não virar e-mail.
8. Como desenvolvedor, quero que uma resposta diferente de 200 ou uma resposta lenta demais conte como falha.
9. Como desenvolvedor, quero receber um e-mail quando o vigia falhar.
10. Como desenvolvedor, quero que uma falha do vigia não seja repetida pela AWS, para o mesmo problema não acordar o Neon três vezes nem contar três erros.
11. Como desenvolvedor, quero que o vigia deixe o Neon dormir entre uma checagem e outra, para não gastar a cota de horas do plano grátis.
12. Como desenvolvedor, quero que o vigia escreva no log o que encontrou (status, tentativa e duração), para entender um alarme sem adivinhar.

Aviso
13. Como desenvolvedor, quero que todos os alarmes cheguem no mesmo e-mail do alarme de custo, para ter um lugar só a olhar.
14. Como desenvolvedor, quero que a configuração do aviso fique no Terraform, para ela ser revisada num PR e recriada igual.

Reação
15. Como desenvolvedor, quero saber, ao receber um alarme, se houve deploy recente, para voltar o alias primeiro e investigar depois.
16. Como desenvolvedor, quero achar no CloudWatch, pelo horário do alarme, as linhas de log com `status >= 500` e o `request_id` de cada uma.

Erros do front
17. Como desenvolvedor, quero que um erro de JavaScript no navegador de qualquer visitante fique registrado no PostHog, com o stack.
18. Como desenvolvedor, quero que uma falha de API vista pelo front (5xx ou erro de rede) fique registrada no PostHog com o `X-Request-Id`, o status, o método e a rota, para ir do erro no front à história da request no CloudWatch.
19. Como desenvolvedor, quero que um 422 de validação ou um 404 esperado não seja registrado como erro, porque fazem parte do uso normal.
20. Como usuário, não quero ver código técnico nem id de request na tela quando algo falhar. As mensagens de erro continuam as de hoje.
21. Como desenvolvedor, quero que o front funcione igual sem a chave do PostHog (na minha máquina e nos testes), sem mandar nada para fora.

Uso e privacidade
22. Como desenvolvedor, quero contar pageviews e cliques, para entender como o sistema é usado.
23. Como visitante, não quero que o nome de um Projeto ou de um Cliente saia do navegador num evento de clique.
24. Como visitante, não quero que o meu IP seja guardado.
25. Como visitante, não quero cookie nem id gravado no meu navegador para me reconhecer na próxima visita.
26. Como visitante, não quero ter a minha tela gravada.

Avaliação
27. Como avaliador, quero ler no repositório quais alarmes existem, o que cada um vigia e por que o limite é aquele.
28. Como avaliador, quero ver no `docs/DECISOES.md` por que a ferramenta do front é o PostHog e não outra da lista da vaga.

## Implementation Decisions

O porquê de cada item está em `docs/DECISOES.md`, pelo id.

Alarme de 5xx (`OPS-66`)
- Alarme do CloudWatch na métrica de 5xx da Function URL da API, no alias `live`. Período de 5 minutos, soma maior ou igual a 1, uma avaliação. Dado faltando conta como "ok" (`notBreaching`).
- Avisa o tópico SNS ao entrar em ALARM e ao voltar para OK.
- Se a conferência na doc da AWS mostrar que a métrica da Function URL não conta o 5xx devolvido pela função, o sinal passa a ser um filtro de métrica no log da API (linhas com `status >= 500`), com o mesmo alarme por cima.

Vigia (`OPS-67`, `OPS-68`)
- Um binário Go novo, no mesmo módulo da API, com uma função de checagem que recebe a URL e devolve erro quando a API não está saudável. A porta de entrada do Lambda só lê a configuração e chama essa função.
- A checagem faz até duas tentativas, com uns 5 segundos de intervalo. Cada tentativa tem um tempo-limite próprio, menor que o tempo-limite do Lambda. Sucesso é um 200 do `/health`; qualquer outro status, erro de rede ou tempo-limite é falha.
- O vigia roda com o runtime nativo do Lambda para Go (`aws-lambda-go`), sem o Web Adapter, porque é chamado por agendamento e não por HTTP.
- Infra no Terraform: a função (zip, `provided.al2023`, arm64), uma role só com permissão de log, um grupo de logs com retenção de 14 dias, um agendamento do EventBridge Scheduler a cada 30 minutos e a role que deixa o Scheduler chamar a função.
- A URL do `/health` chega ao vigia por variável de ambiente, posta pelo Terraform a partir da Function URL. Não é segredo.
- Retentativa zerada no Scheduler e na chamada assíncrona do Lambda. O vigia já tenta duas vezes.
- Alarme do CloudWatch na métrica `Errors` do vigia: período de 5 minutos, soma maior ou igual a 1, dado faltando como "ok", avisando o tópico SNS.
- O pipeline de deploy compila e publica o código do vigia, como faz com a API. O Terraform ignora o código, como na API (`OPS-36`).

Aviso (`OPS-69`)
- Um tópico SNS com assinatura de e-mail para a variável `alert_email`, que já existe para o alarme de custo. A assinatura é confirmada uma vez, à mão, pelo link do primeiro e-mail.

Reação (`OPS-70`)
- Uma seção curta no `README.md`: o que fazer ao receber cada alarme. Houve deploy recente: voltar o alias e investigar depois. Não houve: olhar o log do minuto do alarme (consulta pronta do Logs Insights por `status >= 500`) e as dependências (Neon, S3).

PostHog no front (`OPS-71`, `OPS-72`, `OPS-73`)
- O `posthog-js` num plugin próprio do front, região dos EUA, carregado sob demanda (`OPS-71`, `OPS-77`). A chave do projeto entra pela configuração pública do Nuxt, por variável de ambiente da Vercel. Sem chave, o PostHog não liga.
- Ligado: captura automática de exceptions, pageview e autocapture de cliques.
- Desligado: Session Replay.
- Privacidade: `persistence: 'memory'` (nada gravado no navegador), texto e atributos dos elementos mascarados no autocapture e "descartar IP do cliente" ligado nas configurações do projeto no PostHog. Essa última fica no painel do PostHog, não no código, e vira passo manual documentado.
- Falhas de API: o `$fetch` único do store de Projetos captura no PostHog toda resposta 5xx e todo erro de rede, com as propriedades `request_id` (do cabeçalho `X-Request-Id`), `status`, `method` e `path`. Sem corpo de request nem de resposta. Os 4xx não são capturados.
- O CORS da API continua expondo o `X-Request-Id`, agora para o front anexar o id ao erro mandado ao PostHog (`OPS-45`).
- Source maps sobem para o PostHog no build da Vercel (`OPS-76`), com uma chave pessoal de escopo `error_tracking:write` guardada como segredo da Vercel.

## Testing Decisions

- Um bom teste olha só o comportamento externo: o que o vigia devolve para uma resposta HTTP, e o que o front manda para o PostHog quando a API falha. Ele não conhece as structs internas nem como o store monta o `$fetch`.
- **Vigia: uma costura nova, a função de checagem.** Os testes sobem um servidor com `httptest` e cobrem: 200 dá ok; 503 e depois 200 dá ok, com duas chamadas; 503 duas vezes dá erro; uma resposta mais lenta que o tempo-limite da tentativa dá erro. O intervalo entre tentativas é configurável para o teste não esperar 5 segundos. Base: os testes HTTP de `api/internal/server` e `api/internal/health`.
- **Front: a costura que já existe**, o app montado pela rota com o store real e a API falsa. O PostHog entra como dublê, e o teste confere o que foi capturado. A API falsa passa a mandar o `X-Request-Id`. Casos: um 500 numa action é capturado com o `request_id` daquela resposta, o status, o método e a rota; um 422 não é capturado; um erro de rede é capturado sem `request_id`; a mensagem na tela continua a de hoje. Base: `app.nuxt.test.ts` e os helpers de `web/test/`.
- **Infra: sem teste automático.** O PR roda `terraform validate` e `plan`. Depois do deploy:
  - `aws cloudwatch set-alarm-state` força cada alarme para ALARM, e o e-mail precisa chegar;
  - o vigia é chamado à mão com uma URL quebrada e o alarme dele precisa disparar;
  - uma chamada normal do vigia aparece no log com status 200.
- **Privacidade: verificação manual** no painel do PostHog. Um clique num card aparece sem o nome do Projeto, o evento chega sem IP e o navegador não grava cookie nem localStorage do PostHog. Os prints vão na Evidence do PR.

## Out of Scope

- Métricas de negócio, painéis e traces distribuídos (`OPS-22`). O Grafana e o tracing pelo PostHog ou pelo Sentry ficam como evolução.
- Alarme por taxa de erro ou por SLO com orçamento de erro. Isso faz sentido com tráfego alto, não com o de hoje (`OPS-66`).
- Alarme de latência.
- Checagem de fora da AWS ou de outras regiões. O vigia chama de `us-east-1`.
- Banner de consentimento de cookies. O PostHog fica sem persistência no navegador e sem dado pessoal.
- Session Replay.
- Capturar no PostHog a falha do upload da Capa direto para o S3.
- Aviso por Slack, SMS ou plantão. O aviso é só por e-mail.
- Alarme para o caso em que o próprio vigia deixa de rodar (Scheduler quebrado). Fica como risco (`OPS-75`).

## Further Notes

- Conferir na doc antes de implementar:
  - se a métrica de 5xx da Function URL conta o 5xx devolvido pela função (decide entre a métrica e o filtro de log em `OPS-66`);
  - os limites grátis do EventBridge Scheduler, do CloudWatch (alarmes), do SNS (e-mails) e do PostHog (exceptions e eventos);
  - a cota de horas grátis do Neon, para confirmar que o vigia a cada 30 minutos cabe nela.
- Ordem recomendada dos tickets: tópico SNS e alarme de 5xx primeiro, porque são só Terraform; depois o vigia; por último o PostHog.
- Se o prazo apertar, sai primeiro: o upload de source maps (os stacks ficam minificados) e a seção de reação no `README.md` (fica só no `DECISOES.md`).
- Duas dependências novas, aprovadas: `posthog-js` no front (no lugar do `@posthog/nuxt`, `OPS-71`) e `aws-lambda-go` no vigia.
- Passos manuais, para a Evidence: confirmar a assinatura do SNS, criar o projeto no PostHog com o IP descartado e cadastrar a chave pública e a chave de source maps na Vercel.
