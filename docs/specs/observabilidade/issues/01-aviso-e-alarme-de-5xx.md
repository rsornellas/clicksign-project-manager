# 01: Aviso e alarme de 5xx

**What to build:** quando a API devolve um 5xx, chega um e-mail em até uns 5 minutos, e outro quando o alarme volta para "ok". Sem usuário usando a API, o alarme fica em "ok".

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [x] Conferido na doc da AWS se a métrica de 5xx da Function URL conta o 5xx devolvido pela função. O resultado fica nos comentários deste ticket. Se não contar, o sinal é um filtro de métrica no log da API (`status >= 500`) (`OPS-66`).
- [x] Conferidos os limites grátis do CloudWatch (alarmes) e do SNS (e-mails). O resultado fica nos comentários.
- [x] Terraform cria um tópico SNS com assinatura de e-mail para o `alert_email` que já existe (`OPS-69`).
- [x] Terraform cria o alarme de 5xx no alias `live`: período de 5 minutos, soma maior ou igual a 1, uma avaliação e dado faltando como "ok". Ele avisa o tópico ao entrar em ALARM e ao voltar para OK (`OPS-66`).
- [x] `terraform fmt`, `validate` e o `plan` do PR passam.
- [x] Verificado no ar: a assinatura do SNS foi confirmada pelo e-mail, e `aws cloudwatch set-alarm-state` levando o alarme para ALARM fez o e-mail chegar. O resultado fica nos comentários.
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`.

## Comments

**2026-12-08, conferência da métrica.** A doc da AWS define o `Url5xxCount` como "the number of requests that returned a 5XX HTTP status code", com função que falha e timeout como exemplos, mas não diz se entra o 5xx devolvido pela própria função. Conferi pelo 4xx, que segue a mesma regra: três `GET` numa rota inexistente, no ar, responderam 404 às 00:35 UTC, e o `Url4xxCount` do mesmo período mostrou soma 3, com as dimensões `FunctionName=project-manager-api` e `Resource=project-manager-api:live`. A métrica conta o status que a função devolve, então o alarme fica na `Url5xxCount`, com essas duas dimensões, e o filtro de log não é necessário.

**2026-12-08, limites grátis.** A página de preço do CloudWatch dá 10 métricas de alarme de resolução padrão por mês no plano grátis, e o exemplo dela cobra US$ 0,10 por métrica de alarme por mês além disso. Com o alarme de 5xx e o do vigia, ficam 2 de 10. A página de preço do SNS não mostra, no texto, a cota de e-mails. O valor conhecido é de 1.000 e-mails grátis por mês, mas fica sem confirmação. Um alarme dispara duas mensagens por incidente (ALARM e OK), muito abaixo disso.

**2026-12-08, verificação no ar.** O deploy do merge do #38 (run `47957722312`) aplicou o `plan` do PR: "3 added, 0 changed, 0 destroyed" (tópico, assinatura e alarme). A assinatura de e-mail foi confirmada pelo link do primeiro e-mail. Depois, `aws cloudwatch set-alarm-state` levou o alarme para ALARM às 00:59:31 UTC e de volta para OK às 00:59:52 UTC. O histórico do alarme registra o SNS chamado com sucesso nas duas vezes, e os dois e-mails chegaram: "ALARM" (OK -> ALARM) e "OK" (ALARM -> OK), com a descrição e o motivo do teste.

Às 00:54:57 UTC, logo depois de criado, o alarme saiu de "sem dado" para OK e também chamou o `ok_actions`. Como a assinatura ainda não estava confirmada, nenhum e-mail saiu. Todo alarme novo faz isso ao nascer, e com a assinatura confirmada isso vira um e-mail "OK" inofensivo.
