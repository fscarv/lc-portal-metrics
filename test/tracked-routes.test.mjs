import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trackedUris, isErrorStatus } from '../src/tracked-routes.mjs';
import { PRODUCTS, findProduct } from '../src/products.mjs';

test('rotas acompanhadas do Portal incluem desktop login e ignoram rotas comuns', () => {
  const portalUris = trackedUris(findProduct('portal').routeGroups);
  assert.equal(portalUris.has('/api/desktop/contratos'), true);
  assert.equal(portalUris.has('/api/home'), false);
});

test('grupos do Portal seguem a ordem contratos, portal, outras', () => {
  const groups = findProduct('portal').routeGroups;
  assert.deepEqual(groups.map((group) => group.id), ['contracts', 'portal', 'other']);
  assert.deepEqual(groups[0].routes.map((route) => route.uri), [
    '/api/desktop/abertura-sistema',
    '/api/desktop/contratos',
    '/api/desktop/desktop-login-log',
  ]);
});

test('LC Pass acompanha autorização do LC ERP e do LC WEB', () => {
  const lcPassUris = trackedUris(findProduct('lcpass').routeGroups);
  assert.equal(lcPassUris.has('/api/v1/autorizacao/lcerp'), true);
  assert.equal(lcPassUris.has('/api/v1/autorizacao/lcweb'), true);
  assert.equal(lcPassUris.has('/api/desktop/contratos'), false);
});

test('produtos têm id único e produto desconhecido não é encontrado', () => {
  const ids = PRODUCTS.map((product) => product.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(findProduct('outro'), null);
  assert.equal(findProduct('constructor'), null);
});

test('status 4xx e 5xx são erro, 2xx e 3xx não', () => {
  assert.equal(isErrorStatus('404'), true);
  assert.equal(isErrorStatus(500), true);
  assert.equal(isErrorStatus('200'), false);
  assert.equal(isErrorStatus('304'), false);
});
