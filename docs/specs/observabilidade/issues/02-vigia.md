# 02: Vigia

**What to build:** a cada 30 minutos, mesmo sem nenhum usuário, um vigia chama o `/health` da API. Se a API não responder 200 depois de duas tentativas, chega um e-mail. A AWS não repete a chamada que falhou, e o Neon dorme entre uma checagem e outra.

**Blocked by:** 01.

**Status:** ready-for-agent

- [x] Conferidos os limites grátis do EventBridge Scheduler e a cota de horas do Neon com o vigia a cada 30 minutos. O resultado fica nos comentários deste ticket.
- [x] Uma função de checagem em Go, no mesmo módulo da API, recebe a URL e devolve erro quando a API não está saudável. Os testes com `httptest` cobrem: 200 dá ok; 503 e depois 200 dá ok, com duas chamadas; 503 duas vezes dá erro; uma resposta mais lenta que o tempo-limite da tentativa dá erro (`OPS-67`).
- [x] O intervalo entre as tentativas (uns 5 segundos no ar) e o tempo-limite de cada tentativa são configuráveis, para o teste não esperar. O tempo-limite da tentativa é menor que o do Lambda.
- [x] O vigia escreve no log, em JSON, o status, a tentativa e a duração de cada chamada.
- [x] A porta de entrada do vigia usa o `aws-lambda-go`, sem o Web Adapter, e só lê a configuração e chama a função de checagem.
- [x] Terraform cria a função do vigia (zip, `provided.al2023`, arm64), uma role só com permissão de log, um grupo de logs com retenção de 14 dias e a URL do `/health` como variável de ambiente, a partir da Function URL. O Terraform ignora o código do vigia (`OPS-36`).
- [x] Terraform cria o agendamento do EventBridge Scheduler a cada 30 minutos e a role que deixa o Scheduler chamar o vigia. A retentativa fica zerada no Scheduler e na chamada assíncrona do Lambda (`OPS-68`).
- [x] Terraform cria o alarme no `Errors` do vigia: período de 5 minutos, soma maior ou igual a 1 e dado faltando como "ok", avisando o tópico SNS do ticket 01.
- [x] O pipeline de deploy compila e publica o código do vigia.
- [x] Seção no `README.md`: o que fazer ao receber cada alarme. Com deploy recente, voltar o alias primeiro. Sem deploy recente, consulta pronta do Logs Insights por `status >= 500` e checagem do Neon e do S3 (`OPS-70`).
- [x] `go test ./...`, `go vet ./...`, `gofmt -l .`, `terraform validate` e o `plan` do PR passam.
- [x] Verificado no ar: o log do vigia mostra uma chamada agendada com status 200, e uma chamada à mão com URL quebrada fez o alarme disparar e o e-mail chegar. O resultado fica nos comentários.
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`.

## Comments

**2026-12-08, limites grátis.** O EventBridge Scheduler dá 14 milhões de chamadas grátis por mês ("You can make 14,000,000 invocations per month for free"); o vigia usa cerca de 1.440. O Neon grátis dá 100 CU-horas por projeto por mês e dorme depois de 5 minutos parado, sem como desligar. Cada checagem acorda o banco por uns 5 minutos: 48 por dia dão cerca de 4 horas acordado por dia, ou 120 horas por mês. No menor tamanho (0,25 CU), isso são 30 CU-horas, 30% da cota, antes do uso real. A página não diz qual é o tamanho mínimo no plano grátis, então a conta supõe 0,25 CU.

**2026-12-08, tempo-limite.** Cada tentativa tem 4 segundos, com 5 segundos de espera entre as duas: no pior caso, 13 segundos. O Lambda do vigia tem 20.

**2026-12-08, PR.** Os checks do PR #39 passaram: `api` (gofmt, vet e `go test`) e `plan` (Terraform). O `terraform validate` e o `fmt -check`, que não rodam no CI, passaram localmente.

**2026-12-08, verificado no ar.**
- O deploy criou os recursos do vigia e publicou o código. Uma chamada à mão (`aws lambda invoke`) logou `attempt 1`, `status 200`, 2.183 ms.
- O agendamento está `ENABLED` em `rate(30 minutes)`, com retentativa 0 no Scheduler e `MaximumRetryAttempts 0` na chamada assíncrona do Lambda (`OPS-68`).
- A chamada agendada das 01:37:39 UTC logou `attempt 1`, `status 200`, 2.245 ms.
- O teste com URL quebrada não foi preciso: ao ser criado, o Scheduler chamou o vigia na hora, ainda com o código provisório do Terraform (`exit 1`). O `Errors` subiu, o alarme foi para ALARM e o e-mail chegou às 01:08 UTC; depois do deploy veio o OK. Foi uma falha de verdade passando pelo caminho inteiro: vigia, `Errors`, alarme, SNS e e-mail. O efeito colateral, um e-mail falso na primeira criação, ficou como risco (`OPS-78`).
