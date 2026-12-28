# SEG-12A — Simulacros de acceso y preparación de revisión

13 de diciembre de 2026 · Desarrollo · Datos ficticios

## Alcance

El ejercicio automatizado usa el laboratorio de sesiones individuales, el servicio de Catálogos y el flujo MFA compilados. PostgreSQL 18 desechable en 55439 recibe solo estructura de preview y datos sintéticos. Un segundo proceso Node valida las sesiones. El rol de aplicación está restringido. Las pruebas complementarias de Catálogos y MFA usan transacciones locales en preview. No se contactó a personas, no se bloquearon equipos ni se cambiaron permisos productivos.

## Guion de respuesta

Las funciones siguientes se proponen para el simulacro humano. El titular debe designar a las personas y suplentes antes de ejecutarlo.

| Situación | Responsable y decisión | Evidencia requerida |
| --- | --- | --- |
| Pérdida de equipo | El cajero informa por un canal alternativo conocido. La Administradora identifica las cuentas, cierra sus sesiones desde un equipo confiable y solicita bloqueo del dispositivo. Si hay riesgo de reingreso, suspende las cuentas. | Referencia del incidente, horas de aviso, intento y confirmación, evento de auditoría y respuesta del segundo proceso. Registrar por separado la confirmación del proveedor del equipo. |
| Error de auditoría | La Administradora mantiene el incidente abierto y escala al responsable técnico. Este verifica el registro y coordina la contención alternativa con el proveedor. Repetir y comprobar el cierre una vez restablecida la auditoría. | El ensayo retira temporalmente el permiso de inserción solo en el laboratorio. La revocación debe revertirse y ambas sesiones deben seguir vigentes hasta el intento confirmado. |
| Baja de personal | El titular autoriza la baja, la Administradora inactiva al usuario y verifica los accesos. El responsable de caja concilia el turno sin usar credenciales ajenas. | Sesiones anteriores y nuevo ingreso rechazados, otra cuenta operativa y baja auditada. La reactivación es solo una prueba de laboratorio para descartar que revivan sesiones antiguas. |
| Pérdida del autenticador | La titular de la cuenta usa su código de reserva en un equipo confiable. Coordinar antes una vía de acceso alternativa verificada. Cerrar sesiones, sustituir el factor comprometido y confirmar el ingreso seguro. Sin código ni suplente, escalar la prueba de identidad y evitar cualquier omisión de MFA. | Un único uso del código, evento MFA_RECUPERACION y rechazo posterior de las sesiones cerradas. Queda pendiente verificar con personas la identidad, el reemplazo del factor y la entrega de nuevos códigos. |

**Comunicación simulada.** Aviso inicial sugerido «Incidente [referencia], equipo [alias] no disponible desde [hora]. Solicito contención y confirmación». Respuesta sugerida «[referencia], sesiones [confirmadas o pendientes], equipo [confirmado o pendiente], conciliación [estado], próxima actualización [hora]». No incluir contraseñas, códigos, tokens, documentos ni importes. Registrar emisor, destinatario, acuse y tiempos en soporte privado. No declarar recuperado un equipo solo por el cierre de sesiones.

## Matriz inicial de revisión independiente

Se fija como referencia OWASP ASVS 5.0.0, capítulos de [autenticación](https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x15-V6-Authentication.md) y [sesiones](https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x16-V7-Session-Management.md). La selección es parcial y no representa certificación.

| Referencia | Evidencia local | Falta verificar |
| --- | --- | --- |
| 7.4.1 y 7.4.5 | Revocación administrativa de una cuenta con dos sesiones y comprobación en otro proceso | Transporte HTTP, interfaz y propagación en instancias reales |
| 7.4.2 | Baja y reactivación sin recuperar sesiones previas | Flujo humano, dispositivos y accesos externos |
| 6.5.1 | Rechazo al repetir un código de reserva | Custodia y renovación de códigos |
| 6.4.4 y 7.4.3 | Recuperación seguida de cierre explícito | Equivalencia de prueba de identidad y tratamiento tras sustitución de factor |

## Resultado y decisiones pendientes

71 pruebas aprobadas, cero fallos y cero omisiones en individual-session, mfa-login y catalog-session-security. Compilación y lint correctos. El laboratorio comparó el identificador y estado del turno, el monto del arqueo y las cantidades de transferencias, movimientos de efectivo y recibos antes y después. No equivale a una conciliación contable completa.

- H1 · Prioridad alta si se sospecha pérdida o robo. El código de reserva permitió un solo uso pero no invalidó la sesión previa. Se comprobó explícitamente que seguía vigente en otro proceso. Tras Cerrar sesiones quedaron inválidas la anterior y la recuperada, y la cuenta de control siguió operativa. El cierre no sustituye el reemplazo del autenticador. En desarrollo el cambio de versión elimina borradores de esa cuenta por la migración 057. Antes de automatizarlo, decidir con el titular el tratamiento de borradores y la continuidad de acceso. Ante pérdida real priorizar la contención. Responsable propuesto para la decisión, titular con apoyo técnico. Resolver antes del candidato.
- H2 · Riesgo operativo alto, comportamiento transaccional esperado. Al fallar la bitácora, la revocación falló y las dos sesiones siguieron válidas. Al restaurar el permiso en el laboratorio y repetir, se registró el evento y ambas quedaron rechazadas. Falta probar el canal alternativo de bloqueo y el acuse humano con los responsables de equipos.
- Los ejercicios no acreditan bloqueo físico, entrega de comunicaciones ni tiempos reales. El cierre administrativo y la baja se ejecutaron con CatalogsService. La comprobación entre procesos utilizó el adaptador de sesiones individuales de laboratorio. No se activó ese adaptador en la API.

## Seguimiento de SEG-12B

El comportamiento de H1 descrito arriba corresponde al ensayo inicial. Ver la [corrección y repetición de pruebas en desarrollo](RECUPERACION_SEG12B_2026-12-13.md). Queda pendiente el trabajo externo.

Fijar el candidato por revisión y manifiesto, entorno aislado, cuentas sintéticas por rol, responsable independiente, alcance autorizado por escrito, límites, ventana y contacto de suspensión. Incluir permisos por sucursal y turno, sesiones, auditoría, recuperación y conciliación de operaciones interrumpidas. Detener ante datos reales, comunicación externa no prevista, cambio fuera del entorno o pérdida de trazabilidad. No realizar pruebas intrusivas sin autorización específica.

Registrar cada hallazgo con referencia, impacto, evidencia mínima, responsable, fecha objetivo y repetición posterior. Priorizar acceso indebido, alteración de fondos o pérdida de auditoría. Dejar abiertos los casos sin evidencia. La auditoría profunda posterior a SEG-14 sigue siendo una actividad distinta.
