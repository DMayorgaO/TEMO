# SEG-08B — Acceso administrativo y recuperación de proveedores

12 de diciembre de 2026. Preparación local terminada en desarrollo. Revisión de cuentas pendiente. Sin publicación.

## Resultado y prioridad

Se revisaron el manifiesto de Render y los límites entre secretos de API y configuración pública. El acceso a los paneles reales, las credenciales activas y las vías de recuperación no se inspeccionaron. Las 42 comprobaciones externas comienzan pendientes. No representan 42 fallos.

Empezar por correo y dominio para evitar depender de una cuenta que también se intenta recuperar. Revisar después GitHub y Render por su capacidad de publicar cambios, Supabase por los datos, Cloudflare por el tráfico y Resend por la recuperación de contraseñas. Si hay un incidente activo, aplicar primero [la respuesta a incidentes](RESPUESTA_RECUPERACION_TEMO.md).

| Servicio | Qué debe verificar el titular o responsable autorizado | Prueba de recuperación o continuidad |
|---|---|---|
| Correo administrativo | Titularidad, sesiones, delegaciones, reenvíos, aplicaciones autorizadas y factores de recuperación | Comprobar una vía alternativa que no requiera el buzón o teléfono perdido |
| Registrador | Titular, renovación, bloqueo de transferencia, contactos y delegación de DNS | Verificar cómo recuperar el dominio sin depender exclusivamente de su propio correo |
| GitHub | Acceso al repositorio, ramas protegidas, colaboradores, aplicaciones, claves de despliegue, automatizaciones y tokens | Confirmar que un responsable autorizado conserva el control si se pierde la cuenta habitual. No hacer push de prueba |
| Render | Propietarios, proyectos, API y web, integración Git, permisos de despliegue, hooks, tokens y variables efectivas | Contrastar revisión activa con la aprobada y verificar quién puede detener o revertir una publicación |
| Supabase | Organización, proyectos, miembros, tokens de gestión, credenciales de conexión y separación entre API, migración y respaldo | Comprobar que existe un acceso administrativo de emergencia y una restauración ensayada fuera de producción |
| Cloudflare | Cuenta, zonas, miembros, permisos de DNS, tokens, integraciones y cambios recientes | Confirmar acceso independiente del ingreso a TEMO y disponibilidad de la configuración DNS aprobada |
| Resend | Equipo, remitentes y dominios, claves de envío, integraciones y webhooks | Verificar quién puede restablecer el envío y cómo validar la entrega en un buzón autorizado |

Si dos funciones recaen en el mismo proveedor, revisar ambas y registrar la dependencia en la evidencia privada. No crear una cuenta adicional de forma automática. Cuando el inicio sea federado, seguir la revisión hasta el proveedor de identidad y comprobar también los métodos alternativos.

## Seis controles por servicio

| Campo | Criterio para marcar confirmado |
|---|---|
| titular | Se identificó al responsable actual y se comprobó que el negocio conserva el control. |
| mfa | Se comprobó el segundo factor de todos los accesos privilegiados y su alternativa de recuperación. Documentar excepciones. |
| miembros | Se cotejaron personas, funciones, invitaciones pendientes y bajas con las autorizaciones actuales. |
| accesosTecnicos | Se inventariaron aplicaciones, tokens, claves, automatizaciones y sesiones con alcance, propietario y necesidad. Si no existen, registrar cómo se comprobó. |
| recuperacion | Se verificó una vía independiente mediante un ensayo controlado sin desactivar el acceso vigente ni consumir códigos reales innecesariamente. |
| rotacion | Hay responsable, dependencias y procedimiento de sustitución y revocación probados. Se revisó la última sustitución o la ausencia de claves aplicables. |

## Registro de revisión

El archivo local tmp/provider-review.json está excluido de Git. Es un registro de trabajo temporal. Conservar la evidencia duradera en una ubicación privada del titular fuera del repositorio. Para cada identificador y fecha registrar allí el responsable, el ámbito, el resultado observado, la acción pendiente y su seguimiento. No incluir contraseñas, enlaces de recuperación, QR, semillas, códigos, tokens, certificados ni volcados de variables.

El formato local solo admite estado y fecha. Usar pendiente y fecha null mientras no haya evidencia. Usar corregir si la revisión identificó una diferencia y confirmado al cumplir el criterio. Para ambos se exige la fecha efectiva en formato AAAA-MM-DD, sin fechas futuras de Managua. Reabrir el control cuando cambien las condiciones. La fecha no implica vigencia indefinida.

Ejecutar ambas órdenes desde la raíz del repositorio con las dependencias instaladas y el Node aprobado.

    node scripts/check-provider-access.mjs
    node scripts/check-provider-access.mjs --require-review

La primera orden revisa el manifiesto y resume la declaración local. La segunda devuelve código 3 mientras queden controles pendientes o por corregir. El código 2 indica configuración o registro inválido. Si se perdió el archivo local, recuperar la copia autorizada o usar --init para generar uno vacío dentro de tmp. El inicializador no sobrescribe. Una salida 0 no comprueba por sí sola los paneles ni autoriza publicar.

## Pérdida de acceso o baja

