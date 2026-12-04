import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeIncrements } from '../src/increment-calculator.mjs';

const reading = (uptimeSeconds, totals) => ({ uptimeSeconds, totals: new Map(Object.entries(totals)) });

test('primeira coleta de todas só cria a linha de base', () => {
  const result = computeIncrements({ previous: null, current: reading(100, { a: 10, b: 3 }) });
  assert.equal(result.restartDetected, false);
  assert.deepEqual([...result.increments], [['a', 0], ['b', 0]]);
});

test('sem restart o incremento é a diferença e chave nova conta inteira', () => {
  const result = computeIncrements({
    previous: reading(100, { a: 10 }),
    current: reading(400, { a: 15, b: 3 }),
  });
  assert.equal(result.restartDetected, false);
  assert.equal(result.increments.get('a'), 5);
  assert.equal(result.increments.get('b'), 3);
});

test('uptime menor indica restart e o total lido vira o incremento', () => {
  const result = computeIncrements({
    previous: reading(400, { a: 15 }),
    current: reading(50, { a: 4 }),
  });
  assert.equal(result.restartDetected, true);
  assert.equal(result.increments.get('a'), 4);
});

test('total menor sem queda de uptime reinicia só aquela chave', () => {
  const result = computeIncrements({
    previous: reading(100, { a: 15, b: 2 }),
    current: reading(400, { a: 7, b: 6 }),
  });
  assert.equal(result.restartDetected, false);
  assert.equal(result.increments.get('a'), 7);
  assert.equal(result.increments.get('b'), 4);
});

test('nenhum incremento é negativo', () => {
  const result = computeIncrements({
    previous: reading(100, { a: 50, b: 50 }),
    current: reading(200, { a: 1, b: 0 }),
  });
  for (const increment of result.increments.values()) assert.ok(increment >= 0);
});
