# SEG-03B — Perfil explícito de permisos SQL

Fecha: 2026-12-11, Managua. Estado: **Terminado en desarrollo para SEG-03B**. Solo desarrollo, no publicado ni provisionado en la API. SEG-03 continúa Avanzado; siguiente SEG-03C.

## Entregable

`backend/security/api-sql-profile.json` es el candidato revisable de permisos por objeto. Inventario de preview: 62 tablas, dos vistas, siete secuencias, 51 funciones (14 triggers TEMO y 37 funciones de pgcrypto) y 19 tipos enumerados. Las relaciones TEMO inventariadas no tienen RLS habilitado; los controles de alcance por usuario/sucursal/turno siguen en la aplicación. Este perfil reduce facultades del usuario SQL, no sustituye esos controles ni implementa aislamiento por filas ante SQL arbitrario.

La matriz se obtuvo contrastando SQL de servicios, funciones invocadas por triggers, defaults, UPSERT y bloqueos. El JSON conserva referencias de las dependencias. Se elimina la concesión general CRUD del piloto: 11 tablas y una vista quedan sin acceso. Bitácora y recibos financieros solo permiten SELECT/INSERT; no UPDATE/DELETE/TRUNCATE. Los registros de migración no reciben permisos. Las siete secuencias solo permiten USAGE, sin SELECT/UPDATE ni setval.

Solo se concede EXECUTE directo a `public.crypt(text,text)` y `public.gen_salt(text,integer)`. Los triggers existentes funcionan sin EXECUTE directo de la API sobre sus funciones: PostgreSQL comprueba ese permiso al crear el trigger. Sus accesos internos siguen ejecutándose con los permisos de la API; no se convierten en SECURITY DEFINER. Los 19 tipos tienen USAGE explícito; no propiedad ni facultades de modificación.

Los bloqueos SHARE ROW EXCLUSIVE de traspasos requieren permisos adicionales a SELECT. El candidato conserva UPDATE en las tablas bloqueadas, incluidas cajas, asignaciones y tipos de cambio. No se debilitaron los bloqueos para reducir artificialmente la matriz. Es un perfil a nivel de tabla, no una separación por columnas ni un mínimo matemático definitivo.

## Ensayo seguro y detección de cambios

`backend/tests/helpers/explicit-sql-profile.cjs` solo acepta el cliente conectado a `127.0.0.1:55433/temo_preview` y exige una transacción exterior antes de crear un rol NOLOGIN. No hay comando de aprovisionamiento productivo. Todo se revierte al finalizar.

El inventario se compara antes de conceder permisos: nombres/clases de relaciones, firmas de funciones, SECURITY DEFINER, huellas SHA-256 de sus definiciones y enums. Un objeto nuevo o una función alterada obliga a revisar el perfil. No usa GRANT ON ALL TABLES ni ALTER DEFAULT PRIVILEGES. Esto es una barrera del ensayo; aún no es un monitor de cambios del runtime. No acredita identidad de todas las columnas, constraints, vistas o enlaces de triggers.

Los permisos PUBLIC no se ignoran: durante la transacción aislada se revocan los de las relaciones/funciones/tipos inventariados, CREATE en esquemas y CREATE/TEMP de la base. Después se conceden únicamente las capacidades del perfil al rol temporal. La prueba compara ACL antes/después y comprueba que el rol desaparece. El ensayo no cambia permisos visibles a otras conexiones ni deja un usuario provisionado.

Las fixtures sintéticas se preparan con mantenimiento. Todas las consultas/transacciones de los servicios pasan por el adaptador con SET LOCAL ROLE; se comprueba identidad efectiva en llamadas anidadas/paralelas y recuperación tras un rechazo. La preparación no se presenta como evidencia de permisos de la API. La suite larga toma los bloqueos de traspasos desde el inicio para evitar upgrades incompatibles con autovacuum durante su transacción exterior. El adaptador serializa el cambio de rol de esa conexión; no representa concurrencia real del pool.

El registro `public.temo_migrations_cloud` no existe en preview: la prueba crea uno sintético dentro del rollback para comprobar que no recibe permisos automáticamente. `public.preview_migrations` y `temo.migraciones_sistema` sí se prueban como objetos existentes. Los defaults de secuencias pueden dejar saltos por nextval; rollback no debe reiniciarlas. Ninguna fixture financiera queda guardada.

## Verificación

