# SEG-05A — Alertas locales de seguridad

Terminado en desarrollo el 11 de diciembre. Sin publicación. En backend/src/common/security-alerts.ts se emite TEMO_SECURITY_ALERT versión 1 a través de Logger.warn. El contenido se limita a evento, versión, señal, fecha UTC, umbral y ventana. Los metadatos propios del logger pueden envolver el JSON.

| Señal | Condición provisional por proceso en 60 segundos | Revisión sugerida |
|---|---|---|
| LOGIN_REJECTED | 10 rechazos de contraseña o cuenta bloqueada tras la transacción de verificación | Revisar intentos y bloqueos en el intervalo. No incluye MFA ni errores de formato. |
| EXPORT_AUTHORIZED | 5 exportaciones autorizadas | Revisar en bitácora el apartado y el alcance autorizado. |
| EXPORT_ROWS | 5.000 filas verificadas acumuladas | Contrastar con la tarea esperada. Puede haber filas repetidas. |
| ACCESO_DENEGADO o LECTURA_SENSIBLE con sufijo FAILED u OVERLOAD | Primer fallo de persistencia o saturación por categoría | Revisar diagnóstico administrativo y marcar el intervalo como potencialmente incompleto. |

Los valores se eligieron para ensayar y requieren calibración. Una alerta no demuestra extracción, descarga final ni abuso. Las exportaciones solo declaradas y las transacciones revertidas no alimentan estos umbrales. La auditoría obligatoria mantiene su transacción. Las señales no bloquean al cajero ni modifican permisos.

Se silencian eventos de la misma señal durante 60 segundos tras emitirla. Si el escritor lanza una excepción síncrona, se permite volver a acumular después de un segundo. No existe cola persistente ni garantía de recepción. Un reinicio pierde ventanas y contadores. Una nueva instancia empieza vacía. Los eventos de varias instancias no se suman en esta fase.

## Evidencia

116 comprobaciones aprobadas sin omisiones con TEMO_TEST_PREVIEW=1 en security-alerts, audit-capture-security, export-security, export-session-security y mfa-login de backend/tests. Se corrigió la configuración sintética de autenticación de la primera ejecución. Incluye límites, ráfagas, reinicialización del monitor, fallo síncrono simulado, separación de señales, contenido y exclusión de exportaciones revertidas. PostgreSQL local en las pruebas de integración. Build y lint aprobados. Se conserva el aviso de tamaño del paquete web.

## SEG-05B pendiente externo

Seleccionar destino independiente y responsable con suplente. Definir quién puede leer, administrar o eliminar eventos y registrar esos accesos. Acordar por separado retención de alertas, auditoría financiera e intentos de acceso antes de configurar borrados. Se mantiene la limpieza existente de intentos mayores de 90 días en el flujo de acceso. No se añadieron purgas. Limitar el acceso inicial a personal administrativo designado.

Antes de cerrar, comprobar con señales sintéticas entrega y acuse del responsable, alertas ante interrupción de captura, reinicio real, saturación, caída del destino, recuperación y correlación entre instancias. Medir pérdidas y demoras y revisar sensibilidad con jornadas representativas. Confirmar controles de acceso y vencimiento en el destino. El registro local no acredita estas pruebas.
