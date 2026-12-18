const DEFAULT_TIMEOUT_MS = 10_000;
const REQUESTS_METRIC = 'http.server.requests';
const UPTIME_METRIC = 'process.uptime';
const PROCESS_CPU_METRIC = 'process.cpu.usage';
const MEMORY_USED_METRIC = 'jvm.memory.used';
const MEMORY_MAX_METRIC = 'jvm.memory.max';
const HEAP_AREA_TAG = 'area:heap';

export class ActuatorRequestError extends Error {
  constructor(url, reason) {
    super(`Falha ao ler ${url}: ${reason}`);
    this.name = 'ActuatorRequestError';
  }
}

export function createActuatorClient({ baseUrl, headers = {}, fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const metricsUrl = (metricName, tags = []) => {
    const query = tags.map((tag) => `tag=${encodeTag(tag)}`).join('&');
    return `${baseUrl}/metrics/${metricName}${query ? `?${query}` : ''}`;
  };

  const fetchMetric = async (url) => {
    let response;
    try {
      response = await fetchImpl(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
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

    async getProcessCpuUsage() {
      const metric = await fetchMetric(metricsUrl(PROCESS_CPU_METRIC));
      return measurement(metric, 'VALUE');
    },

    async getHeapMemory() {
      const [used, max] = await Promise.all([
        fetchMetric(metricsUrl(MEMORY_USED_METRIC, [HEAP_AREA_TAG])),
        fetchMetric(metricsUrl(MEMORY_MAX_METRIC, [HEAP_AREA_TAG])),
      ]);
      return { usedBytes: measurement(used, 'VALUE'), maxBytes: measurement(max, 'VALUE') };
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
