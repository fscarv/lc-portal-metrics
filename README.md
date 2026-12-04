# LC Portal Métricas

Dashboard de acessos e erros HTTP da API do LC Portal, montado a partir do actuator público
(`/help/admin/actuator/metrics/http.server.requests`). O actuator zera as contagens a cada restart da API,
então uma função agendada lê as métricas **a cada 5 minutos** e grava no **Neon (Postgres)** a diferença
em relação à leitura anterior.

```
actuator (produção) ──► collect-metrics (Netlify, */5 min) ──► Neon
                                                               │
página (public/) ◄── metrics-summary (/api/summary) ◄──────────┘
```

- `public/` — página em HTML/CSS/JS puro.
- `netlify/functions/collect-metrics.mjs` — coleta agendada.
- `netlify/functions/metrics-summary.mjs` — `GET /api/summary?period=today|24h|7d|30d`.
- `src/` — lógica (rotas acompanhadas, plano de coleta, incremento/restart, resumo, SQL).
- `db/schema.sql` — tabelas `collection`, `status_count`, `route_status_count`.

As rotas acompanhadas ficam em `src/tracked-routes.mjs`. Os erros (4xx/5xx) são medidos em **todas** as rotas.

## Rodar localmente

```bash
npm install
npm test                  # testes (usam PGlite, sem banco externo)
npm run collect:dry-run   # lê o actuator real e mostra o que seria gravado, sem banco
npm run preview           # página com dados de exemplo em http://localhost:8788
```

`PREVIEW_EMPTY=1 npm run preview` mostra a página como se o banco ainda não tivesse coletas.

## Deploy na Netlify

1. **Criar as tabelas no Neon** (uma vez):
   ```bash
   DATABASE_URL="postgres://...neon.tech/...?sslmode=require" npm run db:create
   ```
2. Na Netlify: **Add new site → Import an existing project →** este repositório.
   O `netlify.toml` já define a pasta publicada (`public`) e as funções.
3. Em **Site configuration → Environment variables**, criar:
   - `DATABASE_URL` — connection string do Neon (nunca versionar).
   - `ACTUATOR_BASE_URL` — opcional; padrão `https://portal-api.lcsistemas.com.br/help/admin/actuator`.
4. Fazer o deploy. Em **Logs → Functions → collect-metrics** deve aparecer `Coleta gravada` a cada 5 minutos.
   A primeira coleta só grava a linha de base (incrementos zerados); os números começam a subir na segunda.

## Limitações conhecidas

- Acessos entre a última coleta e um restart da API (até 5 min) não são contados.
- Se uma chamada ao actuator falhar, a coleta inteira é descartada; a próxima cobre o intervalo.
- O Micrometer só mede até `management.metrics.web.server.max-uri-tags` rotas distintas (padrão 100).
  A branch `chore/actuator-max-uri-tags` do LC_PORTAL_API sobe para 750; até o deploy dela,
  `desktop-login-log` e as rotas de 2ª via aparecem zeradas.
- Plano grátis da Netlify: 300 créditos/mês; a coleta usa uma fração disso, mas acompanhe o consumo.
  Sem senha na página: ela é tão pública quanto o actuator.
