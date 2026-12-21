import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleSummaryRequest } from '../src/summary-handler.mjs';

const EMPTY_ROWS = { lastCollectedAt: null, routeStatusRows: [], statusRows: [], hourlyRows: [] };

const repositoryRecordingSince = () => {
  const calls = [];
  return {
    calls,
    async getSummaryRows(productId, since) {
      calls.push({ productId, since });
      return EMPTY_ROWS;
    },
  };
};

test('período inválido responde 400', async () => {
  const response = await handleSummaryRequest(new Request('https://site.test/api/summary?period=1y'), {
    repository: repositoryRecordingSince(),
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'Período inválido' });
});

test('sem período usa as últimas 24h e não deixa cachear', async () => {
  const repository = repositoryRecordingSince();
  const now = new Date('2026-12-04T12:00:00Z');

  const response = await handleSummaryRequest(new Request('https://site.test/api/summary'), { repository, now });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(repository.calls[0].since.toISOString(), '2026-12-03T12:00:00.000Z');
  const body = await response.json();
  assert.equal(body.period, '24h');
  assert.equal(body.product, 'portal');
  assert.equal(repository.calls[0].productId, 'portal');
  assert.equal(body.lastCollectedAt, null);
});

test('falha no banco responde 500 sem vazar detalhes', async () => {
  const repository = {
    async getSummaryRows() {
      throw new Error('password authentication failed for user neondb_owner');
    },
  };
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    const response = await handleSummaryRequest(new Request('https://site.test/api/summary?period=7d'), { repository });
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: 'Não foi possível consultar as métricas' });
  } finally {
    console.error = originalConsoleError;
  }
});

test('período com nome herdado do objeto responde 400', async () => {
  const response = await handleSummaryRequest(new Request('https://site.test/api/summary?period=constructor'), {
    repository: repositoryRecordingSince(),
  });
  assert.equal(response.status, 400);
});

test('inclui CPU e memória lidos do actuator', async () => {
  const resources = { cpuUsage: 0.25, memoryUsedBytes: 512, memoryMaxBytes: 1024 };
  const response = await handleSummaryRequest(new Request('https://site.test/api/summary'), {
    repository: repositoryRecordingSince(),
    readResources: async () => resources,
  });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).resources, resources);
});

test('falha ao ler CPU e memória não derruba o resumo', async () => {
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    const response = await handleSummaryRequest(new Request('https://site.test/api/summary'), {
      repository: repositoryRecordingSince(),
      readResources: async () => {
        throw new Error('actuator fora do ar');
      },
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).resources, null);
  } finally {
    console.error = originalConsoleError;
  }
});

test('produto inválido responde 400', async () => {
  for (const product of ['outro', 'constructor']) {
    const response = await handleSummaryRequest(new Request(`https://site.test/api/summary?product=${product}`), {
      repository: repositoryRecordingSince(),
    });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Produto inválido' });
  }
});

test('LC Pass consulta o banco e o actuator do próprio produto', async () => {
  const repository = repositoryRecordingSince();
  const resourceProducts = [];
  const response = await handleSummaryRequest(new Request('https://site.test/api/summary?product=lcpass'), {
    repository,
    readResources: async (product) => {
      resourceProducts.push(product.id);
      return null;
    },
  });
  const body = await response.json();
  assert.equal(body.product, 'lcpass');
  assert.equal(repository.calls[0].productId, 'lcpass');
  assert.deepEqual(resourceProducts, ['lcpass']);
  assert.deepEqual(body.groups.map((group) => group.id), ['authorization', 'health']);
});
