# SEG-02F2 — Autenticación por ruta

Fecha: 2026-12-05, Managua. Estado: terminado en desarrollo. Sin publicación ni cambios de lógica de aplicación.

## Alcance y evidencia

Se añadió `backend/tests/auth-http-sql.test.cjs`: servidor Nest efímero con AuthController, AuthGuard, AuthRouteGuard, AuthService y MFA reales; contraseñas verificadas con PostgreSQL y JWT emitidos por el servicio. Ocho manejadores y GET/HEAD de sesión. Usuarios sintéticos JEFA, CAJERO y TRANSFERISTA; preview en loopback, transacción exterior y rollback por escenario. Correo interceptado, sin envíos externos.

- 15 casos de login por rol: válido, contraseña incorrecta, usuario inactivo, bloqueo temporal y rol inactivo.
- 75 casos de sesión, foto, cambio de contraseña y logout: identidad vigente, versión revocada, usuario inactivo, cambio obligatorio de contraseña y rol inactivo, para los tres roles.
- 6 casos MFA: código de recuperación válido, incorrecto, reutilizado; desafío vencido, revocado y consumido. El alta inicial usa TOTP real; login administrativo no entrega JWT antes de MFA.
- 7 casos de recuperación: respuesta genérica para cuentas elegibles/no elegibles/inexistentes y confirmación válida, incorrecta, vencida, revocada, correo cambiado o reutilizada. Recuperar contraseña invalida la sesión anterior y conserva MFA.
- 25 casos de credencial ausente, manipulada, vencida, con versión incorrecta o malformada en cinco operaciones protegidas.
- 8 contratos estrictos: campos/query ajenos rechazados sin modificar identidades, auditoría ni enviar correo.

Los 136 subcasos más la prueba contenedora suman **137 comprobaciones**, aprobadas en preview normal y repetidas con rol SQL restringido, sin fallos ni omitidas. La repetición no representa casos distintos adicionales. Se verifica duración de sesión de 13 horas, persistencia de foto, cambio real de contraseña, revocación de JWT y conservación de identidad/auditoría ante rechazos de sesión.

Comportamientos vigentes confirmados: bloqueo temporal de login devuelve 429; activar MFA incrementa la versión de sesión. GET de sesión continúa disponible para cambiar una contraseña obligatoria; HEAD y foto devuelven 403 en ese estado. Las expectativas iniciales del ensayo se ajustaron a esos contratos; no se modificó seguridad para hacer pasar pruebas.

## Regresión y validación

**77 comprobaciones relacionadas aprobadas**, sin fallos ni omitidas: auth-token, auth-inputs, auth-session-boundary, auth-expiration-boundary, mfa-login, mfa-identity-boundary, mfa-secret-vault, recovery-lifecycle, recovery-identity-boundary, recovery-email y password-policy. Incluyen caducidad tras esperas, concurrencia, límites persistentes de recuperación, rollback de auditoría, cifrado de secretos y conservación de MFA. Total de esta selección: **214 comprobaciones distintas**, más la repetición restringida de las 137 nuevas.

Ejecución: Node portable 22.23.4, `TEMO_TEST_PREVIEW=1`; nueva matriz repetida con `TEMO_TEST_RESTRICTED_ROLE=1`. Regresiones con `node --test --test-concurrency=1`. Logs privados en `tmp/seg02f2-final.log`, `tmp/seg02f2-restricted.log` y `tmp/seg02f2-regression.log`.

## Límites y continuación

`npm run build` y `npm run lint` aprobados para backend y frontend. El build conserva la advertencia de tamaño del bundle frontend superior a 500 kB; no es un fallo de compilación.

El módulo de ensayo monta el controlador y servicios reales, pero no todo AppModule: no acredita conjuntamente middleware productivo, filtros globales, límites HTTP por IP, infraestructura ni interfaz. Los límites de recuperación y concurrencia se comprueban en regresiones relacionadas, no como una matriz HTTP exhaustiva de todos los límites. No se ensayó producción ni entrega real de correo. La matriz conserva estado parcial por ruta para no atribuir esta evidencia a dimensiones no probadas.

Siguiente: **SEG-02F3 — Lecturas y exportaciones reales**. SEG-02/SEG-02F siguen avanzados; F4 resolverá variantes financieras y conciliación final.
