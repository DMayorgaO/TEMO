# Actualización de Nest CLI — 2026-12-01

Estado: desarrollo local, sin publicación ni migraciones.

## Cambio

Se fija `@nestjs/cli` en **12.0.15** en el backend y se actualiza su árbol del lockfile. Desaparecen las tres entradas moderadas pendientes de CLI/glob/minimatch. No se fuerzan versiones principales mediante overrides y se conservan las correcciones previas de cross-spawn y Terser y el override de platform-express/multer.

Referencia de la versión: [Nest CLI 12.0.15](https://github.com/nestjs/nest-cli/releases/tag/12.0.15). Se comprobó el paquete instalado y su cargador de TypeScript, además de la compilación real; no se presume compatibilidad únicamente por el número de versión.

La CLI incorpora TypeScript 6.0.3 para sus propias dependencias. **Backend y frontend conservan TypeScript 5.9.3** en sus respectivos workspaces; el cargador de la CLI resuelve el compilador del directorio backend. La nueva prueba comprueba esa selección explícitamente. El runtime de Nest permanece en la versión previa: al comparar todas las entradas de ejecución del lockfile anterior, ninguna cambió de versión ni desapareció. No se modificaron configuraciones TypeScript ni reglas financieras.

Se conserva `@nestjs/schematics` 11.1.0 declarado por el backend para la colección del proyecto. La CLI instala además su colección interna 12; la generación de un servicio con `--dry-run --no-spec --skip-import` fue comprobada sin crear archivos ni modificar módulos. No se ejecutaron `nest new`, `upgrade`, despliegues ni configuraciones de servicios externos.

## Instalación y validación

El instalador npm 10.9.9 inicialmente dejaba la CLI 11 anidada pese a resolver 12 en su árbol ideal y terminar con código cero. `npm ls` permitió detectar la inconsistencia. Se preparó una copia aislada de manifiestos y lockfile en tmp, retirando únicamente la entrada antigua de CLI del lockfile de esa copia para que npm la resolviera de nuevo. El resultado se instaló desde cero con **`npm ci --ignore-scripts --no-fund`**, sin errores; el árbol final completo **`npm ls --all`** terminó con código cero.

- Dos pruebas nuevas en `backend/tests/cli-compatibility.test.cjs`: selección del compilador del backend; compilación de archivo sintético con metadatos de decoradores, detección de error TS2322 en modo watch y recompilación al corregirlo. El proceso y archivos temporales se limpian al terminar.
- Build de backend/frontend y lint aprobados. Sigue visible el aviso de Vite del paquete superior a 500 kB; no es un error de compilación ni fue ocultado.
- 42 pruebas frontend aprobadas, sin omisiones.
- Regresión general con PostgreSQL preview: **686 pruebas backend aprobadas, cero fallos y cero omitidas**. Incluye los dos casos nuevos y las comprobaciones acumuladas financieras, de concurrencia, permisos, sesiones y auditoría.
- Recuperación de transacción múltiple comprobada a 1366×768 y 1920×1080 con APIs sintéticas: tasas, efectivo, pestañas y referencia de operación conservados sin duplicación.
- Lanzador de desarrollo reiniciado, datos existentes conservados y correo deshabilitado.
- API local y web responden HTTP 200 después del reinicio. Comprobación de espacios del diff sin errores.
- Auditoría completa y auditoría de ejecución: **cero vulnerabilidades conocidas reportadas**, incluidas herramientas de desarrollo, en la consulta local del 1 de diciembre de 2026.

Evidencia local: `tmp/security-cli-ci.log`, `tmp/security-cli-build.log`, `tmp/security-cli-lint.log`, `tmp/security-cli-backend.log`, `tmp/security-cli-frontend.log`, `tmp/security-cli-tree-final.log`, `tmp/security-cli-audit-final.json` y `tmp/security-cli-runtime-final.json`. Tmp no se publica.

## Límites

Se verificaron los comandos usados por TEMO y una generación sin escrituras; no todos los comandos ni plugins opcionales de Nest CLI. El resultado de npm audit depende de los avisos conocidos en la fecha y no demuestra ausencia general de vulnerabilidades. Continúan los pendientes de seguridad e infraestructura del checklist. Producción conserva su versión publicada hasta recibir autorización de un despliegue separado.
