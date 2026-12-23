# LC Portal Métricas

Dashboard de acessos e erros HTTP das APIs da LC Sistemas, montado a partir do actuator de cada uma
(`.../metrics/http.server.requests`). O actuator zera as contagens a cada restart da API,
então uma função agendada lê as métricas **a cada 15 minutos** e grava no **Supabase (Postgres)** a diferença
em relação à leitura anterior. Cada produto é coletado de forma independente.

| Produto | `id` | Actuator | Autenticação |
|---|---|---|---|
| LC Portal API | `portal` | `https://portal-api.lcsistemas.com.br/help/admin/actuator` | aberto |
| LC Pass | `lcpass` | `https://lcws-api.lcsistemas.com.br/actuator` | header `X-Actuator-Key` |

A página mostra os produtos em cartões no topo; o escolhido fica no link (`#lcpass`) e no navegador.

```
actuator (produção) ──► collect-metrics (Netlify, */15 min) ──► Supabase
                                                                │
página (public/) ◄── metrics-summary (/api/summary) ◄───────────┘
```

- `public/` — página em HTML/CSS/JS puro.
- `netlify/functions/collect-metrics.mjs` — coleta agendada.
- `netlify/functions/metrics-summary.mjs` — `GET /api/summary?product=portal|lcpass&period=today|24h|7d|30d`
  (sem `product`, responde o Portal).
- `netlify/functions/metrics-products.mjs` — `GET /api/products`: produtos com acessos e erros das últimas 24h.
- `src/` — lógica (produtos, plano de coleta, incremento/restart, resumo, SQL).
- `db/schema.sql` — tabelas `collection` (com a coluna `product`), `status_count`, `route_status_count`.

Os produtos e suas rotas acompanhadas ficam em `src/products.mjs`. Os erros (4xx/5xx) são medidos em
**todas** as rotas. Produto novo = mais uma entrada ali (e, se o actuator exigir chave, a variável dela).

## Rodar localmente

```bash
npm install
npm test                  # testes (usam PGlite, sem banco externo)
npm run collect:dry-run   # lê o actuator real e mostra o que seria gravado, sem banco
npm run collect:dry-run -- --product lcpass   # idem para o LC Pass (precisa de LCPASS_ACTUATOR_KEY)
npm run preview           # página com dados de exemplo em http://localhost:8788
```

`PREVIEW_EMPTY=1 npm run preview` mostra a página como se o banco ainda não tivesse coletas.

## Deploy na Netlify

1. **Criar as tabelas no Supabase** (uma vez). Em **Connect**, copiar a string **Transaction pooler**
   (porta 6543): a conexão direta (`db.<ref>.supabase.co`) só atende em IPv6. Caracteres especiais da
   senha precisam estar codificados na URL (`@` vira `%40`). Em **Database → Settings → SSL**, baixar o certificado:
   ```bash
   DATABASE_URL="postgresql://postgres.<ref>:<senha>@<host>.pooler.supabase.com:6543/postgres" \
   DATABASE_CA_CERT="$(cat prod-ca-2021.crt)" npm run db:create
   ```
2. Na Netlify: **Add new site → Import an existing project →** este repositório.
   O `netlify.toml` já define a pasta publicada (`public`) e as funções.
3. Em **Site configuration → Environment variables**, criar:
   - `DATABASE_URL` — connection string do Transaction pooler do Supabase (nunca versionar).
   - `DATABASE_CA_CERT` — conteúdo do certificado baixado do Supabase, que usa uma CA própria. Sem ele a
     conexão é recusada com `self-signed certificate in certificate chain`.
   - `ACTUATOR_BASE_URL` — opcional; padrão `https://portal-api.lcsistemas.com.br/help/admin/actuator`.
   - `LCPASS_ACTUATOR_KEY` — chave do actuator do LC Pass (nunca versionar). Sem ela, só o LC Pass falha.
   - `LCPASS_ACTUATOR_BASE_URL` — opcional; padrão `https://lcws-api.lcsistemas.com.br/actuator`.
4. Fazer o deploy. Em **Logs → Functions → collect-metrics** deve aparecer `Coleta gravada` a cada 15 minutos.
   A primeira coleta só grava a linha de base (incrementos zerados); os números começam a subir na segunda.
   Se um produto falhar, os outros são gravados mesmo assim e a função termina com erro citando o produto.

Banco que já existia antes do LC Pass: rodar `npm run db:create` de novo. O schema é idempotente e o
`ALTER TABLE` marca as coletas existentes como `portal`.

### Importar o histórico do Neon

Com as mesmas variáveis do passo 1 e a string antiga em `NEON_DATABASE_URL`, rodar `npm run db:import-neon`
uma única vez. Só lê do Neon, grava tudo em uma transação e recusa rodar se o período já foi importado.

## Limitações conhecidas

- `/api/v1/autorizacao/lcerp` do LC Pass **sempre responde HTTP 200** (o resultado vem no `codigo`,
  por contrato com os PDVs): o painel mostra o volume de chamadas, não os registros recusados.
- O actuator de produção do LC Pass só passa a expor `metrics` depois da mudança no lcpass_api;
  até lá a aba LC Pass mostra "Sem coletas ainda".
- Acessos entre a última coleta e um restart da API (até 15 min) não são contados.
- Se uma chamada ao actuator falhar, a coleta inteira é descartada; a próxima cobre o intervalo.
- O Micrometer só mede até `management.metrics.web.server.max-uri-tags` rotas distintas (padrão 100).
  A branch `chore/actuator-max-uri-tags` do LC_PORTAL_API sobe para 750; até o deploy dela,
  `desktop-login-log` e as rotas de 2ª via aparecem zeradas.
- Plano grátis da Netlify: 300 créditos/mês; a coleta (agora de dois produtos) usa uma fração disso,
  mas acompanhe o consumo.
  Sem senha na página: ela é tão pública quanto o actuator.
- Plano grátis do Supabase: 500 MB de banco, sem backup automático, e pausa após 1 semana sem atividade.
  Não há limpeza de coletas antigas: 20 dias a cada 5 min ocuparam 94 MB. Acompanhe o tamanho.
