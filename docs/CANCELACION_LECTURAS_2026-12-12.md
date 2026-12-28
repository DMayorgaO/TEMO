# SEG-09C — Cancelación de lecturas en desarrollo

Revisión del 12 de diciembre de 2026. Sin migraciones, permisos adicionales, cambios de infraestructura o publicación.

## Alcance

Se observa el cierre prematuro de la respuesta HTTP y la cancelación de la suscripción únicamente para GET y HEAD de Transacciones, su tabla paginada, Pendientes, Panel General y Compras de dólares. La señal pertenece a la petición. Una finalización normal retira los listeners sin disparar la señal. No se toma un identificador de conexión del navegador.

El interceptor mantiene los límites de cuatro lecturas por usuario y dieciséis por proceso. Al desconectarse el cliente, la lectura en curso conserva su cupo hasta finalizar el trabajo de la API. Si estaba esperando conexión, la petición conserva su lugar en la cola de pg hasta obtener conexión o vencer la espera. Si consigue conexión después del abandono, la devuelve sin iniciar SQL.

La ruta pasa la señal explícitamente a sus consultas. Cada lectura cancelable se ejecuta dentro de una transacción de solo lectura. El panel mantiene su instantánea de lectura repetible. Al recibir la señal no se inician los pasos siguientes. Si hay conexión ociosa y nadie esperando, TEMO intenta cancelar en PostgreSQL la sentencia activa de la misma base y rol con una marca aleatoria por sentencia. Espera el resultado del intento antes de cerrar la transacción y liberar el cliente. Si falla el rollback se descarta la conexión. La cancelación se representa internamente con 499. No implica que se pueda entregar una respuesta al navegador ya desconectado.

Las escrituras, exportaciones POST, auditorías y verificaciones de identidad no reciben la señal. Una desconexión mientras se guarda dinero sigue requiriendo conciliación del resultado antes de reintentar. No se cambiaron los recibos de idempotencia.

## Límites

- El intento de cancelación inmediata depende de que el cierre llegue a la API, exista capacidad ociosa y la sentencia sea visible y cancelable. Si el pool está lleno, el permiso falta o la petición todavía no aparece activa, puede finalizar normalmente o alcanzar el límite SQL. No se abren conexiones de control fuera del pool.
- La configuración predeterminada del repositorio es de 10 s para adquirir conexión, 10 s para bloqueo, 60 s por sentencia y 60 s de inactividad en transacción. No equivale a un máximo global de 60 s por petición. No se modificó la configuración.
- Antes de publicar, ensayar en un entorno representativo la propagación de desconexiones por proxy, el manejo de las marcas y permisos con el pooler y los tiempos efectivos de espera. Validar el costo de los viajes adicionales de BEGIN y COMMIT. No ampliar privilegios para habilitar la cancelación.

## Verificación reproducible

Tras compilar, con Node 22.23.4 y PostgreSQL de preview en loopback, ejecutar `node --test backend/tests/report-disconnect.test.cjs` con TEMO_TEST_PREVIEW=1. Las pruebas usan conexiones propias y una escritura en tabla temporal. La desconexión HTTP interrumpió una espera de cuatro segundos dentro del umbral de 2,5 s y dejó intacta la transacción paralela. Con un único cliente y límite de prueba de un segundo, el segundo paso no se ejecutó y el pool volvió a servir consultas. También se verificaron la cola, la separación de peticiones, los errores SQL y la limpieza de listeners.

Ejecutar `node scripts/benchmark-report-disconnect.cjs` para comparar Pendientes en tablas temporales de 10.000 filas, página de diez, dos conexiones, un lector, un calentamiento por modalidad y 20 lecturas alternadas por modalidad. Se compararon los identificadores visibles y los totales. El tiempo local de consulta con driver pasó de 47,2 / 54,4 ms a 49,6 / 59,4 ms (p50 / p95). La diferencia observada no predice la latencia en Render y Supabase.

Pruebas complementarias de resiliencia, vencimiento durante operaciones, permisos, concurrencia, paginación y exportaciones con rollback sintético. El total de la selección fue de 726 pruebas aprobadas, sin omisiones, incluidas las seis de desconexión. La matriz de lecturas y exportaciones realizó 716 solicitudes HTTP.
