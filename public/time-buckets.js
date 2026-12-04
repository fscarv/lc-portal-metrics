const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const DAILY_PERIODS = new Set(['7d', '30d']);

// As chaves já vêm no relógio de São Paulo; tratá-las como UTC só serve para andar hora a hora.
const HOURLY = {
  stepMs: HOUR_MS,
  keyOf: (hour) => hour,
  toKey: (time) => new Date(time).toISOString().slice(0, 13) + ':00',
  labelOf: (key) => `${key.slice(11, 13)}h`,
};

const DAILY = {
  stepMs: DAY_MS,
  keyOf: (hour) => hour.slice(0, 10),
  toKey: (time) => new Date(time).toISOString().slice(0, 10),
  labelOf: (key) => `${key.slice(8, 10)}/${key.slice(5, 7)}`,
};

export function buildTimeBuckets(hourly, period) {
  if (hourly.length === 0) return [];
  const granularity = DAILY_PERIODS.has(period) ? DAILY : HOURLY;

  const totalsByKey = new Map();
  for (const point of hourly) {
    const key = granularity.keyOf(point.hour);
    const totals = totalsByKey.get(key) ?? { success: 0, clientError: 0, serverError: 0 };
    totals.success += point.success;
    totals.clientError += point.clientError;
    totals.serverError += point.serverError;
    totalsByKey.set(key, totals);
  }

  const keys = [...totalsByKey.keys()].sort();
  const buckets = [];
  for (let time = keyTime(keys[0]); time <= keyTime(keys.at(-1)); time += granularity.stepMs) {
    const key = granularity.toKey(time);
    const totals = totalsByKey.get(key) ?? { success: 0, clientError: 0, serverError: 0 };
    buckets.push({ key, label: granularity.labelOf(key), ...totals });
  }
  return buckets;
}

function keyTime(key) {
  return Date.parse(key.length === 10 ? `${key}T00:00Z` : `${key}Z`);
}
