# 0003 — API no AWS Lambda, infra com Terraform

- **Status:** aceita
- **Data:** 2026-12-06
- **Relacionada:** [0002](./0002-backend-go.md), que cita o Render nas consequências. O plano era o Render, mas a API sobe no Lambda.

## Contexto

A URL do projeto precisa funcionar por semanas, porque o acesso pode acontecer a qualquer momento, e a primeira impressão conta.

Comparei Render, Railway, Fly.io, Cloud Run e Lambda. No plano grátis do Render, a API dorme depois de 15 minutos e leva cerca de 1 minuto para acordar, e o Postgres expira em 30 dias. O pre-deploy, que serviria para as migrations, é só nos planos pagos.

## Decisão

- A API roda no AWS Lambda. O mesmo servidor `net/http` roda atrás do Lambda Web Adapter, então handler, service e store não mudam.
- O banco é Postgres no Neon, com pooler.
- As Capas sobem por URL pré-assinada direto para o S3.
- A infraestrutura (função, URL pública, bucket, permissões) é descrita em código com Terraform e versionada no repositório.
- O deploy é um pipeline no GitHub Actions: testes, depois migrations, depois a publicação de uma versão nova do Lambda e a troca do alias `live`. O Terraform cuida da infra e não do deploy do código.

## Consequências

- Um binário Go acorda rápido no Lambda, e o uso cabe no plano sempre grátis.
- O Lambda acessa o S3 com uma role do IAM, sem chave de acesso guardada em lugar nenhum.
- O limite de 6 MB por request, que o base64 reduz para uns 4,5 MB, inviabilizou o upload da Capa pela API. Ele virou URL pré-assinada, e a ordem dos passos, a conferência do tipo e a limpeza de órfãs precisam ser redesenhadas.
- O Lambda pode abrir muitas cópias ao mesmo tempo. Por isso o pooler do Neon e no máximo 2 conexões por cópia.
- Terraform em vez de SAM: é o padrão de mercado para infra em código. Além disso, o `plan` compara a planta com a AWS de verdade e mostra o que foi mudado na mão, coisa que o SAM (CloudFormation) não faz num deploy normal. O custo é guardar o estado do Terraform num lugar compartilhado, com trava.
- Conta AWS nova entra num plano grátis de até 6 meses. Dá para o período de avaliação, mas é um prazo a acompanhar.
