# Sesión interrumpida y recuperación de registro múltiple — 27 de noviembre de 2026

Estado: cambios solo en desarrollo. Sin publicación ni modificaciones productivas. Se conserva el bloque local del 26 de noviembre.

Nota vigente al 29 de noviembre: el titular amplió posteriormente el plazo a **13 horas**, con avisos a los 15 y 5 minutos. Véase [PANEL_SESION_CIERRE_2026-11-29.md](PANEL_SESION_CIERRE_2026-11-29.md). Lo siguiente conserva la decisión intermedia de 12 horas.

## Ampliación solicitada a doce horas (desarrollo)

Tras la solicitud expresa del titular, la duración predeterminada, la validación de entorno, el lanzador y la plantilla pública se ajustaron a 12 horas. render.yaml declara AUTH_TOKEN_HOURS=12 para preparar una futura publicación; no se cambió el entorno real de Render. Una variable explícita del servicio tiene precedencia y deberá verificarse al desplegar.

Se conservan el aviso cinco minutos antes, la recuperación temporal del borrador (dos horas en memoria), MFA, revocación y 30 minutos de inactividad. Los tokens ya emitidos conservan su vencimiento original; se requiere volver a ingresar para recibir doce horas. No hay renovación ilimitada por actividad.

Pruebas específicas verifican 43.200 segundos de vigencia, aceptación justo antes del límite, rechazo al alcanzarlo, revocación anticipada y rechazo a las ocho horas de tokens antiguos. El lanzador comprueba doce horas de sesión y treinta minutos de inactividad.

Las secciones siguientes describen el diagnóstico y la primera corrección anteriores a esta ampliación.

## Diagnóstico

El titular reporta regreso a Iniciar sesión mientras registra operaciones, aproximadamente a las 16:40 del día 24, 16:20 del día 25 y 16:25 del día 27, y confirma ingresos alrededor de 08:20–08:45, hora de Managua.

El código emite tokens con vencimiento absoluto de ocho horas por defecto (AUTH_TOKEN_HOURS, limitado a 1–24). No se renuevan por teclear o registrar transacciones. La inactividad del navegador es un control diferente. exp/iat usan segundos desde época; no dependen de la zona horaria local.

Consulta productiva exclusivamente READ ONLY de eventos de inicio/cierre, con TLS verificado y fechas convertidas explícitamente a America/Managua: una misma cuenta registra ingreso 08:46:17 y reingreso 16:46:41 el día 24; 08:20:07 y 16:22:43 el día 25; 08:25:05 y 16:25:42 el día 27. No se publican identidad, credenciales ni detalles de transacciones. La coincidencia temporal y la confirmación del titular respaldan fuertemente el vencimiento absoluto como causa. No se inspeccionaron los tokens del usuario ni los registros privados de Render; no se afirma descartar todos los posibles incidentes de infraestructura.

El frontend desmontaba el formulario ante un 401 y perdía sus estados React. También la comprobación inicial de sesión descartaba credenciales ante cualquier fallo de red/servidor, sin distinguirlo de una revocación.

## Cambios

- Aviso dentro del formulario durante los últimos cinco minutos de vigencia del token. Es una ayuda informativa basada en el reloj del cliente; la autorización sigue dependiendo del servidor.
- Respuesta 401 sigue retirando el acceso y exige autenticación normal, incluido MFA donde corresponde. Mensaje en login indica conservar abierta la pestaña y recuperar desde Agregar en Transacciones.
- Registro nuevo, simple o múltiple: borrador temporal en memoria de la pestaña, asociado a usuario/perfil y turno. Conserva filas, pestaña activa, conteos, vuelto, selección de pendientes, tasas base y preferencia D.
- Al ingresar de nuevo con la misma identidad y abrir Agregar en el mismo turno autorizado, se recupera el borrador con aviso para revisar datos y saldos actualizados. No guarda automáticamente.
- Conserva la referencia de solicitud original. Una respuesta incierta no genera una nueva referencia; siguen aplicando los recibos y la comparación de contenido del backend. Si el contenido cambia después de una operación ya aplicada, el servidor puede rechazar el reintento: debe conciliarse el registro, no crear otra referencia automáticamente.
- Se elimina al confirmar el guardado (antes del refresco posterior), cancelar, cerrar sesión expresamente o autenticar otra identidad/perfil. Caducidad de acceso al borrador: dos horas desde la última captura. No se escribe en localStorage ni sessionStorage.
- La comprobación inicial de sesión ya no elimina credenciales por red/5xx; las solicitudes siguen siendo autorizadas por el backend y un 401 sigue cerrando acceso.

No se extendió ni eliminó el límite de ocho horas, la revocación, el límite de inactividad o MFA. No se implementó renovación automática de tokens.

## Validación

- 40 pruebas frontend aprobadas, sin fallos ni omisiones, incluidas tres nuevas para aislamiento por usuario/turno, copias independientes, caducidad y eliminación.
- Nuevo recorrido de navegador con APIs interceptadas, en 1366×768 y 1920×1080: dos depósitos, D a 36.55, efectivo USD, aviso previo, 401 durante envío, reautenticación, recuperación y reenvío exactamente igual con la misma referencia. Un solo efecto financiero simulado; nunca se escribió en una cuenta real.
- Mismo recorrido comprueba que no se persistió el borrador en almacenamiento del navegador, borrado después de éxito, no herencia para otra cuenta y tolerancia de 503 en la comprobación inicial.
- Cinco recorridos existentes aprobados: preferential-first-deposit, pending-compensation, cross-currency-compensation, transaction-edit-version y transaction-live-balance. Los recorridos de monedas contrastan sus payloads con el cálculo del backend.
- Compilación completa y lint aprobados. Permanece advertencia de bundle mayor a 500 kB. No hubo cambios nuevos de backend en este bloque; se conserva el bloque del día anterior y su evidencia.
- Evidencia privada en tmp/session-nov27-*.log y scripts temporales. La consulta de auditoría no imprimió nombres ni credenciales.

## Límites y uso

Ante vencimiento: NO recargar/cerrar la pestaña; ingresar de nuevo con el mismo usuario; abrir Transacciones y pulsar Agregar en el mismo turno. Revisar el aviso y confirmar voluntariamente el guardado.

Esta recuperación no sobrevive a recarga, cierre de pestaña, cierre/crash del navegador ni reinicio del equipo. No cubre borradores de edición histórica, transferencias ni liquidaciones independientes; sí conserva las selecciones de pendientes dentro del registro nuevo. Una revocación o cierre del turno no autoriza a volver a escribir: siguen vigentes sus bloqueos.

Pendiente, si se requiere: diseñar recuperación persistente cifrada o del lado del servidor, con retención, aislamiento y conciliación de resultados inciertos; evaluar renovación segura de sesión con límites absolutos. No guardar datos financieros sensibles en texto plano para aparentar recuperación completa.
