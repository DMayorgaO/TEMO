# SEG-13E · Candidato compatible de API y web

27 de diciembre de 2026 · Validación local terminada. Publicación pendiente.

## Identidad y alcance

Base local 10c0dee52cf0a803393759e061ae78885c14a770. Se verificó el manifiesto tmp/seg04m-1227.json antes y después del ensayo, con 654 archivos y 316 cambios. SHA-256 3589c2a74a487fc871df19d7a011833faa58e3818616360cceb09327f805b379. El seguimiento documental de cierre de SEG-13E se escribió después y queda fuera de esa instantánea.

La copia tmp/seg13e-1227 es un repositorio de ensayo independiente, sin remoto, con revisión 5c4a4ff9c955edcd7d405a2f7891d604cbde5373. No enviar esa rama al remoto. Para una publicación preparar el cambio sobre la historia real, comparar cada archivo con el manifiesto, revisar las diferencias documentales y repetir el control final en la revisión de entrega. Se conservaron los cambios de develop. Se excluyeron el control de gastos y los archivos privados.

Con respecto al [ensayo anterior](VALIDACION_INTEGRAL_2026-12-26.md) los cambios de aplicación corresponden al controlador, guardia y servicio de turnos, ShiftHandovers, App y los estilos globales. Se ampliaron los ensayos de notificaciones y de recuperación. No se activó infraestructura.

## Evidencia en tmp/seg13e-1227/tmp

- Node 22.23.4, npm ci y npm ls --all correctos. Árbol limpio. Control final npm run release:check -- --candidate, identificador 47b56f777dddc5c4b2d9f086e8c0ab5267cb3b2fc6df888d3beb23afb974870e. Compilación y lint correctos, 75 pruebas backend y 9 frontend. Sin alertas conocidas en las auditorías npm de ejecución y completa. Vite advierte de bloques mayores de 500 kB.
- Una compilación inicial sin las variables públicas de Render encontró una discrepancia local entre localhost y 127.0.0.1. Se descartó para la validación web. Se usaron VITE_API_URL=https://api.miscelaneaolivera.com/api, VITE_APP_ENV=production, VITE_SESSION_IDLE_MINUTES=30 y VITE_BATCH_DRAFTS=0. Tráfico de prueba interceptado con datos sintéticos. Ninguna petición financiera real. No relajar CSP. Las dos compilaciones con la configuración final coincidieron en los 255 artefactos por ruta y SHA-256. Revisión adicional contra secretos conocidos desde el entorno principal sin copiar los secretos.
- front.log, 47 pruebas unitarias aprobadas. matrix.log, 657 aprobadas. pay.log, 1 294 aprobadas. Pruebas seleccionadas en preview local con TEMO_TEST_PREVIEW y TEMO_TEST_RESTRICTED_ROLE, incluidas transferencias, traspasos, permisos, cambios de transacciones, liquidaciones administrativas sin afectar caja ni bancos y recibos del Directorio. Sin omisiones en esas ejecuciones. Los conjuntos pueden solaparse. No se repitieron todas las suites históricas.
- prod-results.log y prod-more.log, 21 recorridos aprobados. mfa.log, un recorrido adicional con Vite local. Incluyen notificaciones de Administradora y Cajero, aceptación de resúmenes, cierre y traspaso, Panel General, ambos avisos de sesión, recuperación temporal, tasa preferencial, compensaciones entre monedas, pendientes, Directorio, saldo dinámico, exportación, ediciones y anulaciones. Se probaron 1366×768 y 1920×1080 según recorrido. Auditoría y MFA usan laboratorios específicos.
- seg04m-full.log, 77 pruebas aprobadas. Clon local con rol temo_api y almacenamiento simulado. Migraciones 057 a 060, 64 tablas, 8 secuencias y 1 571 elementos estructurales. Fase local de 14,184 segundos. Se detectó una transferencia posterior al corte sin recuperarla automáticamente. No se acredita pérdida cero ni reapertura en quince minutos.

## Decisión

Apto para revisión previa de API y web en modo compatible. Sin autorización de publicación. El control local no demuestra que el entorno real tenga la misma configuración.

1. SEG-13F. Preparar localmente el cotejo de la revisión de entrega, lista de comprobaciones operativas y retorno, usando [SEG-13A](CANDIDATO_SEG13A_2026-12-13.md) y [SEG-13D](VERIFICACION_SEG13D_2026-12-13.md). Conservar la revisión humana SEG-12 y confirmar responsables.
2. Antes de intervenir verificar referencias remotas, esquema y migraciones efectivas, identidad SQL y TLS desde Render, configuración de sesión y correo. Programar autorización, pausa, respaldo reciente verificable, criterios de retorno y comprobaciones posteriores. No restaurar sobre movimientos nuevos.
3. La persistencia requiere validar esquema 057–060, permisos y disparadores, BATCH_DRAFT_KEY independiente y nueva compilación con VITE_BATCH_DRAFTS=1. El lector de respaldos, Cron, R2, custodia externa y alertas requieren activación y pruebas aparte. Continúan pendientes la reconstrucción integral y la auditoría profunda de cierre.
