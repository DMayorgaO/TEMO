# SEG-04J · Confirmaciones con el origen fuera de consulta

27 de diciembre de 2026 · Laboratorio local

## Cómo se comprobó

El ensayo de [SEG-04I](RECUPERACION_SEG04I_2026-12-27.md) conserva su comparación de tablas, secuencias y estructura. Ahora el conciliador vuelve a leer el inventario desde archivos separados del directorio de PostgreSQL. Durante la comparación se impiden conexiones nuevas al origen desechable del puerto 55439 y se exige un rechazo SQL 55000. La conexión previa de control sigue abierta y se usa después para verificar el origen. El conciliador solo consulta la copia restaurada.

Cada archivo se crea exclusivamente, con vaciado a disco, AES-256-GCM e índice autenticado. La clave aleatoria y la lista de huellas SHA-256 se conservan en memoria durante la prueba. Se comprueban cantidad, orden, integridad y correspondencia de cada recibo con el intento. Los archivos son temporales. Esta separación permite ensayar la pérdida de acceso a SQL en un mismo equipo. Una caída de todo el equipo destruiría el acceso a la evidencia. Falta custodia independiente y duradera de claves y huellas.

## Casos comprobados

- Antes de confirmar, una escritura se revierte en PostgreSQL. Después se comprueba la ausencia por referencia. El registro externo por sí solo la considera incierta.
- En el escenario siguiente se confirma la escritura y se consulta la evidencia antes de añadir el recibo. Sigue siendo incierta. Ambos casos exigen conciliación antes de decidir cualquier reintento.
- Con recibo persistido y sin respuesta al cliente, la lectura recupera una confirmación. Un recibo idéntico conserva una sola operación. Una referencia contradictoria o moneda distinta detiene el proceso.
- Una clave incorrecta, archivo alterado, último archivo ausente o archivo adicional sin huella detienen la lectura.

## Resultado

63 pruebas aprobadas, cero fallidas u omitidas. Se restauraron 100 000 de 100 001 transferencias sintéticas confirmadas. Se detectó la única ausente, posterior al corte, sin duplicados, cambios ni registros inesperados. Fase local de recuperación de 11,988 s. Se verificaron 64 tablas, 8 secuencias y 1 571 elementos estructurales.

El inventario compara identificador, turno, moneda, dirección y monto con cuatro decimales. No contiene todos los efectos contables, recibos de otras operaciones ni auditorías posteriores al corte. No se reproduce ninguna escritura en el destino. No se acredita pérdida cero ni reapertura en quince minutos.

## Repetición

Usar los prerrequisitos locales de SEG-04I y Node 22.23.4 desde la raíz de TEMO.

```powershell
$env:TEMO_TEST_LOGIN='1'
$env:TEMO_TEST_RECOVERY='1'
$env:TEMO_TEST_DRAFT_STORE='1'
$env:TEMO_TEST_RELEASE_DRAFTS='1'
$env:TEMO_TEST_BACKUP_B='1'
$env:TEMO_TEST_BACKUP_READER='1'
$env:TEMO_TEST_BACKUP_S3='1'
$env:TEMO_TEST_RECOVERY_VOLUME='1'
node --test --test-concurrency=1 backend/tests/confirmation-log.test.cjs backend/tests/dedicated-login.test.cjs backend/tests/recovery-targets.test.mjs backend/tests/backup-b.test.mjs backend/tests/backup-guard.test.mjs backend/tests/backup-notices.test.mjs
```

## Próximo ensayo SEG-04K

Probar la recuperación tras reiniciar el proceso sin conservar la clave ni las huellas en memoria. Simular custodia separada, interrupción entre archivo y huella y devolución de una versión antigua. Mantener bloqueada la reconciliación ante evidencia incompleta. Pendiente además definir cobertura de efectos y auditoría para reconstrucción integral.
