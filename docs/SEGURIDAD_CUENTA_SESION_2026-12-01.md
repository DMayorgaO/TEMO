# Cuenta, sesión y cambios de credenciales

Fecha: 2026-12-01. Solo desarrollo; sin publicación ni migraciones.

## Cambios

- `GET /api/auth/me` comprueba la caducidad verificada antes y después de consultar el perfil. Una lectura que termina después del vencimiento no devuelve el perfil ni prolonga la sesión. El control posterior se limita al handler de lectura: no se aplica como comprobación de expiración después de confirmar una escritura de contraseña o foto.
- La lectura de sesión vuelve a exigir enrolamiento MFA para Administrador dentro de la misma consulta que carga el perfil y los permisos. Cajeros y transferistas conservan su acceso sin MFA; el estado de cambio obligatorio de contraseña sigue siendo consultable.
- El cambio de contraseña utiliza el bloqueo/revalidación común de mutaciones de sesión: usuario activo, rol activo y versión exacta. Conserva el bloqueo administrativo y permite el cambio obligatorio. Después comprueba y retiene el MFA administrativo hasta terminar la modificación y su auditoría.
- La foto de perfil también comprueba y retiene el enrolamiento después de validar y bloquear la identidad. Si falta, no escribe foto ni auditoría de éxito.
- Antes de emitir el token posterior al cambio de contraseña, la recarga del perfil comprueba nuevamente el requisito MFA. No se cambia la duración, la firma ni el formato del token.
- Cerrar sesión conserva su política de revocación: el servicio puede revocar una identidad vigente aunque haya desaparecido el enrolamiento. Esto no elimina el requisito MFA del guard HTTP para llegar a la ruta; es una protección interna del cierre ante cambios posteriores a autenticar.

## Evidencia

La primera ejecución SQL no pudo conectar porque preview estaba detenido; no se cuenta como reproducción del defecto. Se inició con el lanzador habitual, conservando la base. Con PostgreSQL activo, cuatro comprobaciones reprodujeron el comportamiento anterior: vencimiento durante lectura y ausencia de MFA en lectura, foto y contraseña. El ensayo previo registró diez aprobadas y cinco fallos contando el test padre.

La nueva suite `account-operation-boundary.test.cjs` contiene 18 comprobaciones finales:

- Vencimiento simulado durante la lectura del handler; esta comprobación usa un servicio sintético, no se presenta como un recorrido HTTP completo.
- Tres perfiles con lectura/foto válidas, cambio obligatorio de contraseña e invalidación de versión anterior, y rollback de contraseña/foto cuando falla auditoría.
- Administrador sin enrolamiento: rechazo de lectura, foto y contraseña, sin cambios parciales; cierre conserva revocación.
- Dos conexiones SQL independientes: retirar MFA mientras contraseña/foto esperan por un bloqueo real de usuario impide ambas modificaciones. Se observa la espera en `pg_locks` y se compara contraseña, foto, versión y cantidad de eventos.

58 pruebas dirigidas aprobadas. Se actualizó un mock de la prueba de cambio de rol para representar la nueva consulta de identidad, conservando su rechazo de emisión de token ante deriva de rol/versión. Catorce comprobaciones de la matriz SQL repetidas con rol restringido aprobaron; la carrera entre conexiones usa el rol normal de preview. Los datos son sintéticos, con rollback exterior o limpieza específica de los actores concurrentes.

La primera regresión general detectó una fixture de recuperación que consultaba una sesión administrativa sin enrolamiento. Se añadió MFA sintético a ese usuario de prueba; las 14 comprobaciones de ese ciclo volvieron a aprobar con rol SQL restringido. No se cambió el comportamiento público de recuperación para conseguirlo.

Recorrido de recuperación de transacciones múltiples aprobado en navegador a 1366×768 y 1920×1080, con todas las APIs interceptadas: conserva pestañas, tasas, efectivo y referencia idempotente sin duplicar efectos. No es una prueba financiera productiva ni una verificación de OTP real.

Build y lint backend aprobados. Regresión general final: **648 pruebas backend aprobadas**, sin fallos ni omitidas (`tmp/account-boundary-full-final.log`). Las dos suites repetidas con rol restringido suman 28 comprobaciones aprobadas.

## Límites

El MFA se valida criptográficamente al autenticar; aquí se comprueba y conserva el enrolamiento, sin pedir otro código ni leer el secreto cifrado. La lectura del perfil es una comprobación puntual y no retira contenido ya entregado.

Una escritura confirmada no se revierte por un fallo posterior al recargar el perfil o por una respuesta de red perdida; no hay repetición automática. La recuperación por correo y el inicio de sesión mantienen sus controles existentes. Este bloque no declara terminada la matriz general de permisos ni los controles externos de infraestructura y auditoría.
