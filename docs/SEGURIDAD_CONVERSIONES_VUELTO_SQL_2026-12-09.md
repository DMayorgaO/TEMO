# SEG-02F4B, prioridad 2 — Conversiones y reversión con vuelto

Fecha: 2026-12-09, Managua. **Terminado en desarrollo** para el alcance descrito. F4B/SEG-02 siguen Avanzados; sigue la prioridad 3, conciliación por ruta. Sin cambios de lógica de aplicación, migraciones ni publicación.

## Evidencia nueva

`backend/tests/pending-residual-sql.test.cjs` ejecuta TransactionsService y ShiftsService contra PostgreSQL preview fijo `127.0.0.1:55433/temo_preview`. Usa usuarios, sucursales y turnos sintéticos, transacción exterior con rollback y savepoints para las operaciones. No prueba COMMIT durable ni concurrencia nueva; complementa las pruebas específicas existentes. Las huellas comparan 12 tablas acotadas a los fixtures e imprimen hashes ante diferencias.

Ocho escenarios completos: cuatro combinaciones de conversión/tasa, con y sin abono anterior. Con la prueba contenedora son **9 comprobaciones**, aprobadas en normal y con rol SQL restringido, sin fallos ni omisiones. No contar la repetición como casos distintos.

| Conversión | Grupo y pendiente | Vuelto entregado |
|---|---|---|
| NIO → USD normal | Retiro C$ 500, depósito C$ 100, pendiente $ 10 a 37 | C$ 30 |
| NIO → USD con D | Mismo caso; la venta sigue a 37, D no la sustituye | C$ 30 |
| USD → NIO normal | Retiro $ 15, depósito $ 3, pendiente C$ 364 a 36.40 | $ 2 |
| USD → NIO con D | Retiro $ 15, depósito $ 3, pendiente C$ 365.50 a 36.55 | $ 2 |

Cada escenario comprueba:

- Guardar liquida únicamente el saldo del pendiente, conserva su moneda y registra las tasas respectivas. El efectivo cambia solo por el vuelto físico; la otra moneda queda intacta.
- Reenviar la misma creación no duplica efectos ni recibos.
- Reabrir la compensación por las rutas de pago individual/lote se rechaza: debe corregirse junto con el grupo.
- Otro cajero no puede editar el grupo. Un fallo inyectado en auditoría revierte importes, efectivo, abonos y recibo.
- Editar aumenta retiro y vuelto en C$ 10 o $ 1, respectivamente. Conserva el importe y la identidad de los abonos; la auditoría registra exactamente una conversión, C$ 370 o $ 10 según sentido, con la tasa correcta.
- Un segundo envío de edición no duplica efectos. Reducir el retiro a 1, dejando fondos insuficientes, se rechaza sin cambiar las huellas.
- Anular todo el grupo devuelve el pendiente a su saldo anterior y conserva intacto el abono previo. Restituye efectivo por denominación, fondos esperados y saldos bancarios. Reenviar la anulación no duplica la reversión.
- Un depósito posterior independiente de C$ 364 con $ 10 vuelve a usar 36.40/37: D no permanece fuera del grupo.

El abono previo de 5 se precarga como estado legado consistente: original = saldo + 5. Esto verifica su conservación; no acredita un nuevo flujo de abonos parciales en interfaz. Las líneas de denominaciones con cantidad cero se normalizan al comparar efectivo, sin excluir importes ni cantidades positivas. Durante la preparación se corrigieron datos del ensayo (identidad explícita para llamada directa, denominaciones disponibles y consulta de auditoría); no se relajaron validaciones de aplicación. La comparación global inicial se sustituyó por huellas de los fixtures para evitar contaminación de otras pruebas concurrentes.

## Regresión y límites

**1.304 comprobaciones de regresión aprobadas**, sin fallos ni omitidas, en `financial-http-scope`, `pending-compensation-rates`, `pending-payment-security`, `pending-payment-concurrency` y `transaction-change-security`. Sumadas a las 9 nuevas: **1.313 comprobaciones distintas**. La matriz HTTP conserva la evidencia de controladores/guards; el nuevo ensayo llama servicios directamente y no añade prueba de navegador.

Build backend/frontend, inventario obligatorio de rutas y lint aprobados. Continúa la advertencia conocida del bundle frontend mayor de 500 kB. No hubo cambios visuales ni de lógica financiera.

Logs privados: `tmp/seg02f4b2-final.log`, `tmp/seg02f4b2-restricted.log`, `tmp/seg02f4b2-regression.log`, `tmp/seg02f4b2-build.log`, `tmp/seg02f4b2-lint.log`. Node portable 22.23.4; `TEMO_TEST_PREVIEW=1` y repetición con `TEMO_TEST_RESTRICTED_ROLE=1`. Datos sintéticos revertidos; no restauración, resembraje ni operaciones productivas.

## Siguiente

**F4B prioridad 3:** conciliar variantes por ruta de grupos/USD en estados no operativos, correcciones de saldos/arqueo y disponibilidad de caja/sucursal/asignaciones al abrir preparados. Enlazar evidencia o anotar huecos concretos antes de cerrar SEG-02. No se declara seguridad completa ni validación de todos los flujos productivos.
