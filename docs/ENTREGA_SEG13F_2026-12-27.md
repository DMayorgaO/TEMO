# SEG-13F · Expediente de entrega y retorno

27 de diciembre de 2026, Managua. Preparación local concluida. Producción pendiente de revisión y autorización.

## Paquete único de referencia

| Dato | Valor |
|---|---|
| Base local y referencia local de origin/main | 10c0dee52cf0a803393759e061ae78885c14a770 |
| Revisión en copia aislada tmp/seg13f-1227 | 5898f4f1467dd2aeba5e63d7a64c60e9ac5c59f6 |
| Árbol | 69ae63b9ee26b7429b87ca1be5ad4d92ba68fba4 |
| Archivo incremental privado | tmp/seg13f-5898f4f.bundle |
| SHA-256 del archivo | 07d8a1cfb9567f655c892283c1f9eb254d91ed4f549f58db826dcf9394bddbe6 |
| Manifiesto de desarrollo antes de documentar el cierre | tmp/seg13f-final.json, 531a6b7aefb8bc33520c1eab994b3464b0bf5705fcfd0b19d8076d41415d7c69 |
| Control final en modo candidate | 29707bdfa2de21f43f9d2d33b8634c02d8bd44fe09151db330bf6c465002c2bd |

El archivo requiere la base indicada. Se verificó con Git y se importó en tmp/seg13f-import sin remoto. 656 archivos, 319 cambios. Se cotejaron las 656 rutas con el manifiesto. Solo 127 archivos de texto difieren por normalización CRLF a LF. Las anotaciones de cierre de este bloque quedan fuera del paquete. No publicar tmp ni el archivo de transporte, solo la revisión aprobada. Develop e índice originales no se usaron para preparar el commit. Si falta la copia temporal o cambia el origen, reconstruir y volver a verificar. No forzar la rama principal.

## Correcciones y evidencia

- El primer ensayo rechazó la definición de la función de borradores tras normalizar la migración 057. Se preservaron sus bytes mediante .gitattributes y se comprobó la huella original tras la importación. Se mantuvo estricta la comprobación de funciones.
- Se corrigió la prueba de catálogo para exigir 401 en la sesión anterior al uso del código de reserva y comprobar permisos con la nueva. No cambió la lógica de autenticación.
- Node 22.23.4, instalación limpia, árbol de dependencias, build y lint correctos. 75 pruebas backend y 9 frontend en el control final. Auditorías de ejecución y completa sin alertas conocidas. 255 artefactos coincidentes entre compilaciones de SEG-13F, revisados contra secretos conocidos. Frente a [SEG-13E](CANDIDATO_SEG13E_2026-12-27.md) difieren cinco JS del backend solo por saltos de línea y los metadatos incrementales de TypeScript. Web idéntica.
- Pruebas adicionales en tmp/seg13f-1227/tmp. scope-final.log, 30 de catálogo, Directorio y exportaciones. drafts-final.log, 17 de esquema, rol, recuperación y transferencias. compat.log, 46 de regresión financiera y compatibilidad. browser-results.log, siete recorridos con API interceptada sobre la compilación coincidente, entre ellos avisos, traspasos, pagos, compensación, sesión, Directorio y saldos. No sumar suites como pruebas únicas. No se repitieron los 22 recorridos anteriores. Quedan cuatro avisos de formato previos por líneas finales vacías.
- El ensayo de retorno usó 608d10d con [parche SEG-13B](RETORNO_SEG13B_608d10d.patch) en tmp/seg13f-return-1227 y el adaptador local tmp/seg13f-1227/tmp/compat.cjs. Ambos servicios atribuyeron una sola compensación al grupo consultado en un lote administrativo de dos. No demuestra compatibilidad de toda la versión ni autoriza volver directamente a noviembre.

## Lista de control para la ventana futura

