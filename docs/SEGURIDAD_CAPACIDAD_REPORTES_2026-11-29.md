# Capacidad compartida de reportes y exportaciones — 2026-11-29

Estado: implementado y validado únicamente en desarrollo. Sin migración ni publicación.

## Hallazgo y corrección

El límite general de consultas pesadas (4 simultáneas por usuario y 16 por proceso) cubría GET/HEAD de reportes y POST de exportación filtrada. Las demás exportaciones tenían únicamente el límite de exportación por usuario (2 simultáneas, 30 por minuto). Varias identidades podían, por tanto, superar el techo general mediante esas rutas.

Una prueba HTTP con controladores sintéticos mantuvo 16 exportaciones abiertas y solicitó una adicional. Antes del cambio recibió 201 en vez del rechazo esperado 429; después recibió 429 con Retry-After: 1 y sin ejecutar el controlador. No acredita una caída observada en producción: demuestra una cobertura incompleta del límite.

Ahora una política compartida identifica las seis familias de exportación por método POST y plantilla de ruta del servidor. Ambas protecciones reutilizan esa clasificación. Las exportaciones seleccionadas/filtradas de transacciones, turnos, Panel General, catálogos y notificación de exportación comparten el límite general. GET/HEAD de Pendientes también consume ese cupo, al ser una lectura completa usada por Pendientes y el Panel General.

No se modifican los valores de los límites, filas devueltas, filtros, permisos, revalidación de identidad ni auditoría. Registros, liquidaciones, transferencias y cierres financieros no entran en esta política. Los cupos se liberan al terminar el observable, también ante fallo o cancelación; el rechazo no llega al servicio. Los límites específicos de exportación se conservan.

## Verificación

- 29 pruebas dirigidas aprobadas, sin fallos ni omitidas: capacidad global entre identidades, cupo por usuario, GET/HEAD de pendientes, seis familias de exportación, errores/cancelación, escrituras excluidas, selección autorizada y auditoría.
- Seis comprobaciones de sesión/exportación repetidas con PostgreSQL preview y rol SQL restringido, usando rollback. Revocación, cuentas/roles inactivos y cambio obligatorio siguen impidiendo entrega y auditoría de éxito.
- Compilación y lint backend aprobados. El frontend no cambió en este bloque.
- Evidencia privada: tmp/report-capacity-before.log, tmp/report-capacity-regression.log, tmp/report-capacity-restricted.log, tmp/report-capacity-build.log y tmp/report-capacity-lint.log.

## Límites pendientes

El control es por proceso, no distribuido entre instancias. No sustituye mediciones representativas de carga/pool/CPU ni cancelación efectiva de SQL ante desconexión. No introduce cola ni reintenta operaciones automáticamente. La paginación de servidor de Pendientes y los controles externos de auditoría/infraestructura continúan pendientes. Ningún ensayo se realizó sobre producción.
