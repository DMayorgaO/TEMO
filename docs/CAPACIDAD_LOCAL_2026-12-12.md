# SEG-09A — Capacidad local, 12 de diciembre de 2026

Objetivo de desarrollo: medir el costo de obtener la primera página de Pendientes y establecer una referencia para SEG-09B. No hay objetivo de latencia productiva acordado.

## Reproducción y límites

Desde la raíz, con Node 22.23.4, dependencias instaladas, PostgreSQL de preview activo y la compilación local apuntando a localhost:4000, ejecutar `node scripts/benchmark-pending-capacity.cjs`. Requiere Playwright y Edge. El proceso crea dos conexiones propias a temo_preview por loopback 55433. Cada una usa tablas temporales y datos generados, sin leer registros del negocio. Se liberan al desconectar. No ejecutar junto a otras mediciones. La carga utiliza CPU y memoria del mismo equipo.

Se ejecuta TransactionsService.listPending con alcance sintético JEFA, un turno, 100 contrapartes, dos monedas y aproximadamente un tercio de registros pagados. Se reemplaza el esquema por pg_temp. Tipos, índices y distribución simplificados. El servidor HTTP temporal solo devuelve datos sintéticos y omite el resto de Nest, autenticación, TLS, compresión y auditoría. No se extrapola a otros roles, múltiples instancias ni a Render.

## Resultados de lectura

Cada celda de tiempo contiene p50 / p95 en milisegundos por rango más próximo, 20 solicitudes por fila, 80 correctas, cero fallidas. Concurrencia cerrada de uno o cuatro lectores sin pausa. La primera petición con conexiones preparadas se excluye de los percentiles y tomó 68,8 ms y 159,4 ms respectivamente para mil y diez mil filas. No mide arranque del servicio.

| Filas | Lectores | Espera pool | Consulta con driver | Serializar | HTTP hasta texto | Parsear cliente |
|---:|---:|---:|---:|---:|---:|---:|
| 1.000 | 1 | 0,1 / 0,2 | 10,5 / 11,7 | 4,4 / 4,9 | 19,2 / 23,4 | 1,4 / 1,6 |
| 1.000 | 4 | 0,1 / 15,6 | 22,3 / 24,7 | 4,2 / 4,5 | 57,6 / 67,6 | 1,4 / 1,9 |
| 10.000 | 1 | 0,1 / 0,1 | 86,4 / 91,5 | 39,3 / 40,0 | 149,3 / 160,3 | 13,9 / 14,6 |
| 10.000 | 4 | 63,5 / 131,1 | 208,5 / 225,7 | 39,6 / 40,7 | 489,0 / 531,5 | 13,9 / 18,3 |

HTTP incluye espera, consulta, serialización y transferencia local. La consulta incluye recepción y decodificación de pg. No sumar percentiles ni interpretar la espera con dos conexiones como recomendación de ampliar el pool.

| Filas | Lectores | Bytes por respuesta sin comprimir | Duración del lote (s) | CPU Node total (ms) | RSS máximo observado (MiB) |
|---:|---:|---:|---:|---:|---:|
| 1.000 | 1 | 584.589 | 0,4 | 594 | 110 |
| 1.000 | 4 | 584.589 | 0,3 | 407 | 123,3 |
| 10.000 | 1 | 5.845.869 | 3,3 | 3.563 | 292,8 |
| 10.000 | 4 | 5.845.869 | 2,6 | 3.328 | 324 |

CPU de proceso incluye cliente y servidor del ensayo juntos. RSS se muestrea al terminar cada solicitud en el mismo proceso acumulado. Se excluyen PostgreSQL y Edge.

## Pantalla con respuestas interceptadas

Edge sin interfaz, escala 100 %, archivos compilados locales y sesión ficticia. Cada visita hizo una lectura de Pendientes. Se espera una fila visible y dos cuadros del navegador. Tiempos en ms de una primera visita y dos recargas por contexto. La última columna incluye procesamiento y espera del navegador tras recibir la respuesta. Estas visitas reutilizan la respuesta preparada y se miden por separado del ensayo HTTP.

| Filas | Pantalla | Primera | Recargas | Desde fin de respuesta, tres visitas |
|---:|---|---:|---|---|
| 1.000 | 1366×768 | 684 | 261 / 256 | 523 / 147 / 138 |
| 1.000 | 1920×1080 | 369 | 233 / 176 | 209 / 116 / 75 |
| 10.000 | 1366×768 | 679 | 463 / 438 | 445 / 270 / 243 |
| 10.000 | 1920×1080 | 502 | 449 / 429 | 256 / 261 / 235 |

Control separado de Transacciones con el recorrido transaction-table.browser.cjs adaptado temporalmente para servir dist por interceptación. Con 100.000 registros simulados se obtuvo una página en 460 y 489 ms respectivamente, una solicitud de 4.273 bytes por pantalla. Pasaron última página, moneda, respuesta antigua, refrescos y exportación filtrada. No se midió el SQL de Transacciones. Ocho pruebas aprobadas de read-workload y report-capacity-http.

## Decisión para SEG-09B

Priorizar la paginación de Pendientes. Al multiplicar el volumen por diez también se multiplicaron aproximadamente por diez los bytes de la primera consulta. Repetir esta matriz con el mismo conjunto y una página de diez filas. Buscar una sola solicitud inicial con tamaño acotado y comparar p95 y recursos. Verificar igualdad de orden con desempate estable, filtros, totales, exportaciones y permisos por sucursal, turno y rol. Revisar los consumidores del listado completo, incluidas liquidaciones y panel, antes de cambiar contratos. Mantener límites y recursos actuales. Sigue pendiente la medición integral con infraestructura representativa.
