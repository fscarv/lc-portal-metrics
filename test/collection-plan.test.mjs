import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPairQueries } from '../src/collection-plan.mjs';

const TRACKED_URIS = new Set(['/api/desktop/contratos', '/autenticacao/login']);

test('consulta pares de erro e pares de rotas acompanhadas, sem duplicar', () => {
  const urisByStatus = new Map([
    ['200', ['/api/home', '/api/desktop/contratos']],
    ['404', ['/api/home']],
  ]);
  assert.deepEqual(buildPairQueries(urisByStatus, TRACKED_URIS), [
    { status: '200', uri: '/api/desktop/contratos' },
    { status: '404', uri: '/api/home' },
  ]);
});

test('rota acompanhada com erro aparece uma vez só', () => {
  const urisByStatus = new Map([['500', ['/autenticacao/login']]]);
  assert.deepEqual(buildPairQueries(urisByStatus, TRACKED_URIS), [{ status: '500', uri: '/autenticacao/login' }]);
});

test('pares saem ordenados por status e depois por uri', () => {
  const urisByStatus = new Map([
    ['406', ['/api/z', '/api/a']],
    ['400', ['/api/m']],
  ]);
  assert.deepEqual(buildPairQueries(urisByStatus, TRACKED_URIS), [
    { status: '400', uri: '/api/m' },
    { status: '406', uri: '/api/a' },
    { status: '406', uri: '/api/z' },
  ]);
});
