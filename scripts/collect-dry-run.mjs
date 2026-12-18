// Lê o actuator real e mostra o que seria gravado, sem tocar no banco.
// Uso: npm run collect:dry-run -- --product lcpass   (padrão: portal)
import { parseArgs } from 'node:util';
import { createActuatorClient } from '../src/actuator-client.mjs';
import { readActuatorSnapshot } from '../src/snapshot-reader.mjs';
import { actuatorClientOptions } from '../src/config.mjs';
import { DEFAULT_PRODUCT_ID, findProduct } from '../src/products.mjs';
import { trackedUris } from '../src/tracked-routes.mjs';

const { values } = parseArgs({ options: { product: { type: 'string', default: DEFAULT_PRODUCT_ID } } });
const product = findProduct(values.product);
if (!product) throw new Error(`Produto desconhecido: ${values.product}`);

let requestCount = 0;
const countingFetch = (url, options) => {
  requestCount++;
  return fetch(url, options);
};

const startedAt = Date.now();
const snapshot = await readActuatorSnapshot(
  createActuatorClient({ ...actuatorClientOptions(product), fetchImpl: countingFetch }),
  { trackedUris: trackedUris(product.routeGroups) },
);

console.log(`${product.name} — uptime: ${(snapshot.uptimeSeconds / 3600).toFixed(1)} h`);
console.table(snapshot.statusTotals);
console.table(snapshot.routeStatusTotals);
console.log(`${requestCount} chamadas ao actuator em ${Date.now() - startedAt} ms`);
