import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSummary, totalsByStatusClass } from '../src/summary-builder.mjs';
import { findProduct } from '../src/products.mjs';

const PORTAL_GROUPS = findProduct('portal').routeGroups;

const EMPTY_ROWS = { lastCollectedAt: null, routeStatusRows: [], statusRows: [], hourlyRows: [] };

const findRoute = (summary, uri) =>
  summary.groups.flatMap((group) => group.routes).find((route) => route.uri === uri);

test('sem dados, todas as rotas acompanhadas aparecem zeradas', () => {
  const summary = buildSummary(EMPTY_ROWS, PORTAL_GROUPS);
  assert.equal(summary.lastCollectedAt, null);
  assert.deepEqual(summary.groups.map((group) => group.id), ['contracts', 'portal', 'other']);
  assert.deepEqual(findRoute(summary, '/api/desktop/desktop-login-log'), {
    uri: '/api/desktop/desktop-login-log',
    label: 'Desktop login log',
    total: 0,
    errorTotal: 0,
    statuses: [],
  });
  assert.deepEqual(summary.errors, { clientErrorTotal: 0, serverErrorTotal: 0, rows: [] });
  assert.deepEqual(summary.hourly, []);
});

test('rota acompanhada soma acessos e erros por status', () => {
  const summary = buildSummary({
    ...EMPTY_ROWS,
    routeStatusRows: [
      { uri: '/api/desktop/contratos', status: '200', total: 10 },
      { uri: '/api/desktop/contratos', status: '406', total: 2 },
    ],
  }, PORTAL_GROUPS);
  const route = findRoute(summary, '/api/desktop/contratos');
  assert.equal(route.total, 12);
  assert.equal(route.errorTotal, 2);
  assert.deepEqual(route.statuses, [
    { status: '200', total: 10 },
    { status: '406', total: 2 },
  ]);
});

test('erros vêm dos totais por status e a tabela ordena por quantidade', () => {
  const summary = buildSummary({
    ...EMPTY_ROWS,
    statusRows: [
      { status: '200', total: 100 },
      { status: '404', total: 4 },
      { status: '406', total: 3 },
      { status: '500', total: 1 },
    ],
    routeStatusRows: [
      { uri: '/api/desktop/contratos', status: '200', total: 100 },
      { uri: '/api/home', status: '500', total: 1 },
      { uri: '/api/clientes', status: '404', total: 4 },
      { uri: '/api/zero', status: '406', total: 0 },
    ],
  }, PORTAL_GROUPS);
  assert.equal(summary.errors.clientErrorTotal, 7);
  assert.equal(summary.errors.serverErrorTotal, 1);
  assert.deepEqual(summary.errors.rows, [
    { uri: '/api/clientes', status: '404', total: 4 },
    { uri: '/api/home', status: '500', total: 1 },
  ]);
});

test('série por hora separa sucesso, 4xx e 5xx', () => {
  const summary = buildSummary({
    ...EMPTY_ROWS,
    hourlyRows: [
      { hour: '2026-12-04T10:00', status: '200', total: 50 },
      { hour: '2026-12-04T10:00', status: '304', total: 5 },
      { hour: '2026-12-04T10:00', status: '404', total: 2 },
      { hour: '2026-12-04T11:00', status: '503', total: 1 },
    ],
  }, PORTAL_GROUPS);
  assert.deepEqual(summary.hourly, [
    { hour: '2026-12-04T10:00', success: 55, clientError: 2, serverError: 0 },
    { hour: '2026-12-04T11:00', success: 0, clientError: 0, serverError: 1 },
  ]);
});

test('totais por classe de status somam acessos, 4xx e 5xx', () => {
  assert.deepEqual(
    totalsByStatusClass([
      { status: '200', total: 10 },
      { status: '404', total: 2 },
      { status: '503', total: 1 },
    ]),
    { requests: 13, clientErrorTotal: 2, serverErrorTotal: 1 },
  );
});
