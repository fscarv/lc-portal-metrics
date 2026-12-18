import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleProductsRequest } from '../src/products-handler.mjs';
import { PRODUCTS } from '../src/products.mjs';

const NOW = new Date('2026-12-18T12:00:00Z');

test('lista os produtos com acessos, erros e última coleta das últimas 24h', async () => {
  const sinceCalls = [];
  const repository = {
    async getProductOverviewRows(since) {
      sinceCalls.push(since);
      return {
        lastCollections: [{ productId: 'portal', lastCollectedAt: '2026-12-18T11:55:00Z' }],
        statusRows: [
          { productId: 'portal', status: '200', total: 100 },
          { productId: 'portal', status: '404', total: 4 },
          { productId: 'portal', status: '500', total: 1 },
        ],
      };
    },
  };

  const response = await handleProductsRequest({ products: PRODUCTS, repository, now: NOW });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(sinceCalls[0].toISOString(), '2026-12-17T12:00:00.000Z');
  const { products } = await response.json();
  assert.deepEqual(products[0], {
    id: 'portal',
    name: 'LC Portal API',
    host: 'portal-api.lcsistemas.com.br',
    title: 'LC Portal — Métricas da API',
    lastCollectedAt: '2026-12-18T11:55:00Z',
    requests: 105,
    clientErrorTotal: 4,
    serverErrorTotal: 1,
  });
  assert.deepEqual(products[1], {
    id: 'lcpass',
    name: 'LC Pass',
    host: 'lcws-api.lcsistemas.com.br',
    title: 'LC Pass — Métricas da API',
    lastCollectedAt: null,
    requests: 0,
    clientErrorTotal: 0,
    serverErrorTotal: 0,
  });
});

test('falha no banco responde 500 sem vazar detalhes', async () => {
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    const response = await handleProductsRequest({
      products: PRODUCTS,
      repository: {
        async getProductOverviewRows() {
          throw new Error('password authentication failed');
        },
      },
    });
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: 'Não foi possível consultar os produtos' });
  } finally {
    console.error = originalConsoleError;
  }
});
