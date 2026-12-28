# SEG-08A — Comprobación de TLS entre Node y PostgreSQL

12 de diciembre de 2026. Preparación local terminada en desarrollo. Evidencia externa pendiente. Sin publicación.

## Alcance y cambios

El objetivo fue demostrar que la conexión acepta una identidad válida y rechaza certificados incorrectos por la causa esperada. No se contactó con Render, Supabase ni producción.

- backend/src/config/database.config.ts exige TLS fuera de loopback, incluso en desarrollo. En piloto y producción exige TLS siempre. La conexión comprueba la identidad contra el host configurado, admite TLS 1.2 o posterior y valida cada CA PEM suministrada por ruta o base64. Rechaza claves mezcladas, bloques incompletos, certificados que no sean CA y opciones en la URL. Si no se define una CA personalizada se usa la confianza de Node.
- scripts/verified-test-database.mjs comparte las opciones compiladas del backend con test-pending-cash-summary.mjs y test-preferential-cash.mjs. Ambos exigen TLS y dejaron de omitir la validación. Antes de ejecutarlos debe existir backend/dist de la revisión evaluada. No se ejecutó la consulta opcional de AUDIT_DB sobre registros persistidos.
- scripts/check-postgres-tls.mjs realiza únicamente la petición de negociación de PostgreSQL y el intercambio TLS. No envía usuario, contraseña, paquete de inicio ni SQL. No se ejecuta automáticamente. La prueba positiva usa la configuración efectiva. La segunda conexión utiliza un conjunto de CA vacío y la tercera comprueba una identidad deliberadamente distinta, manteniendo el destino y el SNI. Cada conexión tiene un límite de cinco segundos. El resultado solo contiene estados y metadatos del runtime.

## Evidencia local

Node 22.23.4, PostgreSQL 18 en Windows. Compilación y lint del backend correctos. Sin cambios en el frontend ni en el esquema de TEMO.

- Con TEMO_TEST_LOCAL_TLS=1, node --test --test-concurrency=1 backend/tests/postgres-tls.test.cjs backend/tests/postgres-tls-integration.test.cjs aprobó 8 pruebas. El primer archivo emplea certificados efímeros y un servidor sintético en loopback. El segundo requiere OpenSSL de Git para Windows y las herramientas PostgreSQL 18. Crea una instancia desechable en 127.0.0.1 puerto 55438 con SCRAM, certificados de prueba y una base vacía. El cliente pg rechazó la CA no confiable y aceptó la configurada. En la conexión directa se comprobaron tanto la autorización del socket como pg_stat_ssl. Se comprobó la eliminación del directorio temporal.
- La primera ejecución del ensayo SQL detectó que los datos sintéticos del resumen de caja no incluían los arqueos y vínculos que consulta el código vigente. Se actualizaron los datos y la expectativa para mantener la deuda nominal en USD separada del vuelto físico en NIO. Pasaron los cinco casos del resumen y los controles sintéticos de tasa preferencial. No se modificaron fórmulas financieras.
- Con TEMO_TEST_PREVIEW=1, node --test --test-concurrency=1 backend/tests/database-resilience.test.cjs backend/tests/runtime-security.test.cjs backend/tests/development-launcher.test.cjs aprobó 15 pruebas. Total de 23 sin omisiones. Los errores de red, servidor sin TLS y tiempo agotado no dan un resultado positivo de rechazo criptográfico.

## Validación externa pendiente

Tras autorización y disponibilidad del código revisado en el servicio API real, confirmar revisión, servicio y versión compilada. Ejecutar desde la raíz del repositorio en ese runtime, sin copiar secretos ni modificar variables para simular el entorno.

    node scripts/check-postgres-tls.mjs --render-pooler

La orden requiere RENDER=true, APP_ENV=production, runtime aceptado y destino configurado bajo .pooler.supabase.com en 5432 o 6543. Si el proveedor usa otro destino, revisar el alcance antes de adaptar la prueba. No desactivar la verificación. Para aprobar se requieren salida 0, positive=verified, negative=untrusted-ca, identity=wrong-name y passed=true. Revisar también customCa y los indicadores de confianza adicional. Registrar fecha, revisión, versión de Node y resultado saneado. Si la prueba positiva falla, revisar la CA, su vigencia, el host y la conectividad. El código 2 no acredita éxito.

Esta prueba solo cubre el tramo Node hacia el pooler. Para el tramo pooler hacia PostgreSQL queda pendiente obtener evidencia del proveedor y contrastarla con pg_stat_ssl del backend. Un resultado local no certifica ninguno de los tramos productivos. Antes de publicar comprobar la compatibilidad de la CA configurada con el nuevo análisis estricto, incluidos los paquetes PEM con comentarios.

Sigue SEG-08B con la revisión local de accesos, MFA, recuperación y rotación de proveedores. Los cambios externos y la comprobación real de Render quedan separados.
