# SEG-03C — Conexión dedicada y transición

Terminado en desarrollo el 11 de diciembre de 2026. Sin publicación ni cambios en el lanzador.

## Ensayo reproducible

Con PostgreSQL 18 en Windows, preview iniciado y backend compilado, definir TEMO_TEST_LOGIN=1 y TEMO_TEST_PREVIEW=1 en el proceso de pruebas. Ejecutar desde la raíz:

    node --test --test-concurrency=1 backend/tests/explicit-sql-profile.test.cjs backend/tests/dedicated-login.test.cjs

Se copió únicamente el esquema de preview mediante pg_dump -s -O -x. La instancia temporal en 127.0.0.1 puerto 55439 usa SCRAM y secretos aleatorios distintos para mantenimiento y API. El archivo temporal de inicialización se elimina tras initdb. El helper comprueba el directorio de la instancia antes de aplicar el perfil B. Solo se confirma allí. Se detiene y elimina la instancia al finalizar. Si se interrumpe el proceso, revisar residuos seg03c en tmp y verificar directorio y puerto antes de cualquier limpieza.

29/29 aprobadas, sin omisiones (23 de B y 6 de C contando contenedoras). Build y lint correctos. Dos sesiones simultáneas de DatabaseService con PID distintos acreditaron session_user y current_user esperados y diagnóstico sin bloqueos. Contraseña inválida rechazada, inserción de sucursal sintética revertida al denegar borrado de bitácora, conexión reutilizable y LOGIN retirado rechazado tras cerrar el pool. Migraciones y DDL protegidos. Tablas, secuencias, funciones y enums nuevos del creador de prueba quedaron restringidos. Se corrigieron problemas del ensayo con initdb, descriptores heredados de pg_ctl y valores predeterminados del proveedor de configuración. Al finalizar solo quedaron los logs de build y lint de este bloque.

El ensayo comparte proceso de pruebas, con configuración separada por cliente. No demuestra aislamiento entre servicios desplegados. TLS desactivado únicamente en loopback. No acredita certificados, pooler, PostgreSQL 17, Render ni Supabase. El esquema vacío no reproduce datos ni todos los recorridos financieros de B.

## Transición prevista para SEG-03D

1. Con autorización para el entorno, identificar usuario efectivo, pooler, propietarios, RLS, extensiones, permisos PUBLIC, membresías y consumidores afectados. Comparar el inventario B con el destino. Revisar diferencias antes de conceder permisos. No trasladar revocaciones generales del ensayo a esquemas compartidos.
2. Preparar un LOGIN exclusivo sin administración ni propiedad. Aplicar solo permisos revisados. Revisar permisos predeterminados de cada creador de objetos, incluidos EXECUTE y USAGE públicos. Repetir pruebas de objetos futuros y diagnóstico tras cada migración.
3. Entregar DATABASE_URL de mantenimiento solo al proceso de migraciones y DATABASE_URL restringida solo a la API. Usar secretos independientes sin alternativa automática. Verificar TLS y rechazo de CA equivocada desde el runtime. Mantener la configuración anterior protegida para retorno autorizado.
4. En ventana coordinada, pausar escrituras, drenar solicitudes, cambiar el secreto de API y renovar todas las conexiones. Contrastar identidad efectiva esperada en varias conexiones, salud, permisos, accesos habituales, auditoría y errores. No efectuar movimientos ficticios en producción. Ante discrepancias mantener la pausa.
5. Para volver, cerrar el pool nuevo, restaurar la configuración anterior autorizada, reiniciar y verificar identidad y salud. Conciliar solicitudes inciertas por recibos antes de reanudar. No repetir operaciones ni revertir movimientos. Tras confirmar estabilidad, retirar el acceso anterior de aplicación, comprobar sesiones existentes y rechazo de nuevas conexiones. Preservar el acceso separado de mantenimiento.
