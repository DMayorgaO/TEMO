# Seguridad de consultas e inicialización de turnos — 26 de noviembre de 2026

Estado: implementado y validado en desarrollo. Sin publicación, migraciones ni cambios productivos.

## Problemas y comportamiento corregido

Consultar traspasos ejecutaba una actualización global para marcar solicitudes vencidas. Ahora la lista solo consulta, conserva el alcance de emisor/receptor/Administrador y oculta solicitudes cuyo plazo ya terminó. La selección de receptores usa también el reloj efectivo de PostgreSQL. Las operaciones explícitas conservan su limpieza transaccional de vencimientos bajo bloqueo; las comprobaciones de bloqueo de turnos y transferencias ya consideran la fecha límite. Un vencido puede conservar físicamente PENDIENTE hasta la siguiente operación de traspaso, pero no se muestra ni bloquea por su estado almacenado solamente.

La consulta del turno actual contenía una inicialización de compatibilidad para arqueos antiguos ausentes. Esa escritura se ejecutaba fuera de una transacción, sin revalidar sesión/propietario/estado y sin auditoría; además, un arqueo de una sola moneda impedía recuperar la otra. Se conserva el comportamiento normal cuando ambas monedas existen. Si falta alguna, ahora:

- Revalida versión exacta de sesión, usuario y rol activos, perfil y cambio obligatorio de contraseña dentro de la transacción.
- Bloquea el turno y comprueba propietario vigente, estado y solicitudes de cierre/traspaso antes de escribir; utiliza la caja vigente.
- Vuelve a leer los conteos bajo el bloqueo, inicializa solo monedas ausentes desde APERTURA y conserva cantidades existentes o guardadas concurrentemente.
- Guarda un evento INICIALIZAR_ARQUEO_ACTUAL con las monedas inicializadas; si falla cualquier parte, incluida la auditoría, revierte toda la inicialización.

No cambia fórmulas, tasas, saldos bancarios, permisos de roles ni políticas de liquidación. No repara registros de producción ni sustituye conteos existentes por valores de apertura. La reparación excepcional continúa siendo una escritura alcanzable desde la consulta; no se afirma que todas las consultas del módulo sean puramente de lectura.

## Evidencia

Nueva suite backend/tests/shift-read-boundary.test.cjs: 21 pruebas contabilizadas por Node (18 casos dentro de una suite y dos escenarios concurrentes, incluyendo el contenedor). Datos sintéticos exclusivamente en PostgreSQL preview local. Escenarios por moneda, sesión revocada, cuenta/rol inactivos, cambio de perfil, contraseña obligatoria, propietario/caja cambiados, estados de turno, traspaso pendiente, auditoría fallida y alcance de listas.

Dos pruebas con conexiones independientes comprueban mediante pg_blocking_pids que existe espera real: cierre que gana a la inicialización y conteo guardado durante la espera que no debe sobrescribirse. La suite transaccional se repitió con TEMO_TEST_RESTRICTED_ROLE=1; los dos escenarios concurrentes usan el rol de pruebas normal y limpieza exclusiva de sus fixtures.

Comparación con los dos servicios anteriores compilados desde HEAD en archivos temporales: 17 de los 18 escenarios de la suite fallan antes del arreglo (el resumen Node añade el fallo del contenedor). Los 21 casos pasan con el arreglo. No se alteró el código de producción para reproducirlo.

Regresión dirigida inicial de turnos, traspasos, concurrencia y políticas HTTP: 54 pruebas aprobadas; luego se añadieron tres casos nuevos. Se actualizó una expectativa de la prueba de optimización para verificar que se transmite el actor completo en lugar de solo su ID; conserva la comprobación de refresco de datos y evita autorizaciones redundantes.

Regresión backend: 498 pruebas ejecutadas, sin omisiones; 497 aprobadas inicialmente y una fallida por la expectativa antigua del mock de optimización. Después de corregir esa expectativa se repitió su archivo completo: cuatro aprobadas, sin fallos ni omisiones. No se repitieron innecesariamente las otras suites ya aprobadas.

Frontend: 37 pruebas aprobadas. Recorridos de navegador Arqueo y Traspasos aprobados con APIs sintéticas interceptadas, incluidos los tamaños habituales 1366×768 y 1920×1080 en Arqueo y escenarios de error intencional 503. Compilación completa y lint aprobados; backend recompilado tras el ajuste final de consulta. Permanece el aviso existente de bundle mayor a 500 kB.

Logs privados en tmp/security-nov26-*.log. Desarrollo iniciado conservando la base existente, con correo deshabilitado; el reinicio puede requerir volver a ingresar.

## Límites y pendientes

Este bloque cubre la escritura implícita de arqueos y la consulta de traspasos. No cierra la matriz completa de todos los módulos, la retención/centralización/alertas de auditoría, privilegios efectivos de Render ni controles externos. No hubo pruebas financieras ni consultas a producción. Publicar requiere una nueva autorización aplicable.
