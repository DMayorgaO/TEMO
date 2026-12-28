# SEG-13C — Candidato local aislado

13 de diciembre de 2026 · Managua · Sin publicación

## Alcance y trazabilidad

Se verificó el manifiesto SEG-13B (SHA-256 137610f4d454de5b78ade453b66b20654813a2c40cbed95d22ebc1119d257802) y se copiaron únicamente sus 605 archivos a un clon local sin remoto. La revisión de ensayo 2edc935c3dff4f940121cef9288e3ebc654a7a4f está en tmp/seg13c-1797200898327. No pertenece a las ramas compartidas. Los 605 contenidos coincidieron byte a byte. No se modificó el índice del checkout de trabajo.

Base 10c0dee52cf0a803393759e061ae78885c14a770, coincidente con main remoto al consultar. develop remoto seguía en 8c0d0a5. El diff incluye 254 rutas (124 backend, 31 frontend, 4 migraciones, 73 documentos, 18 scripts, dos manifiestos npm, render.yaml y la plantilla de entorno). Git avisó de líneas vacías finales en cinco archivos. Se conservó el contenido ensayado. Este informe y las actualizaciones de seguimiento son posteriores al corte. El manifiesto no acredita revisión humana de cada cambio.

## Resultados reproducibles

- En el clon limpio, Node 22.23.4, npm ci, directorio tmp dedicado. VITE_APP_ENV=production, VITE_API_URL=https://api.miscelaneaolivera.com/api, VITE_SESSION_IDLE_MINUTES=30 y VITE_BATCH_DRAFTS=0. La primera compilación rechazó la URL incompleta sin /api. Se corrigió el entorno local conforme al manifiesto sin cambiar el código.
- npm run release:check -- --candidate aprobado. Compilación, lint, 75 pruebas backend y 9 frontend del control de entrega. Cero cambios en Git. Auditoría de ejecución sin avisos, auditoría completa con dos bajos. Evidencia local tmp/delivery-bc5ad02b78f781c14211e5549376d99866bdc5775e21317405f432360790f2c8.json dentro del clon. Los 255 artefactos coincidieron por ruta y SHA-256 con SEG-13A. Se repitió la revisión de artefactos contra secretos conocidos desde el directorio original sin trasladar archivos de entorno al clon.
- Nueve pruebas aprobadas en PostgreSQL 18 desechable con esquema local vacío de datos, incluidas 057 a 060, disparadores, permisos y persistencia cifrada según [SEG-13B](CANDIDATO_SEG13B_2026-12-13.md). No equivale a una restauración productiva.
- Siete recorridos de navegador aprobados en Edge con recursos compilados y API sintética. Panel diario, pagos administrativos y reintentos, recuperación de sesión, compensación, Directorio, diferencias históricas y saldo digital. El conjunto cubrió 1366×768 y 1920×1080. No se operó con sesiones reales.

## SEG-13D — Antes de proponer la publicación

1. La plantilla local declara 13 horas, 30 minutos de inactividad y pool de 5. Confirmar valores efectivos en Render, Node, API, web, correo y plan de borradores. La prueba local se hizo con persistencia desactivada. No activar sin clave independiente y verificación funcional. Quedan 42 comprobaciones de proveedores sin acreditar en el registro local. Son controles pendientes de evidencia, no 42 fallos detectados. Resolver también la revisión independiente y el simulacro humano de SEG-12 o documentar decisiones explícitas del titular.
2. Repetir desde el runtime real de la API la prueba de TLS del pooler con el código revisado de scripts/check-postgres-tls.mjs y --render-pooler cuando esté disponible allí. No simular Render. La consulta de solo lectura verificó TLS del cliente local y registró backend_hop_tls=false. Aclarar el tramo interno con Supabase. No se certificó el trayecto del servicio.
3. PostgreSQL informó ready=false, 60 migraciones comparadas, ninguna huella alterada, faltan 057 a 060. Antes de aplicar, ensayar con copia autorizada y verificar el rol. Tras 060 exigir ambos resultados verdaderos de [la consulta de permisos](VERIFICACION_ROL_SEG13B.sql) con el rol efectivo de API antes de reabrir operaciones.
4. Revisar el alcance definitivo y las referencias remotas. Si cambia la revisión, regenerar evidencia para el commit exacto. No publicar el clon de ensayo. Ambos servicios tienen despliegue automático. Requiere autorización nueva, pausa confirmada, respaldo y restauración aislada según [SEG-13A](CANDIDATO_SEG13A_2026-12-13.md). Conservar las restricciones de retorno de SEG-13B.
