# Autorización transaccional de exportaciones — 2026-11-30

Estado: desarrollo. Sin migración ni publicación.

## Cambio

Las exportaciones ya revalidaban identidad y registraban su auditoría mediante una sentencia SQL conjunta, pero esa sentencia se ejecutaba con db.query fuera de la transacción común. Se movió a DatabaseService.transaction para que también aplique el control de caducidad durante esperas y antes de COMMIT.

La entrega de datos espera la confirmación real de esa transacción. Si vence la sesión durante una espera de pool/bloqueo o después del INSERT de auditoría, la transacción se revierte y no devuelve los datos. La auditoría no queda confirmada. Fallos de auditoría o confirmación impiden la entrega; no se repiten escrituras ni se introducen reintentos automáticos.

La comprobación de identidad mantiene usuario/rol activos, rol exacto, versión de sesión y ausencia de cambio obligatorio. Para JEFA también exige que siga existiendo el enrolamiento MFA. No descarga secretos MFA. Se conservan los bloqueos de usuario y rol hasta terminar la transacción.

Se aplica a EXPORTACION_AUTORIZADA y EXPORTACION_SOLICITADA: selección de transacciones/turnos/catálogos, exportación filtrada, PNG del panel y declaración de solicitud. Los permisos, formatos, orden seleccionado, conteos y alcance de registros se mantienen. La agrupación de solicitudes no se marca como exitosa cuando la auditoría falla.

## Validación

- Ocho pruebas nuevas con DatabaseService real, transacciones PostgreSQL, contexto de caducidad y dos conexiones para comprobar espera efectiva por bloqueo del actor.
- Para probar expiración después del INSERT sin escribir auditoría real fuera del rollback, la sentencia se ejecuta en un esquema sintético exclusivo con tablas mínimas equivalentes para identidad y evento. Se reemplaza únicamente el prefijo de esquema; la transacción y COMMIT/ROLLBACK son reales. El esquema se elimina al finalizar. No acredita restricciones adicionales del esquema financiero, que se cubren en la regresión sobre temo.
- Casos: selección y orden preservados, MFA eliminado sin auditoría, caducidad de solicitud/autorización después del INSERT, caducidad durante espera SQL, error SQL de auditoría sin entrega y separación entre exportación de cajero y PNG administrativo.
- 26 pruebas de exportación, auditoría, sesión y tabla de transacciones aprobadas. Los dobles de prueba incorporan la nueva transacción; fixtures administrativos tienen enrolamiento sintético cuando corresponde, sin rebajar el requisito productivo.
- 18 comprobaciones de sesión/exportaciones y matriz financiera HTTP repetidas con rol SQL restringido, con rollback y sin omitidas. Conservan filtros, totales, alcance y rechazos.
- Build y lint backend aprobados. Evidencia privada: tmp/export-boundary-build.log, tmp/export-boundary-new.log, tmp/export-boundary-regression.log, tmp/export-boundary-restricted.log, tmp/export-boundary-lint.log.

## Límites

La auditoría acredita autorización o solicitud en el servidor, no que el usuario haya guardado o abierto el archivo. No retira datos entregados previamente ni impide una revocación posterior a la confirmación. Si COMMIT ya fue enviado, se respeta su resultado; no se declara retroactivamente un rollback por caducidad. Un fallo de transporte en ese momento puede dejar resultado incierto, sin entrega automática de datos ni repetición automática.

La carga y autorización del conjunto de registros conserva el diseño existente; no se convirtió toda la exportación en una fotografía transaccional de los registros. La matriz granular restante y las mediciones de rendimiento siguen pendientes.

Regresión general final: 579 pruebas backend aprobadas, sin fallos ni omitidas (tmp/export-boundary-full.log). Siete pruebas frontend de generación/descarga de exportaciones aprobadas (tmp/export-boundary-frontend.log). Producción permanece sin cambios.
