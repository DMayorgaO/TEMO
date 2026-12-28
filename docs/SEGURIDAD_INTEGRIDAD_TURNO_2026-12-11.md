# SEG-06C — Diagnóstico de integridad por turno

Terminado en desarrollo para el alcance local el 11 de diciembre de 2026. No publicado.

Ejecutar desde la raíz con Node portable y sustituir UUID_DEL_TURNO por el identificador interno de un turno de pruebas.

    node scripts/check-shift-integrity.mjs UUID_DEL_TURNO

Solo conexión fija a preview local 55433. Usa el usuario local de mantenimiento en transacción de solo lectura y vista consistente, con reversión al finalizar. Una consulta parametrizada por turno, máximo de 3 segundos por sentencia y 500 ms de espera de bloqueos. Sin ruta HTTP, tareas programadas ni cambios en dinero. El acceso depende de los permisos locales del equipo y PostgreSQL. El proceso devuelve 2 si falta el turno o no pudo comprobarse, 1 si requiere revisión y 0 si no hubo señales en las reglas cubiertas. Reporta cantidades de registros y categorías, sin publicar identificadores ni importes.

## Interpretación

- PENDIENTE compara original menos abonos con saldo y estado. CANCELADO se comprueba por saldo cero. Se incluyen abonos realizados en otros turnos sobre pendientes nacidos en el seleccionado.
- ARQUEO compara monto total con líneas por denominación en turno o grupo. No certifica efectivo físico.
- MOVIMIENTO compara importe, moneda y multiplicidad de líneas bancarias directas vigentes. Una ausencia según el catálogo actual figura en missing_by_current_catalog y requiere revisión porque el catálogo pudo cambiar.
- TRANSFERENCIA contrasta efecto neto por moneda y cuenta contra el estado actual, acumulando reversos de ediciones y anulaciones.
- SALDO_CIERRE contrasta cálculo guardado con apertura más movimientos vigentes y signo de PEX. No interpreta una diferencia reportada por el banco como corrupción. Solo considera cuentas con cierre registrado en turno cerrado, sin bases de traspaso y fuera de Teledólar. balances indica cuántas se comprobaron. Cero no acredita conciliación.
- RECIBO_DUPLICADO, RECIBO_GRUPO y AUDITORIA comprueban recibos de alta vinculables a grupos y transferencias, miembros del grupo y registro CREAR del mismo usuario. unlinked cuenta altas sin recibo vinculable, informativas porque hay altas antiguas o sin referencia. No detecta todos los recibos huérfanos ni valida el historial completo de modificaciones.

Ante una señal revisar el detalle autorizado del turno, el movimiento original, abonos y reversos, versión y bitácora antes de decidir. No repetir solicitudes ni ajustar dinero desde el diagnóstico. Para habilitar fuera de preview faltan medición de planes sobre volumen representativo (puede recorrer recibos históricos), permisos dedicados de lectura, control administrativo y auditoría de consultas. Ampliar cierres especiales con fixtures propios antes de incluirlos.

## Evidencia

backend/tests/pending-residual-sql.test.cjs ejecuta scripts/lib/shift-integrity.sql con escritura deshabilitada durante la consulta, datos sintéticos y rollback exterior. Con TEMO_TEST_PREVIEW=1, 18/18 en normal y las mismas 18/18 con TEMO_TEST_RESTRICTED_ROLE=1. Se verificó el turno vecino, ausencia de cambios, errores de un centavo, línea faltante, recibo duplicado con actor y miembros incorrectos, cierre BAC con diferencia legítima, edición y anulación de transferencia y ocho ciclos entre monedas normal/D con y sin abono previo. El comando se probó con UUID inexistente y argumento inválido. Los casos con datos se verificaron directamente con la consulta dentro de la transacción de prueba. Build, inventario de rutas y lint correctos. Permanece el aviso de tamaño del paquete web. No se ejecutó en producción.
