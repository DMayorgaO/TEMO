# SEG-04F · Supervisión del respaldo en laboratorio

26 de diciembre de 2026. Desarrollo, datos sintéticos y emulador S3 local. Sin activación. Continuación del [ensayo de extracción y almacenamiento](RESPALDOS_SEG04E_2026-12-26.md).

## Controles y límites propuestos

- El módulo scripts/lib/backup-guard.mjs supervisa las ocho ventanas de Managua. Plazo de 120 segundos por ejecución protegida y 5 segundos por consulta independiente. Se propaga cancelación al cliente S3. La tarea de extracción de laboratorio tiene su propio límite de 60 segundos y búfer de 32 MiB. El ensayo integra el volcado ya extraído, por lo que estos plazos no representan un único límite de extremo a extremo.
- Volcado de hasta 32 MiB y hasta 419 bytes adicionales de cifrado. En el adaptador se revisan longitud declarada y bytes recibidos. Se muestrea memoria residente del proceso antes de etapas sensibles con umbral de 384 MiB. No es un límite del sistema operativo ni cubre todos los procesos. Probar con volumen representativo antes de adoptar estos valores.
- Reserva atómica de bytes antes de cada intento de subida, incluidos reintentos y respuestas inciertas. Tope experimental de 6 500 000 000 bytes por mes UTC. Si se agota, se bloquea la subida y se registra alerta. No se borran copias. No cubre demás tráfico, procesamiento, cuotas de cuenta ni costes facturados. Revisar margen antes de activación para evitar huecos.
- Ante desconexión de escritura se consulta el objeto antes de reenviar los mismos bytes. Si existe una copia sin recibo local coincidente se exige conciliación. No se reemplaza automáticamente. Los recibos incluyen nombre, huella de la clave pública, SHA-256 y longitud.
- El operador de recuperación abre una exportación PKCS#8 cifrada y comprueba la huella pública fijada. El escritor usa solo la clave pública. La prueba genera material temporal en el mismo proceso. Pendientes custodios independientes, almacenamiento de claves separado de los archivos, rotación y prueba de recuperación con el custodio.

## Fallos y ausencias

El monitor inspectDay se invoca sin iniciar el escritor. Para cada día indicado revisa las ventanas vencidas tras diez minutos, incluidas las 20:00 del día local anterior cuando corresponde. Consulta HEAD y coteja metadatos con recibos. No descarga la copia completa ni demuestra que pueda restaurarse. BACKUP_MISSING identifica ausencia confirmada, CHECK_UNAVAILABLE indica que no se pudo consultar y BACKUP_UNCONFIRMED exige conciliación. Los fallos de extracción, recursos o escritura se registran por código sin copiar excepciones del proveedor.

SQLite local simula un registro persistente de consumos, recibos y alertas únicas por ventana y código. No depender de un disco efímero de Render para este registro. Antes de operar faltan almacenamiento duradero independiente, programación del monitor con revisión de días omitidos, notificación externa, acuse y escalamiento. No se enviaron correos ni se activaron tareas.

## Reproducción

Seguir la preparación y variables del ensayo SEG-04E y ejecutar desde la raíz de TEMO con Node 22.23.4.

```powershell
node --test --test-concurrency=1 backend/tests/backup-guard.test.mjs backend/tests/backup-b.test.mjs backend/tests/dedicated-login.test.cjs backend/tests/recovery-manifest.test.cjs
```

Resultado final de 49 pruebas aprobadas sin fallos ni omisiones. Compilación y lint correctos. Se ensayaron desconexiones simuladas, arranque tardío, cancelación, reinicio del registro local, ocho ausencias, claves incorrectas y objeto sintético de 25 MB. El volcado de PostgreSQL de 309 190 bytes produjo 309 609 bytes cifrados. Se compararon 64 tablas, 8 secuencias y 1 571 elementos estructurales. La fase de recuperación y comprobación en laboratorio tomó 3 623 ms. No acredita recuperación real en 15 minutos ni pérdida cero. Sigue abierta la incidencia de Windows.
