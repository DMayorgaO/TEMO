# SEG-08D — Equipo perdido y piloto de dispositivos administrados

Diseño local del 12 de diciembre de 2026. No se ha activado ninguna política de dispositivos. Esta guía distingue las acciones disponibles en TEMO de las que requieren un proveedor configurado.

## Si desaparece un equipo o se sospecha acceso ajeno

1. **Cajero.** Avisar inmediatamente a la Administradora por un canal conocido desde otro equipo. Informar sucursal, identificador interno del equipo, hora de Managua, último uso, usuarios que lo utilizaron y si había una operación en curso. No enviar contraseñas, códigos, datos de clientes ni fotos del formulario. Suspender la operación afectada.
2. **Administradora desde un equipo confiable.** Si hay gestión de dispositivos, bloquear el equipo y revocar su autorización de acceso. Sin esperar esa confirmación, en Usuarios seleccionar cada cuenta afectada y confirmar **Cerrar sesiones**. Afecta también las sesiones de esa cuenta en otros equipos. Anotar hora y resultado, verificar el evento REVOCAR_SESIONES en auditoría. Si falla o no hay confirmación, mantener el incidente abierto y escalar al responsable técnico. Si la afectada es la propia Administradora, usar un administrador autorizado independiente si existe o escalar por el procedimiento de recuperación verificado. Nunca compartir una cuenta.
3. **Impedir el reingreso.** Si pudieron quedar credenciales guardadas o factores expuestos, solicitar suspensión de las cuentas afectadas y restablecimiento de credenciales y factores por los responsables autorizados. Revisar también correo y sesiones del proveedor de identidad. Cerrar sesiones invalida la versión anterior, pero permite un nuevo inicio con credenciales válidas. Tampoco borra archivos, portapapeles, borradores ni información ya visible sin conexión. Registrar por separado el bloqueo solicitado y el confirmado. Cualquier borrado remoto requiere autorización y preservar antes la evidencia necesaria.
4. **Administradora y cajero.** Revisar auditoría, movimientos, pendientes y comprobantes desde el último uso confiable hasta la contención. Para un lote de resultado incierto, comprobar cada movimiento y su referencia antes de continuar. Si ya consta, no repetirlo. Si falta confirmación, mantenerlo en revisión. Un borrador local puede no estar disponible en el reemplazo. No cerrar ni traspasar el turno para resolver el incidente automáticamente.
5. **Recuperación.** Verificar identidad, sustituir factores comprometidos, autorizar el equipo de reemplazo y comprobar acceso con el rol y turno correctos. Registrar anomalías y responsables. Mantener bloqueado el equipo perdido aunque vuelva a conectarse. Si se recupera, exigir revisión técnica y nueva inscripción antes de reutilizarlo.

## Piloto propuesto

Ámbito inicial de prueba con una caja sintética, un equipo administrado, uno sin inscribir y un reemplazo administrado. La Administradora aprueba altas y bajas. El responsable técnico mantiene el inventario privado y acredita cifrado de disco, bloqueo automático, actualizaciones, identidad del dispositivo revocable y última comprobación vigente. Una IP local o una cuenta válida por sí solas no acreditan el equipo.

Primero observar en un entorno aislado. Después ensayar allí la exigencia conjunta de identidad y equipo en web y API, conservando VIP Access, roles y controles de turno. Incluir preflight legítimo sin conceder acceso a datos. Exigir que el proveedor restrinja los orígenes directos a la vía autorizada. Revisar la [transición de dominios](SEGURIDAD_ORIGENES_2026-12-12.md) antes del piloto real. Mantener la supervisión técnica aislada de las rutas de negocio.

| Caso pendiente de ensayo | Criterio de aceptación |
|---|---|
| D1. Alta y acceso | Equipo vigente y cuenta válida completan ingreso, consulta y salida en web y API. |
| D2. Equipo sin inscribir o vencido | Ninguna vía entrega información protegida, incluso con cuenta válida. |
| D3. Equipo perdido conectado | Tras confirmar revocación del dispositivo se deniega la siguiente consulta protegida, incluso con sesión aún vigente. Medir la demora real. |
| D4. Equipo desconectado | Registrar bloqueo pendiente. Al reconectar no recupera acceso. Verificar aparte el tratamiento de datos locales. |
| D5. Cuenta compartida entre sesiones de prueba | Cerrar sesiones invalida la versión anterior en ambos equipos sin afectar a otra cuenta. |
| D6. Dominios alternativos | Evidencia del proveedor de cobertura equivalente o cierre de accesos directos a web y API, incluido onrender.com. |
| D7. Reemplazo y lote interrumpido | El reemplazo conserva permisos y turno. Se concilia el lote sintético sin duplicar movimientos. |
| D8. Caída del proveedor | Se conserva la denegación de accesos no verificados. El responsable recupera la política anterior desde una consola independiente ensayada. |

Detener el piloto ante una vía sin protección, pérdida de atribución, bloqueo del administrador o interrupción de caja. Conservar la política previa versionada, retirar solo los cambios del piloto aislado y repetir los casos afectados. No habilitar excepciones generales. Antes de producción se requieren resultados de D1 a D8, responsables designados, tiempo de contención aceptado por el titular, recuperación ensayada y autorización explícita.

## Registro privado y alcance de la verificación

Por incidente o ensayo registrar folio, fecha y hora local, equipo interno, responsable, caso, resultado esperado y observado, hora de solicitud y confirmación de cada control, referencia de auditoría, operación por conciliar, decisión de continuidad y cierre. Conservar la evidencia fuera de Git y sin secretos.

Se revisaron la acción Cerrar sesiones de App.tsx y revokeUserSessions de CatalogsService. La suite catalog-session-security.test.cjs aprobó 11 pruebas en PostgreSQL local de preview con datos sintéticos. Cubren controles de identidad administrativa, revocación, reversión ante fallo de auditoría y concurrencia. No acreditan los ensayos D1 a D8 ni el bloqueo de equipos físicos.