Con el perfil explícito (no el piloto CRUD), **2.638 comprobaciones distintas aprobadas**:

| Suite | Comprobaciones | Alcance |
|---|---:|---|
| explicit-sql-profile | 23 | Capacidades por objeto, identidad efectiva, accesos prohibidos, cambios de inventario/funciones y limpieza de ACL/rol |
| financial-http-scope | 1.273 | Transacciones, pendientes, transferencias, traspasos, catálogos, Directorio, auditoría, permisos y versiones; 1.953 peticiones HTTP |
| auth-http-sql | 137 | Los ocho manejadores de autenticación, contraseñas/MFA/recuperación, revocación y SQL |
| read-export-http-sql | 663 | GET/HEAD, exportaciones completas, totales, selección, identidad tardía y auditoría; 696 peticiones HTTP |
| remaining-routes-http-sql | 533 | Cuentas, preparados, diferencias, notificaciones, pendientes y corrección histórica; 599 peticiones HTTP |
| pending-residual-sql | 9 | Ocho ciclos de conversión/vuelto/abonos anteriores, edición, anulación e idempotencia; tasas normales y D |

Hubo incidencias de preparación del ensayo, conservadas en logs: la dirección del servidor dentro del contenedor no es loopback (se verifica la conexión cliente fija y el nombre real de la base); el registro cloud no existe en preview (se usa uno sintético); el adaptador inicial no permitía llamadas anidadas (corregido con contexto asíncrono y prueba específica); la matriz financiera larga encontró deadlocks al subir bloqueos para traspasos (preparación alineada con la suite de rutas restantes). No se relajaron validaciones de negocio ni grants para ocultar esas incidencias.

La ejecución amplia interrumpida conserva 24 fallos de los traspasos/archivo cancelado, por lo que **ese log global no es un pase**. Sus suites completas de autenticación, consultas/exportaciones, rutas restantes y conversiones sí terminaron sin fallos. El archivo financiero se repitió completo después del ajuste y pasó junto con el perfil: **1.296/1.296**, cero fallos u omitidas. La repetición no se suma dos veces. La duración extensa del ensayo interrumpido no es una medición de rendimiento de TEMO.

Logs privados: `tmp/seg03b-matrix.log` (ensayo inicial interrumpido), `tmp/seg03b-matrix-final.log` (corrida amplia con las incidencias descritas), `tmp/seg03b-final-confirmation.log` (perfil y matriz financiera completos aprobados). La sonda final de setval utiliza un valor fuera de rango además de exigir rechazo por permisos, para no reiniciar una secuencia si apareciera un grant indebido.

Repetición final tras compilar: **23/23**, cero fallos u omitidas, ACL originales restauradas y rol temporal eliminado (`tmp/seg03b-cleanup.log`). Build backend/frontend, inventario obligatorio de rutas y lint aprobados (`tmp/seg03b-build.log`, `tmp/seg03b-lint.log`). Sigue la advertencia conocida de bundle frontend mayor de 500 kB. No se modificó código financiero ni visual en este tramo; no se repitieron recorridos de navegador ni se probó producción.

Para reproducir desde la raíz, usar el Node portable, `TEMO_TEST_PREVIEW=1`, `TEMO_TEST_EXPLICIT_PROFILE=1`, sin `TEMO_TEST_RESTRICTED_ROLE=1`, y `node --test --test-concurrency=1` con los seis archivos de la tabla en `backend/tests/*.test.cjs`. Ejecutar en serie porque cambian ACL solo dentro de transacciones de prueba. No ejecutar este helper contra un entorno configurado por DATABASE_URL.

## Límites y siguiente paso

SEG-03C debe ensayar LOGIN dedicado y pool real, separación efectiva de credenciales de API/mantenimiento, transición y retorno sin fallback silencioso. Debe revisar política de PUBLIC/default privileges para objetos futuros y detectar diferencias de esquema/extensiones/versiones antes de aplicar el perfil. Las huellas de funciones son del preview PostgreSQL 18; no se copian a ciegas a PostgreSQL 17 ni a esquemas de extensión distintos.

SEG-03D sigue pendiente de evidencia y autorización productivas: usuario efectivo desde Render, Supabase/pooler/TLS y aprovisionamiento. No se consultó ni modificó producción. La credencial local habitual sigue siendo administrativa; el candidato no está activado en el lanzador. El dueño de la base conserva sus poderes, incluida modificación de auditoría.

