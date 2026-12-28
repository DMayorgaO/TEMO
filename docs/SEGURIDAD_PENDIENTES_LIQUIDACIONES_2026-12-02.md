# SEG-02C — Pendientes y liquidaciones

Fecha: 2026-12-02. Terminado en desarrollo para este alcance; sin publicación. Evidencia de permisos y conservación de fondos, no cierre de la matriz integral SEG-02.

## Alcance nuevo

Se añadieron **271 casos** a `backend/tests/financial-http-scope.test.cjs`, reutilizando controladores, guards, servicios y PostgreSQL real de preview:

- 160 pagos: NIO/USD, cinco actores, cuatro estados del turno de aplicación, pago individual y lote en efectivo/digital/mixto.
- 80 reaperturas: dos monedas, cinco actores, cuatro estados y rutas individual/completa.
- 16 lotes incompatibles: duplicados, inexistentes, distintas monedas/sucursales/días/direcciones, pagados y cancelados; propietario y Administrador.
- Seis casos de membresía de reapertura: selección incompleta, duplicada o de otra liquidación. También rechazan reapertura individual de un lote y aceptan su reversión completa, conservando el pago ajeno.
- Nueve compensaciones con transacciones: NIO 370 liquida USD 10 a Venta 37; USD 10 liquida NIO 364 a Compra 36.40; USD 10 liquida NIO 365.50 con preferencial 36.55. Propietario y compañero de sucursal permitidos, otra sucursal rechazada.

## Comportamiento comprobado

El cajero liquida en su turno ABIERTO, en la sucursal y día autorizados. Un compañero puede pagar un pendiente compartido: el efectivo y la porción digital se aplican a su turno, sin mover el arqueo del cajero de origen. El Administrador aplica al turno de origen ABIERTO o PENDIENTE_APROBACION. Los nuevos pagos se rechazan en EN_REVISION y CERRADO; el cajero tampoco paga con su turno enviado a aprobación. TRANSFERISTA no liquida.

Para reaperturas, el Administrador puede revertir pagos del turno ABIERTO/PENDIENTE_APROBACION; el cajero, los de su propio turno ABIERTO. Otro cajero, otra sucursal y TRANSFERISTA no revierten el pago del propietario. Los pagos aplicados a turnos EN_REVISION/CERRADO permanecen protegidos. Los códigos 403/409 difieren según validación de lectura, estado o propiedad de cada ruta y se comprueban explícitamente.

Los casos permitidos verifican saldo pendiente cero, importes y moneda, actor/turno de aplicación, tasas almacenadas, efectivo por moneda y movimiento bancario exacto para DIGITAL/MIXTO. Reenviar la misma referencia no duplica pagos, movimientos, recibos ni auditoría. Las reaperturas restituyen saldo y efectivo, preservan los movimientos bancarios originales y auditan el cambio.

Las compensaciones entre monedas utilizan el retiro bancario y no agregan ni retiran efectivo físico ficticio. La tasa preferencial queda en su caso correspondiente; Venta permanece en 37. Una compensación no puede deshacerse mediante reapertura independiente: debe corregirse el grupo que la originó. Los rechazos comparan pendientes, pagos, arqueos/denominaciones, movimientos, transacciones y contadores de historial/auditoría/recibos, sin efectos parciales.

No se encontró un fallo que exigiera modificar la lógica de aplicación. Esta entrega amplía las pruebas; no relaja permisos ni cambia reglas monetarias.

## Verificación y límites

- Matriz ampliada: **830 comprobaciones**, **1.366 solicitudes HTTP** en la ejecución normal final, sin fallos ni omisiones. Repetida y aprobada con rol SQL restringido junto con las diez comprobaciones de `pending-payment-security`: **840 aprobadas**, sin fallos ni omisiones.
- Compilación y lint completos aprobados; inventario de 120 combinaciones método/ruta y 1.200 decisiones de guards correcto. Se mantiene la advertencia de tamaño del bundle.
- Regresión relacionada: `pending-payment-security`, `pending-payment-concurrency` y `pending-compensation-rates`: **23 aprobadas**, sin fallos ni omisiones. La selección total contiene **853 comprobaciones distintas**; las repeticiones con rol restringido no se suman como casos nuevos.
- Logs privados en `tmp/seg02c-final.log`, `tmp/seg02c-restricted-final.log`, `tmp/seg02c-regression.log`, `tmp/seg02c-build.log` y `tmp/seg02c-lint.log`.

El primer intento no pudo conectar a PostgreSQL local (ECONNREFUSED 127.0.0.1:55433); se inició la instancia existente sin resembrar ni restaurar. No fue un fallo de las reglas financieras.

La matriz usa identidades sintéticas en el validador de tokens; no acredita criptografía de login ni todos los interceptores globales. Sus escenarios se revierten con savepoints y rollback exterior. La prueba de concurrencia utiliza conexiones reales de preview y su limpieza específica de datos sintéticos. No se hicieron pruebas financieras productivas.

Las nuevas combinaciones de pago son cuentas por cobrar de 10, con efectivo en su moneda. La regresión conserva escenarios de cuentas por pagar NIO/USD, fallos de auditoría/recibo, sesiones revocadas y concurrencia. Las conversiones HTTP nuevas son exactas, sin vuelto residual; pruebas unitarias cubren escenarios previos con vuelto, insuficiencia y doble uso. No se presenta esa cobertura unitaria como una matriz SQL exhaustiva de todos los redondeos, conversiones o carreras. HEAD, estados ABONADO/VENCIDO combinados con cada método y escenarios concurrentes adicionales quedan por conciliar en SEG-02F. No se repitió toda la suite del proyecto.

## Continuación

SEG-02C terminado en desarrollo para este alcance. Siguiente: **SEG-02D — Turnos y traspasos**. SEG-02 permanece Avanzado y las filas con variantes pendientes conservan estado Verificado parcialmente.
