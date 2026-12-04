import { createMetricsRepository } from '../../src/metrics-repository.mjs';
import { createNeonQuery } from '../../src/neon-query.mjs';
import { handleSummaryRequest } from '../../src/summary-handler.mjs';

export default async (request) =>
  handleSummaryRequest(request, {
    repository: createMetricsRepository(createNeonQuery(process.env.DATABASE_URL)),
  });

export const config = { path: '/api/summary' };
