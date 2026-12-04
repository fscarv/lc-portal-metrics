CREATE TABLE IF NOT EXISTS collection (
  id               bigserial PRIMARY KEY,
  collected_at     timestamptz NOT NULL DEFAULT now(),
  uptime_seconds   numeric     NOT NULL,
  restart_detected boolean     NOT NULL
);

CREATE INDEX IF NOT EXISTS collection_collected_at_idx ON collection (collected_at);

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
