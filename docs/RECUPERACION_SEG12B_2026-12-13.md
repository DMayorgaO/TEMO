# SEG-12B — Recuperación de acceso y evidencia para revisión

13 de diciembre de 2026 · Desarrollo local · Sin publicación

## Decisión del titular y resultado esperado

Cuando la Administradora utiliza un código de reserva válido tras verificar su contraseña, la versión de la cuenta cambia. Las sesiones previas y los desafíos de la versión anterior dejan de autorizar solicitudes. El ingreso recuperado recibe la nueva versión. El acceso cotidiano con VIP Access no activa esta rotación. La pantalla anticipa el efecto al seleccionar recuperación.

Solo se conservan los borradores cifrados vigentes de esa cuenta y versión. La recuperación vuelve a cifrar el contenido autenticado, con la misma identificación de turno, solicitud, clase, revisión, fecha de emisión y vencimiento. Conserva el límite temporal original incluso dentro del contenido cifrado. El almacenamiento habitual vuelve a exigir permisos, disponibilidad de turno y vigencia del registro antes de mostrar el borrador para revisión. No se envía automáticamente ninguna transacción. Quedan fuera los cambios locales que no llegaron a guardarse.

La regla especial se limita a una recuperación de MFA. La revocación administrativa ordinaria conserva el descarte de borradores de la cuenta afectada. No se modificaron migraciones. Comprobar en el candidato la presencia conjunta de 057 a 060 si se habilitan los borradores y la disponibilidad de la misma clave protegida en todas las instancias.

## Evidencia reproducible para el revisor

Usar la versión de Node del repositorio y el candidato identificado por revisión y manifiesto. No copiar claves, registros personales ni archivos de tmp al paquete. Las pruebas se ejecutaron con datos sintéticos, preview local y laboratorio desechable.

| Control | Evidencia | Resultado exigido |
| --- | --- | --- |
| H1 de SEG-12A, ASVS 7.4.1 | backend/tests/auth-http-sql.test.cjs y helpers/security-incident-drill.cjs de backend/tests | La credencial anterior recibe 401 y la nueva permite la consulta. Otro proceso distingue ambas. La otra cuenta conserva su acceso |
| Código de un uso, ASVS 6.5.1 | mfa-login y mfa-identity-boundary | Rechazo de código repetido o desafío inválido. No se autoriza un cambio de identidad |
| Borrador de transferencia | individual-session, escenario de recuperación de la Administradora | Se recupera para revisión sin alterar importes, solicitud, revisión ni marcas temporales. Sobrevive el del cajero |
| Edición y liquidación | security-incident-drill, sobres sintéticos EDIT y PAY | La versión anterior y otro turno no abren el contenido. Se respeta el plazo interno. Esta prueba es criptográfica, sin recorrido completo de esos formularios |
| Reversión | security-incident-drill | Con cifrado alterado o auditoría fallida, la transacción revierte. Tras corregir el problema se puede recuperar y hay un solo evento MFA_RECUPERACION |
| Interfaz | frontend/tests/mfa-recovery.browser.cjs | Aviso al seleccionar recuperación y vuelta a VIP Access a 1366×768 y 1920×1080. API interceptada |

## Contención y comunicación

1. Si falla la conservación de borradores o la auditoría antes de confirmar la rotación, considerar las sesiones anteriores vigentes. No afirmar que se cerraron. Si falla la respuesta posterior, comprobar la bitácora y la situación de acceso desde otro equipo confiable antes de repetir. No asumir que se puede reutilizar un código.
2. La Administradora o suplente autorizado comunica al titular y al responsable técnico por un canal alternativo verificado. Mensaje propuesto «Incidente [referencia]. Recuperación [confirmada o incierta]. Cierre de sesiones [confirmado o pendiente]. Bloqueo de equipo [confirmado o pendiente]. Próxima verificación [hora]». Solicitar acuse sin compartir secretos. Registrar tiempos y responsables en soporte privado.
3. Ante pérdida real, el responsable del equipo solicita el bloqueo al proveedor y confirma el resultado. Si persiste el riesgo, priorizar la suspensión y la revocación explícita aun cuando se descarten borradores. Confirmar identidad y sustituir el factor extraviado. Un código de reserva por sí solo no desinscribe el autenticador anterior ni borra lo que ya estaba visible sin conexión.
4. Contrastar los movimientos inciertos y sus recibos antes de reanudar operaciones. Escalar al titular si faltan permisos, confirmación, suplente o acceso al proveedor. Mantener el incidente abierto hasta confirmar la contención y la recuperación.

## Alcance pendiente

H1 corregido en desarrollo para la recuperación exitosa. H2 conserva el requisito de auditoría y requiere ensayo humano del canal alternativo. El titular debe nombrar responsables y suplentes, confirmar el alcance autorizado y fijar un candidato estable para la revisión independiente. Aplicar la [matriz y condiciones de SEG-12A](SIMULACROS_SEG12_2026-12-13.md). No se enviaron mensajes ni se realizaron pruebas en producción. La siguiente tarea local es preparar SEG-13A sin publicar.

Verificación final de desarrollo con 238 pruebas backend aprobadas sin fallos ni omisiones, dos recorridos de navegador, compilación y lint correctos. Vite conserva el aviso de tamaño de paquete.
