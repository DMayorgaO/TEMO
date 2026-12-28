# SEG-04B — Recuperación de borradores y recibos

17 de diciembre de 2026 · Desarrollo · Sin publicación

Se usó PostgreSQL 18 desechable en 55439 con estructura de preview y datos sintéticos. El ensayo aplicó 057 a 060, cifró el respaldo y lo restauró en otra base de la misma instancia. Las claves temporales de respaldo y de borradores fueron independientes. No acredita custodia externa ni recuperación de claves fuera del equipo.

El corte incluyó un recibo confirmado y un borrador múltiple. Después se creó otro recibo solo en origen para la solicitud pendiente. En el destino se comprobó que la primera solicitud sigue confirmada al reintentar, que otro usuario no recupera el borrador y que una clave incorrecta se rechaza. Se verificó el manifiesto antes de la lectura autorizada que registra auditoría. Se comprobó el contenido recuperado, una entrada de auditoría adicional y la integridad del origen.

**Ante una restauración real, mantener las escrituras pausadas y conciliar por referencia los comprobantes posteriores al corte.** Un borrador recuperado puede estar confirmado en el origen. El ensayo detecta esta diferencia comparando ambas bases. La aplicación por sí sola no conoce los recibos que faltan en el respaldo. No reenviar automáticamente ni sobrescribir movimientos posteriores.

PostgreSQL 18 vuelve a expresar la conversión a texto de dos condiciones de disparadores. El comparador reconoce únicamente las dos formas equivalentes observadas para edición y liquidación. Las pruebas negativas cubren valores, función, evento, columna, tabla e identidad del disparador.

## Reproducción

Con backend compilado y PostgreSQL preview local disponible, establecer en 1 TEMO_TEST_PREVIEW, TEMO_TEST_LOGIN, TEMO_TEST_RELEASE_DRAFTS, TEMO_TEST_DRAFT_STORE y TEMO_TEST_RECOVERY en un proceso temporal. Ejecutar desde la raíz con Node portable.

```
node --test --test-concurrency=1 backend/tests/dedicated-login.test.cjs backend/tests/recovery-manifest.test.cjs
```

20 pruebas aprobadas sin omisiones. Coincidieron 64 tablas, ocho secuencias y 1.571 elementos de estructura. Se repitió con TEMO_TEST_DRAFT_STORE=0 y pasaron 19 pruebas coincidentes en parte con el conjunto anterior. Los conteos incluyen objetos sintéticos. No extrapolar tiempos ni cantidades a producción.

Falta acordar pérdida máxima de datos (RPO), tiempo de reapertura (RTO), responsables, copia independiente y ensayo integral con volumen representativo según SEG-04A. Continúa aplazada la comparación de permisos en Supabase por indicación del titular.
