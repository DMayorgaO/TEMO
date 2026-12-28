# Panel General, sesión de 13 horas y cierre con diferencia — 29 de noviembre de 2026

Estado: implementado en desarrollo, sin publicación ni migraciones. Conserva el trabajo local de seguridad y recuperación de borradores anterior.

## Sesión

Duración predeterminada y lanzador: 13 horas (46.800 segundos). Plantilla pública y render.yaml preparados; no se modificaron variables reales de Render. Tokens emitidos antes conservan su vencimiento: es necesario volver a ingresar para recibir el nuevo plazo.

Avisos diferenciados a 15 y 5 minutos restantes, visibles en la pantalla principal y dentro del formulario de transacciones. Son avisos informativos basados en la expiración; el servidor sigue validando el plazo, versión, perfil y MFA. Se mantienen 30 minutos de inactividad y recuperación temporal del registro nuevo en memoria de la misma pestaña, durante dos horas. No protege ante recarga o cierre del navegador; no se extendió esa retención a 13 horas.

## Fecha general y Panel General

La fecha general gobierna la tabla diaria de transacciones, saldos bancarios, diferencias LAFISE, Teledolar/PEX y los dos resúmenes nuevos. El rango de la gráfica se conserva como comparación explícita; seleccionar varios días en ella solo cambia la comparación de transacciones. Si la fecha general queda fuera del rango, la gráfica pasa al mes de esa fecha. Durante una actualización se identifica la fecha de los datos todavía visibles; no se convierten errores en ceros.

Las consultas siguen siendo exclusivas del Administrador y emplean una transacción REPEATABLE READ READ ONLY. observedAt informa el instante de esa consulta. Fechas delimitadas por America/Managua, sin depender de TimeZone de la conexión SQL. Se conserva el límite y la validación de rangos de consulta/exportación existentes.

Diferencias de efectivo: turnos cuya apertura pertenece a la fecha seleccionada, en ABIERTO, PENDIENTE_APROBACION, EN_REVISION o CERRADO. Se toma una sola lectura por turno: ACTUAL en los abiertos/revisión y CIERRE_CONTADO en los cerrados. No se suman repetidas capturas del mismo arqueo. Se agrupan por cajero y sucursal, mostrando número de turnos, diferencia NIO y equivalente USD, con sobrante azul y faltante rojo. Se reutiliza el esperado de Arqueo, descontando cambio_nio. Si falta conteo de alguna moneda, se identifica como incompleto, no como cero.

Pendientes: agrupación por sucursal, cajero, moneda, tipo y estado, con cantidades, importe original y saldo pendiente. Por defecto incluye PENDIENTE, ABONADO y VENCIDO; Mostrar pendientes pagados añade PAGADO, sin sumarlos a los saldos por cobrar/entregar. Excluye cancelados y transacciones anuladas. Las monedas y sentidos se mantienen separados.

La fecha de pendientes corresponde a su creación; su estado es el vigente al consultar. La selección histórica no reconstruye qué estaba pagado o pendiente al final de aquel día. Los turnos y saldos muestran los registros conservados y sus cálculos actuales, no una fotografía temporal arbitraria. La pantalla indica esta semántica.

## Advertencia de cierre

En las dos interfaces de cierre, al guardar con diferencia NIO restante distinta de 0.00 a la precisión mostrada se presenta Diferencia sin registrar. Cancelar conserva el formulario y no envía el cierre. Cerrar sin registrar confirma voluntariamente el faltante/sobrante y mantiene el importe registrado sin alterarlo. No se registra una diferencia automáticamente ni se obliga a cuadrar artificialmente.

Si Registrar diferencia/Agregar cambio elimina el restante, se guarda sin ese aviso. También se advierte si ya había una diferencia registrada pero queda una parte pendiente. Es una ayuda de interfaz: no sustituye validaciones financieras, versionado ni permisos de servidor.

## Pruebas y límites

Ocho pruebas dirigidas de backend: PostgreSQL real con datos sintéticos y rollback para diferencias abiertas/cerradas, monedas incompletas, roles denegados, fechas en UTC/Managua/Tokio, pendientes pagados y saldos separados. Siete de ellas repetidas con rol SQL restringido. La suite de fixtures intercepta exclusivamente SET TRANSACTION por usar un rollback exterior; la octava comprueba por separado REPEATABLE READ y READ ONLY efectivos en una transacción real sin fixtures escritos.

42 pruebas frontend aprobadas, con umbrales exactos 15/5 minutos y agrupación de diferencias. Recorridos con APIs interceptadas: Panel General diario en 1366×768 y 1920×1080, selección gráfica, Arqueo/cierre (cancelación y confirmación, y guardado sin aviso después de registrar) y recuperación de transacciones. Capturas privadas tmp/dashboard-daily-1366.png y tmp/dashboard-daily-1920.png inspeccionadas; resumen de pendientes ocupa todo el ancho para mantener columnas legibles.

Regresión backend: 507 pruebas aprobadas, sin fallos ni omitidas. Después se completó la ejecución dirigida de ocho pruebas indicada arriba. Compilación y lint de backend/frontend aprobados; la compilación final del frontend conserva el aviso de paquete mayor a 500 kB. Web local y API health respondieron HTTP 200. Resultados registrados en tmp/nov29-*.log.

No hubo pruebas financieras ni modificaciones en producción. El aviso previo no evita por sí mismo la expiración; mantiene la autenticación y recuperación segura ya implementadas.


## Distribuci�n propuesta y tabla individual de pendientes

El panel adopta dos columnas iguales en la primera fila (transacciones y gr�fica), tres en la segunda (saldos bancarios, diferencias de efectivo, Teledolar/PEX) y una m�s dos en la tercera (LAFISE y Pendientes). En pantallas peque�as se reorganiza sin desbordar el documento.

El cuadro Pendientes reutiliza PendingScreen, no la tabla agrupada del resumen inicial: conserva selecci�n, b�squeda, filtros, ordenaci�n, paginaci�n, totales de los registros filtrados y acciones originales de liquidaci�n/correcci�n. Omite ID, Movimiento y Estado. Los pagados se distinguen mediante el estilo atenuado existente y se muestran opcionalmente. La fecha general filtra su fecha de creaci�n expl�citamente en America/Managua; el estado sigue siendo el actual. Cambiar la fecha limpia la selecci�n y vuelve a la primera p�gina. La pantalla independiente conserva sus columnas.

Se reutiliza la API protegida de Pendientes, sin modificar escrituras, permisos ni contratos backend. El panel usa esa lectura adem�s del resumen general; todav�a recibe el conjunto de pendientes de la API existente antes del filtrado local. No se implement� paginaci�n de servidor en este cambio.

Verificado con APIs sint�ticas en 1366�768 y 1920�1080: posiciones de las filas/columnas, columnas omitidas, b�squeda, fecha general, pagados, totales y ausencia de desbordamiento horizontal. Regresi�n de liquidaciones: cinco recorridos (individual, efectivo, digital, combinado y desde transacci�n) conservan referencias ante respuesta incierta y repetici�n manual. Cambios exclusivamente en desarrollo.
