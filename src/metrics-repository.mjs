const SAVE_COLLECTION_SQL = `
  WITH new_collection AS (
    INSERT INTO collection (product, uptime_seconds, restart_detected) VALUES ($1, $2, $3) RETURNING id
  ), saved_status_counts AS (
    INSERT INTO status_count (collection_id, status, cumulative_total, increment)
    SELECT new_collection.id, counts.status, counts."cumulativeTotal", counts.increment
    FROM new_collection,
         jsonb_to_recordset($4::jsonb) AS counts(status smallint, "cumulativeTotal" bigint, increment bigint)
  ), saved_route_status_counts AS (
    INSERT INTO route_status_count (collection_id, uri, status, cumulative_total, increment)
    SELECT new_collection.id, counts.uri, counts.status, counts."cumulativeTotal", counts.increment
    FROM new_collection,
         jsonb_to_recordset($5::jsonb) AS counts(uri text, status smallint, "cumulativeTotal" bigint, increment bigint)
  )
  SELECT id FROM new_collection`;

// Por data, não por id: o histórico importado recebe ids maiores que os das coletas novas.
const LATEST_COLLECTION_SQL =
  'SELECT id, uptime_seconds FROM collection WHERE product = $1 ORDER BY collected_at DESC, id DESC LIMIT 1';
const STATUS_TOTALS_SQL = 'SELECT status, cumulative_total FROM status_count WHERE collection_id = $1';
const ROUTE_STATUS_TOTALS_SQL =
  'SELECT uri, status, cumulative_total FROM route_status_count WHERE collection_id = $1';

const UTC_ISO_FORMAT = `'YYYY-MM-DD"T"HH24:MI:SS"Z"'`;

const LAST_COLLECTED_AT_SQL = `
  SELECT to_char(max(collected_at) AT TIME ZONE 'UTC', ${UTC_ISO_FORMAT}) AS last_collected_at
  FROM collection
  WHERE product = $1`;

const ROUTE_STATUS_SUMMARY_SQL = `
  SELECT counts.uri, counts.status, sum(counts.increment) AS total
  FROM route_status_count counts JOIN collection ON collection.id = counts.collection_id
  WHERE collection.product = $1 AND collection.collected_at >= $2::timestamptz
  GROUP BY counts.uri, counts.status
  ORDER BY counts.uri, counts.status`;

const STATUS_SUMMARY_SQL = `
  SELECT counts.status, sum(counts.increment) AS total
  FROM status_count counts JOIN collection ON collection.id = counts.collection_id
  WHERE collection.product = $1 AND collection.collected_at >= $2::timestamptz
  GROUP BY counts.status
  ORDER BY counts.status`;

// A hora sai como texto no relógio de São Paulo para não depender do fuso de quem lê.
const HOURLY_SUMMARY_SQL = `
  SELECT to_char(date_trunc('hour', collection.collected_at AT TIME ZONE 'America/Sao_Paulo'),
                 'YYYY-MM-DD"T"HH24:MI') AS hour,
         counts.status, sum(counts.increment) AS total
  FROM status_count counts JOIN collection ON collection.id = counts.collection_id
  WHERE collection.product = $1 AND collection.collected_at >= $2::timestamptz
  GROUP BY 1, counts.status
  ORDER BY 1, counts.status`;

const LAST_COLLECTED_AT_BY_PRODUCT_SQL = `
  SELECT product, to_char(max(collected_at) AT TIME ZONE 'UTC', ${UTC_ISO_FORMAT}) AS last_collected_at
  FROM collection
  GROUP BY product
  ORDER BY product`;

const STATUS_SUMMARY_BY_PRODUCT_SQL = `
  SELECT collection.product, counts.status, sum(counts.increment) AS total
  FROM status_count counts JOIN collection ON collection.id = counts.collection_id
  WHERE collection.collected_at >= $1::timestamptz
  GROUP BY collection.product, counts.status
  ORDER BY collection.product, counts.status`;

export function createMetricsRepository(runQuery) {
  return {
    async getLatestCollection(productId) {
      const [latest] = await runQuery(LATEST_COLLECTION_SQL, [productId]);
      if (!latest) return null;

      const [statusRows, routeRows] = await Promise.all([
        runQuery(STATUS_TOTALS_SQL, [latest.id]),
        runQuery(ROUTE_STATUS_TOTALS_SQL, [latest.id]),
      ]);
      return {
        id: Number(latest.id),
        uptimeSeconds: Number(latest.uptime_seconds),
        statusTotals: new Map(statusRows.map((row) => [String(row.status), Number(row.cumulative_total)])),
        routeStatusTotals: new Map(
          routeRows.map((row) => [`${row.uri} ${row.status}`, Number(row.cumulative_total)]),
        ),
      };
    },

    async saveCollection({ productId, uptimeSeconds, restartDetected, statusCounts, routeStatusCounts }) {
      const [saved] = await runQuery(SAVE_COLLECTION_SQL, [
        productId,
        uptimeSeconds,
        restartDetected,
        JSON.stringify(statusCounts),
        JSON.stringify(routeStatusCounts),
      ]);
      return Number(saved.id);
    },

    async getSummaryRows(productId, since) {
      const periodParams = [productId, since.toISOString()];
      const [[lastCollection], routeRows, statusRows, hourlyRows] = await Promise.all([
        runQuery(LAST_COLLECTED_AT_SQL, [productId]),
        runQuery(ROUTE_STATUS_SUMMARY_SQL, periodParams),
        runQuery(STATUS_SUMMARY_SQL, periodParams),
        runQuery(HOURLY_SUMMARY_SQL, periodParams),
      ]);
      return {
        lastCollectedAt: lastCollection.last_collected_at,
        routeStatusRows: routeRows.map((row) => ({ uri: row.uri, status: String(row.status), total: Number(row.total) })),
        statusRows: statusRows.map((row) => ({ status: String(row.status), total: Number(row.total) })),
        hourlyRows: hourlyRows.map((row) => ({ hour: row.hour, status: String(row.status), total: Number(row.total) })),
      };
    },

    async getProductOverviewRows(since) {
      const [lastCollectionRows, statusRows] = await Promise.all([
        runQuery(LAST_COLLECTED_AT_BY_PRODUCT_SQL, []),
        runQuery(STATUS_SUMMARY_BY_PRODUCT_SQL, [since.toISOString()]),
      ]);
      return {
        lastCollections: lastCollectionRows.map((row) => ({
          productId: row.product,
          lastCollectedAt: row.last_collected_at,
        })),
        statusRows: statusRows.map((row) => ({
          productId: row.product,
          status: String(row.status),
          total: Number(row.total),
        })),
      };
    },
  };
}
