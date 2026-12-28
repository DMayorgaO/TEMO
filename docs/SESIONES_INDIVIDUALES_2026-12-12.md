# SEG-10A — Sesiones individuales y avisos de acceso

Diseño del 12 de diciembre de 2026. Ningún cambio activo en autenticación, duración, base de datos o permisos. Los contratos, plazos y pantallas siguientes son propuestas para desarrollo.

## Qué sucede hoy

- AuthService.issueToken firma usuario, versión, segundo de emisión, vencimiento y, cuando corresponde, MFA. Con la misma identidad y versión, dos emisiones sintéticas en el mismo segundo resultaron idénticas. No deducir una sesión individual del token actual, la IP o la hora.
- AuthService.logout y CatalogsService.revokeUserSessions incrementan version_sesion y afectan a la cuenta completa. La interfaz elimina el acceso local aunque falle la solicitud de salida. No interpretar esa limpieza como confirmación del servidor.
- El archivo de despliegue declara 13 horas y 30 minutos de inactividad. La web avisa 15 y 5 minutos antes del vencimiento. El temporizador de inactividad se aplica en el navegador. Una consulta automática no acredita uso humano. El cierre de la interfaz por sí solo no garantiza revocación remota.
- Los borradores cifrados de lote tienen vínculo con usuario, turno y versión global. La migración 057 prevé descartarlos cuando cambia la versión. Los códigos de recuperación también dependen de esa versión. Evitar cambiarla para invalidar un único ingreso.

## Experiencia propuesta

En Usuarios, el Administrador abre Sesiones, consulta una cuenta y ve alias corto, familia de navegador y sistema, inicio, última consulta aproximada, vencimiento y estado. Mostrar hora de Managua y cambio de día. Destacar la sesión propia. Vigente significa que podría autorizar una petición, no que haya una persona conectada. No inferir la sucursal ni el equipo físico de la IP. Dos ingresos en el mismo equipo son sesiones distintas. Dos pestañas que comparten la misma credencial se cierran juntas.

- **Cerrar sesión** muestra alias, entorno y hora, advierte sobre trabajo sin guardar y solicita confirmación. No modifica el turno ni los demás ingresos. El botón Cancelar y Escape no llaman a la API.
- **Cerrar todas las sesiones** conserva el alcance actual y exige confirmación diferenciada. En caso de equipo perdido, usar el procedimiento SEG-08D si no se identifica con certeza el acceso afectado. Revocar una sesión no bloquea un dispositivo ni impide un nuevo inicio válido.
- La salida ordinaria debe cerrar solo la sesión propia una vez activado el nuevo contrato. Si la conexión falla, limpiar el navegador e informar que falta confirmación remota. No mostrar éxito ante un resultado incierto.
- El cierre de la sesión actual vuelve al ingreso. Una sesión ajena deja de autorizar al siguiente contacto con la API. Sin comunicación no se promete borrado del contenido ya visible. Ningún aviso, sondeo o actualización de actividad extiende las 13 horas.

La maqueta local SEG-10A-sesiones.html utiliza datos ficticios, sin persistencia ni solicitudes de red. Está en tmp, excluida de publicación. Ilustra la vista administrativa de otra cuenta.

## Contrato mínimo propuesto

1. Crear en PostgreSQL una fila por ingreso, después de verificar contraseña y, para Administrador, VIP Access. Registrar el éxito y la sesión en la misma transacción. Emitir la credencial solo tras confirmar. Los retos incompletos no crean sesiones. El acceso básico por cambio obligatorio mantiene únicamente los permisos actuales.
2. Usar un identificador aleatorio de sesión firmado en la credencial y otro UUID público independiente para la selección en pantalla. Guardar únicamente la huella criptográfica del identificador privado, nunca el token. Un alias visible no autoriza acciones. Vincular usuario, versión de emisión, inicio UTC y vencimiento absoluto idéntico al firmado. Únicos para huella e identificador público. Indexar usuario, vencimiento e identificador público y prever limpieza por lotes.
3. Resolver sesión, titular, versión, rol activo y MFA en la validación vigente de la API. Ante sesión ausente, expirada, revocada, versión desactualizada o usuario incompatible, denegar. No confiar en datos enviados por el navegador sobre identidad o vigencia. Ningún caché local decide permisos. Verificar desde dos procesos.
4. Proponer GET /auth/sessions para las propias y GET /catalogs/usuarios/:id/sessions solo para Administrador vigente. Usar paginación acotada, orden estable, Cache-Control no-store y auditoría de lectura. No devolver IP, agente bruto, huella privada ni datos de otras cuentas. La cuenta básica en cambio obligatorio no abre el inventario.
5. Proponer POST /catalogs/usuarios/:id/sessions/:publicId/revoke. Autorizar Administrador, revalidar sesión del actor y vínculo del destino, exigir confirmación y aplicar la política de reautenticación antes de activar. No aceptar actor, rol o versión en el cuerpo. Ocultar la existencia de sesiones de otro titular. Repetir una revocación autorizada no duplica efectos ni auditoría de éxito. Conservar la acción global existente. La salida propia se obtiene del contexto validado.
6. Guardar revocación, hora, actor, motivo de catálogo y auditoría obligatoria atómicamente. Si falla la auditoría, revertir. Una revocación global, recuperación, cambio de contraseña o cambio de identidad invalidan las sesiones de la versión anterior. En cambio de contraseña válido emitir una nueva sesión únicamente para el flujo autorizado. Los códigos de recuperación previos deben seguir invalidándose en los eventos globales. Al separar la salida ordinaria del cierre global, invalidar explícitamente los códigos anteriores que hoy invalida logout, dentro de la misma transacción.
7. Antes de publicar, documentar la matriz de rutas y exigir reautenticación para los cierres administrativos sensibles según el diseño de SEG-10. No habilitar rutas genéricas de administración de sesiones.

