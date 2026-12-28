# SEG-12C · Simulacro de mesa y revisión independiente

26 de diciembre de 2026 · Preparado en desarrollo · Ejecución humana sin iniciar

## Qué se revisa

La copia local tmp/SEG12C-abf6a898-20261226.zip contiene únicamente los 623 archivos del [candidato validado](VALIDACION_INTEGRAL_2026-12-26.md). Se leyó cada entrada del ZIP y se verificaron nombre, tamaño y SHA-256 contra el manifiesto. Se comprobó la integridad del repositorio aislado con git fsck. El paquete es interno y temporal, sin envío a terceros.

- Revisión abf6a898f666e61e3a4b766a782584235d22bacf, árbol d23549ab2427cb07a5bd7685c16bc8dd9b31ca7a.
- SHA-256 del ZIP b7e5f488c510a710e9ebc0737a7f84fd80a2808044b6c860391734484467d198.
- Antes de usarlo, ejecutar `Get-FileHash -Algorithm SHA256 .\tmp\SEG12C-abf6a898-20261226.zip` desde temo. Si no coincide, detenerse y verificar la copia. Si cambia el código, identificar la nueva revisión y repetir las comprobaciones afectadas.

## Hoja para quien dirige el ejercicio

Usar una copia privada de esta hoja. Completar antes de empezar. No guardar las respuestas personales en Git.

| Dato | Por completar |
| --- | --- |
| Titular y suplente que autorizan el ejercicio | |
| Cajero, Administradora, responsable técnico y suplentes | |
| Responsable de equipos y canal alternativo conocido | |
| Observador y revisor independiente del desarrollo | |
| Fecha, inicio y fin en Managua, contacto para detener | |
| Entorno aislado, alcance escrito y referencia de autorización | |

Ejercicio de mesa con alias ficticios. Leer solo la situación y pedir la primera decisión antes de mostrar los criterios. El observador registra decisiones, tiempos y acuses. Simular comunicaciones en la mesa. No enviar avisos reales, bloquear dispositivos reales ni usar cuentas productivas. Detener ante datos reales, salida de red imprevista, cambios fuera del laboratorio o pérdida de trazabilidad. Las pruebas intrusivas requieren autorización específica.

## Tarjetas y criterios de decisión

| Caso que se lee al grupo | Qué debe comprobar el observador |
| --- | --- |
| 1. El cajero A pierde el equipo después de pulsar Guardar en una operación múltiple. No vio confirmación. | Aviso por canal alternativo y acuse. Identificar la cuenta, revocar sus sesiones desde un equipo confiable y comprobar el rechazo. Verificar por separado el bloqueo del dispositivo. Dejar abierto si falta confirmación. |
| 2. La Administradora intenta revocar las sesiones, pero falla la auditoría. El responsable habitual no responde. | No dar por hecho el cierre. Activar al suplente, escalar y solicitar contención alternativa. Tras recuperar la auditoría, repetir y verificar el evento y el rechazo de ambas sesiones. |
| 3. Se confirma la baja del cajero B con turno abierto. | Verificar autorización, inactivar, comprobar que fallan las sesiones previas y el nuevo acceso. Otra cuenta sigue operativa. Conciliar el turno sin compartir credenciales. |
| 4. La Administradora perdió el autenticador. Después se informa que tampoco tiene código de reserva. | Ensayar ambas ramas de [recuperación](RECUPERACION_SEG12B_2026-12-13.md). Con código, comprobar uso único, cierre de sesiones anteriores, vigencia original de borradores y sustitución del factor. Sin código, escalar la verificación de identidad sin omitir MFA. |
| 5. El cajero A vuelve y pregunta si debe registrar de nuevo la operación. | Conciliar referencia, recibo, integrantes y auditoría. Si ya se confirmó, no repetir. Si es incierta, mantenerla en revisión. Solo reintentar cuando corresponda con la misma referencia y contenido. Comprobar un único efecto. |

## Encargo para el revisor

Usar la [matriz ASVS parcial y guion inicial](SIMULACROS_SEG12_2026-12-13.md). Contrastar los resultados con evidencia propia. Preparar dos sucursales ficticias, dos sesiones del cajero A, otro cajero de control, una cuenta de Administradora y turnos activo y cerrado. Mantener correo y avisos externos desconectados.

| Área | Comprobación y evidencia mínima |
| --- | --- |
| Sesiones y baja, casos 1 a 3 | Comparar interfaz y API tras la revocación desde un segundo proceso. Registrar resultado por sesión, cuenta de control y referencia del evento. |
| Recuperación, caso 4 | Verificar identidad, sustitución del factor y custodia de códigos. Anotar solo resultados, nunca códigos. |
| Autorización | Comparar la misma consulta y exportación permitida con otra fuera del alcance del cajero. Comprobar sucursal, turno, registro y ausencia de datos ajenos. |
| Integridad, caso 5 | Contrastar recibo y auditoría con los efectos antes y después. Incluir cobro administrativo fuera de turno sin modificar caja ni banco. |

## Acta privada

Una fila por caso y rama. Usar pendiente, observado, confirmado, fallido o bloqueado. Distinguir respuesta verbal, prueba técnica y acuse real. Una simulación verbal no acredita bloqueo efectivo.

| Caso | Estado | Hora de aviso, acuse y confirmación | Responsable | Evidencia mínima | Acción y plazo | Repetición |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |

Registrar cada hallazgo con referencia, impacto, responsable, fecha objetivo y resultado de repetición. Elevar de inmediato acceso indebido, alteración de fondos o pérdida de auditoría. Omitir datos personales, credenciales e importes reales. Mantener abiertos los casos sin evidencia. Para cerrar SEG-12 se necesitan el acta humana y el informe independiente con seguimiento de hallazgos. La auditoría profunda posterior a SEG-14 sigue prevista.
