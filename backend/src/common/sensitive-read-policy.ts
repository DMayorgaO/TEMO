const sensitiveRoutes = new Set([
  '/api/catalogs/usuarios', '/api/catalogs/roles', '/api/catalogs/cuentas-bancarias',
  '/api/catalogs/auditoria', '/api/catalogs/auditoria/:id',
  '/api/catalogs/auditoria/estado-captura', '/api/catalogs/sucursales', '/api/catalogs/reglas-comisiones',
  '/api/transactions', '/api/transactions/table', '/api/transactions/:id/detail', '/api/transactions/:id/group-detail',
  '/api/transactions/pending', '/api/transactions/pending/:id/payments',
  '/api/shifts', '/api/shifts/current', '/api/shifts/:id', '/api/shifts/dashboard',
  '/api/shifts/open', '/api/shifts/access', '/api/shifts/notifications',
  '/api/shifts/handovers', '/api/shifts/:id/handover-preview', '/api/shifts/:id/handover-candidates',
  '/api/transfers', '/api/transfers/:id', '/api/transfers/context', '/api/directory', '/api/directory/:id',
  '/api/dollar-purchases',
]);

export const isSensitiveRead = (method: string, route: string) =>
  (method === 'GET' || method === 'HEAD') && sensitiveRoutes.has(route);
