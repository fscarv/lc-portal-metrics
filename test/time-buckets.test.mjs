import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeBuckets } from '../public/time-buckets.js';

const hourPoint = (hour, success, clientError = 0, serverError = 0) => ({ hour, success, clientError, serverError });

test('períodos curtos agrupam por hora e preenchem horas sem coleta com zero', () => {
  const buckets = buildTimeBuckets(
    [hourPoint('2026-12-04T09:00', 10, 1), hourPoint('2026-12-04T11:00', 5, 0, 2)],
    '24h',
  );
  assert.deepEqual(buckets, [
    { key: '2026-12-04T09:00', label: '09h', success: 10, clientError: 1, serverError: 0 },
    { key: '2026-12-04T10:00', label: '10h', success: 0, clientError: 0, serverError: 0 },
    { key: '2026-12-04T11:00', label: '11h', success: 5, clientError: 0, serverError: 2 },
  ]);
});

test('virada do dia continua a sequência de horas', () => {
  const buckets = buildTimeBuckets([hourPoint('2026-12-03T23:00', 1), hourPoint('2026-12-04T00:00', 2)], 'today');
  assert.deepEqual(buckets.map((bucket) => bucket.label), ['23h', '00h']);
});

test('7 e 30 dias agrupam por dia', () => {
  const buckets = buildTimeBuckets(
    [hourPoint('2026-12-02T09:00', 10, 1), hourPoint('2026-12-02T15:00', 5, 0, 1), hourPoint('2026-12-04T08:00', 3)],
    '7d',
  );
  assert.deepEqual(buckets, [
    { key: '2026-12-02', label: '02/12', success: 15, clientError: 1, serverError: 1 },
    { key: '2026-12-03', label: '03/12', success: 0, clientError: 0, serverError: 0 },
    { key: '2026-12-04', label: '04/12', success: 3, clientError: 0, serverError: 0 },
  ]);
});

test('sem dados não há colunas', () => {
  assert.deepEqual(buildTimeBuckets([], '30d'), []);
});