## Matriz de relaciones

Fuente operativa: el JSON versionado. S = SELECT, I = INSERT, U = UPDATE, D = DELETE. «Sin acceso» es una decisión explícita, no un objeto omitido.

| Objeto TEMO | Clase | Permisos |
|---|---|---|
| abonos_pendientes | Tabla | D, I, S, U |
| anulaciones_transacciones | Tabla | Sin acceso |
| aprobaciones | Tabla | Sin acceso |
| arqueos | Tabla | D, I, S, U |
| arqueos_denominaciones | Tabla | D, I, S, U |
| bitacora | Tabla | I, S |
| bitacora_numero_seq | Secuencia | USAGE |
| cajas | Tabla | I, S, U |
| cierres_diarios | Tabla | Sin acceso |
| cierres_diarios_detalles | Tabla | Sin acceso |
| contrapartes | Tabla | I, S, U |
| correcciones_transacciones | Tabla | Sin acceso |
| correcciones_transacciones_cerradas | Tabla | I, S, U |
| cuentas_bancarias | Tabla | I, S, U |
| cuentas_movimientos | Tabla | I, S, U |
| cuentas_sucursales | Tabla | D, I, S, U |
| denominaciones | Tabla | S |
| desafios_mfa | Tabla | D, I, S, U |
| directorio_cedulas | Tabla | D, I, S |
| directorio_destinatarios | Tabla | I, S, U |
| directorio_destinatarios_codigo_destinatario_seq | Secuencia | USAGE |
| directorio_fuentes_importacion | Tabla | S |
| directorio_identificadores | Tabla | D, I, S |
| directorio_referencias | Tabla | D, I, S |
| dispositivos | Tabla | Sin acceso |
| efectos_movimientos | Tabla | I, S, U |
| entidades_bancarias | Tabla | I, S, U |
| grupos_transacciones | Tabla | I, S, U |
| grupos_transacciones_codigo_operacion_seq | Secuencia | USAGE |
| historial_pendientes | Tabla | I |
| importaciones_excel | Tabla | Sin acceso |
| importaciones_excel_errores | Tabla | Sin acceso |
| importaciones_excel_filas | Tabla | Sin acceso |
| intentos_inicio_sesion | Tabla | D, I, S |
| intentos_inicio_sesion_id_intento_seq | Secuencia | USAGE |
| jornadas | Tabla | I, S, U |
| metodos_pago | Tabla | S |
| migraciones_sistema | Tabla | Sin acceso |
| monedas | Tabla | S |
| movimientos | Tabla | I, S, U |
| movimientos_cuentas | Tabla | D, I, S, U |
| movimientos_efectivo | Tabla | D, I, S, U |
| notificaciones_usuarios | Tabla | I, S, U |
| pagos_pendientes | Tabla | I, S, U |
| pagos_pendientes_codigo_pendiente_seq | Secuencia | USAGE |
| permisos | Tabla | S |
| recuperacion_mfa | Tabla | I, S, U |
| recuperaciones_contrasena | Tabla | I, S, U |
| reglas_comisiones | Tabla | I, S, U |
| roles | Tabla | I, S, U |
| roles_permisos | Tabla | S |
| saldos_jornada_cuentas | Tabla | Sin acceso |
| saldos_turno_cuentas | Tabla | D, I, S, U |
| solicitudes_cierre_turno | Tabla | D, I, S, U |
| solicitudes_financieras | Tabla | I, S |
| sucursales | Tabla | I, S, U |
| tipos_cambio | Tabla | I, S, U |
| transacciones | Tabla | I, S, U |
| transacciones_comisiones | Tabla | D, I, S |
| transacciones_montos | Tabla | D, I, S, U |
| transferencias | Tabla | I, S, U |
| transferencias_codigo_transferencia_seq | Secuencia | USAGE |
| transferencias_denominaciones | Tabla | D, I, S |
| traspasos_turno | Tabla | I, S, U |
| turnos | Tabla | I, S, U |
| turnos_codigo_turno_seq | Secuencia | USAGE |
| usuario_mfa | Tabla | I, S, U |
| usuarios | Tabla | I, S, U |
| usuarios_sucursales | Tabla | D, I, S, U |
| vw_grupos_transacciones_liquidacion | Vista | S |
| vw_saldos_turnos_cuentas | Vista | Sin acceso |
