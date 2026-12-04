const DEFAULT_TIMEOUT_MS = 10_000;
const REQUESTS_METRIC = 'http.server.requests';
const UPTIME_METRIC = 'process.uptime';

export class ActuatorRequestError extends Error {
  constructor(url, reason) {
    super(`Falha ao ler ${url}: ${reason}`);
    this.name = 'ActuatorRequestError';
  }
}

export function createActuatorClient({ baseUrl, fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const metricsUrl = (metricName, tags = []) => {
    const query = tags.map((tag) => `tag=${encodeTag(tag)}`).join('&');
    return `${baseUrl}/metrics/${metricName}${query ? `?${query}` : ''}`;
  };

  const fetchMetric = async (url) => {
    let response;
    try {
      response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      throw new ActuatorRequestError(url, error.message);
    }
    if (!response.ok) throw new ActuatorRequestError(url, `HTTP ${response.status}`);
    return response.json();
  };

  return {
    async getUptimeSeconds() {
      const metric = await fetchMetric(metricsUrl(UPTIME_METRIC));
      return measurement(metric, 'VALUE');
    },

    async getRequestsMetric(tags) {
      const metric = await fetchMetric(metricsUrl(REQUESTS_METRIC, tags));
      return {
        count: measurement(metric, 'COUNT'),
        availableTags: new Map(metric.availableTags.map(({ tag, values }) => [tag, values])),
      };
    },
  };
}

// Só o valor é codificado: o actuator espera "nome:valor" com os dois-pontos literais.
function encodeTag(tag) {
  const separator = tag.indexOf(':');
  return `${tag.slice(0, separator)}:${encodeURIComponent(tag.slice(separator + 1))}`;
}

function measurement(metric, statistic) {
  return metric.measurements.find((item) => item.statistic === statistic)?.value ?? 0;
}
