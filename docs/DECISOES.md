# Decisões técnicas

Registro das decisões tomadas durante o desenvolvimento, com o motivo e as alternativas consideradas. Decisões maiores e difíceis de reverter têm ADR própria em [`docs/adr/`](./adr/).

## Stack

### Frontend: Nuxt 4 em modo SPA (`ssr: false`)
- **Por quê:** a vaga cita "Vue.js e/ou Nuxt.js", e o Nuxt cobre os dois, porque é Vue com convenções. Rotas por arquivo, auto-import e `useFetch` reduzem as decisões de estrutura, a mesma lógica que levou ao Rails no backend.
- **Por que sem SSR:** é um CRUD sem requisito de SEO. O SSR traria código rodando no servidor e no cliente sem benefício. Com `ssr: false`, o `nuxt generate` gera um site estático, hospedado em CDN.
- **Alternativas:** Vue puro com Vite + Router (mais explícito, mas sem as convenções) e Nuxt com SSR.
- ADR: [0001](./adr/0001-stack.md)

### Backend: Rails 8 em modo API
- **Por quê:** convenção sobre configuração. Validações, migrations, upload (Active Storage) e testes vêm prontos, com menos código próprio para manter e defender. O autor já teve contato com Ruby.
- **Alternativa: Go.** Go é opinativo na linguagem, mas não na arquitetura: roteador, ORM, validação, migrations e estrutura ficariam todos a cargo do autor, e sem experiência isso aumenta o risco de código não idiomático.
- ADR: [0001](./adr/0001-stack.md)

### Estado do front: Pinia
- Padrão oficial do ecossistema Vue, com suporte no devtools. Uma store `projects` concentra a lista, os filtros, a ordenação e a busca.

### Estilo: Tailwind CSS v4
- **Por quê:** os tokens do Figma (cores, fontes) ficam centralizados no bloco `@theme` do CSS e viram classes utilitárias. O desenvolvimento é rápido, e a ferramenta é muito usada no mercado.
- **Como:** pelo plugin oficial `@tailwindcss/vite`, porque o módulo `@nuxtjs/tailwindcss` foi feito para o v3.
- **Alternativa:** CSS escrito à mão com `<style scoped>` e variáveis CSS, que evidenciaria mais o CSS3, mas é mais lento.

### Design tokens do Figma
- Todos os tokens ficam no bloco `@theme` de `app/assets/css/main.css`, como fonte única de verdade. Cada token vira uma classe: `bg-primary`, `text-title`, `rounded-pill`, `shadow-default` etc.
- **Tipografia como token composto:** cada `--text-*` define tamanho, line-height e peso juntos. Uma classe (`text-card-title`) aplica o estilo inteiro do Figma.
- **Gradientes** ficam em `:root` (`--gradient-primary`, `--gradient-accent`), porque não são um namespace de tema no Tailwind v4. Uso: `bg-(image:--gradient-primary)`.
- **Onde cada cor é usada:**

| Token | Uso |
|---|---|
| `primary` | botões, links, labels, bordas de foco |
| `primary-disabled` | botão "Salvar projeto" desabilitado |
| `title` | títulos de página e nome do projeto no card |
| `ink` | fundo da topbar, texto escuro (select, busca) |
| `ink-alt` | label "Apenas Favoritos" |
| `muted` | textos secundários, ícones, borda de input e select |
| `placeholder` | placeholder da busca, divisor |
| `border` | borda do card |
| `divider` | linha dentro do card |
| `background` | fundo das páginas |
| `accent` | estrela favorita, toggle ligado, destaque da busca |
| `toggle-off` | toggle desligado |
| `danger` / `danger-strong` | borda, texto e mensagem de erro / label em erro |
| `overlay` | fundo do modal |

### Fontes: `@nuxt/fonts` em self-host
- Encode Sans Semi Expanded é o texto geral. Encode Sans Expanded aparece só no logo "Gerenciador de Projetos".
- O módulo baixa as fontes do Google Fonts no build e as serve do próprio app. O navegador do usuário não faz chamada ao Google, o que é melhor para privacidade (LGPD) e performance. O módulo também gera fallbacks com métricas ajustadas, que reduzem o salto de layout enquanto a fonte carrega.
- As famílias e os pesos são declarados explicitamente no `nuxt.config.ts`, porque a detecção automática do módulo pode não enxergar fontes definidas só dentro do `@theme`.

### Código sem comentários
- O código não tem comentários nem TODOs. Contexto e justificativas ficam neste documento e nas ADRs.

