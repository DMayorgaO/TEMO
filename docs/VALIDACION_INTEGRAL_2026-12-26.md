# Validación integral de TEMO · 26 de diciembre de 2026

**SEG-11 y SEG-13C terminados en desarrollo.** La copia aislada pasó el control de entrega. Producción permanece sin cambios. Esta evidencia actualiza la comprobación del 13 de diciembre.

## Resultados

| Comprobación | Resultado |
| --- | --- |
| Instalación limpia con Node 22.23.4 | npm ci y npm ls --all correctos |
| Regresión backend | 2,093 aprobadas |
| Matriz de permisos, operaciones financieras y SQL | 814 aprobadas |
| Ensayo de recuperación con temo_api local | 12 aprobadas |
| Pruebas unitarias frontend | 47 aprobadas |
| Control final de entrega | Compilación, lint, 75 pruebas backend y 9 frontend aprobadas. Copia limpia al terminar |
| Auditoría npm de ejecución y completa | Cero alertas conocidas en ambas al verificar |
| Archivos compilados | 255 de 255 coincidieron por ruta y SHA-256 entre ambas compilaciones. Sin coincidencias de secretos conocidos |
| Navegador | 20 recorridos aprobados en total |

Los conjuntos de pruebas pueden solaparse. El ensayo local cubrió las migraciones 057 a 060 y la restauración cifrada con 64 tablas, 8 secuencias y 1,571 elementos estructurales, incluidos objetos sintéticos. Los 1,481 ms del ensayo no estiman el tiempo de recuperación en producción.

## Correcciones verificadas

- Se actualizaron Vite, Nest CLI, semver y minimatch para resolver cuatro alertas de herramientas. Se conservaron las versiones de ejecución. El lanzador resuelve Vite desde el frontend.
- La prueba de recuperación MFA usa un puerto local disponible. Dos suites de traspasos adquieren los bloqueos de prueba antes de cargar los datos para evitar la interferencia observada con autovacuum. El mantenimiento de PostgreSQL sigue activo.
- El simulador de anulación ahora distingue registros editados y anulados como hace la API. Los seis escenarios verifican, entre otros casos, que una respuesta incoherente mantiene abierto el formulario, que se conserva el borrador y que un reintento sin cambios conserva la referencia y los datos. No se modificó la lógica financiera.

## Cobertura de navegador

Diez recorridos en la primera compilación coincidente cubrieron depósito preferencial, compensación entre monedas, pago y compensación de pendientes, traspasos, recibos del Directorio, diferencias históricas, saldo en vivo, recuperación de sesión y panel diario.

Otros siete cubrieron tabla de transacciones, edición y anulación de transacciones y transferencias, filtros de moneda, versiones de transacciones y Directorio y revisión de transacciones. Se completaron con la tabla de pendientes en tablas temporales, estado de auditoría y recuperación MFA. Se usaron datos sintéticos y entornos locales. La cobertura incluye 1366×768 y 1920×1080, con variaciones por recorrido. La compilación de referencia mantuvo VITE_BATCH_DRAFTS=0.

## Identificación y límites

- Base local 10c0dee52cf0a803393759e061ae78885c14a770. Revisión temporal aislada abf6a898f666e61e3a4b766a782584235d22bacf.
- Manifiesto previo a este informe de 623 archivos, 282 modificados. SHA-256 cd31f50235d982927772303b110da3e1767ec057844a7ff2ed3ea0c9cd5ece2a.
- Identificador del control d3b73feb3f6021f3b2a8ef6f45d722d7c42fcebbce67b6cbe698f97f36b9a344.
- Evidencia temporal local en tmp/seg11d-1798320199990/tmp, incluidos gate-final.log, regression.log, matrix.log, drill.log, front.log y txfinal.log. Se excluyeron los archivos privados de la entrega.
- La revisión de formato del árbol acumulado señaló líneas finales en blanco preexistentes en administrative-payment.ts, recovery-drill.cjs, transaction-session-recovery.browser.cjs y benchmark-pending-capacity.cjs. Se conservaron los cambios ajenos.

SEG-12 continúa con el simulacro humano y la revisión independiente. La integración obligatoria externa y las comprobaciones reales SEG-03D y SEG-13D, incluida la cuenta temo_api en Supabase y Render, siguen fuera del alcance de este ensayo. Se requiere autorización para publicar.
