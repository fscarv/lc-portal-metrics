import { createActuatorClient } from '../../src/actuator-client.mjs';
import { actuatorClientOptions } from '../../src/config.mjs';
import { readResourceUsage } from '../../src/resource-usage-reader.mjs';
import { createMetricsRepository } from '../../src/metrics-repository.mjs';
import { createNeonQuery } from '../../src/neon-query.mjs';
import { handleSummaryRequest } from '../../src/summary-handler.mjs';

export default async (request) =>
  handleSummaryRequest(request, {
    repository: createMetricsRepository(createNeonQuery(process.env.DATABASE_URL)),
    readResources: (product) => readResourceUsage(createActuatorClient(actuatorClientOptions(product))),
  });

export const config = { path: '/api/summary' };
