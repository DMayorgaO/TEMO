# SEG-04I · Recuperación por volumen y conciliación del corte

27 de diciembre de 2026, Managua. Ensayo local de desarrollo. No se autoriza ni se ejecuta una reapertura real.

## Escenario

Se tomó como referencia el tamaño de 134,5 MB de la base indicado por el titular. El volumen de filas, su distribución y la compresión son sintéticos. No se reprodujeron datos personales ni la distribución o el tráfico reales. PostgreSQL 18 de laboratorio recibe únicamente la estructura de preview y datos ficticios. El generador exige el directorio temporal de la prueba, loopback 55439, rol y base de ensayo. Nunca se carga el volumen en la preview compartida.

Se insertan lotes de 4 000 transferencias en efectivo con una auditoría por referencia hasta alcanzar 135 MiB según pg_database_size. Cada lote incluye ingresos y egresos en NIO y USD y valores con centavos. Se verifica el importe esperado por grupo mediante aritmética entera. Son filas de prueba SQL, sin ejecución de servicios bancarios, cuadre de caja real ni simulación de carga concurrente.

El laboratorio extrae con temo_backup, cifra y comprueba la copia mediante el servicio S3 local de [SEG-04E](RESPALDOS_SEG04E_2026-12-26.md). Antes de restaurar, el origen confirma otra transferencia, además de los cambios de auditoría y recibo propios del ensayo anterior. El inventario de confirmaciones se mantiene en memoria del comprobador, separado del destino, a partir del origen disponible. No existe todavía un diario independiente y durable que sobreviva a la pérdida total del origen.

## Alcance de las mediciones

El intervalo local empieza al abrir la clave privada y descargar el objeto ya almacenado. Incluye descifrado, comprobaciones de almacenamiento, retirada del emulador, creación y restauración del destino, comprobaciones de estructura, datos, permisos de API, borradores y comparación de transferencias. No mide el tiempo desde una caída hasta la vuelta al servicio. Quedan fuera detección, decisión, acceso a proveedores, red externa, provisión de infraestructura, MFA real y aprobación de reapertura. El diagnóstico heredado verifiedMs incluye ensayos previos de almacenamiento y una comprobación posterior del origen. Para esta medición se usa localRecoveryMs.

## Resultado del ensayo final

| Medida | Resultado |
| --- | ---: |
| Base sintética | 142 169 791 bytes |
| Transferencias al corte | 100 000, 25 000 por grupo |
| Copia antes y después del cifrado | 12 875 459 y 12 875 878 bytes |
| Clave, descarga local y descifrado | 72 ms |
| Creación y restauración PostgreSQL | 4 933 ms |
| Verificaciones desde la restauración | 6 238 ms |
| Fase local completa, incluidos otros pasos del laboratorio | 11 899 ms |
| Máximo residente del proceso Node del ensayo | 342 512 KiB |
| Tablas, secuencias y elementos de estructura | 64, 8 y 1 571 |
| Confirmadas hasta la interrupción simulada | 100 001 |
| Recuperadas | 100 000 |
| Faltantes / duplicadas / modificadas / inesperadas | 1 / 0 / 0 / 0 |

**Pérdida cero incumplida en el escenario.** La copia coincide con el corte y no incluye la confirmación posterior. El origen conservó el movimiento. No se intentó reconstruirlo o repetirlo. La función de evaluación del laboratorio exige cobertura e integridad verificadas, ninguna operación incierta, ninguna divergencia y duración integral positiva de hasta 900 segundos. No toma decisiones operativas en TEMO. **Reapertura en quince minutos sin demostrar.** Los 11,899 segundos miden solo trabajo local y no pueden sustituir ese intervalo.

Se verificó también que intercambiar importes entre referencias con el mismo total, cambiar moneda, sentido o turno, duplicar efectos o carecer de evidencia impide aprobar el ensayo. El máximo de memoria corresponde al proceso combinado de pruebas, sin sumar procesos externos. No usarlo para dimensionar Render ni extrapolar la compresión para facturar.

## Repetición

Seguir los preparativos de SEG-04E, establecer las ocho variables de ese documento y añadir en la misma sesión de PowerShell desde la raíz de TEMO lo siguiente.

```powershell
$env:TEMO_TEST_RECOVERY_VOLUME='1'
node --test --test-concurrency=1 backend/tests/dedicated-login.test.cjs backend/tests/recovery-targets.test.mjs backend/tests/backup-b.test.mjs backend/tests/backup-guard.test.mjs backend/tests/backup-notices.test.mjs
```

58 pruebas aprobadas sin omisiones ni fallos. La divergencia deliberada se detectó como se esperaba. El destino y el origen sintético fueron desechables.

## Siguiente decisión técnica

Ensayar en laboratorio evidencia de confirmación independiente, incluyendo fallos antes y después de confirmar y conciliación por referencia cuando el origen sea inaccesible. Evitar duplicación y distinguir las respuestas inciertas. Un inventario sirve para detectar omisiones. Para reconstruir operaciones completas se precisan además datos duraderos suficientes, protegidos y coherentes con sus efectos y auditorías. No habilitar reenvío automático ni concluir que reducir el intervalo entre copias elimina la brecha.
