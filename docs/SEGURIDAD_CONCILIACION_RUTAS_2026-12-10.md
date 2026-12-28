# SEG-02F4B, prioridad 3 — Conciliación de variantes por ruta

Ensayos: 2026-12-10, Managua. Revisión y cierre: 2026-12-11. **F4B-3/F4/SEG-02 terminados en desarrollo para el alcance documentado.** Sin publicación.

## Fallo reproducido y corrección

Abrir un turno preparado solo comprobaba propietario, estado y otro turno del cajero. Cuatro escenarios HTTP/SQL aceptaron la apertura (201 en vez de 409): sucursal inactiva, caja inactiva, asignación del cajero retirada y caja de otra sucursal.

`ShiftsService.openPrepared` comprueba ahora sucursal activa, caja activa perteneciente a ella, asignación vigente y ausencia de otro turno que reserve la misma caja. Conserva la identidad vigente y el propietario exclusivo. Toma el bloqueo administrativo compartido 741260810 antes de identidad/turno, compatible con el protocolo exclusivo de Catálogos, y el mutex de sucursal utilizado por la asignación de cajas. No reasigna la caja automáticamente ni modifica el efectivo preparado. No requiere migración.

La coordinación depende del protocolo de TEMO; no cubre SQL externo que lo omita. Puede esperar a operaciones administrativas/identidad que usan la contraparte exclusiva. No se afirma una mejora de rendimiento ni capacidad.

## Pruebas nuevas y ampliadas

`remaining-routes-http-sql.test.cjs` mantiene las 258 comprobaciones anteriores y añade 275: total **533**, con controladores, AuthGuard, JWT sintéticos firmados, AuthService y SQL reales. Preview fijo en loopback 55433/temo_preview; transacción exterior revertida y savepoints por escenario. Huellas de 17 tablas comprueban que los rechazos no alteren fondos, registros, abonos, recibos ni auditoría.

| Ampliación | Casos añadidos | Resultado |
|---|---:|---|
| Disponibilidad al abrir preparado | 5 | Rechaza los cuatro casos reproducidos y caja ocupada por otro turno; la apertura válida conserva la evidencia anterior |
| Turnos PENDIENTE_APERTURA/ANULADO | 90 | Completa NIO/USD y edición/anulación de grupos: 140 escenarios totales de siete operaciones por cinco actores y dos estados |
| Arqueo y saldos por moneda | 120 | Dos monedas, seis estados, cinco actores, dos rutas; propietario y Administrador donde corresponde, cajero bloqueado en PENDIENTE_APROBACION, ajenos rechazados |
| Corrección histórica de cierre | 60 | Dos monedas, seis estados y cinco actores; solo Administrador en CERRADO, importes persistidos y transacciones/movimientos/abonos originales intactos |

`prepared-shift-availability.test.cjs`: **5 comprobaciones** (cuatro escenarios y contenedora), dos conexiones reales. `pg_blocking_pids` demuestra espera por cambio administrativo; sucursal/caja inactiva o asignación retirada rechazan después del COMMIT administrativo. Renombrar la sucursal permite abrir. Se observa ABIERTO dentro de la escritura y se comprueba que la exclusión administrativa dura hasta el final. Los efectos del trabajador se revierten; la comprobación no acredita COMMIT durable de apertura. Los fixtures mínimos confirmados para ambas conexiones se eliminan al finalizar.

Selección ampliada: **538 comprobaciones**. Incluye 258 existentes y 280 nuevas; las repeticiones no se suman como casos distintos. Los primeros ensayos corrigieron problemas del propio test (sintaxis del ensayo concurrente, creación de transferencia permitida al cajero y expectativa de bloqueo del cajero en PENDIENTE_APROBACION). No se flexibilizaron controles de aplicación para aprobar pruebas.

## Conciliación de las 82 rutas

La matriz tiene 82 filas, ninguna sin evidencia ni Por contrastar. Esta conciliación delimita cobertura local, no todas las combinaciones imaginables ni infraestructura productiva.

