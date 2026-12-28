# SEG-04H · Recuperación del monitor y avisos de turnos

26 de diciembre de 2026. Desarrollo exclusivamente. Continúa el [laboratorio de avisos](RESPALDOS_SEG04G_2026-12-26.md).

## Reinicio y fechas omitidas

El método resume recibe una fecha inicial explícita de cobertura y el instante de consulta. En SQLite conserva la primera fecha sin terminar y la hora de la última ejecución. Rechaza cambios de inicio o retrocesos del reloj. La fecha operativa es la de Managua. Siempre revisa primero el día actual, aunque siga pendiente un día anterior. Revisa hasta tres fechas anteriores por llamada y deja la primera incompleta para la siguiente ejecución si falla la consulta o el acceso al diario. Un día con copias ausentes comprobadas deja incidentes y permite continuar. La recuperación revisa el historial disponible y no fabrica respaldos pasados.

Si al reanudarse han transcurrido al menos 30 minutos desde la ejecución anterior, registra una interrupción por día de detección. El primer arranque no acredita una interrupción previa. El despachador reserva hasta ocho intentos por ventana fija de cinco minutos, incluidos los reintentos. El límite se conserva tras reiniciar. Los avisos pendientes se mantienen y el acuse previo sigue vigente. Son valores de prueba. La detección de interrupción ocurre al reanudar el monitor. Para conocer una caída mientras sigue detenido hace falta vigilancia externa.

La prueba cubrió reinicios entre diciembre y enero, febrero bisiesto, lector temporalmente indisponible y una cola de 56 incidencias. Sigue pendiente el despliegue del monitor, su almacenamiento independiente, la comprobación de retención y el canal real de notificación.

## Avisos operativos de TEMO

- Cuando el receptor acepta un traspaso se informa que recibió el nuevo turno. La apertura manual muestra un aviso de inicio. Se generan al terminar la acción, sin volver a mostrarlos al recargar. Las consultas excluyen los cierres de traspasos aceptados CON_CIERRE. Las aprobaciones ordinarias y de EN_REVISION sin leer se conservan hasta su confirmación.
- Para la Administradora se retira todo el resumen visible al aceptar. Efectivo y digital se confirman por separado. Las solicitudes de cierre nunca se aprueban por aceptar un resumen. Si hay un error, los avisos sin confirmar vuelven a estar disponibles.
- La ruta existente de confirmación admite el cuerpo individual anterior o una lista estricta de 1 a 200 UUID, sin duplicados y con el identificador de ruta primero. Solo JEFA puede usar la lista. Cada lote se guarda en una transacción con validación del actor y filtro por destinatario. Si hay un aviso ajeno o inexistente se revierte todo el lote. Los grupos mayores se procesan por partes. Al publicar en el futuro actualizar la API antes que la web.

## Comprobaciones locales

- 536 pruebas en la matriz HTTP/SQL con datos sintéticos y reversión. Incluye el rechazo de una lista con destinatario ajeno y los dos modos de traspaso.
- 80 pruebas adicionales de monitor, respaldos, identificadores, aislamiento de turnos y operaciones financieras. Se incluyen 14 casos de avisos del monitor.
- 47 pruebas unitarias de frontend y tres recorridos en Edge con API interceptada. El resumen se probó con diez transferencias en efectivo y diez digitales, respuesta retenida, fallo de red y reintento a 1366×768 y 1920×1080. Se verificaron también recepción de turno, apertura, revisión de cierres y arqueo.
- Compilación y lint correctos. Permanece el aviso anterior de tamaño del paquete web. Estos cambios necesitan un nuevo control de entrega antes de una publicación autorizada.

No se activaron envíos, cambios en proveedores ni tareas de Windows. Sigue abierta la incidencia de respaldo semanal.
