# 0001 — Nuxt 4 (SPA) no front e Rails 8 API (sem Go) no back

- **Status:** substituída pela [0002](./0002-backend-go.md) na parte de backend
- **Data:** 2026-12-04

## Contexto

A vaga cita "Vue.js e/ou Nuxt.js" no frontend e "Ruby on Rails e/ou Golang" no backend. O teste é um CRUD de projetos consumindo uma API: não há requisito de SEO nem de renderização no servidor. As duas stacks de backend citadas resolvem o CRUD. O que pesa na escolha é quantas decisões de estrutura ficam por conta do projeto num prazo curto.

## Decisão

- **Frontend:** Nuxt 4 com `ssr: false` (SPA), gerado estático com `nuxt generate`, + Pinia + TypeScript.
- **Backend:** Rails 8 em modo API, com PostgreSQL, Active Storage (S3), Jbuilder e RSpec.

## Alternativas consideradas

- **Vue puro (Vite + Router):** deixa imports e rotas explícitos. Foi preterido porque o Nuxt cobre as duas tecnologias citadas na vaga e, como o Rails, reduz por convenção as decisões de estrutura.
- **Nuxt com SSR:** não há requisito de SEO. O SSR traria complexidade (código que roda no servidor e no cliente) sem benefício, e exigiria um servidor Node no deploy.
- **Go:** é opinativo na linguagem, mas não na arquitetura. Roteador, ORM, validação, migrations, upload e estrutura de pacotes ficariam todos a cargo do projeto, e num prazo curto isso aumenta o número de decisões próprias para tomar e defender. O Rails entrega essas peças por convenção, com menos código próprio para manter e defender.

## Consequências

- Menos código escrito à mão no backend; o comportamento vem das convenções do Rails.
- Vue puro, SSR e Go ficam registrados como alternativas conscientes, não como desconhecimento.
- O front usa as convenções do Nuxt (rotas por arquivo, auto-import, `useFetch`), e o build estático permite hospedar o front em qualquer CDN.
