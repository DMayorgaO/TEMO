# SEG-05D — Reinicio del emisor de alertas

26 de diciembre de 2026 · Laboratorio local

El ensayo usa SecurityAlerts y el receptor aislado de SEG-05C. Un proceso Node temporal por ciclo conserva en SQLite la referencia, la línea original, los intentos consumidos y el momento del próximo intento. Antes de almacenar se aplica la misma validación estricta del receptor. Se reserva el intento antes del envío y se retira la fila únicamente tras validar el acuse. Las bases de emisor y receptor son independientes dentro del mismo equipo. No se abren conexiones externas.

## Resultados

- Interrupción después de guardar y antes de enviar. Al reiniciar se entregó la alerta con su referencia original.
- Interrupción al reservar un intento. Se respetó la espera antes de reenviar. La reserva consume un intento incluso si el proceso termina antes de transmitir.
- Interrupción después de guardar en destino, con respuesta perdida o después de recibirla y antes de retirar la fila. En ambos casos el receptor reconoció el duplicado y mantuvo una sola fila.
- Cuatro intentos fallidos. Reiniciar no reinició el contador. El aviso quedó pendiente de revisión sin reenvío automático adicional. Un aviso nuevo pudo avanzar.
- Capacidad sintética de siete entradas. La octava se admitió al liberar espacio y las ocho referencias se encontraron una vez cada una. La primera prueba dependía de la velocidad del equipo. Se controló el reloj de reintentos para comprobar la admisión después del vaciado.

## Reproducción y límites

Node 22.23.4, backend compilado, TEMO_TEST_PREVIEW=1 y node --test --test-concurrency=1 sobre alert-sender, alert-receiver, security-alerts, audit-capture-security, export-security, export-session-security y mfa-login de backend/tests. 132 pruebas aprobadas, sin omisiones. Compilación backend, comprobación de rutas y lint correctos. No quedaron carpetas temporales del simulacro.

SQLite experimental solo se utiliza en pruebas. El ensayo presupone un único emisor por directorio, almacenamiento disponible tras reiniciar y tiempos simulados. No cubre pérdida del disco, varios emisores sobre la misma cola ni apagado antes de la escritura local. Una cola llena de alertas agotadas requiere intervención. La API sigue manteniendo reintentos en memoria. La auditoría financiera obligatoria y sus transacciones no cambian.

Antes de activar hay que decidir almacenamiento persistente, tratamiento de saturación, acceso y conservación, destino externo y responsables. Validar la recepción humana y la recuperación ante la pérdida de una instancia. No borrar datos ni retransmitir movimientos financieros para resolver alertas.
