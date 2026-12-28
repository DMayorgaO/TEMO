# SEG-03A — Diagnóstico efectivo de privilegios SQL

Fecha: 2026-12-11, Managua. **Terminado en desarrollo. SEG-03 continúa Avanzado.** Sin publicación, credenciales nuevas persistentes ni cambios de configuración en Supabase/Render.

## Problema demostrado y corrección

El piloto de octubre comprueba un rol temporal mediante SET LOCAL ROLE. Sus grants CRUD sobre las tablas actuales no son una matriz mínima definitiva. El diagnóstico existente tampoco debía considerarse una autorización de despliegue.

Se reprodujeron cinco omisiones de ese diagnóstico con PostgreSQL real: UPDATE de una columna de bitácora, UPDATE/INSERT de una columna del registro de migraciones, y pertenencia NOINHERIT con SET permitido a propietarios de tabla o función. La prueba anterior al arreglo falló en las cinco detecciones esperadas; el control de rol ordinario pasó.

`backend/src/modules/database/database-security.ts` incorpora:

- Privilegios efectivos por columna para detectar modificación de bitácora y escritura en los registros conocidos de migraciones.
- Propiedad de relaciones accesible mediante SET ROLE, además de herencia efectiva.
- Propiedad de funciones/procedimientos en temo/public/extensions y capacidad de cambiar al propietario de esos esquemas o de la base actual.
- Capacidades heredadas o activables de roles predefinidos `pg_*`, incluyendo lectura/escritura de archivos del servidor, ejecución de programas y lectura global de datos.

El reporte sigue siendo una consulta de metadatos, con indicadores y conteos. No lee registros financieros, contraseñas, cuerpos de funciones ni archivos del servidor. Detectar un grant no lo revoca. La aplicación no cambia de usuario SQL ni empieza a ejecutar migraciones.

## Evidencia

Nuevo `backend/tests/database-privilege-boundaries.test.cjs`: 13 escenarios y contenedora, **14 comprobaciones**. Conexión fija a preview loopback 55433/temo_preview, transacción exterior revertida, roles y objetos sintéticos. Comprueba los cinco casos reproducidos, propietario de esquema activable, membresía sin herencia ni SET (no produce falso positivo de propiedad), SECURITY DEFINER ejecutable, cuatro roles predefinidos y diagnóstico bajo transaction_read_only. Las sondas de escritura por columna afectan cero filas; la función sintética solo retorna 1. No se ejecutan programas ni se leen archivos para demostrar capacidades.

La selección de `database-privilege-boundaries`, `database-resilience` y `restricted-database-role` pasó **27/27**, sin fallos ni omitidas. Incluye DDL/TRUNCATE/TRIGGER denegados, bitácora y migraciones protegidas, cancelación/rollback del pool, login/cambio de contraseña/revocación/MFA/recuperación bajo rol restringido y correo interceptado. Después se agregó comprobación explícita de limpieza y se repitieron **14/14**: los roles temporales desaparecen y la propiedad original del esquema queda restaurada. Esa repetición no aumenta los 27 casos distintos.

Build backend/frontend e inventario obligatorio aprobados; lint aprobado. Se conserva la advertencia conocida del bundle frontend mayor de 500 kB. No hubo cambios financieros ni visuales y no se repitió toda la matriz de negocio por un cambio limitado al diagnóstico administrativo.

El CLI `check-database-privileges.mjs --preview`, de solo lectura, terminó con código **1 esperado**: el usuario local administrativo no es apto como rol API restringido. Esto no describe las credenciales de producción. Logs privados: `tmp/seg03a-before.log`, `tmp/seg03a-final.log`, `tmp/seg03a-cleanup.log`, `tmp/seg03a-preview-screening.log`, `tmp/seg03a-build.log`, `tmp/seg03a-lint.log`. Node portable 22.23.4, PostgreSQL preview 18; compatibilidad del SQL de membresías requiere PostgreSQL 16 o superior (producción declarada: 17, no verificada aquí).

## Límites que permanecen

- `suitableForRestrictedApi` significa ausencia de capacidades prohibidas detectadas en este alcance. No demuestra que estén concedidos todos los permisos necesarios: un rol sin permisos operativos también puede pasar ese filtro.
- La auditoría de funciones/objetos se acota a los esquemas indicados y registros conocidos de migraciones. Falta inventario definitivo de objetos, funciones, extensiones, grants PUBLIC, RLS y dependencias.
- Las pruebas usan SET ROLE; no acreditan autenticación de una credencial LOGIN dedicada, HBA, TLS, Supabase/pooler ni usuario efectivo del proceso de Render.
- El dueño/superusuario conserva sus facultades. El control append-only de bitácora no convierte el almacenamiento en inmutable ante el administrador de infraestructura.
- No se otorgan privilegios por defecto a objetos futuros ni se reemplazan grants reales del sistema. Todos los cambios de roles/grants/propiedad de los ensayos se revierten.

## Ruta concreta restante de SEG-03

| Tramo | Estado | Resultado exigido |
|---|---|---|
| SEG-03A Diagnóstico efectivo | Terminado en desarrollo | Omitidos por columna/propiedad/capacidades detectados, rol normal compatible, consulta de solo lectura y limpieza comprobadas |
| SEG-03B Inventario y perfil explícito | Terminado en desarrollo | [Evidencia del perfil](SEGURIDAD_PERFIL_SQL_2026-12-11.md): 2.638 comprobaciones distintas, limpieza 23/23, build/lint; no provisionado en la API |
| SEG-03C | Terminado en desarrollo | SEG-03C terminado en desarrollo. [Conexión dedicada y transición](SEGURIDAD_LOGIN_SQL_2026-12-11.md). 29/29 aprobadas, build y lint correctos. SEG-03D pendiente de autorización y evidencia externa. Sigue SEG-04 en desarrollo. Sin publicación. |
| SEG-03D Runtime y separación productiva | Por validar externamente | Confirmar rol efectivo/endpoint/grants desde el runtime, provisionar y cambiar secretos solo con autorización aplicable; validar operaciones antes de retirar el acceso anterior |

Los scripts de migración actuales consumen DATABASE_URL. La separación exige credenciales distintas suministradas a procesos distintos; cambiar solo el nombre de una variable no es una frontera de seguridad. El procedimiento de transición debe impedir que la API reciba la credencial de mantenimiento y evitar un fallback silencioso entre ambas. La API no debe recibir propiedad ni facultad de administrar roles para resolver errores de permisos.

SEG-03C terminado en desarrollo. [Conexión dedicada y transición](SEGURIDAD_LOGIN_SQL_2026-12-11.md). 29/29 aprobadas, build y lint correctos. SEG-03D pendiente de autorización y evidencia externa. Sigue SEG-04 en desarrollo. Sin publicación.
