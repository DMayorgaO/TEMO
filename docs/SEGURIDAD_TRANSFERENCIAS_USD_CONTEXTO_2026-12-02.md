# SEG-02A2 — USD, creación y contexto de transferencias

Fecha: 2026-12-02. Estado: terminado en desarrollo para el alcance descrito. SEG-02 continúa avanzado. Sin publicación, migraciones ni cambios de servicios/guards.

## Alcance añadido

La matriz HTTP/SQL de `backend/tests/financial-http-scope.test.cjs` añade **256 casos** a los 55 anteriores:

- 40 casos simétricos USD de edición/anulación: cinco actores, cuatro estados, dos operaciones. Se prepara efectivo USD mediante transferencias sintéticas dentro del savepoint; se comprueban efectivo, denominaciones, movimientos, recibos, auditoría y reenvío sin duplicación.
- 160 casos de creación: cinco actores, cuatro estados, dos monedas, efectivo/digital e ingreso/egreso. Verifican tanto caminos válidos como rechazo sin efectos.
- 20 casos de contexto: cinco actores y cuatro estados. Cajeros ven solo su turno permitido y ninguna cuenta digital; Administrador/Transferista conservan el alcance operativo existente. Las cuentas solo exponen id, alias, moneda, entidad y sucursal, no números completos ni campos adicionales.
- 32 rechazos de cuenta digital en creación/edición: Administrador/Transferista, NIO/USD, cuenta de otra sucursal, moneda distinta, inactiva o inexistente. Una cuenta inactiva tampoco aparece en contexto.
- Cuatro casos positivos de cuentas globales sin asignación de sucursal: ambas monedas y perfiles autorizados, sin afectar efectivo.

La matriz usa controladores, guards, servicios y PostgreSQL preview reales. La identidad de token es sintética; no acredita criptografía, credenciales reales ni todos los interceptores de producción. Todos los escenarios nuevos se revierten mediante savepoints y la transacción exterior se descarta. Las modificaciones de asociaciones/estado de cuentas de preview para los casos negativos también se revierten. No se enviaron datos a bancos ni se modificó producción.

## Comportamiento confirmado

- El cajero crea únicamente egresos de efectivo en su propio turno ABIERTO. La solicitud pendiente produce 409; EN_REVISION/CERRADO no admiten nueva transferencia (400); un turno ajeno produce 403.
- Administrador/Transferista conservan creación en ABIERTO/PENDIENTE_APROBACION, efectivo/digital e ingreso/egreso. No pueden crear en EN_REVISION/CERRADO.
- La edición/anulación USD mantiene las reglas de SEG-02A1: propietario en abierto/revisión, bloqueo por solicitud pendiente y rechazo del turno cerrado; Administrador/Transferista tampoco editan/anulan cerrados.
- En creación se verifica moneda, dirección e importe del movimiento guardado. Un ingreso/egreso físico modifica exactamente ±10 de esa moneda; una transferencia digital conserva íntegros arqueos y denominaciones.
- Los intentos rechazados no agregan transferencias, movimientos, recibos o auditoría financiera ni modifican la transferencia de referencia/arqueos. La captura auxiliar de denegaciones no se instala en este fixture y no debe confundirse con auditoría financiera.
- La repetición de una creación con la misma referencia conserva los mismos efectos; no duplica movimientos. El reenvío de edición/anulación conserva la protección equivalente.

No se encontró un fallo que requiriera cambiar lógica de aplicación. Se amplió la evidencia automatizada, preservando permisos existentes y sin flexibilizar respuestas para aprobar pruebas.

## Validación

- Matriz final: **311 comprobaciones aprobadas, cero fallos y omisiones; 627 solicitudes HTTP**. Ejecutada con rol SQL restringido y repetida con el rol habitual de preview. Las repeticiones no son pruebas adicionales.
- Regresión seleccionada: **17 aprobadas**, sin omisiones, en `transfer-write-concurrency`, `transfer-change-security` y `operational-http-permissions`. Incluye carreras entre conexiones, versiones, recibos, permisos digitales y contratos HTTP existentes.
- Total de la selección final: **328 comprobaciones distintas**. No se declara una nueva corrida de toda la suite general; no hubo cambios de aplicación que justificaran repetirla.
- Build completo, inventario obligatorio de rutas y lint correctos. Advertencia de tamaño del bundle frontend conservada; no hubo cambios visuales.
- Evidencia privada: `tmp/seg02a2-scope.log` (corrida inicial de 287), `tmp/seg02a2-restricted.log`, `tmp/seg02a2-final.log`, `tmp/seg02a2-regression.log`, `tmp/seg02a2-build.log`, `tmp/seg02a2-lint.log`.

## Límites y continuación

La matriz cubre los cuatro estados operativos seleccionados y los actores indicados; no demuestra todas las combinaciones futuras ni una nueva carrera concurrente de asignación de cuenta/sucursal. La concurrencia existente se repitió y se debe contrastar con los huecos globales en SEG-02F. Los HEAD y la autenticación real mantienen evidencia separada; una prueba GET no se presenta como prueba SQL de HEAD.

**Siguiente: SEG-02B — Transacciones y grupos.** Contrastar escritura/lectura por propietario, sucursal, turno y estado histórico; identificar pruebas faltantes antes de añadirlas. El detalle de cobertura por ruta permanece en [MATRIZ_PERMISOS_SEG02.md](MATRIZ_PERMISOS_SEG02.md); SEG-02 integral no está cerrado.
