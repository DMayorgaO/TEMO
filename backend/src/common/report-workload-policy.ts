// Per Node process. Exports also count against the general report slots.
export const reportLimits = Object.freeze({
  readsPerActor: 4,
  readsPerProcess: 16,
  exportsPerActor: 2,
  exportsPerWindow: 30,
  exportWindowMs: 60000,
  trackedExportActors: 1000,
});

// Match server route templates, never user-supplied URLs or query parameters.
const exportRoutes = new Set([
  '/api/transactions/export', '/api/transactions/export-filtered', '/api/shifts/export',
  '/api/shifts/dashboard/export', '/api/catalogs/export/:resource', '/api/catalogs/auditoria/exportaciones',
]);
const readRoutes = new Set([
  '/api/transactions', '/api/transactions/table', '/api/transactions/pending',
  '/api/shifts/dashboard', '/api/dollar-purchases',
]);

export const isExportRequest = (method: string, route: string) => method === 'POST' && exportRoutes.has(route);
export const isReportWorkload = (method: string, route: string) =>
  isExportRequest(method, route) || ((method === 'GET' || method === 'HEAD') && readRoutes.has(route));