| Familia | Rutas | Evidencia y dimensiones aplicables |
|---|---:|---|
| Raíz y health | 2 | F4A GET/HEAD públicos, campos mínimos y ausencia de efectos; rol/sucursal/moneda no condicionan estas respuestas |
| Autenticación | 8 | F2: identidad, JWT, MFA, recuperación, revocación y contratos; sucursal/moneda no definen el acceso a la cuenta propia |
| Catálogos | 19 | E/F3/F4A y financial-catalog-audit/catalog-session-security: lecturas, administración de siete recursos, referencias, asignaciones, auditoría y exportación; administración global autorizada, sin requisito de turno propio |
| Directorio | 4 | E/F3: directorio compartido intencionalmente, orden/versiones/recibos, identidad y auditoría; no inventar aislamiento por cajero/sucursal que el producto no establece |
| Compras de dólares | 1 | F3 y matriz financiera: lectura por rol y turno, moneda/totales; conversiones complementadas por F4B-2 |
| Turnos | 26 | D/F3/F4A y este bloque: propietario/sucursal/estado, preparado, correcciones, histórico, solicitudes, traspasos, notificaciones, dashboard/exportaciones; regresiones de espera y auditoría |
| Transacciones y pendientes | 16 | B/C/F3/F4A/F4B-2/este bloque: propietarios, pendientes compartidos, ambas monedas, estados, grupos, versiones/recibos, histórico y reversión; transferencias de efectivo reales separadas de compensación |
| Transferencias | 6 | A1/A2/F3/F4B-1 y este bloque: roles, propietario, cuenta/sucursal, ambas monedas, estados y concurrencia de asignaciones; efectos/reenvíos y auditoría |

La evidencia por fila sigue siendo la referencia de cada operación. Los ensayos de servicios no se presentan como pruebas HTTP; la evidencia HTTP de autenticación complementa las matrices antiguas con guard sintético. No se ejecutó la cadena AppModule íntegra ni navegador en este bloque. Los límites de cadena global, despliegue e infraestructura corresponden a SEG-08/11/12/13; el rol SQL efectivo productivo corresponde a SEG-03. No son autorizaciones para operar producción ni aceptación de un fallo conocido.

## Incidencias del entorno de ensayo

La primera repetición restringida produjo 11 errores HTTP 500 en la vista previa de traspaso. El log de PostgreSQL identificó un deadlock con `autovacuum: VACUUM temo.sucursales`: la transacción exterior del fixture ya había escrito filas antes de ampliar los bloqueos de tablas. Se adelantó el mismo orden de bloqueo al inicio de esa transacción de ensayo. No se desactivó autovacuum ni se modificó el protocolo de traspasos de la aplicación.

Un intento posterior falló al conectar por HTTP desde el inicio; no se obtuvo entonces el código de causa del transporte. Se añadió una comprobación inicial del listener para fallar una sola vez con la causa, en lugar de generar fallos repetidos por ruta. La ejecución normal final y la repetición restringida posterior aprobaron las 538 comprobaciones. Los intentos fallidos se conservan descritos aquí y no se cuentan como evidencia aprobada.

## Validación final

**538/538 aprobadas en ejecución normal y 538/538 en repetición restringida**, sin fallos ni omitidas. **1.416/1.416 regresiones** aprobadas en financial-http-scope, shift-mutation-boundary, shift-read-boundary, shift-submission-lock, shift-handovers, financial-mfa-boundary, catalog-session-security, financial-catalog-audit, transfer-assignment-concurrency y pending-residual-sql.

**7/7 pruebas de inventario** aprobadas después de ajustar su texto documental; comparación exacta de las 82 filas más 38 HEAD implícitos contra las 120 políticas. Total de la selección: **1.961 comprobaciones distintas**, más la repetición restringida de las 538. No se repitieron suites ya aprobadas sin cambios o dudas nuevas.

Build backend/frontend, inventario obligatorio y lint aprobados tras el cambio de aplicación; persiste advertencia conocida del bundle frontend mayor de 500 kB. El ajuste posterior del texto del generador de inventario fue validado por sus siete pruebas. Sin cambios visuales ni recorrido de navegador. La revisión del 11 de diciembre recuperó y comprobó los resultados finales y cerró documentación; no hubo nuevos cambios funcionales.

Logs privados: `tmp/seg02f4b3-before.log`, `tmp/seg02f4b3-final.log`, `tmp/seg02f4b3-restricted.log`, `tmp/seg02f4b3-regression.log`, `tmp/seg02f4b3-build.log`, `tmp/seg02f4b3-lint.log`. Node portable 22.23.4; datos de prueba locales, sin restaurar ni resembrar.

## Continuación

Siguiente: **SEG-03 — Rol SQL mínimo y separación API/migraciones**. SEG-02 queda terminado localmente con la matriz y límites conciliados; no equivale a seguridad global completada, validación del runtime productivo ni publicación. Conservar las verificaciones externas y de entrega en SEG-08/11/12/13.
