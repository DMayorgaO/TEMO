# Confirmación final del inicio de sesión

Fecha: 2026-12-01. Solo desarrollo, sin publicación ni migraciones.

## Comportamiento

Después de comprobar contraseña o MFA, `completeLogin` vuelve a validar usuario, rol y versión exacta bajo el bloqueo común de identidad. Mantiene el bloqueo de usuario/rol y, para Administrador, del enrolamiento MFA, hasta confirmar los registros de acceso exitoso y la auditoría obligatoria. La comprobación existente de usuario normalizado, rol identificado y bloqueo temporal sigue vigente.

El token se firma después de confirmar esa transacción. Sus trece horas se cuentan desde ese momento; una espera SQL anterior ya no consume parte de esa duración. No se cambia la duración configurada, la firma, el formato ni el vencimiento de tokens anteriores.

Si la identidad cambia, falta MFA administrativo o falla la auditoría/confirmación, no se devuelve una sesión exitosa. La actualización de último acceso, los contadores y el intento exitoso se revierten con la auditoría. Se conservan el cambio obligatorio de contraseña y el acceso de cajeros/transferistas sin MFA.

Antes ya se esperaba la transacción antes de devolver el token: emitirlo internamente antes de esa espera no significaba que se entregara al cliente cuando fallaba la auditoría. La corrección mueve también su creación al momento de confirmación y refuerza las comprobaciones concurrentes.

## Evidencia

- Nueva suite `login-completion-boundary.test.cjs`: 34 comprobaciones. Antes del cambio, el ensayo inicial de 31 registró 27 aprobadas y cuatro fallos contando el padre: fecha de emisión previa a confirmación, firma interna pese a fallo transaccional y MFA ausente en confirmación administrativa. La falta inicial de conexión preview no se contó como reproducción SQL.
- Matriz de tres perfiles: identidad vigente, versión revocada, cuenta/rol inactivo, cambio de rol/usuario, bloqueo temporal introducido después de validar contraseña, cambio obligatorio y reversión por auditoría fallida. MFA ausente se comprueba específicamente para Administrador.
- Dos conexiones SQL independientes acreditan que rol y MFA permanecen bloqueados hasta confirmar la auditoría, y que una eliminación de MFA confirmada durante una espera real del usuario rechaza el ingreso sin efectos de éxito. Se usa `pg_locks` para comprobar la espera; la auditoría no es visible antes de COMMIT.
- La prueba temporal usa reloj simulado y una transacción sintética; no se presenta como medición de latencia productiva. El fallo transaccional comprueba que no hay firma ni reintento automático.
- **59 pruebas dirigidas aprobadas**, incluyendo concurrencia de login, bloqueo por intentos, MFA y operación con rol SQL restringido. La nueva matriz SQL se repitió con rol restringido: **29 aprobadas**. Las carreras entre conexiones usan el rol normal de preview.
- Los usuarios, secretos de prueba y registros son sintéticos. Se usa rollback exterior o limpieza específica por identidad. Los ensayos no verifican VIP Access real ni sesiones productivas.
- Compilación y lint backend aprobados. Regresión general: **682 pruebas backend aprobadas**, sin fallos ni omitidas (`tmp/login-completion-full.log`).

## Límites

El bloqueo de confirmación es corto y no se mantiene mientras una persona escribe contraseña o código. Añade validación de identidad y bloqueo administrativo a esta fase; no se afirma capacidad o latencia productiva medida.

Una revocación posterior a COMMIT puede invalidar inmediatamente el token recién emitido: el guard continúa comprobando la versión y el rol actuales. Tampoco se promete entregar una respuesta si se pierde la conexión después de confirmar.

La verificación MFA y la confirmación de login siguen siendo transacciones distintas. Un desafío puede quedar consumido aunque la confirmación posterior falle; corresponde iniciar el acceso nuevamente, sin repetir automáticamente un código usado. No se reduce la validación criptográfica, la ventana horaria ni los límites de intentos. Los pendientes generales de seguridad e infraestructura continúan abiertos.
