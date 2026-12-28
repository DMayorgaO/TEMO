# Exportaciones: MFA después de esperas SQL

Fecha: 2026-11-30. Solo desarrollo; sin publicación ni migración.

## Hallazgo reproducido y corrección

La autorización de exportaciones usa una sentencia CTE para validar y bloquear usuario/rol e insertar la auditoría obligatoria. Aunque esa sentencia comprueba MFA, su instantánea de lectura puede preceder a una espera por el bloqueo del usuario. Con dos conexiones independientes se reprodujo que retirar el enrolamiento durante esa espera permitía continuar con la comprobación antigua.

`recordExportEvent` ahora llama a `lockAdministrativeMfa` después de la sentencia de autorización y antes de confirmar la transacción. La consulta independiente observa el estado posterior a la espera y mantiene el bloqueo compartido del enrolamiento hasta terminar. Si ya no existe o falla la consulta, la exportación no entrega datos y la auditoría se revierte con la transacción.

Se conserva la comprobación inicial como rechazo temprano. La nueva comprobación comparte la política de Catálogos y operaciones financieras; no carga secretos ni solicita otro código. Los cajeros no ejecutan la consulta MFA adicional. No se cambian selección, orden, formatos, totales, límites ni permisos por registros.

## Evidencia

- Cuatro escenarios SQL nuevos fallaron antes de la corrección y aprobaron después. Tres retiran MFA mientras la identidad está bloqueada: selección PDF, solicitud Excel y evento PNG verificado. Se observa la espera real en `pg_locks`; al liberar el bloqueo se exige rechazo y ausencia de auditoría confirmada.
- El cuarto escenario pausa una exportación autorizada antes de COMMIT. La eliminación concurrente del enrolamiento recibe timeout de bloqueo; la auditoría aún no es visible desde otra conexión. Tras COMMIT se observa exactamente un evento y la eliminación puede continuar.
- Estos escenarios usan `DatabaseService` real y un esquema aislado con datos sintéticos que se elimina al terminar. No son pruebas sobre usuarios o archivos productivos ni acreditan todos los órdenes de bloqueo del sistema.
- Una prueba adicional verifica que el rechazo tardío no marque el intento como agrupado: un reintento autorizado se registra y los clics posteriores conservan la agrupación existente. Esa prueba de caché usa mocks y no sustituye los ensayos SQL de rollback.
- 18 comprobaciones de exportación/scope HTTP repetidas con rol SQL restringido aprobadas; los escenarios de concurrencia con esquema aislado usan el rol normal de preview.
- Siete pruebas frontend de contenido y descarga aprobadas. Build y lint backend correctos. Regresión general: **613 pruebas backend aprobadas**, sin fallos ni omitidas (`tmp/export-mfa-wait-full.log`), incluyendo las 39 comprobaciones dirigidas de exportación/tabla con los mocks actualizados.

## Límites

La auditoría confirma autorización o solicitud del servidor; no demuestra que el usuario haya guardado o abierto el archivo. Una eliminación posterior al COMMIT no retira bytes ya entregados. Se mantiene el control de caducidad antes de COMMIT y no se repite automáticamente una escritura ante respuesta incierta.

Se añade una consulta breve a la autorización de exportaciones administrativas, sin afirmar capacidad productiva medida. No se cierra la matriz completa de permisos ni los pendientes externos de infraestructura, retención o alertas.
