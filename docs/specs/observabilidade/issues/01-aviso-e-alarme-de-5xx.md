# 01: Aviso e alarme de 5xx

**What to build:** quando a API devolve um 5xx, chega um e-mail em até uns 5 minutos, e outro quando o alarme volta para "ok". Sem usuário usando a API, o alarme fica em "ok".

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Conferido na doc da AWS se a métrica de 5xx da Function URL conta o 5xx devolvido pela função. O resultado fica nos comentários deste ticket. Se não contar, o sinal é um filtro de métrica no log da API (`status >= 500`) (`OPS-66`).
- [ ] Conferidos os limites grátis do CloudWatch (alarmes) e do SNS (e-mails). O resultado fica nos comentários.
- [ ] Terraform cria um tópico SNS com assinatura de e-mail para o `alert_email` que já existe (`OPS-69`).
- [ ] Terraform cria o alarme de 5xx no alias `live`: período de 5 minutos, soma maior ou igual a 1, uma avaliação e dado faltando como "ok". Ele avisa o tópico ao entrar em ALARM e ao voltar para OK (`OPS-66`).
- [ ] `terraform fmt`, `validate` e o `plan` do PR passam.
- [ ] Verificado no ar: a assinatura do SNS foi confirmada pelo e-mail, e `aws cloudwatch set-alarm-state` levando o alarme para ALARM fez o e-mail chegar. O resultado fica nos comentários.
- [ ] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
