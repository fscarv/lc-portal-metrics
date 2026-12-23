CREATE TABLE IF NOT EXISTS collection (
  id               bigserial PRIMARY KEY,
  product          text        NOT NULL DEFAULT 'portal',
  collected_at     timestamptz NOT NULL DEFAULT now(),
  uptime_seconds   numeric     NOT NULL,
  restart_detected boolean     NOT NULL
);

CREATE INDEX IF NOT EXISTS collection_collected_at_idx ON collection (collected_at);

-- Bancos criados antes do LC Pass: as coletas que já existem são todas do Portal.
ALTER TABLE collection ADD COLUMN IF NOT EXISTS product text NOT NULL DEFAULT 'portal';

CREATE INDEX IF NOT EXISTS collection_product_collected_at_idx ON collection (product, collected_at);

CREATE TABLE IF NOT EXISTS status_count (
  collection_id    bigint   NOT NULL REFERENCES collection (id) ON DELETE CASCADE,
  status           smallint NOT NULL,
  cumulative_total bigint   NOT NULL,
  increment        bigint   NOT NULL,
  PRIMARY KEY (collection_id, status)
);

CREATE TABLE IF NOT EXISTS route_status_count (
  collection_id    bigint   NOT NULL REFERENCES collection (id) ON DELETE CASCADE,
  uri              text     NOT NULL,
  status           smallint NOT NULL,
  cumulative_total bigint   NOT NULL,
  increment        bigint   NOT NULL,
  PRIMARY KEY (collection_id, uri, status)
);

-- O Supabase publica o schema public na Data API; sem policies, só o dono das tabelas (a DATABASE_URL) acessa.
ALTER TABLE collection ENABLE ROW LEVEL SECURITY;
ALTER TABLE status_count ENABLE ROW LEVEL SECURITY;
ALTER TABLE route_status_count ENABLE ROW LEVEL SECURITY;