1. Identificar el incidente y los servicios dependientes. Preservar la última sesión confiable mientras se valida otra vía de control, salvo que esté comprometida. Registrar la hora y el alcance en privado.
2. Desde un equipo confiable, usar el factor alternativo o el procedimiento oficial de recuperación. Si no existe una vía probada, escalar al titular y al soporte oficial. No compartir claves ni códigos en el chat.
3. Con autorización, revocar sesiones y accesos de la persona o equipo afectado. Revisar delegaciones, autorizaciones de aplicaciones, tokens, automatizaciones y mecanismos de recuperación. Si hay exposición activa, priorizar la contención frente a la continuidad de la credencial comprometida.
4. Revisar cambios de DNS, código, despliegues, accesos a datos y correo durante el incidente. Reconciliar operaciones inciertas antes de repetirlas. Registrar quién verificó el acceso recuperado y las revocaciones.
5. Para una baja planificada, transferir primero la propiedad y las automatizaciones, retirar permisos en cada proveedor y comprobar que no quedaron sesiones ni invitaciones activas. La baja en TEMO no acredita la baja del proveedor.

## Rotación coordinada

Preparar inventario de consumidores y retorno antes del cambio. Ensayar con datos sintéticos. Cuando el proveedor permita coexistencia, preparar la sustituta con el mínimo alcance, actualizar consumidores, comprobar funcionamiento, revocar la anterior y verificar la revocación. Si no hay coexistencia, acordar una ventana y una alternativa de recuperación. No volver a habilitar secretos comprometidos. Toda acción externa requiere autorización.

| Dependencia | Precaución específica y comprobación |
|---|---|
| GitHub, Render y Cloudflare | Distinguir accesos personales y automatizaciones. Revisar permisos efectivos, hooks y cambios previstos antes de revocar. No provocar un despliegue ni alterar DNS para probar. |
| DATABASE_URL | Separar credenciales de API, migraciones y respaldo. Probar reconexión con permisos mínimos y TLS, incluida una conexión nueva después de retirar la anterior. No tomar una conexión del pool ya abierta como prueba. |
| AUTH_SECRET | Firma sesiones y participa en los códigos de recuperación. Un cambio puede invalidarlos. Coordinar salida de usuarios, operaciones sin confirmar y reingreso con código nuevo. |
| MFA_ENCRYPTION_KEY | Conservar acceso protegido a la clave compatible con los respaldos. Ensayar descifrado, recifrado y reversión en una copia aislada antes de sustituirla. No existe una rotación automática acreditada. Un reemplazo directo puede impedir el ingreso de administradores. |
| BATCH_DRAFT_KEY | Conservar la clave mientras haya borradores recuperables. Coordinar su resolución o caducidad y comprobar la limpieza antes de sustituirla. Una rotación urgente puede impedir recuperar trabajos en curso. |
| RESEND_API_KEY | Limitar el permiso al envío y al dominio necesario cuando sea posible. Verificar remitente, entrega y uso del código más reciente sin registrar su contenido. No ampliar perfiles de recuperación sin decisión del titular. |

## Cambios locales y evidencia

- scripts/check-provider-access.mjs comprueba la estructura de los dos servicios, rama, despliegue automático, variables permitidas, valores públicos y fuentes de secretos en render.yaml. No inspecciona el panel ni certifica todo el contenido del archivo. El manifiesto declara main y despliegue automático para ambos servicios. Una publicación requiere autorización aparte.
- RESEND_API_KEY, PASSWORD_RESET_EMAIL_FROM y BATCH_DRAFT_KEY no se declaran en el manifiesto actual. Verificar su estado en el servicio de API antes de una publicación. La recuperación persistente requiere además la bandera pública VITE_BATCH_DRAFTS y las migraciones correspondientes. La política web aún permite el origen anterior de Render. Revisarlo en SEG-08C antes de decidir si se retira.
- backend/src/config/environment.validation.ts rechaza reutilizar una clave para sesión, MFA, borradores o correo, incluidas representaciones equivalentes de claves de 32 bytes. frontend/vite.config.ts y frontend/src/utils/security-policy.ts limitan las variables públicas a las cinco previstas y comprueban sus valores. Una variable nueva exige revisar el contrato. No se leyó ningún archivo privado para inventariar credenciales.
- Compilación y lint de backend y frontend aprobados. Vite mantiene el aviso de tamaño del paquete. Pasaron 23 pruebas de backend y 6 de frontend sin omisiones con Node 22.23.4. Incluyen provider-access, runtime-security, development-launcher, http-boundary, mfa-identity-boundary y security-policy. Se usó PostgreSQL de preview para HTTP y MFA. No se probaron cuentas de proveedores.
- Se comprobó la carga efectiva de la configuración de Vite con una variable sintética prohibida y una configuración pública válida. La revisión estricta devolvió 3 con 42 controles pendientes y un segundo intento de inicialización devolvió 2 sin sobrescribir el archivo.
- Pendientes externos de SEG-08A y SEG-08B abiertos. Sigue SEG-08C con inventario local de dominios, orígenes y proxy. Después corresponde preparar el piloto de dispositivos y revisar la política de correo.
