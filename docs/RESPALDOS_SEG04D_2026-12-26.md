# SEG-04D · Ocho respaldos diarios de TEMO

26 de diciembre de 2026. Primera etapa en desarrollo. No se instaló ningún programador, tarea, cuenta, clave persistente ni destino externo.

## Ventanas del proceso

En America/Managua se prevén 06:00, 08:00, 10:00, 12:00, 14:00, 16:00, 18:00 y 20:00. El identificador conserva la fecha local incluso al cambiar el día UTC. Para un único servicio, evaluar un disparo cada hora y salida inmediata fuera de ventana. Solo se admite iniciar en los diez primeros minutos. La última hora es fija, no detecta el cierre real. El intervalo nocturno es de 10 horas y puede haber cobros administrativos fuera de turno.

## Implementación y límites

- scripts/lib/backup-b.mjs recibe un volcado PostgreSQL en memoria y un adaptador de almacenamiento. La cabecera PGDMP es una comprobación mínima, no sustituye validar la salida de pg_dump y restaurar. La entrada se limpia después del cifrado.
- Clave aleatoria AES-256-GCM por archivo, protegida con RSA de 3072 bits y OAEP SHA-256. El nombre del objeto se autentica. Formato TEMOB01, clave envuelta de 384 bytes, vector de 12, contenido y etiqueta de 16. Sobrecarga de 419 bytes. Solo la recuperación requiere clave privada. Las claves de prueba son efímeras.
- Escritura condicional sin reemplazo y lectura de comprobación por SHA-256. Si falta el acuse, consultar antes de repetir una sola vez los mismos bytes. El estado existing indica coincidencia con el hash almacenado, no prueba autoría ni restaurabilidad. Falta un registro de confianza independiente.
- La detección de ausencias recibe los nombres ya comprobados. La retención propone conservar las últimas 48 copias y la última por cada uno de 30 días, 12 semanas desde lunes, 12 meses y cinco años con actividad. Se eliminan duplicados de la propuesta. No se borra ningún archivo.

## Ensayo local

PostgreSQL 18 desechable en loopback 55439 con estructura local y datos ficticios. En el ensayo de recuperación se usa un volcado de laboratorio con permisos de mantenimiento. El proceso bajo prueba cifra el volcado, lo guarda mediante un adaptador de memoria y lo recupera antes de pg_restore. Se compara el manifiesto del corte, se conserva el origen posterior y se verifica la API restringida. No se ha demostrado todavía la extracción mediante una cuenta exclusiva de respaldo.

Desde la raíz, con backend compilado, preview local disponible y PostgreSQL 18 instalado, se reproduce en una sesión PowerShell de pruebas.

```powershell
$env:TEMO_TEST_PREVIEW='1'
$env:TEMO_TEST_LOGIN='1'
$env:TEMO_TEST_RECOVERY='1'
$env:TEMO_TEST_DRAFT_STORE='1'
$env:TEMO_TEST_RELEASE_DRAFTS='1'
$env:TEMO_TEST_BACKUP_B='1'
node --test --test-concurrency=1 backend/tests/backup-b.test.mjs backend/tests/dedicated-login.test.cjs backend/tests/recovery-manifest.test.cjs
```

Resultado final de 31 pruebas aprobadas sin omisiones, compilación y lint correctos. Sigue el aviso de tamaño del frontend. Volcado de 302 304 bytes, cifrado de 302 723 bytes. Se verificaron 64 tablas, ocho secuencias y 1 571 elementos estructurales. La fase desde el inicio de la recuperación hasta su verificación tomó 1 321 ms en este ensayo, sin red externa. Otro archivo sintético de 25 MB produjo 25 000 419 bytes.

## Siguiente etapa

Ensayar cuenta de extracción de solo lectura, ejecución con límites de memoria y tiempo, destino compatible con R2 aislado y fallos de red. Verificar custodia de claves, alerta de ausencia independiente, restauración con volumen representativo y transferencia antes de activar. La tarea semanal de Windows sigue pendiente. No se acreditan pérdida cero ni reapertura en 15 minutos. Repetir el control del candidato si se incorporan estos cambios a una entrega.
