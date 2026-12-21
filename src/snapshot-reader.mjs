import { buildPairQueries } from './collection-plan.mjs';

const DEFAULT_CONCURRENCY = 10;

export async function readActuatorSnapshot(client, { trackedUris, concurrency = DEFAULT_CONCURRENCY }) {
  const [uptimeSeconds, requestsMetric] = await Promise.all([
    client.getUptimeSeconds(),
    client.getRequestsMetric([]),
  ]);

  const statuses = [...(requestsMetric.availableTags.get('status') ?? [])].sort();
  const statusMetrics = await mapWithConcurrency(statuses, concurrency, (status) =>
    client.getRequestsMetric([`status:${status}`]),
  );

  const urisByStatus = new Map(
    statuses.map((status, index) => [status, statusMetrics[index].availableTags.get('uri') ?? []]),
  );
  const pairs = buildPairQueries(urisByStatus, trackedUris);
  const pairMetrics = await mapWithConcurrency(pairs, concurrency, ({ status, uri }) =>
    client.getRequestsMetric([`status:${status}`, `uri:${uri}`]),
  );

  return {
    uptimeSeconds,
    statusTotals: statuses.map((status, index) => ({ status, total: statusMetrics[index].count })),
    routeStatusTotals: pairs.map(({ uri, status }, index) => ({ uri, status, total: pairMetrics[index].count })),
  };
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await mapper(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}