### Validação no front: Zod
- **Por quê:** um único schema define as regras e gera o tipo TypeScript (`z.infer`), sem duplicar tipos e validações. `z.flattenError` devolve os erros por campo, prontos para o formulário.
- **Observação:** a validação definitiva é a da API (422). A do front serve para dar feedback imediato ao usuário.

### Gerenciador de pacotes: npm
- Já vem com o Node e não exige nada de quem for avaliar. O pnpm seria mais rápido, mas não traz ganho relevante num único pacote JS.

## API e domínio

- **Busca, filtro e ordenação no backend:** `GET /projects?q=&favorite=&sort=`. Escala melhor e mantém o front simples.
- **Busca:** só no nome do Projeto, sem diferenciar maiúsculas e minúsculas, disparada a partir de 3 caracteres.
- **Ordenações:**
  - **Alfabética** (padrão).
  - **Iniciados mais recentemente:** data de início decrescente. Projetos com início no futuro aparecem no topo (leitura literal do requisito).
  - **Próximos da finalização:** data final crescente, considerando o que vence mais cedo a partir de hoje. Projetos já encerrados vão para o fim.
- **Total no título:** total de Projetos cadastrados. Não muda com filtro nem busca ("total de projetos cadastrados" no enunciado).
- **Validações:** nome obrigatório, datas obrigatórias, data final ≥ data de início. Ficam no model, com resposta 422 e os erros em JSON.
- **Favoritar:** campo `favorite` atualizado pelo `PATCH /projects/:id`, sem rota dedicada. É mais RESTful e tem um endpoint a menos.
- **Remoção:** exclusão definitiva (hard delete), protegida pelo modal de confirmação.
- **Paginação:** não implementada, porque o enunciado não pede. Fica como melhoria futura.
- **JSON da API:** Jbuilder, que é o padrão do Rails e separa o formato da resposta do controller.
- **CORS:** `rack-cors`, com a origem do front definida pela variável `FRONTEND_URL`.

## Capas (imagens)

- **Upload** de arquivo via Active Storage, guardado no **S3**.
- **Em desenvolvimento:** MinIO no docker-compose, que é compatível com S3. Ninguém precisa de credenciais da AWS para rodar localmente.
- **Capa opcional:** o card mostra um placeholder quando não há capa.
- **Bucket com leitura pública** só para as capas: mais simples que URLs assinadas, e capas não são dado sensível. URLs assinadas ficam como melhoria futura.

## Histórico de buscas (opcional do teste)

- As 5 últimas buscas ficam no `localStorage`, sem repetir termos e com a mais recente no topo. É preferência do usuário, não dado do domínio, então não passa pela API.

## Testes

- **API:** RSpec com `factory_bot` e `shoulda-matchers`. Model specs cobrem as validações; request specs cobrem cada endpoint, incluindo busca, filtro e as três ordenações.
- **Front:** Vitest para componentes e stores; Cypress para os fluxos de ponta a ponta.

## Infraestrutura e ambiente

- **Ruby via `mise`:** versão fixada no projeto. O Ruby do macOS (2.6) não serve para o Rails 8.
- **docker-compose:** só para Postgres e MinIO. Rails e Nuxt rodam direto na máquina, com reload rápido e debug simples.
- **Deploy:** API e Postgres no Render, front estático na Vercel, capas no AWS S3. No plano gratuito do Render, a API "dorme" e demora no primeiro acesso.
- **CI:** GitHub Actions rodando RSpec, Vitest e lint a cada push e PR.

## Git e versionamento

- **Monorepo:** um repositório com `web/` e `api/`.
- **Conventional Commits** com escopo, como `feat(web):`, `feat(api):`, `docs:`, `chore(infra):`.
- **Idioma:** código e commits em inglês; documentação em português.
- **Fluxo:** GitHub Flow. Uma branch por funcionalidade, PR para a `main` e merge com CI verde. A vaga cita Gitflow e PRs; o Gitflow completo (`develop`, `release/*`, `hotfix/*`) seria cerimônia demais para um teste, então ficou a parte essencial: branches e PRs revisáveis.
- **Merge commit, não squash:** preserva os commits pequenos e mostra o passo a passo.
- **Commits atômicos:** uma intenção por commit, sem misturar `web` e `api`.
- **Sem husky nem commitlint:** hooks atrapalham com dois projetos (Node e Ruby) no mesmo repo. O padrão é seguido na disciplina, e o CI cobre o lint.
- **Enunciado fora do repo:** o repositório é público, e o texto do teste é material da Clicksign.
