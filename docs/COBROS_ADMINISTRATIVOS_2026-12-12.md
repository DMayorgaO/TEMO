# Cobro administrativo fuera de caja

12 de diciembre de 2026 · Desarrollo local

## Operación

En Pendientes, la Administradora selecciona de uno a 50 saldos por cobrar de turnos cerrados, incluso de distintas fechas, con la misma moneda y sucursal. Elige «Fuera de caja», revisa los nombres, fechas, saldos y total y confirma efectivo o depósito. La referencia del depósito es opcional. Se usa la fecha de registro del sistema. Los pendientes conservan su fecha original.

Esta opción identifica dinero ya recibido por la Administración. Cada lote utiliza un solo medio. No hace conversión de moneda, pagos parciales ni movimientos de efectivo, de bancos de caja o de turnos. No requiere turno abierto ni reabre el de origen. El cobro ordinario de cajeros y el cobro mixto mantienen las reglas originales.

## Integridad

La ruta de liquidación por lote acepta una variante estricta de Administración. El servidor revalida identidad, rol y MFA, bloquea los registros, compara transacción, turno, moneda, saldo y fecha de modificación y exige una única sucursal. Solo acepta deudas pendientes, abonadas o vencidas de transacciones vigentes de turnos cerrados. La base aporta los importes exactos.

El lote se guarda con abonos sin turno de aplicación, historial, bitácora y recibo de la solicitud en una sola transacción. Usa las tablas existentes. Sin migración nueva. Si se pierde la respuesta, reintentar desde el mismo diálogo conserva el cuerpo y la referencia. Si se cerró la ventana, consultar primero Mostrar pagados. El diálogo administrativo no guarda un borrador persistente. La corrección de pagos de caja no revierte cobros administrativos. Una reversión administrativa específica queda fuera de este cambio.

## Verificación

- 33 pruebas backend aprobadas en preview local con reversión de datos. Se repitieron 11 con rol SQL restringido. Incluyen fechas diferentes, NIO y USD separados, rechazo de cajero, método inválido, moneda mezclada, saldo o versión obsoletos, cuenta por pagar, turno abierto, duplicados y fallos de auditoría y recibo.
- Pruebas de navegador sintéticas con API interceptada. Efectivo a 1366×768 y depósito a 1920×1080, doble clic, interrupción y reintento. Se repitieron ambos en modo compatible sin borradores, más cinco recorridos habituales. Con borradores activos se verificaron cinco flujos y cinco rechazos por cambios de saldo.
- Compilación y lint correctos. Vite mantiene el aviso de tamaño de paquete. Se amplió a seis minutos la espera exclusiva de compilación del lanzador local tras superarse los dos minutos. Web y API de desarrollo reiniciadas conservando preview.
- Antes de publicar, repetir el control de entrega y los recorridos del candidato. No se probó con movimientos reales ni se publicó.