## Operaciones en curso y borradores

Revisar todos los puntos que hoy solo transportan sessionVersion. Propagar la identidad individual validada hasta el servicio y la transacción de escritura. Acordar un orden único de bloqueo de usuarios y sesiones, ordenando por identificador cuando haya varios, compatible con los bloqueos financieros existentes. Evitar interbloqueo entre administradores que se revoquen mutuamente.

- Si la revocación confirma primero, la siguiente escritura se rechaza antes de modificar datos. Si una escritura obtuvo el bloqueo válido primero, resolver su transacción y su recibo antes de confirmar la revocación. No interrumpir a ciegas un COMMIT. Probar ambas secuencias con SQL concurrente.
- Antes de entregar lecturas sensibles y exportaciones, revalidar también la sesión individual, incluso tras espera en el pool. Mantener la auditoría y el alcance por rol, sucursal, turno y registro.
- Al revocar, impedir acceso del ingreso invalidado al borrador y limpiar su caché al detectar el rechazo. Conservar la recuperación para el mismo titular autorizado y turno válido conforme a la política de borradores. No copiar datos financieros al inventario. Mantener revisión de contenido para que otra sesión no sobrescriba trabajo reciente. La revocación global conserva la política de descarte existente.
- Ante respuesta perdida de un pago, conciliar por el recibo original antes de intentar otro registro. Un cierre no equivale a anulación ni a traspaso.

## Privacidad y alertas

Propuesta inicial sujeta a revisión del titular. Registrar únicamente familia de navegador y sistema a partir de categorías permitidas, con valor Desconocido. No recopilar geolocalización, identificadores de hardware, huellas del navegador ni direcciones IP completas en el inventario. No alterar los datos de auditoría ya requeridos. Tratar el entorno declarado como orientativo.

Mostrar la última consulta en intervalos de cinco minutos, con actualización como máximo una vez por intervalo por sesión y sin bloquear autorización ni escrituras. No equipararla a la actividad humana del temporizador. No escribir por cada sondeo. Ocultar sesiones finalizadas del listado vigente al instante por condición de consulta. Proponer depurar sus metadatos operativos a los siete días del fin efectivo, en lotes medidos y con recuento de errores. Separar esa limpieza de la retención de bitácora obligatoria y de cualquier incidente bajo investigación.

Proponer un aviso interno a las otras sesiones vigentes de la misma cuenta tras un nuevo ingreso confirmado, una sola vez por evento, con hora y familia de entorno. Mostrar «No reconozco este acceso» con salida hacia el procedimiento de contención. Si no hay otra sesión, permitir consultar el último acceso anterior dentro de la retención disponible. No notificar como ingreso un intento fallido ni un reto MFA pendiente. Sin envío automático de correo, WhatsApp o mensajes externos. Fallar al mostrar un aviso no sustituye ni modifica el registro obligatorio.

## Secuencia y aceptación

| Bloque | Trabajo y evidencia exigida |
|---|---|
| 10B | Prototipo aislado de registro, emisión y validación. Dos ingresos en el mismo segundo generan sesiones distintas. Probar vencimiento, MFA, cambio obligatorio y dos procesos. Sin activar en producción. |
| 10C | Revocación individual y global atómicas. Probar identidad ajena, repetición, auditoría fallida, cambio de contraseña, códigos anteriores y cierre propio. |
| 10D | Propagar a operaciones sensibles, exportaciones y borradores. Ejecutar carreras de revocación, reintentos, protección de saldos y escrituras con rol SQL restringido. |
| 10E | Inventario, avisos y limpieza. Validar privacidad, carga del sondeo, accesibilidad y ambas resoluciones. Mantener 13 horas y avisos de 15 y 5 minutos. |
| 10F | Evaluar reautenticación, cookies y CSRF, decidir compatibilidad y transición antes de publicar. |

No activar fases parciales sobre cuentas reales. Ensayar el corte con versiones antiguas en una copia aislada. El plan preferido exige coordinar una pausa, guardar y conciliar operaciones, retirar servidores antiguos y pedir nuevo ingreso a credenciales sin identificador individual. No crear una sesión retrospectiva a partir de una credencial anterior. Para revertir, impedir que una versión antigua vuelva a aceptar sesiones revocadas, evaluar impacto en códigos y borradores y exigir nuevo ingreso seguro. No borrar registros ni restaurar una base sobre movimientos posteriores.

## Evidencia de esta etapa

40 pruebas backend aprobadas entre session-snapshot, auth-session-boundary, session-operation-scope y catalog-session-security sobre fixtures locales. Nueve pruebas frontend aprobadas entre dashboard-daily, session-cache y volatile-draft. Dos recorridos de maqueta en Edge a 1366×768 y 1920×1080 verificaron cancelar, cierre individual, conservación de la otra fila, cierre global, reinicio, ausencia de desbordamiento inicial y cero peticiones externas. Estas verificaciones cubren el estado actual y la interacción simulada. Las fases 10B a 10F siguen pendientes.
