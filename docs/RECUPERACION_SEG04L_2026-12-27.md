# SEG-04L · Evidencia necesaria para recuperar transferencias

27 de diciembre de 2026 · Desarrollo local

## Qué se comprobó

Sobre la copia restaurada desechable del puerto 55439, después de comparar su contenido con el corte, se ejecutó TransfersService.create con el rol SQL temo_api y un operador sintético TRANSFERISTA. El administrador del laboratorio preparó catálogos y leyó los resultados. No se llamó a una API remota. Los nuevos casos se ejecutan después de conciliar el inventario de SEG-04K. Son independientes de la transferencia ausente.

Se cruzan ingreso y egreso, NIO y USD, y tres medios de prueba. En efectivo se usa una pieza de 100. En BAC y PEX se usan 12,34 unidades. Cada ingreso precede al egreso para medir el cambio y el retorno al valor inicial.

| Evidencia | Condición comprobada |
|---|---|
| Transferencia | Identificador, turno, creador, cuenta, moneda, dirección, tipo, monto a cuatro decimales, estado y descripción |
| Movimiento de efectivo | Uno en la caja y turno correspondientes, sin reverso. Ninguno para operaciones digitales |
| Movimiento de cuenta | Uno en la cuenta y moneda correspondientes, sin reverso. Ninguno para efectivo |
| Denominaciones | Valor, moneda, montones y sueltos. Sin líneas para cuentas |
| Saldo | Variación del arqueo actual y cantidad de piezas. Variación de movimientos digitales activos del turno con signo invertido en PEX |
| Auditoría | Una creación vinculada, autor, estado anterior nulo e instantánea posterior con conteo |
| Recibo | Usuario, operación, referencia, huella del contenido y resultado original. La misma referencia con distinto contenido devuelve conflicto |
| Avisos | Un registro por destinatario esperado, con turno, origen y tipo correctos |

El cálculo digital verifica la contribución de transferencias en la base. No abarca la pantalla de saldos ni saldos iniciales, comisiones u otros movimientos. La sucursal se deriva del turno. Para reconstruir más adelante habrá que conservar el contexto histórico de turno, caja, sucursal, cuenta, reglas de signo y catálogos, tiempos, identificadores, versiones y secuencia de auditoría. Los avisos existentes deben conciliarse antes de decidir si procede emitir alguno.

## Pruebas y límites

Se repitió cada solicitud con igual referencia y se comprobó que no duplicara efectos. En cada caso se retiraron por separado los ocho componentes de evidencia y se simularon una auditoría duplicada y una discrepancia digital de un centavo. El comparador de laboratorio rechazó estas variantes. En ambas monedas se intentó un egreso adicional sin billetes y se comprobó el rechazo sin variación de saldo, transferencia ni recibo.

73 pruebas aprobadas sin fallos ni omisiones, incluido el subensayo con 12 escenarios y 120 variantes rechazadas. La fase local de recuperación con las comprobaciones adicionales duró 13,350 segundos. De 100 001 transferencias sintéticas confirmadas se restauraron 100 000 y se identificó la única ausente sin reenvío.

La comparación usa el resultado original y el estado previo conocidos por el ensayo. El registro externo de SEG-04K todavía no contiene esta evidencia completa. No se habilita reconstrucción automática. Siguen pendientes la custodia externa, la pérdida cero y la reapertura en quince minutos.

## Repetición

Usar el entorno de [SEG-04K](RECUPERACION_SEG04K_2026-12-27.md) y activar además `$env:TEMO_TEST_TRANSFER_EFFECTS='1'` antes de los comandos indicados allí. Verificar que aparezca el subensayo SEG04L.

## Próximo bloque SEG-04M

Extender la matriz a edición y anulación con versiones, reversos, cambios de cuenta y denominación, recibos, auditoría anterior y posterior. Comprobar que una versión antigua no pueda aplicar dos veces un efecto.
