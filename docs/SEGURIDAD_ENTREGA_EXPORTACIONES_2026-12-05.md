# SEG-02F1 — Entrega de consultas y autorización de exportaciones

Fecha: 2026-12-05, Managua. SEG-02F1 terminado en desarrollo para este alcance; sin publicación. SEG-02F y SEG-02 integral continúan Avanzados.

## Alcance y resultados

- `sensitive-response.test.cjs`: el escenario HTTP existente se amplió a **44 subcasos explícitos**: Administrador, Cajero y Transferista; GET/HEAD; identidad vigente, revocación, cuenta inactiva, contraseña obligatoria, cambio/inactivación de rol, fallo de consulta de identidad y retiro de MFA administrativo.
- `export-session-security.test.cjs`: **80 subcasos nuevos** de autorización/auditoría, combinando tres roles, cuatro apartados (Transacciones, Turnos, Usuarios y gráfica), conteo declarado/verificado, identidad vigente/revocada/contraseña obligatoria y retiro de MFA para Administrador.
- Ambos archivos: **156 comprobaciones aprobadas**, sin fallos ni omisiones, en ejecución normal y repetición con `TEMO_TEST_RESTRICTED_ROLE=1`. Los fixtures transaccionales incorporan el rol restringido; la prueba preexistente de revocación entre conexiones independientes mantiene su rol local de conexión y no se presenta como prueba restringida.
- Regresión relacionada: **64 aprobadas**, sin fallos ni omisiones. Selección total **220 comprobaciones distintas**. No sumar repeticiones como casos nuevos ni confundir los subcasos explícitos con escenarios totalmente inéditos.

Regresión ejecutada: `auth-token`, `auth-inputs`, `auth-session-boundary`, `auth-expiration-boundary`, `session-operation-scope`, `sensitive-read`, `export-security`, `export-operation-boundary`, `export-limit-http`, `export-audit`.

## Garantías y entorno

La prueba HTTP utiliza AuthService/AuthGuard reales, JWT firmado de identidades sintéticas, PostgreSQL preview y los interceptores reales de entrega y auditoría auxiliar. El controlador es un fixture que prepara un informe sintético en `/api/transactions/table`, espera una barrera y después responde. La identidad se modifica después de autenticar y preparar los datos, antes de liberarlos.

Una identidad válida conserva exactamente el informe y totales en GET; HEAD no entrega cuerpo. Las revocaciones/cambios de identidad generan 401 sin el contenido preparado ni evento de lectura exitosa. Un fallo SQL de la revalidación genera 500 sin el informe ni éxito auxiliar. El caso válido sí registra la lectura. Los escenarios se revierten con savepoints; se usan identidades distintas por rol para no confundir agrupación de auditoría con ausencia de evento.

Las exportaciones solo generan el evento permitido por rol/apartado. Cajero puede exportar Transacciones/Turnos; Administrador también apartados administrativos y gráfica. Transferista no adquiere permisos por invocar el helper. Se verifica formato y conteo, y que `filas_declaradas` nunca se presente como `filas_verificadas`, ni viceversa. Los rechazos no agregan auditoría de éxito.

La regresión conserva rechazo de JWT inválidos, contratos de autenticación, sesión/foto/logout bajo revocación, vencimiento tras espera de MFA/recuperación, expiración antes de commit, rollback de auditoría y límites compartidos de exportación. Las pruebas con esquemas SQL aislados y controladores simulados se interpretan según su alcance; no sustituyen todas las rutas y permisos de negocio.

No se encontró un defecto que exigiera cambiar la lógica de aplicación. Solo se ampliaron pruebas y documentación. PostgreSQL local estaba detenido al iniciar; se arrancó la instancia existente sin restaurar ni resembrar. No se hicieron escrituras productivas ni envíos reales de correo.

## Evidencia y límites

Logs privados: `tmp/seg02f1-initial.log`, `tmp/seg02f1-restricted.log`, `tmp/seg02f1-regression.log`, `tmp/seg02f1-build.log`, `tmp/seg02f1-lint.log`. Compilación y lint completos aprobados; inventario de 120 combinaciones método/ruta y 1.200 decisiones de guards conforme. Advertencia existente de tamaño de bundle conservada.

No se probó aquí la autorización del Transferista para el controlador real de Transacciones: el fixture aísla la entrega y deliberadamente permite preparar datos a los tres roles. Tampoco se probó la totalidad de HEAD reales, contenido de archivos descargados o todas las selecciones/exportaciones por sucursal/turno. El test de helpers no sustituye esas pruebas. No se repitió toda la suite ni la matriz financiera de 1.273 casos, porque no cambió código de aplicación.

## Siguientes entregas de SEG-02F

1. **F2 — Autenticación por ruta:** contrastar los ocho manejadores, login/MFA/recuperación/cambio de contraseña, sesión/foto/logout y GET frente a HEAD de `/auth/me`; completar evidencia HTTP/SQL y conservar las excepciones de acceso básico sin ampliarlas por inferencia.
2. **F3 — Lecturas y exportaciones reales:** conciliar HEAD y entrega final con controladores reales; revisar los seis manejadores de exportación, permisos, filtros, selección completa y auditoría. Resolver filas de panel, notificaciones y catálogos todavía por contrastar.
3. **F4 — Variantes financieras y cierre de matriz:** revisar los huecos registrados en A–E (monedas/compensaciones, ABONADO/VENCIDO, ANULADO/PENDIENTE_APERTURA, creación/apertura preparada, referencias y carreras restantes). Cada fila debe tener evidencia adecuada o una excepción explícita pendiente; una excepción sin resolver impide cerrarla.

Siguiente: **SEG-02F2**. La etapa SEG-03 no se adelanta mientras SEG-02 conserve pendientes sin resolver.
