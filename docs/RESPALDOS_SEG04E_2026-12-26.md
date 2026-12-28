# SEG-04E · Extracción y almacenamiento de prueba

26 de diciembre de 2026. Desarrollo exclusivamente. Sigue el [ensayo de cifrado](RESPALDOS_SEG04D_2026-12-26.md).

## Horario

Ocho puntos de Managua, cada dos horas entre las 06:00 y las 20:00 inclusive. El último corresponde a las 02:00 UTC del día siguiente y mantiene el día local en el nombre. Las 19:30 quedan inactivas. La tolerancia de inicio sigue en diez minutos. Quedan diez horas hasta la primera copia del día siguiente. Un cobro posterior al corte podría faltar si se pierde el origen.

## Cuenta de lectura

El helper backup-reader.cjs solo opera en el PostgreSQL 18 desechable de la prueba, en loopback 55439. Comprueba base, identidad, directorio y argumentos. Crea temo_backup con clave efímera, una conexión, sin membresías, administración, replicación ni omisión de RLS. Concede SELECT a tablas y secuencias del perfil, historial de migraciones y objetos sintéticos del ejercicio. No concede acceso automático a objetos futuros. Tras extraer desactiva el inicio de sesión y al final se retira el laboratorio completo.

La prueba desactiva el modo de solo lectura de la sesión y exige que los permisos sigan bloqueando cambios de identidad, esquema, datos y avance de secuencia. Retira un SELECT y verifica que pg_dump se detenga. La cuenta puede leer datos sensibles y requiere custodia separada. No usar este helper como aprovisionador en Supabase.

## Almacenamiento

El helper backup-s3-lab.cjs arranca Moto en otro proceso, puerto efímero de 127.0.0.1 y credenciales ficticias. Usa AWS SDK para PUT condicional y GET con metadatos. El primer objeto sintético contiene 25 MB antes del cifrado. Los primeros siete puntos usan muestras binarias y el último usa un volcado PostgreSQL real de datos sintéticos. Se comprueba la marca simulada de las 19:47 en auditoría tras restaurar. No es una transacción bancaria. El ensayo rechaza rutas ajenas, verifica que una segunda subida no cambie el objeto y conserva el origen posterior al corte.

## Repetición local

Mismos requisitos y variables de SEG-04D. Instalar solo dentro de tmp desde la raíz de TEMO y ejecutar en PowerShell con Node 22.23.4.

```powershell
python -m venv tmp/seg04e-env
tmp/seg04e-env/Scripts/python.exe -m pip install "moto[server]==5.2.7"
npm.cmd install --prefix tmp/seg04e-sdk --ignore-scripts @aws-sdk/client-s3@3.1197.0
$env:TEMO_TEST_PREVIEW='1'
$env:TEMO_TEST_LOGIN='1'
$env:TEMO_TEST_RECOVERY='1'
$env:TEMO_TEST_DRAFT_STORE='1'
$env:TEMO_TEST_RELEASE_DRAFTS='1'
$env:TEMO_TEST_BACKUP_B='1'
$env:TEMO_TEST_BACKUP_READER='1'
$env:TEMO_TEST_BACKUP_S3='1'
node --test --test-concurrency=1 backend/tests/backup-b.test.mjs backend/tests/dedicated-login.test.cjs backend/tests/recovery-manifest.test.cjs
```

## Resultado y límites

36 pruebas aprobadas, ninguna omitida. Compilación y lint correctos con el aviso previo de tamaño web. Volcado de 309 194 bytes, cifrado de 309 613 bytes. Coincidieron 64 tablas, 8 secuencias y 1 571 elementos estructurales. La fase de recuperación con emulador y comprobaciones tomó 3 619 ms en el ensayo local. No mide recuperación integral del negocio.

Pendientes de desarrollo los límites de recursos, alertas de ausencia independientes y custodia verificable de claves. No se acreditan pérdida cero ni reapertura en 15 minutos. El emulador no valida credenciales, permisos, TLS, disponibilidad o facturación de R2 real. Siguen pendientes el ensayo de proveedor y el despliegue con autorización. No se modificaron tareas de Windows ni producción.
