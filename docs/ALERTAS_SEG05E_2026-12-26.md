# SEG-05E — Capacidad y revisión de alertas agotadas

26 de diciembre de 2026 · Laboratorio local

El emisor de pruebas conserva cada aviso sin acuse después de reservar el cuarto intento. Solo las filas con intentos disponibles ocupan los siete espacios de la cola activa del ensayo. La reserva se persiste antes del envío. El agotamiento puede significar una interrupción anterior a la transmisión, una entrega sin acuse o una caída del receptor. Reiniciar no da lugar a un quinto envío.

La revisión abre las dos bases sintéticas en modo de solo lectura, sin iniciar entregas. Devuelve solo cantidades. Una coincidencia de referencia y contenido acredita almacenamiento en el receptor. Falta de fila, contenido diferente, receptor no disponible y registro local inválido se distinguen para evitar falsas confirmaciones. Si el receptor está indisponible, revisar después de recuperar el acceso. Ante discrepancias conservar las evidencias. Nunca repetir movimientos financieros por una alerta.

## Pruebas

- Tras agotar siete avisos y reiniciar, se admitieron siete nuevos. La consulta de revisión no vació la cola. El receptor guardó los siete nuevos y se conservaron los siete originales.
- Al perder el último acuse, dos reinicios permitieron comprobar la coincidencia sin retransmitir. Alterar el contenido sintético del receptor produjo un conflicto sin sobrescribirlo.
- Una interrupción tras reservar el último intento dejó el aviso para revisión, sin impedir otro envío. La prueba también identificó una fila local inválida.

Con Node 22.23.4 y TEMO_TEST_PREVIEW=1 se ejecutó node --test --test-concurrency=1 con alert-sender, alert-receiver, security-alerts, audit-capture-security, export-security, export-session-security y mfa-login de backend/tests. Resultado de 135 pruebas aprobadas, sin fallos, cancelaciones ni omisiones. Se comprobó la sintaxis de los dos archivos de laboratorio modificados. No se cambió código de ejecución de TEMO.

## Límites y pendientes

Se libera capacidad lógica. Las filas agotadas siguen ocupando disco. SQLite experimental y los procesos temporales son exclusivos del laboratorio. No hay limpieza automática ni conservación indefinida garantizada. El cierre de SEG-05 requiere definir capacidad de almacenamiento, retención, destino externo, responsables, controles de acceso, acuse humano y validaciones reales. No se han modificado políticas de auditoría ni proveedores.
