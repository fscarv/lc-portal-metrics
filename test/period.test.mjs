import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolvePeriodStart, InvalidPeriodError, PERIODS } from '../src/period.mjs';

const HOUR_MS = 60 * 60 * 1000;

test('today começa à meia-noite de São Paulo', () => {
  const now = new Date('2026-12-04T02:00:00Z'); // 23:00 do dia 03 em São Paulo
  assert.equal(resolvePeriodStart('today', now).toISOString(), '2026-12-03T03:00:00.000Z');
});

test('24h, 7d e 30d contam para trás a partir de agora', () => {
  const now = new Date('2026-12-04T12:00:00Z');
  assert.equal(resolvePeriodStart('24h', now).getTime(), now.getTime() - 24 * HOUR_MS);
  assert.equal(resolvePeriodStart('7d', now).getTime(), now.getTime() - 7 * 24 * HOUR_MS);
  assert.equal(resolvePeriodStart('30d', now).getTime(), now.getTime() - 30 * 24 * HOUR_MS);
});

test('período desconhecido lança InvalidPeriodError', () => {
  assert.throws(() => resolvePeriodStart('1y', new Date()), InvalidPeriodError);
});

test('lista de períodos aceitos', () => {
  assert.deepEqual(PERIODS, ['today', '24h', '7d', '30d']);
});

test('nomes herdados do objeto não são períodos válidos', () => {
  for (const inheritedName of ['constructor', '__proto__', 'toString']) {
    assert.throws(() => resolvePeriodStart(inheritedName, new Date()), InvalidPeriodError);
  }
});
