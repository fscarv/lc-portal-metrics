import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { importHistory } from '../src/import-history.mjs';
import { createMetricsRepository } from '../src/metrics-repository.mjs';

const SCHEMA_SQL = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
const LONG_AGO = new Date('2000-01-01T00:00:00Z');
const MORE_THAN_ONE_BATCH = 205;

let runSourceQuery;
let runTargetQuery;
let target;

beforeEach(async () => {
  runSourceQuery = await createDatabase();
  runTargetQuery = await createDatabase();
  target = createMetricsRepository(runTargetQuery);

  const source = createMetricsRepository(runSourceQuery);
  for (let index = 0; index < MORE_THAN_ONE_BATCH; index++) await source.saveCollection(collectionWith(1));
  await runSourceQuery("UPDATE collection SET collected_at = '2026-12-20T00:00:00Z'::timestamptz + id * interval '1 minute'", []);
});

async function createDatabase() {
  const database = new PGlite();
  await database.exec(SCHEMA_SQL);
  return async (text, params) => (await database.query(text, params)).rows;
}

const collectionWith = (increment, uptimeSeconds = 100) => ({
  productId: 'portal',
  uptimeSeconds,
  restartDetected: false,
  statusCounts: [{ status: '200', cumulativeTotal: 50, increment }],
  routeStatusCounts: [{ uri: '/api/x', status: '404', cumulativeTotal: 4, increment }],
});

test('importa todos os lotes sem mudar a última coleta do destino', async () => {
  const currentId = await target.saveCollection(collectionWith(10, 999));

  assert.equal(await importHistory({ runSourceQuery, runTargetQuery }), MORE_THAN_ONE_BATCH);

  const rows = await target.getSummaryRows('portal', LONG_AGO);
  assert.deepEqual(rows.statusRows, [{ status: '200', total: MORE_THAN_ONE_BATCH + 10 }]);
  assert.deepEqual(rows.routeStatusRows, [{ uri: '/api/x', status: '404', total: MORE_THAN_ONE_BATCH + 10 }]);
  assert.equal((await target.getLatestCollection('portal')).id, currentId);
});

test('importar de novo é recusado e não duplica', async () => {
  await importHistory({ runSourceQuery, runTargetQuery });
  await assert.rejects(importHistory({ runSourceQuery, runTargetQuery }), /nada foi importado/);

  const [{ total }] = await runTargetQuery('SELECT count(*)::int AS total FROM collection', []);
  assert.equal(total, MORE_THAN_ONE_BATCH);
});

test('falha no meio desfaz a importação inteira', async () => {
  const failingTarget = (text, params) => {
    if (text.startsWith('INSERT INTO route_status_count')) throw new Error('conexão caiu');
    return runTargetQuery(text, params);
  };
  await assert.rejects(importHistory({ runSourceQuery, runTargetQuery: failingTarget }), /conexão caiu/);

  const [{ total }] = await runTargetQuery('SELECT count(*)::int AS total FROM collection', []);
  assert.equal(total, 0);
});
