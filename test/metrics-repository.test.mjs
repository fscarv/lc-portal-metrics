import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { createMetricsRepository } from '../src/metrics-repository.mjs';

const SCHEMA_SQL = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
const LONG_AGO = new Date('2000-01-01T00:00:00Z');

let runQuery;
let repository;

beforeEach(async () => {
  const database = new PGlite();
  await database.exec(SCHEMA_SQL);
  runQuery = async (text, params) => (await database.query(text, params)).rows;
  repository = createMetricsRepository(runQuery);
});

const firstCollection = {
  productId: 'portal',
  uptimeSeconds: 100.5,
  restartDetected: false,
  statusCounts: [{ status: '200', cumulativeTotal: 50, increment: 0 }],
  routeStatusCounts: [{ uri: '/api/x', status: '404', cumulativeTotal: 4, increment: 0 }],
};
const secondCollection = {
  productId: 'portal',
  uptimeSeconds: 400,
  restartDetected: false,
  statusCounts: [
    { status: '200', cumulativeTotal: 60, increment: 10 },
    { status: '404', cumulativeTotal: 7, increment: 3 },
  ],
  routeStatusCounts: [{ uri: '/api/x', status: '404', cumulativeTotal: 7, increment: 3 }],
};

test('banco vazio não tem coleta nem resumo', async () => {
  assert.equal(await repository.getLatestCollection('portal'), null);
  assert.deepEqual(await repository.getSummaryRows('portal', LONG_AGO), {
    lastCollectedAt: null,
    routeStatusRows: [],
    statusRows: [],
    hourlyRows: [],
  });
});

test('a última coleta traz uptime e totais acumulados', async () => {
  await repository.saveCollection(firstCollection);
  const secondId = await repository.saveCollection(secondCollection);

  const latest = await repository.getLatestCollection('portal');
  assert.equal(latest.id, secondId);
  assert.equal(latest.uptimeSeconds, 400);
  assert.equal(latest.statusTotals.get('404'), 7);
  assert.equal(latest.routeStatusTotals.get('/api/x 404'), 7);
});

test('resumo soma os incrementos das coletas do período', async () => {
  await repository.saveCollection(firstCollection);
  await repository.saveCollection({
    ...secondCollection,
    routeStatusCounts: [{ uri: '/api/x', status: '404', cumulativeTotal: 9, increment: 5 }],
  });

  const rows = await repository.getSummaryRows('portal', LONG_AGO);
  assert.deepEqual(rows.routeStatusRows, [{ uri: '/api/x', status: '404', total: 5 }]);
  assert.deepEqual(rows.statusRows, [
    { status: '200', total: 10 },
    { status: '404', total: 3 },
  ]);
  assert.match(rows.lastCollectedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
});

test('coletas anteriores ao início do período ficam fora', async () => {
  await repository.saveCollection(secondCollection);
  const rows = await repository.getSummaryRows('portal', new Date(Date.now() + 60_000));
  assert.deepEqual(rows.statusRows, []);
  assert.notEqual(rows.lastCollectedAt, null);
});

test('série por hora usa o relógio de São Paulo', async () => {
  const collectionId = await repository.saveCollection(secondCollection);
  await runQuery("UPDATE collection SET collected_at = '2026-12-04T13:07:00Z' WHERE id = $1", [collectionId]);

  const rows = await repository.getSummaryRows('portal', LONG_AGO);
  assert.deepEqual(rows.hourlyRows, [
    { hour: '2026-12-04T10:00', status: '200', total: 10 },
    { hour: '2026-12-04T10:00', status: '404', total: 3 },
  ]);
});

test('última coleta e resumo são do produto pedido', async () => {
  await repository.saveCollection(secondCollection);
  const lcPassId = await repository.saveCollection({ ...firstCollection, productId: 'lcpass' });

  assert.equal((await repository.getLatestCollection('lcpass')).id, lcPassId);
  assert.equal((await repository.getLatestCollection('portal')).uptimeSeconds, 400);
  const lcPassRows = await repository.getSummaryRows('lcpass', LONG_AGO);
  assert.deepEqual(lcPassRows.statusRows, [{ status: '200', total: 0 }]);
  assert.deepEqual((await repository.getSummaryRows('outro', LONG_AGO)).lastCollectedAt, null);
});

test('schema aplicado sobre banco antigo deixa as coletas existentes com o Portal', async () => {
  const legacyDatabase = new PGlite();
  await legacyDatabase.exec(`
    CREATE TABLE collection (
      id bigserial PRIMARY KEY,
      collected_at timestamptz NOT NULL DEFAULT now(),
      uptime_seconds numeric NOT NULL,
      restart_detected boolean NOT NULL
    );
    INSERT INTO collection (uptime_seconds, restart_detected) VALUES (10, false);`);
  await legacyDatabase.exec(SCHEMA_SQL);
  const legacyRepository = createMetricsRepository(async (text, params) => (await legacyDatabase.query(text, params)).rows);

  assert.equal((await legacyRepository.getLatestCollection('portal')).uptimeSeconds, 10);
  assert.equal(await legacyRepository.getLatestCollection('lcpass'), null);
});

test('visão geral soma status por produto e traz a última coleta de cada um', async () => {
  await repository.saveCollection(secondCollection);
  await repository.saveCollection({
    ...secondCollection,
    productId: 'lcpass',
    statusCounts: [{ status: '500', cumulativeTotal: 2, increment: 2 }],
  });

  const overview = await repository.getProductOverviewRows(LONG_AGO);
  assert.deepEqual(overview.lastCollections.map((row) => row.productId), ['lcpass', 'portal']);
  assert.deepEqual(overview.statusRows, [
    { productId: 'lcpass', status: '500', total: 2 },
    { productId: 'portal', status: '200', total: 10 },
    { productId: 'portal', status: '404', total: 3 },
  ]);
});
