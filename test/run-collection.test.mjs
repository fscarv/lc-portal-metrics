import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { createMetricsRepository } from '../src/metrics-repository.mjs';
import { createActuatorClient, ActuatorRequestError } from '../src/actuator-client.mjs';
import { runCollection } from '../src/run-collection.mjs';
import { createFakeActuatorFetch } from './fake-actuator.mjs';

const SCHEMA_SQL = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
const BASE_URL = 'https://api.example.test/help/admin/actuator';
const LONG_AGO = new Date('2000-01-01T00:00:00Z');

let runQuery;
let repository;

beforeEach(async () => {
  const database = new PGlite();
  await database.exec(SCHEMA_SQL);
  runQuery = async (text, params) => (await database.query(text, params)).rows;
  repository = createMetricsRepository(runQuery);
});

const actuatorClientFor = (fixture, options) =>
  createActuatorClient({ baseUrl: BASE_URL, fetchImpl: createFakeActuatorFetch(fixture, options).fetchImpl });

// Status 404 em /api/desktop/contratos faz a chave de rota "/api/desktop/contratos 404"
// conviver com a chave de status "404": as duas não podem se misturar.
const fixtureWith = (uptimeSeconds, okCount, notFoundCount) => ({
  uptimeSeconds,
  statuses: {
    200: { '/api/desktop/contratos': okCount },
    404: { '/api/desktop/contratos': notFoundCount, '/api/home': notFoundCount },
  },
});

test('primeira execução grava só a linha de base', async () => {
  const result = await runCollection({ actuatorClient: actuatorClientFor(fixtureWith(100, 10, 2)), repository });

  assert.equal(result.restartDetected, false);
  assert.equal(result.routeCount, 3);
  const rows = await repository.getSummaryRows(LONG_AGO);
  assert.ok(rows.statusRows.every((row) => row.total === 0));
  assert.ok(rows.routeStatusRows.every((row) => row.total === 0));
});

test('segunda execução grava a diferença por status e por rota', async () => {
  await runCollection({ actuatorClient: actuatorClientFor(fixtureWith(100, 10, 2)), repository });
  await runCollection({ actuatorClient: actuatorClientFor(fixtureWith(400, 15, 5)), repository });

  const rows = await repository.getSummaryRows(LONG_AGO);
  assert.deepEqual(rows.statusRows, [
    { status: '200', total: 5 },
    { status: '404', total: 6 },
  ]);
  assert.deepEqual(rows.routeStatusRows, [
    { uri: '/api/desktop/contratos', status: '200', total: 5 },
    { uri: '/api/desktop/contratos', status: '404', total: 3 },
    { uri: '/api/home', status: '404', total: 3 },
  ]);
});

test('restart da API grava o total lido como incremento', async () => {
  await runCollection({ actuatorClient: actuatorClientFor(fixtureWith(400, 15, 5)), repository });
  const result = await runCollection({ actuatorClient: actuatorClientFor(fixtureWith(30, 4, 1)), repository });

  assert.equal(result.restartDetected, true);
  const rows = await repository.getSummaryRows(LONG_AGO);
  assert.deepEqual(rows.statusRows, [
    { status: '200', total: 4 },
    { status: '404', total: 2 },
  ]);
});

test('falha no actuator não grava nada e propaga o erro', async () => {
  const failingClient = actuatorClientFor(fixtureWith(100, 10, 2), { failWhen: (url) => url.includes('uri:') });

  await assert.rejects(runCollection({ actuatorClient: failingClient, repository }), ActuatorRequestError);
  assert.equal(await repository.getLatestCollection(), null);
});
