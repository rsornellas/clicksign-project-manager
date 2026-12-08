# Operação

Infra, deploy e o que fazer quando um alarme chega.

## Infra e deploy

A infra da AWS fica em `infra/`, em Terraform, na região `us-east-1`. O estado mora num bucket S3 criado por uma planta separada, `infra/bootstrap/`, que roda uma vez só.

Do zero, com uma conta AWS logada na CLI:

```bash
terraform -chdir=infra/bootstrap init && terraform -chdir=infra/bootstrap apply
TF_VAR_alert_email=<e-mail> terraform -chdir=infra init
TF_VAR_alert_email=<e-mail> terraform -chdir=infra apply
```

O primeiro `apply` da planta principal precisa ser local, porque é ele que cria o OIDC do GitHub. Depois, o GitHub precisa de:

- secrets `DATABASE_URL` (pooler do Neon), `DATABASE_URL_UNPOOLED` (conexão direta, para migrations) e `ALERT_EMAIL`;
- variables `AWS_ROLE_READ_ARN` e `AWS_ROLE_WRITE_ARN` (saídas do `apply`) e `FRONT_URL` (o domínio da Vercel, sem barra no fim).

Na Vercel, o front precisa de `NUXT_PUBLIC_API_URL` com o endereço do Lambda, do tipo Config: a URL da API não é segredo, o navegador chama ela direto (`OPS-21`).

A partir daí, tudo passa pelo GitHub Actions, que entra na AWS por OIDC, sem chave guardada:

- PR que mexe em `infra/`: o workflow [`infra`](../.github/workflows/infra.yml) roda `fmt`, `validate` e `plan` com a role de leitura.
- Push na `main` que mexe em `api/` ou `infra/`: o workflow [`deploy`](../.github/workflows/deploy.yml) roda os testes, o `terraform apply`, as migrations, publica uma versão nova do Lambda, vira o alias `live` e chama o `/health`. Se o `/health` falhar, o alias volta para a versão anterior. Também roda pelo botão Run workflow, só na `main` (`OPS-57`).

Para trocar a senha do banco: troque no Neon, atualize o secret `DATABASE_URL` (e o `DATABASE_URL_UNPOOLED`) e rode o deploy na mão: Actions > deploy > Run workflow na `main`, ou `gh workflow run deploy.yml --ref main`. Vale o mesmo para qualquer secret ou variável do GitHub.

## Alarmes

Os alarmes chegam por e-mail no `ALERT_EMAIL`, por um tópico SNS. No primeiro `apply`, a AWS manda um e-mail de confirmação da assinatura, que precisa ser aceito uma vez.

| Alarme | Dispara quando |
|---|---|
| `project-manager-api-5xx` | A API devolveu um 5xx em 5 minutos (`OPS-66`). |
| `project-manager-api-probe-errors` | O vigia, que chama o `/health` a cada 30 minutos, não recebeu 200 em duas tentativas (`OPS-67`). |

Na primeira criação do vigia, o Scheduler o chama na hora, ainda com o código provisório, e chega um ALARM falso seguido do OK (`OPS-78`).

Ao receber um (`OPS-70`):

1. Houve deploy pouco antes? Volte o alias primeiro e investigue depois:
   ```bash
   aws lambda update-alias --function-name project-manager-api --name live --function-version <versão anterior>
   ```
   A versão anterior aparece no log do job de deploy ("alias estava na N") ou em `aws lambda list-versions-by-function --function-name project-manager-api`.
2. Sem deploy recente, o rollback não ajuda: a causa está fora do código. Procure os erros no CloudWatch Logs Insights, no grupo `/aws/lambda/project-manager-api`, pelo horário do alarme:
   ```
   fields @timestamp, request_id, method, path, status, error
   | filter status >= 500 or level = "ERROR"
   | sort @timestamp desc
   ```
   O `request_id` leva a todas as linhas da mesma request. Para o vigia, o grupo é `/aws/lambda/project-manager-api-probe`, com o status e o erro de cada tentativa.
3. Confira o Neon (projeto fora do ar ou senha trocada) e o S3.
