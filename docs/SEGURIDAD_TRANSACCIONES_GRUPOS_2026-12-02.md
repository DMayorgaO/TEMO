# SEG-02B — Permisos de transacciones y grupos

Fecha: 2026-12-02. Terminado en desarrollo para esta entrega. SEG-02 permanece avanzado; sin publicación ni modificaciones a servicios, guards o reglas monetarias.

## Alcance comprobado

Se añadieron **248 casos** a `backend/tests/financial-http-scope.test.cjs`:

- 200 combinaciones: NIO/USD, cuatro estados de turno, cinco actores y cinco operaciones: edición individual, anulación individual, edición de grupo de dos transacciones, anulación de todo el grupo y edición de una pestaña/anulación de la otra.
- Ocho grupos manipulados: miembros faltantes, duplicados, de otro grupo propio o de otro cajero; intentados por propietario y Administrador. Se rechazan con 409 sin cambios.
- 40 creaciones: dos monedas, cuatro estados y cinco actores, enviando deliberadamente un `userId` ajeno. El controlador conserva la identidad autenticada y no permite elegir un turno ajeno mediante ese dato.

Se usan depósitos DC de BAC: NIO con efectivo NIO; USD pagados con NIO a venta 37, compra 36.40 y sin D. No representa todas las combinaciones de efectivo físico USD, egresos, compensaciones, pendientes o tasas preferenciales; estas mantienen regresiones específicas y deben reconciliarse en SEG-02C/F.

## Reglas verificadas sin cambiar permisos

| Acción sobre turno del cajero propietario | Administrador | Propietario | Otro cajero misma/otra sucursal | Transferista |
|---|---|---|---|---|
| Editar/anular en ABIERTO o EN_REVISION | Permitido | Permitido | 403 | 403 |
| Editar/anular en PENDIENTE_APROBACION | Permitido | 409 | 403 | 403 |
| Editar/anular en CERRADO | Corrección histórica | 403 | 403 | 403 |
| Crear en turno del propietario ABIERTO/EN_REVISION | 409 por no ser turno propio | Permitido | 409 | 403 |
| Crear en turno del propietario PENDIENTE_APROBACION/CERRADO | 409 | 409 | 409 | 403 |

La matriz no prueba creación en un eventual turno propio del Administrador: su identidad sintética no tiene turno en este fixture. No se concede a Administrador creación en nombre de otro cajero.

- Ante rechazo se comparan transacciones/grupos, arqueos y denominaciones, movimientos de efectivo/cuentas, correcciones históricas, recibos y cantidad de auditoría financiera. Se comprueba también que las transacciones de otros cajeros permanezcan iguales.
- En operaciones ordinarias se comprueba el cambio exacto de efectivo: edición individual +10, anulación individual −10, grupo editado +20, grupo anulado −30 y grupo mixto −10, multiplicados por 37 cuando la operación USD se paga en NIO.
- En turno cerrado se verifica `historical:true`, importes/anulaciones de la corrección y conservación íntegra de transacciones originales, arqueos, denominaciones y movimientos. El grupo de dos pestañas deja dos correcciones.
- Reenvíos con misma referencia/contenido no duplican efectos ni auditoría. Se conservan recibos y versionado existentes.
- Creación válida asigna cajero, sucursal y turno del actor real pese al `userId` ajeno; registra una sola operación y permite recuperar el mismo resultado sin duplicar efectivo.

No se demostró un fallo que exigiera cambiar la lógica. Esta entrega amplía garantías comprobables y no modifica permisos para acomodar las pruebas.

## Evidencia

- Matriz acumulada final: **559 comprobaciones aprobadas, cero fallos y omisiones; 939 solicitudes HTTP**. Aprobada con rol SQL restringido y con rol normal de preview. Repeticiones no cuentan como casos nuevos.
- Regresión de `transaction-edit-version`, `transaction-change-concurrency` y `transaction-change-security`: **20 aprobadas**, sin omisiones. Conserva pruebas existentes de versiones, recibos, concurrencia y rollback; no se presenta como una nueva matriz exhaustiva de carreras.
- Total de la selección: **579 comprobaciones distintas**. No se repitió toda la suite general del proyecto, al no cambiar código de aplicación.
- Compilación completa, inventario de rutas y lint correctos. Advertencia existente de tamaño del bundle conservada. Sin cambios de interfaz.
- Logs privados: `tmp/seg02b-scope.log` (439 iniciales), `tmp/seg02b-restricted.log` (479 intermedias), `tmp/seg02b-restricted-final.log`, `tmp/seg02b-final.log`, `tmp/seg02b-regression.log`, `tmp/seg02b-build.log`, `tmp/seg02b-lint.log`.

Controladores, guards, servicios y SQL son reales; el validador de tokens proporciona identidades sintéticas. No se acredita criptografía de login ni todos los interceptores globales. PostgreSQL es preview fijo de loopback; los escenarios se revierten con savepoints y rollback exterior. No se usa producción ni se crean movimientos bancarios externos. Las regresiones de concurrencia conservan su aislamiento/limpieza propios.

## Seguimiento

Lecturas, tabla filtrada, totales y exportaciones de las familias transaccionales ya estaban incluidas en la matriz reutilizada y se repitieron. Se referencian en [MATRIZ_PERMISOS_SEG02.md](MATRIZ_PERMISOS_SEG02.md), sin convertir referencias generales en cobertura SQL completa de cada ruta.

**Siguiente: SEG-02C — Pendientes y liquidaciones.** Priorizar alcance compartido por sucursal/día, pagos/reaperturas, monedas y cambios de estado, contrastando primero la cobertura existente. HEAD, variantes monetarias adicionales y huecos concurrentes restantes se mantienen visibles para la conciliación de SEG-02F. No cerrar SEG-02 integral por esta entrega.
