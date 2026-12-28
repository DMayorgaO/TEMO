# Vigencia de sesión durante operaciones transaccionales — 2026-11-30

Estado: desarrollo. Sin migraciones ni publicación.

## Alcance

Continúa la comprobación de caducidad durante la lectura de identidad del 29 de noviembre. Una petición autenticada puede esperar después por el pool, BEGIN o un bloqueo SQL. Este bloque vuelve a revisar su plazo antes de confirmar las operaciones que usan DatabaseService.transaction.

## Implementación

Un contexto AsyncLocalStorage independiente por petición HTTP conserva únicamente la expiración del token ya verificado por AuthService. No toma el plazo del cuerpo, URL, cabeceras personalizadas ni reloj del navegador. Si se enlaza otra expiración dentro de la misma petición, solo puede acortarse. Solicitudes simultáneas y rutas públicas tienen contextos independientes; trabajos internos sin sesión HTTP mantienen su comportamiento.

DatabaseService comprueba el plazo antes de solicitar una conexión, al recibirla, después de BEGIN y después del callback, antes de enviar COMMIT. Si venció, responde 401 y aplica rollback; datos, auditoría y recibo transaccional se revierten juntos. No repite el callback ni cambia la referencia idempotente. El pool queda utilizable.

No hay comprobación posterior que transforme un COMMIT confirmado en falso error. Si la sesión vence mientras un COMMIT ya enviado está ejecutándose, se conserva su resultado real. Los errores de transporte continúan siendo potencialmente inciertos y requieren conciliación; el bloque anterior conserva descarte de conexiones y ausencia de repetición automática.

La duración de 13 horas, los avisos 15/5 minutos, la recuperación temporal del formulario, permisos por rol/sucursal/turno, revalidación de versión y controles financieros permanecen intactos.

## Pruebas

28 comprobaciones dirigidas aprobadas (11 nuevas más 17 de confirmación/resiliencia), sin omitidas:

- Contextos concurrentes, no extensión del plazo y exclusión de valores inválidos.
- Enlace del plazo exclusivamente tras validar el token; token alterado rechazado.
- Espera real del pool y espera comprobada en pg_locks entre dos conexiones SQL.
- Rollback de tablas temporales sintéticas de operación, auditoría y recibo; sesión nueva confirma exactamente una fila en cada una.
- HTTP real Nest/Express con tokens sintéticos firmados: una petición vence y otra confirma, sin interferencia; una cabecera con expiración falsa no modifica el resultado; ruta pública no hereda el plazo.
- Vencimiento después de BEGIN impide ejecutar el callback. COMMIT confirmado no se declara fallido retroactivamente.

El reloj de expiración está controlado en las pruebas; las conexiones y los bloqueos SQL son reales. La primera ejecución contra el build previo mostró la ausencia del enlace de plazo, pero la base preview estaba detenida y esa ejecución NO acredita la reproducción SQL. Luego se inició con el lanzador conservando datos y se ejecutaron las pruebas completas.

Evidencia privada: tmp/session-operation-before.log, tmp/session-operation-after.log, tmp/session-operation-directed.log, tmp/session-operation-full.log, tmp/session-operation-lint.log y tmp/session-operation-development.log. Compilación de desarrollo y lint backend correctos.

## Límites

Este control cubre transacciones ejecutadas mediante DatabaseService.transaction dentro de una petición HTTP autenticada. No convierte todas las consultas autónomas db.query en transacciones ni añade revisión de caducidad a cada sentencia SQL. No cancela activamente una consulta o espera de pool al vencer el token; los límites SQL/pool existentes continúan vigentes. No sustituye identidad vigente, autorización del registro, recibos ni auditoría obligatoria. No demuestra cambios ni incidentes en producción.

Regresión general final: 545 pruebas backend aprobadas, sin fallos ni omitidas. Recorridos sintéticos de recuperación del registro múltiple en ambas resoluciones y cinco modalidades de liquidación/repetición manual aprobados; conservan la referencia y no duplican efectos simulados. Web local y API health respondieron HTTP 200. El checklist general de seguridad sigue abierto.
