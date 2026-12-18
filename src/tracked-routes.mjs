const FIRST_ERROR_STATUS = 400;

export function trackedUris(routeGroups) {
  return new Set(routeGroups.flatMap((group) => group.routes.map((route) => route.uri)));
}

export function isErrorStatus(status) {
  return Number(status) >= FIRST_ERROR_STATUS;
}
