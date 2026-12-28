# Inventario de acceso HTTP de TEMO

Generado desde controladores compilados y política revisada. Regenerar: `node scripts/check-route-policies.cjs --write-doc`.

Cada GET incluye HEAD implícito de Express. La clasificación acredita la frontera HTTP, no permisos SQL por registro (SEG-02). Roles: JEFA = Administrador; OTRO = perfil vigente sin acceso operativo. «básica» permite cambio obligatorio; HEAD de /auth/me mantiene las restricciones actuales del guard global.

Las rutas públicas de autenticación validan credenciales/desafíos en el servicio; pública no significa operación libre. OPTIONS preflight se gestiona por CORS, no por un controlador de negocio. Rutas desconocidas conservan 404; ninguna ruta se habilita por este inventario.

Parámetros con lista cerrada existente: escritura de catálogos admite roles/users/banks/branches/accounts/movements/commissions; exportación admite esos recursos y audit. Otros recursos se rechazan (400), no son rutas habilitadas pendientes de asignar un rol. Traspasos admite accept/reject/cancel, además de comprobar actor y estado. SEG-02 debe contrastar estas listas con los servicios y sus casos negativos.

## Categorías y evidencia existente

- **public**: Estado básico público; health realiza una consulta de conectividad. Evidencia relacionada: [http-boundary.test.cjs](../backend/tests/http-boundary.test.cjs).
- **auth**: Identidad propia y autenticación; límites, MFA y auditoría en servicios. Evidencia relacionada: [strict-session-security.test.cjs](../backend/tests/strict-session-security.test.cjs), [account-operation-boundary.test.cjs](../backend/tests/account-operation-boundary.test.cjs).
- **reference**: Referencia autenticada sin revalidación sensible final; no autoriza movimientos. Evidencia relacionada: [catalogs-http-permissions.test.cjs](../backend/tests/catalogs-http-permissions.test.cjs).
- **sensitive**: Lectura con revalidación de identidad final y captura auxiliar de consulta. Evidencia relacionada: [auxiliary-sensitive-reads.test.cjs](../backend/tests/auxiliary-sensitive-reads.test.cjs), [sensitive-response.test.cjs](../backend/tests/sensitive-response.test.cjs).
- **admin**: Escritura administrativa con validación transaccional y auditoría. Evidencia relacionada: [catalog-mfa-boundary.test.cjs](../backend/tests/catalog-mfa-boundary.test.cjs), [catalogs-http-permissions.test.cjs](../backend/tests/catalogs-http-permissions.test.cjs).
- **financial**: Escritura financiera; revisar alcance, estado, versión, recibos y auditoría en SEG-02. Evidencia relacionada: [financial-http-scope.test.cjs](../backend/tests/financial-http-scope.test.cjs), [financial-mfa-boundary.test.cjs](../backend/tests/financial-mfa-boundary.test.cjs).
- **shift**: Mutación de turno/traspaso o notificación; controles específicos del servicio. Evidencia relacionada: [shifts-http-permissions.test.cjs](../backend/tests/shifts-http-permissions.test.cjs), [shift-mutation-boundary.test.cjs](../backend/tests/shift-mutation-boundary.test.cjs).
- **directory**: Directorio: versión, recibo, identidad y auditoría. Evidencia relacionada: [directory-security.test.cjs](../backend/tests/directory-security.test.cjs).
- **export**: Exportación o solicitud auditada: alcance autorizado, auditoría obligatoria y cupos. Evidencia relacionada: [export-operation-boundary.test.cjs](../backend/tests/export-operation-boundary.test.cjs), [report-capacity-http.test.cjs](../backend/tests/report-capacity-http.test.cjs).

## Rutas

