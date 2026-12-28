# Confirmación transaccional y fallos de conexión — 2026-11-29

Estado: desarrollo, sin migraciones ni publicación. Refuerzo de la capa DatabaseService.transaction utilizada por los módulos del sistema.

## Riesgo comprobado

PostgreSQL puede resolver COMMIT con command=ROLLBACK cuando una sentencia anterior abortó la transacción y el callback capturó su excepción. Resolver la promesa de COMMIT no demuestra que la escritura quedó confirmada. El servicio devolvía el resultado del callback sin inspeccionar command.

Se reprodujeron con PostgreSQL preview y tablas temporales tres escenarios: restricción de importe, inserción de auditoría inválida y statement_timeout. Antes de la corrección el callback devolvía saved:true aunque PostgreSQL había revertido los datos. Es una debilidad de la infraestructura transaccional demostrada mediante escenarios sintéticos; no prueba que esos falsos éxitos hayan ocurrido en movimientos productivos. No se encontraron bloques catch en los servicios financieros revisados; el refuerzo previene que una futura recuperación local de errores introduzca ese comportamiento.

## Comportamiento nuevo

- Solo se devuelve el resultado cuando PostgreSQL confirma command=COMMIT.
- Un ROLLBACK silencioso genera error; la respuesta no contiene resultados financieros del callback.
- Si la conexión emite error durante el trabajo, no se intenta confirmar; se descarta al liberarla.
- Si COMMIT lanza error, se conserva la excepción original, se intenta rollback y se descarta la conexión incluso si rollback responde. La escritura no se repite automáticamente: ante desconexión, el resultado puede ser incierto y deben conservarse los mecanismos idempotentes existentes.
- Un rollback fallido sigue descartando la conexión y preservando la excepción original.
- La recuperación deliberada con SAVEPOINT/ROLLBACK TO SAVEPOINT continúa permitida; la operación y su auditoría se confirman juntas si PostgreSQL confirma COMMIT.
- Se conservan consultas REPEATABLE READ READ ONLY, límites SQL, aislamiento, permisos y cálculos monetarios.

El callback debe seguir dejando BEGIN/COMMIT/ROLLBACK externos a cargo de DatabaseService; este cambio no convierte SQL arbitrario dentro del callback en un entorno aislado ni impide commits manuales del código interno.

## Evidencia

17 comprobaciones dirigidas aprobadas, sin omitidas: tablas temporales reales y rollback, errores SQL capturados, auditoría, timeouts, savepoints, lectura repetible, restricción diferida al confirmar, pool saturado, desconexiones y descarte/reconexión. Los casos de transporte incierto usan un cliente simulado; no se afirma que una desconexión determine si el servidor confirmó.

Logs privados: tmp/transaction-confirmation-before.log (reproducción inicial, incluyó un caso exploratorio de rollback manual fuera del contrato que se retiró), tmp/transaction-confirmation-after.log, tmp/transaction-confirmation-build.log y tmp/transaction-confirmation-lint.log. Compilación y lint backend aprobados.

Regresión general final: 520 pruebas backend aprobadas, sin fallos ni omitidas (tmp/transaction-confirmation-full.log). Incluye concurrencia real de ediciones/anulaciones, turnos y traspasos. Cinco recorridos de liquidación de pendientes y recuperación del registro múltiple en ambas resoluciones aprobados con APIs sintéticas; conservan la referencia idempotente y no duplican efectos simulados. No se realizaron pruebas ni cambios en producción; los controles externos, las mediciones de capacidad y el checklist completo siguen abiertos.
