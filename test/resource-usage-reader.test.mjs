import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createActuatorClient } from '../src/actuator-client.mjs';
import { readResourceUsage } from '../src/resource-usage-reader.mjs';

const VALUES_BY_REQUEST = {
  '/metrics/process.cpu.usage': 0.125,
  '/metrics/jvm.memory.used?tag=area:heap': 745_545_728,
  '/metrics/jvm.memory.max?tag=area:heap': 1_468_006_398,
};

const fakeFetch = async (url) => {
  const path = url.slice(url.indexOf('/metrics/'));
  const value = VALUES_BY_REQUEST[path];
  if (value === undefined) return new Response('{}', { status: 404 });
  return Response.json({ measurements: [{ statistic: 'VALUE', value }], availableTags: [] });
};

test('lê CPU do processo e heap usado/máximo do actuator', async () => {
  const client = createActuatorClient({ baseUrl: 'https://api.test/actuator', fetchImpl: fakeFetch });

  assert.deepEqual(await readResourceUsage(client), {
    cpuUsage: 0.125,
    memoryUsedBytes: 745_545_728,
    memoryMaxBytes: 1_468_006_398,
  });
});
