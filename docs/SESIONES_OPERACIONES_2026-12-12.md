# SEG-10D — Sesiones individuales en operaciones sensibles

12 de diciembre de 2026 · Desarrollo · Prototipo aislado

El adaptador de pruebas en `backend/tests/helpers/session-lab-operations.cjs` conecta la sesión individual con el controlador de transferencias, la exportación de turnos y el almacén de borradores de transferencias. Solo se carga desde el laboratorio. Las pruebas usan datos sintéticos, PostgreSQL 18 desechable y un rol SQL restringido para las operaciones.

## Controles comprobados

- Se valida la identidad al entrar. Dentro de la transacción se comprueban el usuario, el rol y la sesión concreta bajo bloqueo, y se revalida antes de devolver el control al gestor de transacciones.
- Si la revocación obtiene primero el bloqueo, la transferencia queda rechazada. Si el egreso de C$ 100 llega primero, el arqueo pasa de C$ 1,000 a C$ 900 con nueve billetes, un movimiento, un recibo y una entrada de auditoría. Otra sesión válida puede repetir la solicitud sin duplicarla. Un cambio de contenido produce conflicto.
- La falta de permiso para insertar la auditoría y el vencimiento simulado del reloj de Node tras insertar la transferencia revierten la operación y preservan el borrador.
- Otro cajero no puede debitar ese turno, exportarlo ni guardar un borrador para él. Una segunda sesión válida del titular recupera el borrador cifrado tras el cierre individual. Se rechaza el descarte con revisión obsoleta. El cierre global invalida el acceso anterior y elimina el borrador.
- Se vuelve a validar antes de entregar detalle, borrador o filas exportadas. Una revocación entre la consulta y esa comprobación impide la entrega. Si la auditoría de exportación ya se confirmó, su evento permanece y no acredita recepción del archivo.

## Límites

La comprobación final cubre hasta el retorno del adaptador. Quedan fuera el transporte HTTP posterior, la interfaz, otras rutas financieras y la activación en la API habitual. El bloqueo compartido coordina estas pruebas con los cierres del laboratorio. Falta evaluar su rendimiento antes de considerar su uso general.

Sigue SEG-10E con inventario, privacidad, avisos y limpieza de sesiones.

Verificación local en seis archivos de pruebas de backend con 214 aprobadas, sin fallos ni omisiones. Compilación y lint correctos. Vite avisó de paquetes mayores de 500 kB.
