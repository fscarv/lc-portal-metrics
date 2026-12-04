import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKED_ROUTE_GROUPS, isTrackedUri, isErrorStatus } from '../src/tracked-routes.mjs';

test('rotas acompanhadas incluem desktop login e ignoram rotas comuns', () => {
  assert.equal(isTrackedUri('/api/desktop/contratos'), true);
  assert.equal(isTrackedUri('/api/home'), false);
});

test('grupos seguem a ordem contratos, portal, outras', () => {
  assert.deepEqual(TRACKED_ROUTE_GROUPS.map((group) => group.id), ['contracts', 'portal', 'other']);
  const contractUris = TRACKED_ROUTE_GROUPS[0].routes.map((route) => route.uri);
  assert.deepEqual(contractUris, [
    '/api/desktop/abertura-sistema',
    '/api/desktop/contratos',
    '/api/desktop/desktop-login-log',
  ]);
});

test('status 4xx e 5xx são erro, 2xx e 3xx não', () => {
  assert.equal(isErrorStatus('404'), true);
  assert.equal(isErrorStatus(500), true);
  assert.equal(isErrorStatus('200'), false);
  assert.equal(isErrorStatus('304'), false);
});
