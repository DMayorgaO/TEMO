# Lectura coherente de sesión y caducidad tras espera — 2026-11-29

Estado: desarrollo, sin publicación ni migración.

## Alcance

La validación de acceso leía usuario/rol, después permisos y finalmente existencia de MFA para Administrador mediante consultas separadas. Esas lecturas podían corresponder a instantes distintos. También comprobaba exp al entrar, sin revisarlo después de esperar la base de datos.

Una prueba con reloj controlado reprodujo la aceptación de una sesión que venció durante la consulta. No acredita un incidente observado en producción.

## Cambios

- loadUser obtiene identidad, rol activo, versión y permisos activos con una sola sentencia SQL. Durante validación de token, la misma sentencia exige versión exacta y, para JEFA, claim MFA firmado y enrolamiento existente. No descarga secreto ni códigos MFA.
- Permisos y datos de identidad proceden de la misma instantánea de sentencia PostgreSQL. Cada solicitud vuelve a consultar, sin caché de autorización.
- El token se valida criptográficamente antes de SQL y se comprueba exp otra vez al completar la carga. El instante exacto de vencimiento se rechaza con 401.
- La lectura ligera de acceso sigue excluyendo foto; /auth/me conserva la foto y lee sus permisos coherentemente.
- Login y otros caminos que construyen un usuario desde una fila propia conservan su lectura de permisos y controles existentes; no se sustituyen sus bloqueos/revalidaciones.
- Se mantienen duración de 13 horas para sesiones nuevas, vencimiento original de tokens anteriores, MFA, bloqueo por rol/cuenta, cambio obligatorio de contraseña y permisos de rutas.

No se pretende impedir toda revocación posterior a la autorización de una petición ni cancelar una transacción financiera en curso cuando llega exp. Las revalidaciones dentro de las escrituras continúan siendo obligatorias. El alcance de este bloque es la lectura de sesión y su frontera de caducidad tras esperar a la base.

## Evidencia

14 pruebas dirigidas aprobadas y repetidas con rol SQL restringido. Incluyen los tres roles, una sola consulta por validación, permisos actuales sin inactivos, versión revocada, cuenta/rol inactivo, cambio de usuario, MFA ausente o eliminado, requisito de cambio de contraseña y foto exclusiva de la lectura completa. Fixtures sintéticos en PostgreSQL preview con rollback; la caducidad durante la espera usa reloj controlado y consultas simuladas. No se utilizaron sesiones reales ni credenciales del negocio.

Logs privados: tmp/session-snapshot-before.log, tmp/session-snapshot-after.log, tmp/session-snapshot-sql.log, tmp/session-snapshot-restricted.log, tmp/session-snapshot-build.log, tmp/session-snapshot-lint.log. Compilación y lint backend aprobados.

Regresión general final: 534 pruebas backend aprobadas, sin fallos ni omitidas (tmp/session-snapshot-full.log), incluyendo identidad, MFA, sesión, permisos HTTP y flujos financieros. No se midió latencia productiva ni se cambió infraestructura. El checklist global permanece abierto.
