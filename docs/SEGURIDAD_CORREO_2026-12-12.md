# SEG-08E — Recuperación por correo

Revisión de desarrollo del 12 de diciembre de 2026. Se conserva el alcance vigente. Solo una identidad inequívoca con usuario y rol JEFA activos puede recuperar por correo. Los cajeros siguen con el procedimiento administrativo. Cualquier ampliación requiere decisión explícita del titular, comprobación de propiedad del buzón y pruebas por perfil.

## Comportamiento y limitaciones

Se exige una dirección individual simple de hasta 160 caracteres, parte local ASCII de hasta 64 y dominio con punto. Se aceptan etiquetas con +. Listas, nombres de presentación, direcciones con comillas o caracteres internacionales fuera del formato admitido no sirven para recuperar. Antes de publicar, comprobar en privado la compatibilidad de los buzones administrativos. No se modificaron los datos del catálogo. La validación sintáctica no comprueba propiedad, reenvíos ni si un alias distribuye a varias personas.

La solicitud devuelve el mismo mensaje ante buzón incompatible o cuenta desconocida. Se valida también al confirmar y antes de entregar al transporte. El mensaje incluye texto y HTML, vence en diez minutos y recuerda utilizar solo el último código. El transporte tiene un límite de diez segundos y rechaza redirecciones. Ante fallo se intenta invalidar el código y se conserva el control de frecuencia. Una aceptación del proveedor no demuestra entrega en bandeja.

## Evidencia local

36 pruebas aprobadas sin omisiones en recovery-email, recovery-identity-boundary y recovery-lifecycle. PostgreSQL de preview, cuentas sintéticas y transporte simulado. Incluyen cambios de identidad y rol, concurrencia, fallos de auditoría y correo, vigencia del código y conservación de MFA. Se repitieron los dos casos nuevos tras reforzar la comprobación de que no se inicia la emisión para direcciones incompatibles. Compilación y lint aprobados.

## Verificación externa pendiente

Con autorización y buzón de prueba controlado por el titular, registrar por separado cada resultado, hora de Managua, responsable y referencia privada. No conservar mensajes, códigos, credenciales ni cabeceras completas en Git.

- Confirmar en el proveedor el dominio notificaciones.miscelaneaolivera.com, el remitente efectivo y las restricciones de la clave. La verificación histórica no acredita el estado actual.
- Comprobar en un mensaje de prueba los resultados de SPF, DKIM y DMARC y la alineación con el remitente. Revisar los informes y remitentes legítimos antes de aprobar cambios graduales de política DNS.
- Medir por separado aceptación, llegada, carpeta y demora. Confirmar que llega dentro de la vigencia y que el código más reciente permite continuar con VIP Access en la cuenta de prueba autorizada.
- Verificar reenvío de soporte con un mensaje sin secretos, comprobar recepción por el responsable y ausencia de bucles. No reenviar códigos de recuperación a soporte.
- Revisar rebotes y alertas sin exponer destinatarios. Si hay fallos, mantener el pendiente abierto, conservar el canal administrativo y revisar el resultado antes de solicitar otro código.
