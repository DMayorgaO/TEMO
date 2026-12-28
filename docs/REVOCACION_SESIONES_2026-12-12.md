# SEG-10C — Cierre y revocación de sesiones en aislamiento

12 de diciembre de 2026. Continuación del [prototipo de registro](PROTOTIPO_SESIONES_2026-12-12.md) y del [diseño de sesiones](SESIONES_INDIVIDUALES_2026-12-12.md). El código reside exclusivamente en backend/tests. No se modificó la autenticación habitual, no hay rutas nuevas ni migraciones instaladas.

## Contrato del ensayo

| Acción | Autorización | Resultado |
|---|---|---|
| SELF | Titular autenticado, incluso con cambio obligatorio | Obtiene la sesión de la credencial verificada. Cierra solo ese ingreso y mantiene la versión global. |
| ONE | Administrador con sesión plena, MFA vigente y confirmación | Exige titular y UUID público coincidentes. Cierra una sesión. Un identificador ajeno o inexistente da el mismo rechazo. |
| ALL | Administrador con sesión plena, MFA vigente y confirmación | Marca las sesiones vigentes de la cuenta e incrementa la versión global una sola vez por solicitud. |

Las tres acciones exigen una referencia UUID. El contrato rechaza campos adicionales, incluidos actor, rol o versión. La confirmación de laboratorio no sustituye la reautenticación administrativa que se evaluará antes de activar.

La operación comprueba la credencial al entrar y vuelve a validarla dentro de la transacción tras las esperas. Respeta el bloqueo de administración de identidad, ordena los titulares por UUID y retiene el rol, MFA y la sesión del actor. Si perdió acceso mientras esperaba, no se ejecuta la orden.

Para un cierre efectivo se invalidan los códigos de recuperación y retos MFA pendientes del titular. Se preservan los factores inscritos. Esta medida conservadora también se aplica a ONE, por lo que otro inicio aún en verificación deberá solicitar un reto nuevo. Las sesiones ya autenticadas distintas de la elegida conservan su vigencia. ALL invalida también por versión. No se envían avisos externos.

## Repetición y auditoría

- Una misma referencia por actor corresponde a una acción, titular y sesión concretos. El recibo guarda el resultado sin contraseñas, tokens, huellas privadas ni códigos. Si el actor sigue autorizado, un reintento idéntico devuelve el mismo resultado. Cambiar el destino con la misma referencia produce conflicto.
- Un reintento global con la misma referencia no cierra ingresos posteriores. Una referencia nueva de ALL es una orden nueva. Una nueva orden individual para una sesión ya cerrada informa cero cambios, sin duplicar el evento ni invalidar retos posteriores.
- Tras el cierre propio la credencial ya no autoriza ni la consulta del recibo. Repetirla devuelve rechazo de sesión. Un rechazo tras una respuesta perdida no demuestra por sí solo la causa de la pérdida de acceso.
- El cambio de estado, la invalidación de códigos, la bitácora y el recibo comparten una transacción. Fallar al registrar cualquiera de los dos últimos revierte los efectos. El perfil de prueba solo puede actualizar la columna de revocación de la fila de sesión. Un trigger impide borrar o modificar la marca existente. Los recibos no admiten modificación ni eliminación desde ese perfil.

## Evidencia y límites

La selección final de backend pasó 203 pruebas sin fallos ni omisiones. Incluyó diez casos específicos de SEG-10C y 179 solicitudes HTTP de regresión sobre los flujos existentes. Compilación y lint correctos. Los archivos auxiliares pasaron node --check. Se mantiene la advertencia de tamaño del paquete web.

Se ejecutaron cierres simultáneos con la misma referencia, revocación durante una espera real de bloqueo y dos administradores que intentan cerrarse mutuamente. Solo uno pudo completar esta última operación. Se comprobaron los estados desde otro proceso Node, la preservación de otras sesiones y la recuperación tras fallos de auditoría y recibo. Los ensayos de correo usan transporte simulado.

Repetir el ensayo con el procedimiento de SEG-10B y la suite individual-session.test.cjs. El esquema temporal se crea en el clúster desechable de loopback, con datos sintéticos y perfil restringido. La suite de regresión habitual usa preview con los controles de aislamiento de cada prueba. No instalar el SQL auxiliar en TEMO.

Para SEG-10D queda propagar la identidad individual a escrituras financieras, respuestas sensibles, exportaciones y borradores. Probar orden de bloqueo, autorización tras espera, preservación de saldos y conciliación de recibos. Antes de activar siguen pendientes la pantalla, los avisos, la retención de recibos y metadatos, la reautenticación y la transición entre versiones. El cierre ordinario en la aplicación actual continúa siendo global.
