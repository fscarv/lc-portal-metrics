import { readActuatorSnapshot } from './snapshot-reader.mjs';
import { computeIncrements } from './increment-calculator.mjs';

// Prefixos separam as chaves de status ("404") das de rota ("/api/x 404") num mesmo Map.
const statusKey = (status) => `status|${status}`;
const routeKey = (uri, status) => `route|${uri} ${status}`;

export async function runCollection({ actuatorClient, repository }) {
  const snapshot = await readActuatorSnapshot(actuatorClient);
  const latest = await repository.getLatestCollection();

  const { restartDetected, increments } = computeIncrements({
    previous: latest && {
      uptimeSeconds: latest.uptimeSeconds,
      totals: totalsFromLatest(latest),
    },
    current: {
      uptimeSeconds: snapshot.uptimeSeconds,
      totals: totalsFromSnapshot(snapshot),
    },
  });

  const collectionId = await repository.saveCollection({
    uptimeSeconds: snapshot.uptimeSeconds,
    restartDetected,
    statusCounts: snapshot.statusTotals.map(({ status, total }) => ({
      status,
      cumulativeTotal: total,
      increment: increments.get(statusKey(status)),
    })),
    routeStatusCounts: snapshot.routeStatusTotals.map(({ uri, status, total }) => ({
      uri,
      status,
      cumulativeTotal: total,
      increment: increments.get(routeKey(uri, status)),
    })),
  });

  return { collectionId, restartDetected, routeCount: snapshot.routeStatusTotals.length };
}

function totalsFromSnapshot(snapshot) {
  return new Map([
    ...snapshot.statusTotals.map(({ status, total }) => [statusKey(status), total]),
    ...snapshot.routeStatusTotals.map(({ uri, status, total }) => [routeKey(uri, status), total]),
  ]);
}

function totalsFromLatest(latest) {
  return new Map([
    ...[...latest.statusTotals].map(([status, total]) => [statusKey(status), total]),
    ...[...latest.routeStatusTotals].map(([key, total]) => [`route|${key}`, total]),
  ]);
}
