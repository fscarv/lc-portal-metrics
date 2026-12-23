import { createActuatorClient } from '../../src/actuator-client.mjs';
import { actuatorClientOptions, databaseOptions } from '../../src/config.mjs';
import { readResourceUsage } from '../../src/resource-usage-reader.mjs';
import { createMetricsRepository } from '../../src/metrics-repository.mjs';
import { withPostgresQuery } from '../../src/postgres-query.mjs';
import { handleSummaryRequest } from '../../src/summary-handler.mjs';

export default async (request) =>
  withPostgresQuery(databaseOptions(), (runQuery) =>
    handleSummaryRequest(request, {
      repository: createMetricsRepository(runQuery),
      readResources: (product) => readResourceUsage(createActuatorClient(actuatorClientOptions(product))),
    }),
  );

export const config = { path: '/api/summary' };
