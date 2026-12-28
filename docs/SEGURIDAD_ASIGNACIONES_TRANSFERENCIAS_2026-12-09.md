# SEG-02F4B — Concurrencia de asignaciones de transferencias

Fecha: 2026-12-09, Managua. Primer punto de F4B terminado en desarrollo; F4B/F4/SEG-02 siguen Avanzados. No publicado.

## Problema reproducido y corrección

La creación/edición de transferencias consultaba cuenta, moneda y asignación sin coordinar esa lectura con la transacción administrativa que las modifica. Con dos conexiones reales, las 32 combinaciones iniciales no esperaron al cambio de catálogo y pudieron validar la configuración anterior. El ensayo previo al arreglo falló en la comprobación de espera real de PostgreSQL.

`TransfersService.create/update` adquieren ahora `pg_advisory_xact_lock_shared(741260810)` al principio de la transacción, antes de los bloqueos de identidad/turno. Catálogos ya usa la contraparte exclusiva antes de modificar cuentas y sucursales. Una vez termina la espera, la identidad y la asignación se comprueban sobre el estado confirmado; el bloqueo se conserva hasta finalizar la transacción financiera. No se modifica la clave de coordinación ni se introduce una migración.

La validación digital exige además sucursal activa. Una cuenta de otra sucursal, una cuenta inactiva o una sucursal inactiva rechazan la operación; una cuenta global y una cuenta válidamente asignada siguen permitidas. Los titulares compartidos no se excluyen entre sí: otras transferencias pueden obtener el mismo bloqueo compartido. Se conserva el control de versión, el recibo idempotente, la auditoría y la autorización existentes.

Esta coordinación usa el protocolo administrativo de TEMO, no pretende bloquear SQL externo que lo omita. También puede esperar brevemente por las operaciones de identidad/MFA que usan esa clave exclusiva; no se midió capacidad ni se afirma que resuelva rendimiento. El orden de adquisición es previo a identidad/turno, coherente con los escritores administrativos. No se cambió la anulación: conserva su autorización y reversión existentes.

## Evidencia

Nuevo `backend/tests/transfer-assignment-concurrency.test.cjs`, con PostgreSQL preview fijo en loopback, datos sintéticos propios y dos conexiones. Los servicios financieros son reales; la conexión administradora reproduce el protocolo de exclusión del catálogo y modifica las filas sintéticas dentro de su transacción.

- 32 escenarios: crear/editar × NIO/USD × cuenta asignada/global × reasignación ajena, cuenta inactiva, sucursal inactiva o cambio compatible. La espera se comprueba con `pg_blocking_pids`, no con un retraso supuesto. Los cambios compatibles ensayan asignada→global y global→asignada a la sucursal correcta.
- Dos escenarios adicionales: la protección sigue presente después de completar los efectos y antes de terminar la transacción; impide la contraparte exclusiva, permite otra compartida y se libera al finalizar.
- Con la prueba contenedora: **35 comprobaciones aprobadas** en normal y con rol SQL restringido. Los trabajadores restringidos no tienen privilegios de superusuario ni de mantenimiento; preparación/limpieza usa la conexión local de ensayo.

El trabajador revierte sus operaciones al terminar cada ensayo, incluso las permitidas. Se comprueba rechazo o resultado permitido, estado original, movimientos y ausencia de recibo persistido; no se presenta esta reversión de fixture como una prueba de COMMIT exitoso. La regresión relacionada conserva pruebas de efectos reales, idempotencia, edición/anulación y concurrencia con su aislamiento propio. Los fixtures compartidos mínimos se confirman para ser visibles entre conexiones y se eliminan al finalizar.

La selección amplia pasó **1.362 comprobaciones**, sin fallos ni omitidas: las 35 nuevas más **1.327 regresiones** de `financial-http-scope`, `transfer-change-security`, `transfer-write-concurrency`, `catalog-session-security`, `financial-catalog-audit` y `financial-mfa-boundary`. Después se afinó únicamente el caso compatible del ensayo y se repitieron sus 35 comprobaciones en normal/restringido, ambas aprobadas. No sumar las repeticiones como casos distintos.

Build backend/frontend, inventario obligatorio de rutas y lint aprobados. Continúa la advertencia conocida del bundle frontend superior a 500 kB. Sin cambios visuales ni recorrido de navegador nuevo.

Logs privados: `tmp/seg02f4b-before.log`, `tmp/seg02f4b-final.log`, `tmp/seg02f4b-restricted.log`, `tmp/seg02f4b-regression.log`, `tmp/seg02f4b-build.log`, `tmp/seg02f4b-lint.log`. Node portable 22.23.4; `TEMO_TEST_PREVIEW=1`; rol restringido con `TEMO_TEST_RESTRICTED_ROLE=1`. PostgreSQL estaba detenido al inicio: se inició la instancia existente, sin restaurar ni resembrar.

## Continuación exacta

F4B prioridad 1 terminada para creación/edición de transferencia y los cambios administrativos cubiertos. Siguiente: **F4B prioridad 2 — Conversiones y reversión SQL de grupos con liquidación entre monedas y vuelto residual**, con tasas normal/preferencial donde corresponda y conservación de saldos/abonos. Después sigue la conciliación de variantes por ruta (prioridad 3) descrita en [la evidencia de F4A](SEGURIDAD_RUTAS_VARIANTES_2026-12-07.md). No cerrar SEG-02 ni pasar a SEG-03 como si estos puntos estuvieran resueltos.
