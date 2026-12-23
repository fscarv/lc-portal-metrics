import { createActuatorClient } from '../../src/actuator-client.mjs';
import { createMetricsRepository } from '../../src/metrics-repository.mjs';
import { createNeonQuery } from '../../src/neon-query.mjs';
import { collectProducts, ProductCollectionError } from '../../src/collect-products.mjs';
import { actuatorClientOptions } from '../../src/config.mjs';
import { PRODUCTS } from '../../src/products.mjs';

export default async () => {
  const { collected, failures } = await collectProducts({
    products: PRODUCTS,
    createActuatorClient: (product) => createActuatorClient(actuatorClientOptions(product)),
    repository: createMetricsRepository(createNeonQuery(process.env.DATABASE_URL)),
  });

  for (const result of collected) console.log('Coleta gravada', result);
  for (const { productId, error } of failures) {
    console.error(`Coleta de ${productId} abortada; a próxima cobre o intervalo.`, error);
  }
  if (failures.length > 0) throw new ProductCollectionError(failures);
};

export const config = { schedule: '*/15 * * * *' };
