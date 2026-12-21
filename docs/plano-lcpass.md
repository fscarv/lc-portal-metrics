# Plano — métricas do LC Pass no lc-portal-metrics

Layout aprovado: [demo-selecao-produtos.html](demo-selecao-produtos.html) (cartões de produto no topo,
o painel inteiro troca de produto, escolha salva no `localStorage` e no `#hash` do link).

## Pré-requisito no lcpass_api (outro repositório, produção)

Hoje o actuator de produção só expõe `health,info`. Sem `metrics` não há o que coletar.

- `application-prod.properties`: `management.endpoints.web.exposure.include=health,info,metrics`.
- Proteção do `/actuator/metrics` por chave no header `X-Actuator-Key` (ver Decisões).
- Segue o fluxo do `CLAUDE.md` do lcpass_api (planejamento → implementação → testes → revisão) e
  o deploy é do time; até lá a aba LC Pass mostra "Sem coletas ainda".

## Mudanças no lc-portal-metrics

### Configuração de produtos — `src/products.mjs` (novo)
Um registro por produto: `id`, `name`, `host`, `actuatorBaseUrl` (env com padrão) e os
`routeGroups`. Substitui `src/config.mjs` e `TRACKED_ROUTE_GROUPS` de `src/tracked-routes.mjs`
(que passa a receber os grupos do produto em vez de usar a constante global).

| Produto | `id` | Actuator padrão | Variável |
|---|---|---|---|
| LC Portal API | `portal` | `https://portal-api.lcsistemas.com.br/help/admin/actuator` | `ACTUATOR_BASE_URL` (mantida) |
| LC Pass | `lcpass` | `https://lcws-api.lcsistemas.com.br/actuator` | `LCPASS_ACTUATOR_BASE_URL` |

Rotas do LC Pass: **Autorização** — `/api/v1/autorizacao/lcerp`, `/api/v1/autorizacao/lcweb`;
**Saúde** — `/api/v1/status`, `/actuator/health`.

### Banco (Neon) — `db/schema.sql`
- `collection.product text NOT NULL DEFAULT 'portal'` + índice `(product, collected_at)`.
  As linhas existentes viram `portal` sem perder histórico.
- `status_count` e `route_status_count` não mudam (já ligadas à `collection`).
- Aplicar no Neon com `npm run db:create` (o script usa `IF NOT EXISTS`; o `ALTER TABLE` também).

### Coleta — `netlify/functions/collect-metrics.mjs`, `src/run-collection.mjs`
- Uma única função agendada (`*/5`) que coleta os produtos **em paralelo e de forma independente**
  (`Promise.allSettled`): falha no LC Pass não descarta a coleta do Portal.
- `runCollection` recebe o `product`; `getLatestCollection(product)` busca a última coleta **do
  mesmo produto** (senão o cálculo de restart/incremento misturaria as duas APIs).

### Resumo — `metrics-summary.mjs`, `summary-handler.mjs`, `summary-builder.mjs`, `metrics-repository.mjs`
- `GET /api/summary?product=portal|lcpass&period=...` (padrão `portal`, compatível com hoje);
  `product` inválido → 400.
- Todas as consultas filtram `collection.product`; CPU/memória lidos do actuator do produto.
- Novo `GET /api/products`: lista de produtos com acessos e erros das últimas 24h, para os cartões
  do topo (uma chamada só, em vez de um `/api/summary` por produto).

### Página — `public/`
- `index.html`: barra de produtos (`role="tablist"`) acima do cabeçalho, como na demo.
- `app.js`: estado `product` (hash → `localStorage` → `portal`), repassado ao `/api/summary`;
  título da página por produto; atualização automática recarrega cartões e painel.
- `render.js`: `renderProductTabs`. `styles.css`: estilos `.product-bar`/`.product-tab` da demo.

### Testes (`node --test`, PGlite)
Atualizar `run-collection`, `metrics-repository`, `summary-builder`, `metrics-summary`,
`tracked-routes`; novos casos: coletas de produtos diferentes não se misturam, falha em um produto
não derruba o outro, `product` inválido → 400, `/api/products`.

### Dev local
`scripts/preview-server.mjs` e `collect-dry-run.mjs` aceitam o produto (`--product lcpass`);
README atualizado (variável nova, produtos, limitações).

## Limitações a registrar no README
- `/api/v1/autorizacao/lcerp` **sempre responde HTTP 200** (o resultado vem no `codigo`, por
  contrato com os PDVs). O painel mostra volume de chamadas, mas não registros recusados.
- Coleta dobra as chamadas agendadas na Netlify — acompanhar os créditos do plano grátis.

## Decisões (18/12/2026)
1. `/actuator/metrics` do LC Pass **protegido por chave**: header `X-Actuator-Key`, validado no
   lcpass_api (`/actuator/health` continua aberto). Na Netlify, variável `LCPASS_ACTUATOR_KEY`;
   o `actuator-client` passa a aceitar headers por produto. A chave nunca é versionada.
2. `ALTER TABLE collection` no Neon de produção **autorizado** — aplicar quando os testes passarem.
