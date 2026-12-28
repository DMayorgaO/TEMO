# MFA vigente durante cambios administrativos

Fecha: 2026-11-30. Estado: solo desarrollo, sin migraciones ni publicación.

## Alcance y comportamiento

El guard de autenticación ya exige MFA para la sesión del Administrador. La revalidación transaccional de Catálogos comprobaba usuario, rol, versión exacta y cambio obligatorio de contraseña, pero no comprobaba nuevamente la existencia del enrolamiento MFA. Este bloque refuerza esa segunda frontera; no implica que una petición anónima pudiera modificar catálogos.

`CatalogsService.lockIdentityAdministration` conserva el orden de bloqueo administrativo e identidad existente. Después comprueba el enrolamiento con una consulta independiente y `FOR SHARE`, sin leer el secreto cifrado. La sentencia posterior observa el estado después de las esperas de identidad. Si la fila fue eliminada, rechaza con el mensaje administrativo genérico existente; si está presente, la conserva hasta finalizar la transacción que incluye la modificación y su auditoría obligatoria.

Cobertura: crear/editar usuarios, roles, bancos, sucursales, cuentas, movimientos y comisiones; restablecer contraseñas de cajeros y revocar sesiones. No solicita otro código al usuario, no cambia tasas, importes, permisos de otros perfiles, límites ni duración de sesión. Tampoco exige MFA a cajeros o transferistas.

## Evidencia

- Nueva suite `backend/tests/catalog-mfa-boundary.test.cjs`: 13 comprobaciones con PostgreSQL preview y datos sintéticos. Antes de corregir fallaron las 13; después aprobaron todas.
- Matriz de nueve familias de escritura sin MFA: rechazo antes de modificar o producir auditoría de éxito. Enrolamiento vigente permite guardar; retirarlo impide editar con la misma identidad y versión, sin cambiar el registro existente.
- Dos conexiones SQL independientes verifican eliminación concurrente: espera real observada en `pg_locks`, rechazo tras confirmar la eliminación y ausencia de cambio/auditoría. En sentido contrario, la eliminación recibe timeout de bloqueo mientras la operación mantiene su transacción; al terminar puede continuar.
- 73 pruebas dirigidas aprobadas, incluyendo identidad, recuperación, catálogos financieros, sesión, revocación y reversión por fallo de auditoría. Las fixtures administrativas válidas ahora incluyen enrolamiento sintético, sin credenciales utilizables.
- 31 pruebas repetidas con rol SQL restringido: matriz nueva y regresiones transaccionales de catálogos. Los dos casos entre conexiones se ejecutan con el rol normal de preview; no se presentan como pruebas restringidas.
- Compilación y lint backend aprobados. Regresión general: 592 pruebas backend aprobadas, sin fallos ni omitidas (`tmp/catalog-mfa-full.log`).

Las pruebas ordinarias revierten una transacción exterior. Los escenarios concurrentes crean únicamente actores sintéticos identificados y los eliminan al terminar; las escrituras de catálogo se revierten. No se usan sesiones ni movimientos de producción.

## Límites

Esta comprobación acredita existencia y estabilidad del enrolamiento durante las escrituras administrativas; la validación criptográfica del código MFA sigue siendo responsabilidad de autenticación. No descifra secretos ni sustituye esa validación. Añade una consulta breve por escritura de Catálogos; no se afirma una medición de capacidad productiva.

Las demás familias de escrituras conservan sus controles actuales. Este bloque no declara terminada la matriz completa de permisos ni los pendientes de infraestructura, retención o alertas externas. Los cambios acumulados siguen locales y requieren autorización para publicar.
