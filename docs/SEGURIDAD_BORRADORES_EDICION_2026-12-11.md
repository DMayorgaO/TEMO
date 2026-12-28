# SEG-07D.2 — Recuperación de ediciones

Terminado en desarrollo el 11 de diciembre de 2026. Sin publicación.

## Flujo

Después de modificar una transacción o transferencia, espere a que aparezca «Borrador protegido». Si pierde la pantalla, vuelva a abrir Editar en el mismo registro. Recuperar permite revisar la edición. No ejecuta movimientos, anulaciones ni reintentos. Si el grupo incluye pestañas marcadas para anular, la confirmación indica la cantidad. Verifique las pestañas, monedas, efectivo y tasas antes de guardar.

Los cambios posteriores al último guardado confirmado pueden perderse. El borrador vence a las dos horas desde su creación. La confirmación financiera lo elimina. Una modificación por otra persona deja la versión antigua fuera de la recuperación normal hasta su purga. No se mezclan automáticamente versiones. Una respuesta financiera incierta permite reintentar manualmente con la misma referencia y el mismo contenido. Consulte el registro antes de iniciar otra corrección.

## Controles

- El servidor deriva el ámbito de cifrado a partir del tipo de edición, identificador de grupo o transferencia y versión decimal exacta. Conserva la vinculación al usuario, rol, versión de sesión, turno y solicitud. La consulta de contenido se audita. El descarte solo afecta a la revisión propia indicada.
- La lectura y el guardado revalidan permisos y versión del registro. Las transacciones de turno cerrado requieren Jefa. Las transferencias de turno cerrado no admiten edición. El envío definitivo sigue pasando por los servicios financieros, su control de versiones y sus recibos.
- El grupo se reconstruye sobre el detalle vigente verificando la correspondencia de identificadores activos y marcados para anular. Las liquidaciones independientes y los formularios de anulación independientes quedan fuera.
- La migración 059 amplía la restricción de clases y elimina borradores al insertar recibos de edición. Se ensayó en PostgreSQL desechable antes de aplicarla en temo_preview. No se modificaron migraciones aplicadas. Antes de publicar se requiere respaldo verificado, revisión de permisos y despliegue coordinado de esquema, API y web. No revertir la restricción mientras haya clases de edición almacenadas.

## Evidencia

- 7 pruebas en PostgreSQL desechable, 20 con perfil SQL explícito y reversión, 27 de rutas, lanzador y solicitudes. Sin fallos ni omisiones. Incluye rechazo por cambio de versión, separación entre actores, turno cerrado y limpieza tras edición de transferencia.
- Inventario de 124 entradas y 1240 decisiones. Compilación, lint y revisión de espacios aprobados. Vite mantiene la advertencia de tamaño del paquete principal.
- edit-draft.browser.cjs con API interceptada en 1366×768 y 1920×1080. Recuperación, advertencia de anulación parcial, referencia original, versión superior al entero seguro de JavaScript, pérdida de respuesta con reintento manual y rechazo de borrador obsoleto. Con la función desactivada pasaron transaction-edit-version y los ocho escenarios de transfer-change-security. La prueba de refresco espera el nuevo importe porque el diálogo se cierra antes de que llegue la lista.
- Web local y salud de API respondieron 200. Ambas rutas nuevas rechazaron solicitudes anónimas con 401. Falta validación interactiva de extremo a extremo con una sesión real. No se midió la latencia de autoguardado para grupos grandes.