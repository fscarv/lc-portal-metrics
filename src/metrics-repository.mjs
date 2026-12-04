const SAVE_COLLECTION_SQL = `
  WITH new_collection AS (
    INSERT INTO collection (uptime_seconds, restart_detected) VALUES ($1, $2) RETURNING id
  ), saved_status_counts AS (
    INSERT INTO status_count (collection_id, status, cumulative_total, increment)
    SELECT new_collection.id, counts.status, counts."cumulativeTotal", counts.increment
    FROM new_collection,
         jsonb_to_recordset($3::jsonb) AS counts(status smallint, "cumulativeTotal" bigint, increment bigint)
  ), saved_route_status_counts AS (
    INSERT INTO route_status_count (collection_id, uri, status, cumulative_total, increment)
    SELECT new_collection.id, counts.uri, counts.status, counts."cumulativeTotal", counts.increment
    FROM new_collection,
         jsonb_to_recordset($4::jsonb) AS counts(uri text, status smallint, "cumulativeTotal" bigint, increment bigint)
  )
  SELECT id FROM new_collection`;

const LATEST_COLLECTION_SQL = 'SELECT id, uptime_seconds FROM collection ORDER BY id DESC LIMIT 1';
const STATUS_TOTALS_SQL = 'SELECT status, cumulative_total FROM status_count WHERE collection_id = $1';
const ROUTE_STATUS_TOTALS_SQL =
  'SELECT uri, status, cumulative_total FROM route_status_count WHERE collection_id = $1';

const LAST_COLLECTED_AT_SQL = `
  SELECT to_char(max(collected_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS last_collected_at
  FROM collection`;

const ROUTE_STATUS_SUMMARY_SQL = `
  SELECT counts.uri, counts.status, sum(counts.increment) AS total
  FROM route_status_count counts JOIN collection ON collection.id = counts.collection_id
  WHERE collection.collected_at >= $1::timestamptz
  GROUP BY counts.uri, counts.status
  ORDER BY counts.uri, counts.status`;

const STATUS_SUMMARY_SQL = `
  SELECT counts.status, sum(counts.increment) AS total
  FROM status_count counts JOIN collection ON collection.id = counts.collection_id
  WHERE collection.collected_at >= $1::timestamptz
  GROUP BY counts.status
  ORDER BY counts.status`;

// A hora sai como texto no relógio de São Paulo para não depender do fuso de quem lê.
const HOURLY_SUMMARY_SQL = `
  SELECT to_char(date_trunc('hour', collection.collected_at AT TIME ZONE 'America/Sao_Paulo'),
                 'YYYY-MM-DD"T"HH24:MI') AS hour,
         counts.status, sum(counts.increment) AS total
  FROM status_count counts JOIN collection ON collection.id = counts.collection_id
  WHERE collection.collected_at >= $1::timestamptz
  GROUP BY 1, counts.status
  ORDER BY 1, counts.status`;

export function createMetricsRepository(runQuery) {
  return {
    async getLatestCollection() {
      const [latest] = await runQuery(LATEST_COLLECTION_SQL, []);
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

    async saveCollection({ uptimeSeconds, restartDetected, statusCounts, routeStatusCounts }) {
      const [saved] = await runQuery(SAVE_COLLECTION_SQL, [
        uptimeSeconds,
        restartDetected,
        JSON.stringify(statusCounts),
        JSON.stringify(routeStatusCounts),
      ]);
      return Number(saved.id);
    },

    async getSummaryRows(since) {
      const sinceIso = since.toISOString();
      const [[lastCollection], routeRows, statusRows, hourlyRows] = await Promise.all([
        runQuery(LAST_COLLECTED_AT_SQL, []),
        runQuery(ROUTE_STATUS_SUMMARY_SQL, [sinceIso]),
        runQuery(STATUS_SUMMARY_SQL, [sinceIso]),
        runQuery(HOURLY_SUMMARY_SQL, [sinceIso]),
      ]);
      return {
        lastCollectedAt: lastCollection.last_collected_at,
        routeStatusRows: routeRows.map((row) => ({ uri: row.uri, status: String(row.status), total: Number(row.total) })),
        statusRows: statusRows.map((row) => ({ status: String(row.status), total: Number(row.total) })),
        hourlyRows: hourlyRows.map((row) => ({ hour: row.hour, status: String(row.status), total: Number(row.total) })),
      };
    },
  };
}
