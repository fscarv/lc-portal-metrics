const COLLECTIONS_PER_BATCH = 200;

const LAST_SOURCE_COLLECTION_SQL = 'SELECT max(collected_at)::text AS collected_at FROM collection';
const EXISTING_HISTORY_SQL =
  'SELECT EXISTS (SELECT 1 FROM collection WHERE collected_at <= $1::timestamptz) AS already_imported';
const READ_COLLECTIONS_SQL = `
  SELECT id, product, collected_at::text AS collected_at, uptime_seconds, restart_detected
  FROM collection WHERE id > $1 ORDER BY id LIMIT ${COLLECTIONS_PER_BATCH}`;
const READ_STATUS_COUNTS_SQL = `
  SELECT collection_id, status, cumulative_total, increment
  FROM status_count WHERE collection_id = ANY($1::bigint[])`;
const READ_ROUTE_STATUS_COUNTS_SQL = `
  SELECT collection_id, uri, status, cumulative_total, increment
  FROM route_status_count WHERE collection_id = ANY($1::bigint[])`;
const RESERVE_IDS_SQL = `
  SELECT nextval(pg_get_serial_sequence('collection', 'id')) AS id FROM generate_series(1, $1::int)`;

const insertRowsSql = (table, columns) => {
  const names = columns.map(([name]) => name).join(', ');
  const definitions = columns.map((column) => column.join(' ')).join(', ');
  return `INSERT INTO ${table} (${names}) SELECT ${names} FROM jsonb_to_recordset($1::jsonb) AS rows(${definitions})`;
};
const COUNT_COLUMNS = [
  ['collection_id', 'bigint'],
  ['status', 'smallint'],
  ['cumulative_total', 'bigint'],
  ['increment', 'bigint'],
];
const INSERT_COLLECTIONS_SQL = insertRowsSql('collection', [
  ['id', 'bigint'],
  ['product', 'text'],
  ['collected_at', 'timestamptz'],
  ['uptime_seconds', 'numeric'],
  ['restart_detected', 'boolean'],
]);
const INSERT_STATUS_COUNTS_SQL = insertRowsSql('status_count', COUNT_COLUMNS);
const INSERT_ROUTE_STATUS_COUNTS_SQL = insertRowsSql('route_status_count', [['uri', 'text'], ...COUNT_COLUMNS]);

// runTargetQuery precisa usar sempre a mesma conexão: a importação inteira é uma transação.
export async function importHistory({ runSourceQuery, runTargetQuery }) {
  const [{ collected_at: lastCollectedAt }] = await runSourceQuery(LAST_SOURCE_COLLECTION_SQL, []);
  if (lastCollectedAt === null) return 0;

  await runTargetQuery('BEGIN', []);
  try {
    await assertNotImported(runTargetQuery, lastCollectedAt);
    const importedCount = await copyCollections(runSourceQuery, runTargetQuery);
    await runTargetQuery('COMMIT', []);
    return importedCount;
  } catch (error) {
    await runTargetQuery('ROLLBACK', []);
    throw error;
  }
}

async function assertNotImported(runTargetQuery, lastCollectedAt) {
  const [{ already_imported: alreadyImported }] = await runTargetQuery(EXISTING_HISTORY_SQL, [lastCollectedAt]);
  if (alreadyImported) throw new Error('O destino já tem coletas do período da origem; nada foi importado.');
}

async function copyCollections(runSourceQuery, runTargetQuery) {
  let importedCount = 0;
  let lastSourceId = 0;
  while (true) {
    const collections = await runSourceQuery(READ_COLLECTIONS_SQL, [lastSourceId]);
    if (collections.length === 0) return importedCount;
    await copyBatch(collections, runSourceQuery, runTargetQuery);
    importedCount += collections.length;
    lastSourceId = collections.at(-1).id;
  }
}

async function copyBatch(collections, runSourceQuery, runTargetQuery) {
  const sourceIds = collections.map(({ id }) => id);
  const statusCounts = await runSourceQuery(READ_STATUS_COUNTS_SQL, [sourceIds]);
  const routeStatusCounts = await runSourceQuery(READ_ROUTE_STATUS_COUNTS_SQL, [sourceIds]);

  const reservedIds = await runTargetQuery(RESERVE_IDS_SQL, [collections.length]);
  const targetIdBySourceId = new Map(sourceIds.map((id, index) => [String(id), reservedIds[index].id]));
  const withTargetCollection = (row) => ({
    ...row,
    collection_id: targetIdBySourceId.get(String(row.collection_id)),
  });

  const insert = (sql, rows) => runTargetQuery(sql, [JSON.stringify(rows)]);
  await insert(INSERT_COLLECTIONS_SQL, collections.map((row) => ({ ...row, id: targetIdBySourceId.get(String(row.id)) })));
  await insert(INSERT_STATUS_COUNTS_SQL, statusCounts.map(withTargetCollection));
  await insert(INSERT_ROUTE_STATUS_COUNTS_SQL, routeStatusCounts.map(withTargetCollection));
}
