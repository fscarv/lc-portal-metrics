// Simula o actuator: responde a partir de { uptimeSeconds, statuses: { [status]: { [uri]: count } } }.
export function createFakeActuatorFetch(fixture, { failWhen = () => false } = {}) {
  const requestedUrls = [];

  const fetchImpl = async (url) => {
    requestedUrls.push(url);
    if (failWhen(url)) return jsonResponse({ error: 'indisponível' }, 503);

    const parsedUrl = new URL(url);
    if (parsedUrl.pathname.endsWith('/metrics/process.uptime')) {
      return jsonResponse(metric([{ statistic: 'VALUE', value: fixture.uptimeSeconds }], []));
    }
    const tags = Object.fromEntries(parsedUrl.searchParams.getAll('tag').map(splitTag));
    return jsonResponse(requestsMetric(fixture.statuses, tags));
  };

  return { fetchImpl, requestedUrls };
}

function requestsMetric(statuses, { status, uri }) {
  if (status && uri) return metric(count(statuses[status]?.[uri] ?? 0), []);
  if (status) {
    const urisCount = statuses[status];
    return metric(count(sum(Object.values(urisCount))), [{ tag: 'uri', values: Object.keys(urisCount) }]);
  }
  const total = sum(Object.values(statuses).flatMap((urisCount) => Object.values(urisCount)));
  return metric(count(total), [{ tag: 'status', values: Object.keys(statuses) }]);
}

const splitTag = (tag) => {
  const separator = tag.indexOf(':');
  return [tag.slice(0, separator), tag.slice(separator + 1)];
};
const sum = (values) => values.reduce((total, value) => total + value, 0);
const count = (value) => [{ statistic: 'COUNT', value }, { statistic: 'TOTAL_TIME', value: 1.5 }];
const metric = (measurements, availableTags) => ({ name: 'metric', measurements, availableTags });
const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
