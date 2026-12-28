# SEG-06A — Interrupción del proceso y recuperación del recibo

Terminado en desarrollo el 11 de diciembre. Sin modificación de lógica financiera ni publicación.

En backend/tests/receipt-interruption.test.cjs y helpers/receipt-interruption.cjs se inicia un proceso independiente por escenario. DatabaseService y financialRequest ejecutan SQL en preview, en un esquema aleatorio con actor sintético y copia vacía de la estructura de solicitudes_financieras. El esquema se elimina y se verifica su ausencia. Los efectos y auditorías son tablas de prueba sin restricción de unicidad que pudiese ocultar una duplicación.

Se probaron las once claves de operación de creación, edición y anulación de transacciones y transferencias, edición de grupo, liquidación individual y múltiple, alta y edición de Directorio. En cada caso el proceso termina con la escritura y el recibo preparados antes de COMMIT o inmediatamente después de la confirmación sin entregar resultado. Otro proceso con conexión independiente comprueba el estado y reenvía la misma referencia. Antes de confirmar quedaron cero filas. Después de confirmar se recuperó el identificador original. En ambos casos se verificó un efecto enlazado con un recibo y una auditoría. Se rechazaron cambio de importe, versión de sesión incorrecta y acceso de reenvío denegado. La repetición autorizada mantuvo los resultados.

Con TEMO_TEST_PREVIEW=1 y node --test --test-concurrency=1 se ejecutaron receipt-interruption, financial-request-concurrency, financial-request-security y transaction-confirmation de backend/tests. 51/51 aprobadas, incluidas 22 interrupciones y sus pruebas complementarias de concurrencia, servicios reales, permisos, auditoría y confirmación fallida. Build y lint correctos. Logs locales tmp/seg06-tests.log, tmp/seg06-build.log y tmp/seg06-lint.log.

## Alcance restante

SEG-06B debe probar la pérdida de respuesta HTTP desde los formularios y comprobar que se conserva la referencia y el cuerpo originales, sin reenvío automático con otra referencia. Verificar especialmente los recorridos todavía sin cobertura y operaciones sin recibo. El ensayo A no reinicia el servidor de desarrollo, no corta la red durante COMMIT ni ejecuta las once operaciones de negocio completas en el proceso hijo.

SEG-06C debe diseñar y probar diagnóstico de solo lectura acotado por turno, con acceso administrativo, coste medido y anomalías sintéticas conocidas. Comparar movimientos, saldos, pendientes, recibos y auditoría respetando anulaciones, abonos y correcciones válidas. No ajustar importes automáticamente.
