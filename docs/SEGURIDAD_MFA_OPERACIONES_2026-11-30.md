# MFA administrativo en operaciones financieras y Directorio

Fecha: 2026-11-30. Solo desarrollo; sin migraciones ni publicación.

## Resultado

La revalidación común `validateFinancialActor` exige ahora que el Administrador conserve su enrolamiento MFA dentro de la transacción. Primero conserva la comprobación y bloqueo de usuario, rol, versión exacta y cambio obligatorio de contraseña; después consulta y bloquea el enrolamiento, sin recuperar su secreto.

La lógica se comparte con Catálogos mediante `lockAdministrativeMfa`. Cajeros y transferistas no necesitan enrolamiento ni ejecutan una consulta MFA adicional. No se solicita otro código al Administrador durante cada operación: la verificación del código sigue en autenticación.

Cobertura de la frontera común:

- Creación, edición, anulación y edición de grupos de transacciones.
- Liquidaciones individuales y múltiples de pendientes y las demás escrituras que llaman a `validateFinancialActor`.
- Creación, edición y anulación de transferencias.
- Creación y edición del Directorio.
- Apertura administrativa, correcciones, cierre y rechazo de cierre de turnos, y otras escrituras de turnos que usan ese control.

La comprobación ocurre antes de buscar un recibo financiero: retirar el enrolamiento también impide recuperar el resultado de una solicitud antigua. Con acceso vigente, el mismo identificador devuelve el resultado original sin ejecutar de nuevo el trabajo; cambiar el contenido de ese identificador sigue produciendo conflicto. Las operaciones sin identificador opcional también pasan por el control.

Este refuerzo no significa que antes se aceptaran peticiones anónimas o sesiones administrativas sin MFA en el guard. Protege la frontera transaccional frente a cambios posteriores a la validación inicial. Los permisos por registro, sucursal y turno, las tasas, importes, auditorías y recibos conservan sus controles existentes.

## Verificación

- Nueva suite `financial-mfa-boundary.test.cjs`: el ensayo inicial detectó 13 fallos y un caso correcto antes del cambio. La versión final contiene 15 comprobaciones aprobadas: once clases de recibos, perfiles operativos sin MFA, ausencia de referencia, fallo de consulta y ocho llamadas a servicios reales rechazadas antes de modificar datos. Los callbacks de la matriz de recibos son sintéticos; no se presentan como once flujos financieros completos.
- Nueva prueba en `shift-mutation-boundary.test.cjs`: retirar MFA bloquea crear/corregir/cerrar/rechazar turnos con el Administrador; arqueos, saldos y auditoría quedan intactos. El cajero sigue guardando su conteo correctamente.
- Regresión general: **606 pruebas backend aprobadas**, sin fallos ni omitidas (`tmp/financial-mfa-full.log`). Esta ejecución precede a las dos comprobaciones finales adicionales anteriores.
- Después de completar esas comprobaciones y las fixtures: **78 pruebas dirigidas aprobadas**, sin omisiones, incluyendo turnos, inicialización, sesiones estrictas y concurrencia MFA de Catálogos (`tmp/financial-mfa-final-directed.log`).
- **48 comprobaciones con rol SQL restringido aprobadas**, sin omisiones: nueva matriz, Directorio y mutaciones de turnos (`tmp/financial-mfa-restricted-final.log`). Los ensayos entre conexiones independientes se ejecutaron con el rol normal de preview y no se cuentan como restringidos.
- Las dos carreras SQL de Catálogos vuelven a comprobar el helper compartido: eliminación confirmada durante la espera impide autorizar; una operación autorizada retiene el enrolamiento hasta terminar. La evidencia es específica de este bloqueo compartido, no una prueba de todos los órdenes de bloqueo posibles del sistema.
- Build y lint backend aprobados. Las fixtures válidas de usuarios sintéticos ahora incluyen un enrolamiento de prueba sin credenciales utilizables. Se conserva rollback exterior o limpieza explícita de los escenarios concurrentes.

## Límites

No se descifra ni se valida de nuevo un código MFA en cada escritura. Se comprueba la existencia y estabilidad del enrolamiento; la comprobación criptográfica y la firma del token permanecen en autenticación. La caducidad antes de COMMIT conserva la protección del contexto de sesión ya implementado.

Hay una consulta adicional por revalidación de Administrador, sin cambios en las consultas de los otros perfiles. No se afirma haber medido capacidad productiva ni completado la matriz general de permisos, infraestructura, retención o alertas externas. Todo continúa local y pendiente de autorización de publicación.
