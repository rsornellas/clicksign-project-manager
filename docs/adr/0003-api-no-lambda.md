# 0003 — API no AWS Lambda, infra com SAM

- **Status:** aceita
- **Data:** 2026-12-06
- **Relacionada:** [0002](./0002-backend-go.md), que cita o Render nas consequências. O plano era o Render, mas a API sobe no Lambda.

## Contexto

A URL do projeto precisa funcionar por semanas, porque não sei quando vão abrir para testar, e a primeira impressão conta.

Comparei Render, Railway, Fly.io, Cloud Run e Lambda. No plano grátis do Render, a API dorme depois de 15 minutos e leva cerca de 1 minuto para acordar, e o Postgres expira em 30 dias. O pre-deploy, que serviria para as migrations, é só nos planos pagos.

## Decisão

- A API roda no AWS Lambda. O mesmo servidor `net/http` roda atrás do Lambda Web Adapter, então handler, service e store não mudam.
- O banco é Postgres no Neon, com pooler.
- As Capas sobem por URL pré-assinada direto para o S3.
- A infraestrutura (função, URL pública, bucket, permissões) é descrita em código com AWS SAM e versionada no repositório.
- O deploy é um pipeline no GitHub Actions: testes, depois migrations, depois o deploy do SAM.

## Consequências

- Um binário Go acorda rápido no Lambda, e o uso cabe no plano sempre grátis.
- O Lambda acessa o S3 com uma role do IAM, sem chave de acesso guardada em lugar nenhum.
- O limite de 6 MB por request, que o base64 reduz para uns 4,5 MB, inviabilizou o upload da Capa pela API. Ele virou URL pré-assinada, e a ordem dos passos, a conferência do tipo e a limpeza de órfãs precisam ser redesenhadas.
- O Lambda pode abrir muitas cópias ao mesmo tempo. Por isso o pooler do Neon e no máximo 2 conexões por cópia.
- Escolhi SAM em vez de Terraform: a infraestrutura é pequena e só na AWS, e o SAM não exige guardar um arquivo de estado. O Terraform é mais comum no mercado e funciona em várias nuvens. Se a infra crescer para fora da AWS, ele volta a ser opção.
- Conta AWS nova entra num plano grátis de até 6 meses. Dá para o período de avaliação, mas é um prazo a acompanhar.