| Método y ruta | Manejador | Acceso HTTP | Categoría | Efectos / alcance por comprobar |
|---|---|---|---|---|
| GET / | AppController.root | Público | public | Sin datos financieros; no escritura de negocio |
| GET /api/auth/me | AuthController.session | JEFA, CAJERO, TRANSFERISTA, OTRO (básica) | auth | Lectura de identidad propia; HEAD no habilita perfil OTRO ni cambio obligatorio |
| GET /api/catalogs/auditoria | CatalogsController.auditoria | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| GET /api/catalogs/auditoria/:id | CatalogsController.auditDetail | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| GET /api/catalogs/auditoria/estado-captura | CatalogsController.auditCapture | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| GET /api/catalogs/cuentas-bancarias | CatalogsController.cuentasBancarias | JEFA, CAJERO, TRANSFERISTA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| GET /api/catalogs/currencies | CatalogsController.currencies | JEFA, CAJERO, TRANSFERISTA | reference | Sin autoridad financiera adicional |
| GET /api/catalogs/entidades-bancarias | CatalogsController.entidadesBancarias | JEFA, CAJERO, TRANSFERISTA | reference | Sin autoridad financiera adicional |
| GET /api/catalogs/monedas | CatalogsController.monedas | JEFA, CAJERO, TRANSFERISTA | reference | Sin autoridad financiera adicional |
| GET /api/catalogs/movimientos-bancarios | CatalogsController.movimientosBancarios | JEFA, CAJERO, TRANSFERISTA | reference | Sin autoridad financiera adicional |
| GET /api/catalogs/operational-entities | CatalogsController.operationalEntities | JEFA, CAJERO, TRANSFERISTA | reference | Sin autoridad financiera adicional |
| GET /api/catalogs/reglas-comisiones | CatalogsController.reglasComisiones | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| GET /api/catalogs/roles | CatalogsController.roles | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| GET /api/catalogs/sucursales | CatalogsController.sucursales | JEFA, CAJERO, TRANSFERISTA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| GET /api/catalogs/usuarios | CatalogsController.usuarios | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| GET /api/directory | DirectoryController.list | JEFA, CAJERO, TRANSFERISTA | sensitive | Lectura compartida autorizada; escritura solo JEFA/CAJERO |
| GET /api/directory/:id | DirectoryController.detail | JEFA, CAJERO, TRANSFERISTA | sensitive | Lectura compartida autorizada; escritura solo JEFA/CAJERO |
| GET /api/dollar-purchases | DollarPurchasesController.list | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| GET /api/health | HealthController.health | Público | public | Sin datos financieros; no escritura de negocio |
| GET /api/shifts | ShiftsController.list | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance de turno/sucursal/actor en servicio |
| GET /api/shifts/:id | ShiftsController.detail | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance de turno/sucursal/actor en servicio |
| GET /api/shifts/:id/handover-candidates | ShiftsController.handoverCandidates | CAJERO | sensitive | Alcance de turno/sucursal/actor en servicio |
| GET /api/shifts/:id/handover-preview | ShiftsController.handoverPreview | CAJERO | sensitive | Alcance de turno/sucursal/actor en servicio |
| GET /api/shifts/access | ShiftsController.access | CAJERO | sensitive | Alcance de turno/sucursal/actor en servicio |
| GET /api/shifts/current | ShiftsController.current | JEFA, CAJERO, TRANSFERISTA | sensitive | GET/HEAD puede inicializar arqueos ACTUAL faltantes; escritura protegida en servicio |
| GET /api/shifts/dashboard | ShiftsController.dashboard | JEFA | sensitive | Alcance de turno/sucursal/actor en servicio |
| GET /api/shifts/handovers | ShiftsController.handoverList | JEFA, CAJERO | sensitive | Alcance de turno/sucursal/actor en servicio |
| GET /api/shifts/notifications | ShiftsController.notifications | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance de turno/sucursal/actor en servicio |
| GET /api/shifts/open | ShiftsController.open | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance de turno/sucursal/actor en servicio |
| GET /api/transactions | TransactionsController.list | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| GET /api/transactions/:id/detail | TransactionsController.detail | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| GET /api/transactions/:id/group-detail | TransactionsController.groupDetail | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| GET /api/transactions/pending | TransactionsController.pending | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| GET /api/transactions/pending/:id/payments | TransactionsController.pendingPayments | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| GET /api/transactions/table | TransactionsController.table | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| GET /api/transfers | TransfersController.list | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| GET /api/transfers/:id | TransfersController.detail | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| GET /api/transfers/context | TransfersController.context | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| HEAD / | AppController.root | Público | public | Sin datos financieros; no escritura de negocio |
| HEAD /api/auth/me | AuthController.session | JEFA, CAJERO, TRANSFERISTA | auth | Lectura de identidad propia; HEAD no habilita perfil OTRO ni cambio obligatorio |
| HEAD /api/catalogs/auditoria | CatalogsController.auditoria | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| HEAD /api/catalogs/auditoria/:id | CatalogsController.auditDetail | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| HEAD /api/catalogs/auditoria/estado-captura | CatalogsController.auditCapture | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| HEAD /api/catalogs/cuentas-bancarias | CatalogsController.cuentasBancarias | JEFA, CAJERO, TRANSFERISTA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| HEAD /api/catalogs/currencies | CatalogsController.currencies | JEFA, CAJERO, TRANSFERISTA | reference | Sin autoridad financiera adicional |
| HEAD /api/catalogs/entidades-bancarias | CatalogsController.entidadesBancarias | JEFA, CAJERO, TRANSFERISTA | reference | Sin autoridad financiera adicional |
| HEAD /api/catalogs/monedas | CatalogsController.monedas | JEFA, CAJERO, TRANSFERISTA | reference | Sin autoridad financiera adicional |
| HEAD /api/catalogs/movimientos-bancarios | CatalogsController.movimientosBancarios | JEFA, CAJERO, TRANSFERISTA | reference | Sin autoridad financiera adicional |
| HEAD /api/catalogs/operational-entities | CatalogsController.operationalEntities | JEFA, CAJERO, TRANSFERISTA | reference | Sin autoridad financiera adicional |
| HEAD /api/catalogs/reglas-comisiones | CatalogsController.reglasComisiones | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| HEAD /api/catalogs/roles | CatalogsController.roles | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| HEAD /api/catalogs/sucursales | CatalogsController.sucursales | JEFA, CAJERO, TRANSFERISTA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| HEAD /api/catalogs/usuarios | CatalogsController.usuarios | JEFA | sensitive | Datos administrativos o sucursales/cuentas según alcance del actor |
| HEAD /api/directory | DirectoryController.list | JEFA, CAJERO, TRANSFERISTA | sensitive | Lectura compartida autorizada; escritura solo JEFA/CAJERO |
| HEAD /api/directory/:id | DirectoryController.detail | JEFA, CAJERO, TRANSFERISTA | sensitive | Lectura compartida autorizada; escritura solo JEFA/CAJERO |
| HEAD /api/dollar-purchases | DollarPurchasesController.list | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| HEAD /api/health | HealthController.health | Público | public | Sin datos financieros; no escritura de negocio |
| HEAD /api/shifts | ShiftsController.list | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance de turno/sucursal/actor en servicio |
| HEAD /api/shifts/:id | ShiftsController.detail | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance de turno/sucursal/actor en servicio |
| HEAD /api/shifts/:id/handover-candidates | ShiftsController.handoverCandidates | CAJERO | sensitive | Alcance de turno/sucursal/actor en servicio |
| HEAD /api/shifts/:id/handover-preview | ShiftsController.handoverPreview | CAJERO | sensitive | Alcance de turno/sucursal/actor en servicio |
| HEAD /api/shifts/access | ShiftsController.access | CAJERO | sensitive | Alcance de turno/sucursal/actor en servicio |
| HEAD /api/shifts/current | ShiftsController.current | JEFA, CAJERO, TRANSFERISTA | sensitive | GET/HEAD puede inicializar arqueos ACTUAL faltantes; escritura protegida en servicio |
| HEAD /api/shifts/dashboard | ShiftsController.dashboard | JEFA | sensitive | Alcance de turno/sucursal/actor en servicio |
| HEAD /api/shifts/handovers | ShiftsController.handoverList | JEFA, CAJERO | sensitive | Alcance de turno/sucursal/actor en servicio |
| HEAD /api/shifts/notifications | ShiftsController.notifications | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance de turno/sucursal/actor en servicio |
| HEAD /api/shifts/open | ShiftsController.open | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance de turno/sucursal/actor en servicio |
| HEAD /api/transactions | TransactionsController.list | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| HEAD /api/transactions/:id/detail | TransactionsController.detail | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| HEAD /api/transactions/:id/group-detail | TransactionsController.groupDetail | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| HEAD /api/transactions/pending | TransactionsController.pending | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| HEAD /api/transactions/pending/:id/payments | TransactionsController.pendingPayments | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| HEAD /api/transactions/table | TransactionsController.table | JEFA, CAJERO | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| HEAD /api/transfers | TransfersController.list | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| HEAD /api/transfers/:id | TransfersController.detail | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| HEAD /api/transfers/context | TransfersController.context | JEFA, CAJERO, TRANSFERISTA | sensitive | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/auth/change-password | AuthController.changePassword | JEFA, CAJERO, TRANSFERISTA, OTRO (básica) | auth | Credenciales, sesión o perfil propio; efectos y auditoría según operación |
| POST /api/auth/login | AuthController.login | Público | auth | Credenciales, sesión o perfil propio; efectos y auditoría según operación |
| POST /api/auth/logout | AuthController.logout | JEFA, CAJERO, TRANSFERISTA, OTRO (básica) | auth | Credenciales, sesión o perfil propio; efectos y auditoría según operación |
| POST /api/auth/mfa/verify | AuthController.verifyMfa | Público | auth | Credenciales, sesión o perfil propio; efectos y auditoría según operación |
| POST /api/auth/password-recovery/confirm | AuthController.confirmPasswordRecovery | Público | auth | Credenciales, sesión o perfil propio; efectos y auditoría según operación |
| POST /api/auth/password-recovery/request | AuthController.requestPasswordRecovery | Público | auth | Credenciales, sesión o perfil propio; efectos y auditoría según operación |
| POST /api/auth/profile-photo | AuthController.changeProfilePhoto | JEFA, CAJERO, TRANSFERISTA | auth | Credenciales, sesión o perfil propio; efectos y auditoría según operación |
| POST /api/catalogs/:resource | CatalogsController.saveNew | JEFA | admin | Solo recursos administrativos habilitados; recurso desconocido rechazado |
| POST /api/catalogs/auditoria/exportaciones | CatalogsController.auditExport | JEFA, CAJERO | export | Cajero solo apartados operativos; sección/formato se validan |
| POST /api/catalogs/export/:resource | CatalogsController.exportRows | JEFA | export | Solo recursos exportables habilitados; alcance se revalida |
| POST /api/catalogs/usuarios/:id/reset-password | CatalogsController.resetUserPassword | JEFA | admin | Sin autoridad financiera adicional |
| POST /api/catalogs/usuarios/:id/revoke-sessions | CatalogsController.revokeSessions | JEFA | admin | Sin autoridad financiera adicional |
| POST /api/directory | DirectoryController.create | JEFA, CAJERO | directory | Lectura compartida autorizada; escritura solo JEFA/CAJERO |
| POST /api/shifts | ShiftsController.create | JEFA | shift | Estado, actor, turno y concurrencia en servicio |
| POST /api/shifts/:id/cancel-close-request | ShiftsController.cancelClose | CAJERO | shift | Estado, actor, turno y concurrencia en servicio |
| POST /api/shifts/:id/close | ShiftsController.close | JEFA | shift | Estado, actor, turno y concurrencia en servicio |
| POST /api/shifts/:id/close-request | ShiftsController.requestClose | CAJERO | shift | Estado, actor, turno y concurrencia en servicio |
| POST /api/shifts/:id/handover-difference | ShiftsController.handoverDifference | CAJERO | shift | Estado, actor, turno y concurrencia en servicio |
| POST /api/shifts/:id/handovers | ShiftsController.handoverPropose | CAJERO | shift | Estado, actor, turno y concurrencia en servicio |
| POST /api/shifts/:id/open-prepared | ShiftsController.openPrepared | CAJERO | shift | Estado, actor, turno y concurrencia en servicio |
| POST /api/shifts/:id/reject-close | ShiftsController.rejectClose | JEFA | shift | Estado, actor, turno y concurrencia en servicio |
| POST /api/shifts/dashboard/export | ShiftsController.exportDashboard | JEFA | export | Estado, actor, turno y concurrencia en servicio |
| POST /api/shifts/export | ShiftsController.exportRows | JEFA, CAJERO | export | Estado, actor, turno y concurrencia en servicio |
| POST /api/shifts/handovers/:id/:action | ShiftsController.handoverResolve | CAJERO | shift | Acciones habilitadas en controlador; receptor/estado se validan |
| POST /api/shifts/notifications/:id/acknowledge | ShiftsController.acknowledge | JEFA, CAJERO, TRANSFERISTA | shift | Marca notificación propia leída |
| POST /api/transactions/:id/void | TransactionsController.voidTransaction | JEFA, CAJERO | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/transactions/batch | TransactionsController.createBatch | JEFA, CAJERO | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/transactions/batch-draft | TransactionsController.batchDraft | CAJERO | financial | Borrador propio, versión de sesión y turno. Lectura auditada sin contenido |
| POST /api/transactions/edit-draft | TransactionsController.editGroupDraft | JEFA, CAJERO | financial | Borrador de edición vinculado a registro, sesión, turno y versión |
| POST /api/transactions/export | TransactionsController.exportRows | JEFA, CAJERO | export | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/transactions/export-filtered | TransactionsController.exportFiltered | JEFA, CAJERO | export | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/transactions/payment-draft | TransactionsController.paymentDraft | JEFA, CAJERO | financial | Liquidación propia vinculada a pendientes, saldos, método y turno |
| POST /api/transactions/pending/:id/pay | TransactionsController.payPending | JEFA, CAJERO | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/transactions/pending/:id/reopen | TransactionsController.reopenPendingPayment | JEFA, CAJERO | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/transactions/pending/:id/reopen-batch | TransactionsController.reopenPayments | JEFA, CAJERO | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/transactions/pending/pay-batch | TransactionsController.payPendingBatch | JEFA, CAJERO | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/transfers | TransfersController.create | JEFA, CAJERO, TRANSFERISTA | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/transfers/:id/void | TransfersController.void | JEFA, CAJERO, TRANSFERISTA | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |
| POST /api/transfers/draft | TransfersController.transferDraft | JEFA, CAJERO, TRANSFERISTA | financial | Borrador propio de transferencia con sesión y turno vigentes |
| POST /api/transfers/edit-draft | TransfersController.editTransferDraft | JEFA, CAJERO, TRANSFERISTA | financial | Borrador de edición vinculado a registro, sesión, turno y versión |
| PUT /api/catalogs/:resource/:id | CatalogsController.saveExisting | JEFA | admin | Solo recursos administrativos habilitados; recurso desconocido rechazado |
| PUT /api/directory/:id | DirectoryController.update | JEFA, CAJERO | directory | Lectura compartida autorizada; escritura solo JEFA/CAJERO |
| PUT /api/shifts/:id | ShiftsController.update | JEFA | shift | Estado, actor, turno y concurrencia en servicio |
| PUT /api/shifts/:id/account-balances | ShiftsController.saveBalances | JEFA, CAJERO | shift | Estado, actor, turno y concurrencia en servicio |
| PUT /api/shifts/:id/cash-count | ShiftsController.saveCashCount | JEFA, CAJERO | shift | Estado, actor, turno y concurrencia en servicio |
| PUT /api/shifts/:id/closed | ShiftsController.updateClosed | JEFA | shift | Estado, actor, turno y concurrencia en servicio |
| PUT /api/transactions/:id | TransactionsController.update | JEFA, CAJERO | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |
| PUT /api/transactions/:id/group | TransactionsController.updateGroup | JEFA, CAJERO | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |
| PUT /api/transfers/:id | TransfersController.update | JEFA, CAJERO, TRANSFERISTA | financial | Alcance por actor/sucursal/turno/registro y estado en servicio |

Responsable técnico: desarrollo; responsable de decisiones de permisos: titular. Estado de todas las filas: inventariadas y comprobadas en frontera HTTP; cobertura de servicio/SQL y sus límites: consultar MATRIZ_PERMISOS_SEG02.md y la ruta de seguridad vigente. No son rutas nuevas ni permisos nuevos.
