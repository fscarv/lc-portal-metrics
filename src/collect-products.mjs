import { runCollection } from './run-collection.mjs';

export class ProductCollectionError extends Error {
  constructor(failures) {
    super(`Coleta abortada para: ${failures.map(({ productId }) => productId).join(', ')}`);
    this.name = 'ProductCollectionError';
    this.failures = failures;
  }
}

// Cada produto coleta por conta própria: um actuator fora do ar não descarta a coleta dos outros.
export async function collectProducts({ products, createActuatorClient, repository }) {
  const settled = await Promise.allSettled(
    products.map(async (product) =>
      runCollection({ product, actuatorClient: createActuatorClient(product), repository }),
    ),
  );

  const collected = [];
  const failures = [];
  settled.forEach((outcome, index) => {
    const productId = products[index].id;
    if (outcome.status === 'fulfilled') collected.push({ productId, ...outcome.value });
    else failures.push({ productId, error: outcome.reason });
  });
  return { collected, failures };
}
