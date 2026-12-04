export const PERIODS = ['today', '24h', '7d', '30d'];

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Brasil não tem horário de verão desde 2019: São Paulo é UTC−03:00 o ano todo.
const SAO_PAULO_OFFSET_MS = -3 * HOUR_MS;

const ROLLING_PERIOD_MS = {
  '24h': DAY_MS,
  '7d': 7 * DAY_MS,
  '30d': 30 * DAY_MS,
};

export class InvalidPeriodError extends Error {
  constructor(period) {
    super(`Período inválido: ${period}`);
    this.name = 'InvalidPeriodError';
  }
}

export function resolvePeriodStart(period, now) {
  if (period === 'today') return startOfSaoPauloDay(now);
  // hasOwn barra nomes herdados como "constructor", que viriam da query string.
  if (!Object.hasOwn(ROLLING_PERIOD_MS, period)) throw new InvalidPeriodError(period);
  return new Date(now.getTime() - ROLLING_PERIOD_MS[period]);
}

function startOfSaoPauloDay(now) {
  const saoPauloClock = new Date(now.getTime() + SAO_PAULO_OFFSET_MS);
  const midnightAsUtc = Date.UTC(
    saoPauloClock.getUTCFullYear(),
    saoPauloClock.getUTCMonth(),
    saoPauloClock.getUTCDate(),
  );
  return new Date(midnightAsUtc - SAO_PAULO_OFFSET_MS);
}
