import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createActuatorClient, ActuatorRequestError } from '../src/actuator-client.mjs';
import { readActuatorSnapshot } from '../src/snapshot-reader.mjs';
import { createFakeActuatorFetch } from './fake-actuator.mjs';

const TRACKED_URIS = new Set(['/api/desktop/contratos']);
const BASE_URL = 'https://api.example.test/help/admin/actuator';
const FIXTURE = {
  uptimeSeconds: 3600.5,
  statuses: {
    200: { '/api/home': 90, '/api/desktop/contratos': 40 },
    404: { '/api/home': 3 },
    500: { '/autenticacao/login': 2 },
  },
};

test('lê uptime, totais por status e pares rota×status', async () => {
  const { fetchImpl, requestedUrls } = createFakeActuatorFetch(FIXTURE);
  const client = createActuatorClient({ baseUrl: BASE_URL, fetchImpl });

  const snapshot = await readActuatorSnapshot(client, { trackedUris: TRACKED_URIS });

  assert.equal(snapshot.uptimeSeconds, 3600.5);
  assert.deepEqual(snapshot.statusTotals, [
    { status: '200', total: 130 },
    { status: '404', total: 3 },
    { status: '500', total: 2 },
  ]);
  assert.deepEqual(snapshot.routeStatusTotals, [
    { uri: '/api/desktop/contratos', status: '200', total: 40 },
    { uri: '/api/home', status: '404', total: 3 },
    { uri: '/autenticacao/login', status: '500', total: 2 },
  ]);
  const statusCount = 3;
  const pairCount = 3;
  assert.equal(requestedUrls.length, 2 + statusCount + pairCount);
});

test('valor da tag uri vai codificado na URL', async () => {
  const { fetchImpl, requestedUrls } = createFakeActuatorFetch(FIXTURE);
  await readActuatorSnapshot(createActuatorClient({ baseUrl: BASE_URL, fetchImpl }), { trackedUris: TRACKED_URIS });
  assert.ok(requestedUrls.some((url) => url.includes('tag=uri:%2Fapi%2Fdesktop%2Fcontratos')));
});

test('falha em uma chamada de par rejeita a leitura inteira', async () => {
  const { fetchImpl } = createFakeActuatorFetch(FIXTURE, {
    failWhen: (url) => url.includes('tag=uri:') && url.includes('status:404'),
  });
  const client = createActuatorClient({ baseUrl: BASE_URL, fetchImpl });
  await assert.rejects(readActuatorSnapshot(client, { trackedUris: TRACKED_URIS }), ActuatorRequestError);
});

test('timeout vira ActuatorRequestError', async () => {
  // O timer pendente faz o papel da conexão aberta de um fetch real, que mantém o processo vivo.
  const neverAnswers = (url, { signal }) =>
    new Promise((resolve, reject) => {
      const pendingConnection = setTimeout(resolve, 60_000);
      signal.addEventListener('abort', () => {
        clearTimeout(pendingConnection);
        reject(signal.reason);
      });
    });
  const client = createActuatorClient({ baseUrl: BASE_URL, fetchImpl: neverAnswers, timeoutMs: 20 });
  await assert.rejects(client.getUptimeSeconds(), ActuatorRequestError);
});

test('envia os headers configurados em toda chamada', async () => {
  const sentHeaders = [];
  const fetchImpl = async (url, { headers }) => {
    sentHeaders.push(headers);
    return new Response(JSON.stringify({ measurements: [{ statistic: 'VALUE', value: 1 }], availableTags: [] }));
  };
  const client = createActuatorClient({ baseUrl: BASE_URL, headers: { 'X-Actuator-Key': 'segredo' }, fetchImpl });
  await client.getHeapMemory();
  assert.deepEqual(sentHeaders, [{ 'X-Actuator-Key': 'segredo' }, { 'X-Actuator-Key': 'segredo' }]);
});
