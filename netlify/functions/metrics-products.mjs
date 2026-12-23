import { databaseOptions } from '../../src/config.mjs';
import { createMetricsRepository } from '../../src/metrics-repository.mjs';
import { withPostgresQuery } from '../../src/postgres-query.mjs';
import { handleProductsRequest } from '../../src/products-handler.mjs';
import { PRODUCTS } from '../../src/products.mjs';

export default async () =>
  withPostgresQuery(databaseOptions(), (runQuery) =>
    handleProductsRequest({ products: PRODUCTS, repository: createMetricsRepository(runQuery) }),
  );

export const config = { path: '/api/products' };
