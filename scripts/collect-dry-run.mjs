// Lê o actuator real e mostra o que seria gravado, sem tocar no banco.
import { createActuatorClient } from '../src/actuator-client.mjs';
import { readActuatorSnapshot } from '../src/snapshot-reader.mjs';
import { actuatorBaseUrl } from '../src/config.mjs';

let requestCount = 0;
const countingFetch = (url, options) => {
  requestCount++;
  return fetch(url, options);
};

const startedAt = Date.now();
const snapshot = await readActuatorSnapshot(
  createActuatorClient({ baseUrl: actuatorBaseUrl(), fetchImpl: countingFetch }),
);

console.log(`Uptime: ${(snapshot.uptimeSeconds / 3600).toFixed(1)} h`);
console.table(snapshot.statusTotals);
console.table(snapshot.routeStatusTotals);
console.log(`${requestCount} chamadas ao actuator em ${Date.now() - startedAt} ms`);
