import { isErrorStatus } from './tracked-routes.mjs';

export function buildPairQueries(urisByStatus, trackedUris) {
  const pairs = [];
  for (const [status, uris] of urisByStatus) {
    for (const uri of uris) {
      if (isErrorStatus(status) || trackedUris.has(uri)) pairs.push({ status, uri });
    }
  }
  return pairs.sort(byStatusThenUri);
}

function byStatusThenUri(first, second) {
  return Number(first.status) - Number(second.status) || first.uri.localeCompare(second.uri);
}
