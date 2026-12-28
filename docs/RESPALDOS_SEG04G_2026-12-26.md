# SEG-04G · Avisos de respaldo y escalamiento

26 de diciembre de 2026. Terminado en laboratorio. Continúa la [supervisión de SEG-04F](RESPALDOS_SEG04F_2026-12-26.md). El módulo no se importa desde la API, no contiene direcciones de correo ni programa tareas.

## Flujo probado

1. El monitor de scripts/lib/backup-notices.mjs abre en modo de lectura el diario del escritor para el día de Managua solicitado. Importa los códigos de fallo y contrasta los recibos con los metadatos del destino al vencer cada ventana. Si el diario no existe, avisa y sigue comprobando las ausencias. Una consulta fallida al almacenamiento se distingue de una copia inexistente.
2. El monitor guarda un incidente por horario y causa en una segunda base SQLite. Conserva el estado al reiniciar y reserva cada intento antes de entregarlo. En cada llamada procesa hasta 32 entregas vencidas. Las incidencias permanecen para revisión aunque se agoten los intentos.
3. Un proceso hijo recibe por canal privado el mensaje simulado y lo guarda en un tercer archivo local. Solo admite el formato previsto. El buzón de respaldos es independiente del de seguridad. El acuse técnico valida referencia, identificador de intento y huella del contenido. Perder el acuse permite reintentar con la misma referencia sin duplicar el mensaje.
4. La Administradora es la destinataria inicial. La confirmación del receptor no acredita lectura humana. El ensayo permite simular el acuse de la destinataria correspondiente una vez registrada la entrega. El acuse detiene nuevos intentos y no certifica que se recuperó una copia ni que se resolvió el incidente.

## Parámetros provisionales

Cuatro intentos por destinatario. Las esperas entre intentos son de 1, 5 y 10 minutos. Al agotarse el cuarto sin acuse técnico se habilita el aviso al suplente un minuto después. Si transcurren 30 minutos desde la detección sin confirmación humana, también se habilita el escalamiento. Cada transición necesita una invocación del despachador. Los tiempos se probaron con reloj simulado y no representan tiempos de entrega reales.

## Evidencia y límites

Los diez casos nuevos incluyen reinicio tras pérdida de acuse, concurrencia, ausencia del diario, aviso de las ocho copias omitidas, metadatos inconsistentes, contenido alterado, demora, acuse de otro intento y agotamiento de ambos destinatarios. Se ensayaron fallos de escritura en el diario mediante sus códigos, sin mensajes privados del proveedor.

Repetir la [preparación local de SEG-04E](RESPALDOS_SEG04E_2026-12-26.md), compilar el backend y ejecutar desde la raíz con las variables de laboratorio de ese ensayo.

```powershell
node --test --test-concurrency=1 backend/tests/backup-notices.test.mjs backend/tests/backup-guard.test.mjs backend/tests/alert-sender.test.cjs backend/tests/alert-receiver.test.cjs backend/tests/security-alerts.test.cjs backend/tests/backup-b.test.mjs backend/tests/dedicated-login.test.cjs backend/tests/recovery-manifest.test.cjs
```

Antes de activar hacen falta un registro persistente fuera del servidor de respaldos, un monitor programado que revise fechas omitidas, asignar destinatarios y validar sus identidades y el canal de acuse. El rol simulado no autoriza operaciones reales. Las tres bases del ensayo comparten equipo. No se acreditan entrega de correo, continuidad ante pérdida del equipo ni objetivos de recuperación. No se enviaron correos ni se modificaron proveedores o tareas de Windows.

Resultado conjunto de 83 pruebas aprobadas sin fallos, cancelaciones ni omisiones. Compilación y lint correctos con el aviso previo de tamaño del frontend. La regresión incluyó restauración sintética de 64 tablas, 8 secuencias y 1 571 elementos estructurales.
