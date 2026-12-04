import { TRACKED_ROUTE_GROUPS, isErrorStatus } from './tracked-routes.mjs';

const FIRST_SERVER_ERROR_STATUS = 500;

export function buildSummary({ lastCollectedAt, routeStatusRows, statusRows, hourlyRows }) {
  return {
    lastCollectedAt,
    groups: buildGroups(routeStatusRows),
    errors: buildErrors(statusRows, routeStatusRows),
    hourly: buildHourly(hourlyRows),
  };
}

function buildGroups(routeStatusRows) {
  return TRACKED_ROUTE_GROUPS.map(({ id, title, routes }) => ({
    id,
    title,
    routes: routes.map(({ uri, label }) => {
      const statuses = routeStatusRows
        .filter((row) => row.uri === uri && row.total > 0)
        .map(({ status, total }) => ({ status, total }));
      return {
        uri,
        label,
        total: sumTotals(statuses),
        errorTotal: sumTotals(statuses.filter((row) => isErrorStatus(row.status))),
        statuses,
      };
    }),
  }));
}

function buildErrors(statusRows, routeStatusRows) {
  return {
    clientErrorTotal: sumTotals(statusRows.filter((row) => statusClass(row.status) === 'clientError')),
    serverErrorTotal: sumTotals(statusRows.filter((row) => statusClass(row.status) === 'serverError')),
    rows: routeStatusRows
      .filter((row) => isErrorStatus(row.status) && row.total > 0)
      .sort((first, second) => second.total - first.total),
  };
}

function buildHourly(hourlyRows) {
  const hours = new Map();
  for (const { hour, status, total } of hourlyRows) {
    if (!hours.has(hour)) hours.set(hour, { hour, success: 0, clientError: 0, serverError: 0 });
    hours.get(hour)[statusClass(status)] += total;
  }
  return [...hours.values()];
}

function statusClass(status) {
  if (!isErrorStatus(status)) return 'success';
  return Number(status) >= FIRST_SERVER_ERROR_STATUS ? 'serverError' : 'clientError';
}

function sumTotals(rows) {
  return rows.reduce((sum, row) => sum + row.total, 0);
}
