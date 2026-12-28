# SEG-10F — Reautenticación y transporte web

12 de diciembre de 2026 · Evaluación en desarrollo

## Decisión

Conservar el transporte actual en TEMO. La variante de cookie queda como candidata para un piloto HTTPS tras resolver la identidad por pestaña. Las pruebas usan registros sintéticos en PostgreSQL desechable y orígenes .test interceptados en Edge. No se registraron rutas ni se modificaron las credenciales, las sesiones o la configuración de producción.

## Política evaluada

| Operación del adaptador | Requisitos |
| --- | --- |
| Consulta de prueba CSRF | GET, origen web exacto, cookie única, sesión vigente. Antes de integrar, exigir respuesta privada sin caché |
| Salida propia | POST JSON, origen exacto, prueba CSRF de esa sesión y revocación confirmada antes de expirar la cookie |
| Cierre administrativo individual | Mismos controles de escritura, Administrador con MFA, destino y sesión vinculados, confirmación, referencia y código TOTP nuevo |
| Cierre administrativo global | Mismos controles administrativos, destino y confirmación global explícita |

La comprobación TOTP comparte contador y bloqueo con el ingreso. Se realiza en la transacción del cierre y no produce otra sesión. Los intentos fallidos se contabilizan y auditan antes de responder. Cinco fallos activan el bloqueo de verificación de 15 minutos. La salida propia sigue disponible. Un reintento administrativo exige código nuevo y la misma referencia para conciliar el recibo. Evitar reintentos automáticos. Si el cierre administrativo incluye al propio actor, el cliente deberá descartar la sesión invalidada.

La cookie de laboratorio usa prefijo __Host-, Secure, HttpOnly, SameSite=Strict, Path=/, sin Domain y con tiempo restante de la sesión. La prueba CSRF se deriva de la credencial mediante HMAC con dominio separado. Se comprueba el origen exacto además de la cabecera de prueba. El adaptador recibe cabeceras normalizadas y rechaza Authorization simultáneo. No exponer la cookie al código del cliente ni guardar códigos o pruebas en logs.

## Compatibilidad y transición pendiente

1. En Edge, dos pestañas del perfil enviaron la misma cookie. Otra página de un subdominio hermano también pudo iniciar una petición que la incluía. La web no puede fiarse únicamente de SameSite. App.tsx y AdminDashboard.tsx dependen del token por pestaña, incluso para descartar respuestas antiguas de exportación.
2. Antes del piloto decidir si se admite una cuenta por perfil. Si se necesitan cuentas distintas simultáneas en el mismo perfil, conservar el transporte actual hasta diseñar y comprobar su aislamiento. Exigir identificador público de sesión esperada por pestaña y rechazar cambios de identidad antes de leer, guardar, recuperar borradores o entregar exportaciones. Limpiar memoria y caché al cambiar de usuario. Nunca reenviar automáticamente operaciones financieras.
3. Inventariar rutas y clientes. Separar modos por despliegue o contrato explícito, sin fallback de credenciales. Preparar HTTPS también en desarrollo de red local. Comprobar CORS con origen exacto, credenciales, preflight, cabeceras duplicadas, caché, proxy y cookies de salida. Proteger ingreso y MFA previos a sesión con origen y desafío previo independiente. Revisar cambios de roles, restablecimiento MFA y demás acciones críticas antes de ampliar reautenticación.
4. Ensayar con sesiones nuevas, sin convertir tokens antiguos. Preservar 13 horas, avisos 15/5, inactividad y recuperación de borradores. Verificar concurrencia, revocación y cierre entre pestañas. Para revertir, pausar escrituras, conciliar recibos, invalidar sesiones piloto, expirar cookies y exigir nuevo ingreso en el modo anterior. No reactivar credenciales revocadas.

## Evidencia y alcance

- 225 pruebas backend y nueve frontend aprobadas. Compilación y lint correctos. El ensayo de cierre usó el reloj simulado de Node para generar pasos TOTP consecutivos y el almacén MFA sintético. Se comprobaron rechazo por rol, origen, mezcla de credenciales, prueba ausente o de otra sesión, repetición de código y bloqueo.
- Un recorrido de Edge con respuestas interceptadas comprobó ámbito de host, HttpOnly, envío entre pestañas, subdominio hermano y eliminación. Los endpoints de emisión y borrado de la maqueta solo simulan Set-Cookie. El contrato de escritura se probó por separado en backend.
- Quedan fuera el flujo HTTP integrado, VIP Access en un equipo real, dispositivos móviles, infraestructura externa y publicación. El adaptador reforzado está en backend/tests/helpers/session-lab-web.cjs. El adaptador anterior de SEG-10C sigue separado para regresión. Ninguno se importa en la API habitual.

Sigue SEG-11 con las verificaciones reproducibles de entrega.
