# SEG-02A1 — Matriz de transferencias por actor y turno

Fecha: 2026-12-02. Estado: terminado en desarrollo para este subbloque; SEG-02 permanece avanzado. Sin publicación ni cambios de lógica productiva.

## Alcance y resultados

Se amplió `backend/tests/financial-http-scope.test.cjs` con **43 casos nuevos**: edición y anulación de un egreso de efectivo NIO en cuatro estados de turno, para cinco actores (Administrador, propietario, otro cajero de la misma sucursal, cajero de otra sucursal y Transferista), más tres intentos de cambiar el turno original.

Se usan controladores, guards, servicios y SQL reales contra PostgreSQL preview fijo en loopback. El validador de tokens entrega identidades sintéticas: este ensayo comprueba autorización por registro, no criptografía de login. La matriz completa usa una transacción exterior descartada y savepoints por caso. No hay operaciones financieras productivas.

| Actor | Abierto | Pendiente de aprobación | En revisión | Cerrado |
|---|---|---|---|---|
| Cajero propietario | Edita/anula | 409, solicitud bloquea cambios | Edita/anula | 403 |
| Cajero de misma sucursal, otro propietario | 403 | 403 | 403 | 403 |
| Cajero de otra sucursal | 403 | 403 | 403 | 403 |
| Administrador | Edita/anula | Edita/anula | Edita/anula | 409 |
| Transferista | Edita/anula | Edita/anula | Edita/anula | 409 |

Los permisos anteriores se verificaron, no se ampliaron. No se encontró un fallo que requiriera modificar servicios o guards.

- Ante rechazo se comparan transferencia, denominaciones, movimientos de efectivo/cuentas, arqueos y denominaciones del arqueo, así como cantidad de recibos y eventos financieros de auditoría. Deben permanecer iguales. El fixture no instala captura auxiliar de accesos denegados; no se exige eliminar esa captura en la aplicación real.
- En casos permitidos se comprueba el importe/estado, turno conservado, un recibo y una auditoría de éxito. Editar de C$100 a C$110 reduce el efectivo C$10; anular repone C$100.
- Repetir la misma referencia y contenido devuelve el resultado sin duplicar efectivo, movimientos, recibos ni auditoría de éxito.
- Ni el propietario, Administrador ni Transferista pueden trasladar la transferencia al turno de la otra sucursal mediante el campo `shiftId`.

## Verificación

- Matriz ampliada: **55 comprobaciones aprobadas**, con **309 solicitudes HTTP** contando los casos anteriores y nuevos. Repetida bajo rol SQL restringido; repetición final tras añadir comparación de denominaciones y delta de efectivo: 55 aprobadas, cero fallos y omisiones. Las repeticiones no son casos adicionales.
- Regresión dirigida de `transfer-write-concurrency`, `transfer-change-security` y `financial-mfa-boundary`: **28 aprobadas**, cero fallos y omisiones. Incluye carreras reales de edición/anulación, recibos, versiones, permisos digitales y MFA. Sus alcances se conservan; no se presentan como una matriz exhaustiva nueva.
- Total de esta selección: **83 comprobaciones distintas aprobadas**; no se volvió a ejecutar toda la suite general del proyecto porque la aplicación no cambió.
- Build backend/frontend, control de inventario de rutas y lint aprobados. Aviso conocido de tamaño del bundle conservado. Sin cambios de interfaz ni nuevas migraciones.
- Evidencia privada: `tmp/seg02-transfer-scope.log`, `tmp/seg02-transfer-restricted.log`, `tmp/seg02-transfer-final.log`, `tmp/seg02-transfer-regression.log`, `tmp/seg02-build.log`, `tmp/seg02-lint.log`.

## Matriz y continuación

Se creó [MATRIZ_PERMISOS_SEG02.md](MATRIZ_PERMISOS_SEG02.md) con las 82 rutas declaradas como índice de evidencia. HEAD sigue inventariado en SEG-01, pero una prueba GET no acredita automáticamente sus efectos. «Por contrastar» significa revisar evidencia existente, no ausencia demostrada de seguridad.

**Siguiente: SEG-02A2 — USD, creación y contexto de transferencias.** Completar variantes simétricas de moneda, diferencias entre efectivo/digital, cuenta/sucursal de destino y acceso al contexto; contrastar primero las pruebas existentes para no duplicarlas. Después seguir con SEG-02B (transacciones/grupos), C (pendientes), D (turnos), E (catálogos/Directorio) y F (autenticación/exportaciones y huecos restantes).

No cerrar SEG-02 ni dar por terminada la matriz completa con este subbloque. Se conserva la evidencia histórica de otras familias y se incorporará por fila al revisarla.