1. [ ] Titular y responsable técnico revisan el alcance, la evidencia [SEG-12C](SIMULACRO_SEG12C_2026-12-26.md), la autorización específica, responsables, comunicaciones y criterios de retorno. Acordar si la entrega es compatible sin persistencia. No incluye activar R2, Cron, correo de prueba o pilotos.
2. [ ] Consultar la referencia remota real y las revisiones activas de ambos servicios. Comprobar base, árbol, integridad del archivo y estado limpio. Detener ante diferencias. El render.yaml declara publicación automática de ambos servicios desde main. Confirmar el comportamiento efectivo antes de cualquier envío y mantener la pausa durante el cambio de versiones.
3. [ ] Comprobar [SEG-03D](SEGURIDAD_LOGIN_SQL_2026-12-11.md) y [SEG-13D](VERIFICACION_SEG13D_2026-12-13.md). Verificar rol efectivo y sus permisos, TLS y CA desde Render, tramo interno, pool, MFA, correo y orígenes. Separar transición de rol y exigencia SSL. No divulgar valores privados. Verificar sesión de 13 horas e inactividad de 30 minutos. Web ensayada con VITE_APP_ENV=production, VITE_API_URL=https://api.miscelaneaolivera.com/api, VITE_SESSION_IDLE_MINUTES=30 y VITE_BATCH_DRAFTS=0. Mantener sin activar la clave de persistencia en esta etapa.
4. [ ] Con autorización y pausa nueva de todos los usuarios, conciliar operaciones en curso. Generar respaldo privado nuevo, custodiar claves separadas, restaurar en aislamiento, comparar relaciones, estructura, conteos y secuencias. Registrar hora de corte. Nunca usar respaldos viejos para sobrescribir actividad posterior.
5. [ ] Comparar el historial de 60 migraciones contra los archivos de esta revisión. 001 a 056 no cambiaron respecto de la base. Verificar si realmente faltan 057 a 060. Sus huellas son las de [SEG-13A](CANDIDATO_SEG13A_2026-12-13.md). La 057 debe dar 1beacd682daea63a3e58d2bf15860f59424b07799779ee45f1eea36e09e9be82. Detener ante historial divergente u objetos parciales. Ensayar sobre el respaldo actual antes de decidir el cambio de esquema.
6. [ ] Si se autoriza migrar, aplicar únicamente las pendientes verificadas con identidad de mantenimiento. El ejecutor actual envía el SQL y la anotación del historial por separado. No asumir que un rollback tardío deshace ambos. Ante interrupción revisar objetos e historial antes de reintentar. Preferir confirmar el conjunto y las huellas en la misma transacción ensayada. Validar permisos del rol de API y cinco disparadores con [consulta de control](VERIFICACION_ROL_SEG13B.sql) y diagnóstico de privilegios. Los disparadores operan aunque VITE_BATCH_DRAFTS sea 0.
7. [ ] Coordinar esquema, API y web. Verificar revisión, salud y PostgreSQL, TLS, CORS, cabeceras, rechazo anónimo y huellas de JS/CSS. El titular valida acceso MFA, Panel General, avisos, consultas de turnos, saldos, pendientes, Directorio y exportaciones habituales. Sin movimientos ficticios ni suplantación. Registrar resultados y reanudar solo tras conformidad.
8. [ ] Observar errores, tiempos, auditoría y primeras operaciones legítimas tras reabrir. Documentar alcance efectivamente publicado. Persistencia, custodia externa, alertas y recuperación integral requieren validaciones aparte. No se garantizan cero pérdidas ni reapertura en quince minutos.

## Si algo falla

Mantener pausa, preservar evidencias y localizar la última confirmación. Antes del commit SQL revertir la transacción abierta. Después conservar esquema, recibos y movimientos. No revertir 057–060 automáticamente. Si falla la web, usar exclusivamente un artefacto previamente validado con la API actual. Si falla la API, priorizar corrección sobre la nueva revisión. El parche anterior solo resuelve la atribución probada, no restituye las protecciones nuevas. No reenviar operaciones inciertas ni restaurar sobre movimientos nuevos. Seguir [recuperación](RESPUESTA_RECUPERACION_TEMO.md).

## Siguiente trabajo local

SEG-13G. Ensayar confirmación atómica del esquema 057–060 y sus huellas en un clon desechable, con interrupciones antes y después de confirmar y rechazo de estados parciales. Sin ejecutar el migrador contra proveedores.
