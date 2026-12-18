import { createMetricsRepository } from '../../src/metrics-repository.mjs';
import { createNeonQuery } from '../../src/neon-query.mjs';
import { handleProductsRequest } from '../../src/products-handler.mjs';
import { PRODUCTS } from '../../src/products.mjs';

export default async () =>
  handleProductsRequest({
    products: PRODUCTS,
    repository: createMetricsRepository(createNeonQuery(process.env.DATABASE_URL)),
  });

export const config = { path: '/api/products' };
