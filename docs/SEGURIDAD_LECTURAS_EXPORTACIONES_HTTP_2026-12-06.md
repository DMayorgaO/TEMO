# SEG-02F3 — Lecturas y exportaciones reales

Fecha: 2026-12-06, Managua. Estado: terminado en desarrollo para el alcance siguiente. Sin publicación ni cambios de lógica de aplicación.

## Implementación del ensayo

Nuevo archivo: `backend/tests/read-export-http-sql.test.cjs`. Monta los seis controladores reales de Transacciones, Turnos, Transferencias, Compra de dólares, Directorio y Catálogos, con sus servicios, guards y SQL. Usa AuthService para firmar y validar JWT de usuarios sintéticos y SensitiveResponseInterceptor para revalidar la entrega. Las credenciales no proceden de sesiones productivas; el inicio de sesión/MFA se verificó separadamente en F2.

Preview fijo `127.0.0.1:55433/temo_preview`, cinco actores (Administrador, cajero propietario, compañero de sucursal, cajero de otra sucursal y Transferista), dos sucursales y tres turnos abiertos. Nueve transacciones sintéticas, pendientes, transferencias y Directorio. Transacción exterior con rollback, savepoints por escenario; sin envíos externos ni escrituras productivas.

## Cobertura concreta

| Comprobación | Subcasos |
|---|---:|
| 35 rutas de lectura, cinco actores, GET y HEAD | 350 |
| Revocación después de preparar la respuesta en las 30 rutas sensibles, GET/HEAD | 60 |
| Seis manejadores de exportación, incluidos ocho recursos de Catálogos, por tres roles | 39 |
| Selecciones ajenas, inexistentes o duplicadas en Transacciones y Turnos | 6 |
| Filtros de moneda, banco y pendiente: exportación completa frente a página | 4 |
| Revocación durante la preparación de las exportaciones de datos | 12 |
| Lecturas sin autenticación y con inyección de userId, GET/HEAD | 140 |
| Campos ajenos en las solicitudes de exportación | 13 |
| Fallo de auditoría obligatoria: rechazo y ausencia de evento persistido | 13 |
| Selecciones de Catálogos: existentes cuando hay filas y UUID inexistente | 8 |
| Filtros de exportación inválidos: SQL en orden, tipos, fechas, límites y rol | 7 |
| Fechas incompletas, invertidas o inexistentes en exportación del panel | 3 |
| Siete órdenes ascendente/descendente, página y totales completos | 7 |
| **Total de subcasos** | **662** |

La prueba contenedora eleva el reporte de Node a **663 comprobaciones**, con **696 peticiones HTTP** por ejecución. Todas aprobadas en preview normal y repetidas con rol SQL restringido, sin fallos ni omitidas. No sumar la repetición como cobertura distinta.

La exportación filtrada devuelve los nueve registros del Administrador o los tres propios del cajero pese a `limit=1` y `offset=1`; verifica el conteo auditado. Los totales de la tabla corresponden al conjunto filtrado, no a la página. La auditoría distingue filas declaradas por el cliente de filas verificadas por el servidor. No se entregan datos cuando se revoca la sesión antes de la autorización final de exportación; no se registra éxito si falla la auditoría obligatoria.

Dos expectativas iniciales del ensayo se corrigieron tras contrastar el servicio: turno actual puede devolver cuerpo vacío si no existe, y candidatos de un turno ajeno devuelven lista vacía para otro cajero. Se comprueba expresamente esa ausencia de información, sin ampliar permisos ni cambiar contratos.

## Regresión

**59 comprobaciones relacionadas aprobadas**, sin fallos ni omitidas, en:

- `export-operation-boundary.test.cjs`: transacción real, vencimiento, espera por bloqueos, MFA y atomicidad de auditoría.
- `auxiliary-sensitive-reads.test.cjs`: entrega sensible y captura auxiliar, incluida ausencia de éxito cuando se rechaza la respuesta.
- `transaction-table.test.cjs`: filtros, correcciones históricas, monedas, totales y rol SQL restringido.
- `dashboard-daily.test.cjs`: fechas de Managua, diferencias/pendientes y transacción real repeatable-read/read-only.
- `export-security.test.cjs`: selección, campos secretos y límites de exportación.
- `route-inventory.test.cjs`: inventario y contratos de autorización de rutas, incluidos HEAD implícitos.

Selección total: **722 comprobaciones distintas**, más la repetición restringida de la matriz nueva. Node portable 22.23.4; `TEMO_TEST_PREVIEW=1`; repetición nueva con `TEMO_TEST_RESTRICTED_ROLE=1`; regresiones con `--test-concurrency=1`. Logs privados: `tmp/seg02f3-final.log`, `tmp/seg02f3-restricted.log`, `tmp/seg02f3-regression.log`.

## Límites y siguiente paso

`npm run build` y `npm run lint` aprobados en backend/frontend. Permanece la advertencia conocida del bundle frontend superior a 500 kB; no es un fallo de compilación.

El ensayo monta módulos reales seleccionados, no todo AppModule ni infraestructura productiva. No acredita interfaz, generación visual de archivos PDF/Excel ni todos los filtros combinados. Los catálogos generales no sensibles no tienen revalidación final por diseño de la política vigente. Las filas con estado parcial conservan la evidencia anterior y los límites; el resultado no cierra por sí solo toda la matriz de permisos.

La transacción exterior del fixture impide cambiar su aislamiento después de iniciar las escrituras: únicamente la instrucción SET TRANSACTION del panel se omite en ese adaptador de prueba. La regresión `dashboard-daily` comprueba por separado el aislamiento real y el modo de solo lectura. La auditoría auxiliar no se instala en este módulo de ensayo; su orden de entrega y sus fallos se verifican en la regresión relacionada. El rol restringido se aplica a la matriz nueva completa; no se atribuye a conexiones adicionales de otras suites.

Siguiente: **SEG-02F4 — Variantes financieras y conciliación final**. Resolver filas por contrastar (incluidas las rutas públicas, operaciones administrativas y notificaciones pendientes) y variantes A–E. SEG-02 y SEG-02F permanecen avanzados; producción sin cambios.
