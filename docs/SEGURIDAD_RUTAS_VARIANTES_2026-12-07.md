# SEG-02F4 — Rutas restantes y variantes de estado

Revisión final: 2026-12-07, Managua. Ensayos ejecutados el 2026-12-06 y resultados recuperados/comprobados al retomar. **SEG-02F4A terminado en desarrollo; SEG-02F4 permanece Avanzado.** Sin cambios de lógica de aplicación, migraciones ni publicación.

## Trabajo comprobado

Nuevo ensayo `backend/tests/remaining-routes-http-sql.test.cjs`: controladores, guards, AuthService y SQL reales. JWT firmados para identidades sintéticas; la emisión mediante login/MFA mantiene su evidencia F2. Preview fijo en `127.0.0.1:55433/temo_preview`, cinco actores, dos sucursales, tres turnos. Savepoints por escenario y rollback exterior; no envíos externos.

| Grupo | Subcasos | Resultado comprobado |
|---|---:|---|
| Raíz y health, GET/HEAD, anónimo/cajero/Administrador | 12 | Respuestas públicas con campos explícitos, HEAD sin cuerpo y sin mutaciones |
| Restablecer contraseña y revocar sesiones | 48 | Rol, destinatario, identidad/MFA, contrato estricto y rollback de auditoría; contraseña temporal real, cambio obligatorio y JWT anterior inválido |
| Crear turno directo o preparado | 10 | Solo Administrador; propietario y efectivo inicial conservados |
| Abrir turno preparado en seis estados | 30 | Solo cajero asignado y PENDIENTE_APERTURA; rechazos sin cambios y segundo intento sin duplicación |
| Registrar diferencia para traspaso | 10 | Solo propietario, versión vigente; versión antigua rechazada y diferencia pendiente resuelta |
| Marcar notificaciones leídas | 15 | Notificación genérica/de cierre solo del destinatario, inexistente rechazada; reintento conserva fecha/estado |
| Pendientes ABONADO/VENCIDO, NIO/USD, cinco actores y cuatro métodos | 80 | Pago individual, efectivo, digital y mixto; solo saldo restante, abonos anteriores intactos, alcance de sucursal y recibo sin duplicación |
| Fallo de auditoría al abrir preparado/registrar diferencia | 2 | Rechazo y rollback de estado completo |
| PENDIENTE_APERTURA/ANULADO, cinco actores, cinco operaciones NIO | 50 | Rechaza creación/edición/anulación de transacción y creación/anulación de transferencia sin alterar registros ni fondos |
| **Total de subcasos** | **257** | |

Con la prueba contenedora: **258 comprobaciones**, **324 peticiones HTTP**, aprobadas en ejecución normal y repetidas con rol SQL restringido. Cero fallos, omitidas o canceladas en las ejecuciones finales. La repetición no se suma como casos diferentes.

Los rechazos y reintentos comparan huellas del estado de 17 tablas, incluidas usuarios, transacciones, grupos, transferencias, turnos, jornadas, arqueos/denominaciones, saldos, movimientos, pendientes, abonos, recibos, auditoría y notificaciones. No se imprimen datos reales ni credenciales.

El estado ABONADO se precarga como caso legado consistente en importe: original 10, abono anterior 5 y saldo 5. Esto comprueba liquidar el remanente y conservar el abono, no una nueva función de abono parcial desde la interfaz ni el flujo histórico que originó ese abono. En pago mixto USD, la fracción física se entrega en NIO a la venta normal de 37; no se inventan monedas USD no configuradas. El ensayo inicial corrigió ese dato y retiró un campo `reason` que el contrato estricto de anulación de transacciones no admite. No se flexibilizó código productivo para aprobar pruebas.

## Regresión y compilación

**125 comprobaciones relacionadas aprobadas**, sin fallos ni omitidas, en nueve archivos:

- `catalog-session-security`, `catalog-mfa-boundary`, `identity-security`: revocación, MFA, esperas reales, usuarios/roles protegidos y auditoría atómica.
- `financial-catalog-audit`: caminos válidos y rechazos de bancos, sucursales, cuentas, movimientos y comisiones; referencias y snapshots seguros.
- `shift-mutation-boundary`, `shift-read-boundary`, `shift-submission-lock`: correcciones, inicialización de arqueos, cierres concurrentes, bloqueo de solicitudes y aislamiento de revisión.
- `pending-payment-security`, `pending-compensation-rates`: recibos, reaperturas, cuentas por pagar y reglas de conversión normal/preferencial.

Selección total: **383 comprobaciones distintas**, más la repetición restringida de las 258 nuevas. No se ejecutó toda la suite general ni navegador porque no hubo cambios funcionales ni visuales. Build completo y lint de backend/frontend aprobados; advertencia conocida de bundle frontend superior a 500 kB conservada.

Logs privados: `tmp/seg02f4-routes-final.log`, `tmp/seg02f4-restricted.log`, `tmp/seg02f4-regression.log`, `tmp/seg02f4-build.log`, `tmp/seg02f4-lint.log`. Node portable 22.23.4, `TEMO_TEST_PREVIEW=1`; repetición nueva con `TEMO_TEST_RESTRICTED_ROLE=1`; regresión con `--test-concurrency=1`.

## Conciliación pendiente: SEG-02F4B

Las ocho rutas que figuraban Por contrastar ya tienen evidencia concreta. Esto no equivale a cerrar todas las dimensiones de las 82 rutas. El siguiente tramo debe resolver estos puntos, sin iniciar SEG-03 como si SEG-02 estuviera cerrado:

| Prioridad | Pendiente concreto | Criterio de finalización |
|---|---|---|
| 1 | Cambios concurrentes de asignación/estado de cuenta y sucursal durante creación/edición de transferencia | Dos conexiones reales, espera demostrada; NIO/USD, cuenta asignada/global, resultado vigente y ausencia de efectos/recibos al rechazar |
| 2 | Conversiones y reversión de grupos con liquidación entre monedas y vuelto residual | SQL real con tasas normal/preferencial donde proceda; conservar saldos por moneda, aplicar conversión una vez, editar/anular/reabrir sin duplicación ni pérdida de abonos |
| 3 | Conciliar variantes restantes por ruta | Contrastar estados no operativos en grupos/USD y correcciones de saldos/arqueo; disponibilidad de caja/sucursal/asignaciones al abrir preparado; enlazar evidencia adecuada o registrar el hueco concreto |

La matriz nueva no ejecuta toda la cadena AppModule ni reproduce carreras por sí sola; los ensayos de concurrencia citados son las regresiones específicas. No demuestra todos los flujos financieros productivos ni sustituye pruebas de infraestructura. Las filas conservan estado Verificado parcialmente hasta completar la conciliación. SEG-02/SEG-02F/F4 continúan Avanzados; siguiente **SEG-02F4B**.
