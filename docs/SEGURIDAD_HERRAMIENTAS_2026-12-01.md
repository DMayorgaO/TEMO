# Seguridad de herramientas de desarrollo — 2026-12-01

Estado: solo desarrollo, sin publicación, migraciones ni cambios de datos productivos.

Seguimiento posterior de esta misma fecha: las tres alertas restantes se resolvieron en [SEGURIDAD_CLI_2026-12-01.md](SEGURIDAD_CLI_2026-12-01.md). Los resultados que siguen describen el estado al terminar este primer bloque.

## Alcance y corrección

La auditoría local completa detectó cinco entradas: una crítica y cuatro moderadas. Dos corresponden a avisos nuevos respecto del bloque anterior de dependencias:

- `cross-spawn` 7.0.6 → **7.1.2**: corrige el tratamiento de argumentos de archivos batch en Windows. [Aviso oficial GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m). La explotación requiere argumentos no confiables enviados a un comando ejecutado mediante cmd.exe; la detección de la dependencia no prueba explotación de TEMO.
- `terser` 5.48.0 → **5.51.4**: respeta la exclusión de `sourcesContent` al recibir mapas de entrada. [Aviso oficial GHSA-6jpm-p5cq-9q44](https://github.com/advisories/GHSA-6jpm-p5cq-9q44). No se encontró ningún archivo `.map` en el build frontend generado durante este bloque; no se afirma que el aviso hubiera expuesto información productiva.

El cambio final del lockfile se limita a las dos entradas, conservando los rangos de los manifiestos, el resto de resoluciones y los overrides existentes. La actualización inicial de npm introducía además cambios de Webpack; se descartó esa expansión antes de validar. No se modifican reglas financieras, sesiones, tasas, permisos ni formularios.

## Verificación

- Instalación reproducible mediante `npm ci --ignore-scripts --no-fund` con Node 22.23.4. Windows bloqueó el primer intento porque el servicio web tenía una biblioteca nativa en uso; se detuvieron únicamente API/web de este desarrollo y el siguiente intento terminó correctamente. No se cambió la base de datos.
- Dos regresiones nuevas en `backend/tests/build-dependencies-security.test.cjs`: mapas de entrada con contenido sintético excluido por defecto y con `includeSources:false`, e inclusión explícita preservada; argumentos batch literales en Windows, sin expansión de variables ni ejecución del texto como comando, y rechazo de saltos de línea. Ambas aprobadas sin omisiones en Windows.
- Compilación backend/frontend y lint correctos. Vite conserva su aviso de tamaño de un paquete superior a 500 kB; no se ocultó ni se considera una vulnerabilidad.
- 42 pruebas frontend aprobadas, sin omisiones.
- Regresión general backend con PostgreSQL preview: **684 aprobadas, cero fallos y cero omitidas**. Incluye los dos casos nuevos y la regresión acumulada financiera, de identidad, concurrencia y auditoría.
- Recorrido de recuperación de transacción múltiple aprobado a 1366×768 y 1920×1080 con APIs sintéticas interceptadas: pestañas, tasas, efectivo y referencia de operación conservados, sin duplicación ni almacenamiento persistente del navegador.
- Desarrollo reiniciado con el lanzador habitual, conservando los datos y el correo deshabilitado.
- API local y web responden HTTP 200 después del reinicio. No se iniciaron sesiones reales ni se hicieron pruebas financieras productivas.

## Auditoría y pendientes

Después de la instalación: **cero críticas, cero altas y tres moderadas** en la auditoría completa; **cero vulnerabilidades conocidas reportadas en dependencias de ejecución** (`npm audit --omit=dev`). Son resultados del registro consultado en esta fecha, no una garantía general de ausencia de vulnerabilidades.

Continúan las tres entradas relacionadas con `@nestjs/cli` 11.0.24, `glob` y `minimatch`. npm propone CLI 12.0.15 como cambio mayor. Su árbol incorpora TypeScript 6 y herramientas Angular 22, mientras TEMO compila con TypeScript 5.9.3. No se forzaron overrides de versiones principales ni se aplicó `npm audit fix --force`; la migración de esa cadena continúa como bloque pendiente de compatibilidad. Este bloque cierra las dos alertas nuevas, no todo el checklist de seguridad.

Evidencia local no publicable: `tmp/security-dependencies-before.json`, `tmp/security-dependencies-after.json`, `tmp/security-runtime-after.json`, `tmp/security-dependencies-ci.log`, y registros de build, lint, frontend, backend y navegador con prefijo `security-dependencies-`.
