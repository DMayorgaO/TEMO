# SEG-09B — Pendientes paginados, 12 de diciembre de 2026

Solo desarrollo. Sin migraciones, cambios de plan ni publicación. Publicar primero la API cuando se autorice. La versión anterior del guard rechaza los parámetros nuevos.

## Comportamiento

Pendientes y la tabla del Panel General consultan GET /transactions/pending con tamaño, desplazamiento, orden, filtros, moneda y visibilidad de pagados. El panel aplica el día de Managua y excluye cancelados. La pantalla completa permite el período administrativo. El orden usa tipos de fecha e importe, textos en minúscula según la intercalación de PostgreSQL y UUID para desempatar. Los nombres con números o acentos pueden ordenarse de forma distinta al orden regional anterior del navegador.

La API valida parámetros y conserva los controles de rol, sesión, sucursal, jornada y turno de la consulta original. Una sola sentencia calcula filas, cantidad total y saldos abiertos por moneda y dirección. No agrega pagados o cancelados al saldo. La pantalla descarta respuestas obsoletas y espera 100 ms al escribir filtros. Antes de abrir un lote vuelve a solicitar los seleccionados en grupos de hasta 50. Si faltan registros autorizados o abiertos, se detiene la operación. No cambia la validación financiera de escritura.

La consulta sin parámetros conserva la respuesta completa para los consumidores anteriores, incluido el selector de liquidación dentro de Transacciones. No se modifican las exportaciones existentes. Pendientes no tenía una exportación propia. La reducción de tráfico se refiere a la tabla y al panel. El SQL aún recorre el conjunto autorizado para calcular totales y los desplazamientos profundos pueden costar más.

## Evidencia

- Compilación y lint correctos. El empaquetador conserva la advertencia de tamaño del archivo principal.
- 701 pruebas de backend aprobadas entre las suites de consultas, carga, permisos y lecturas y exportaciones HTTP con SQL. La matriz incluyó 716 solicitudes y se repitió con rol SQL restringido, con 680 pruebas aprobadas en esa repetición. Se ajustó la matriz de permisos que aún esperaba 23 rutas para incluir las cinco rutas de borradores existentes.
- Prueba de navegador con consulta SQL sobre tablas temporales, primera y última página, selección entre páginas, rechazo de una selección ya pagada y respuesta atrasada. Regresiones con respuestas interceptadas para Panel General en dos resoluciones, moneda, liquidación individual, efectivo, digital, mixta y desde Transacciones. Verificación de reintento tras resultado incierto.
- Para repetir, compilar y usar `node scripts/benchmark-pending-capacity.cjs`. La opción `--legacy` conserva la consulta completa y `--sql-only` omite el navegador. Se mantienen las condiciones y limitaciones de [SEG-09A](CAPACIDAD_LOCAL_2026-12-12.md). HTTP se mide en loopback con dos conexiones propias, sin el resto de Nest ni compresión. El navegador usa respuestas preparadas, con una primera visita y dos recargas por caso.

## Comparación local

20 lecturas por fila después de la primera solicitud. Cero fallos. Tiempos en milisegundos. CPU y RSS son del proceso Node que reúne servidor y cliente sintéticos.

| Filas | Lectores | HTTP p95 anterior | HTTP p50 / p95 nuevo | Espera p95 | SQL y driver p95 | CPU ms | RSS MiB |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1.000 | 1 | 23,4 | 8,5 / 11,2 | 0,2 | 9,5 | 110 | 83,7 |
| 1.000 | 4 | 67,6 | 14,4 / 18,9 | 7,1 | 8,9 | 31 | 75,1 |
| 10.000 | 1 | 160,3 | 38,2 / 46,8 | 0,1 | 45,7 | 62 | 184,4 |
| 10.000 | 4 | 531,5 | 78,0 / 113,2 | 55,5 | 56,0 | 48 | 184,5 |

Primera página de diez filas. Con mil registros se pasó de 584.589 a 6.124 bytes y con diez mil de 5.845.869 a 6.128 bytes. La primera solicitud HTTP tomó 50,5 y 41,1 ms respectivamente. Cada una de las doce visitas hizo una sola petición de Pendientes.

| Filas | Pantalla | Primera visita ms | Recargas ms |
|---:|---|---:|---|
| 1.000 | 1366×768 | 468 | 246 / 269 |
| 1.000 | 1920×1080 | 308 | 217 / 211 |
| 10.000 | 1366×768 | 653 | 217 / 233 |
| 10.000 | 1920×1080 | 273 | 234 / 218 |

Estas muestras no estiman tiempos de producción. Queda pendiente revisar cancelación de trabajo y liberación de recursos ante desconexiones en SEG-09C.
