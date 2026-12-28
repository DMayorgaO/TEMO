# SEG-10B — Registro y validación de sesiones individuales

Prototipo aislado del 12 de diciembre de 2026, conforme al [diseño SEG-10A](SESIONES_INDIVIDUALES_2026-12-12.md). No está conectado a la API normal. No hay migración de TEMO, pantalla nueva ni cambios de permisos en el entorno habitual.

## Prototipo

Las pruebas crean una instancia PostgreSQL 18 desechable en loopback. Importan solo la estructura de la base local de desarrollo. Los usuarios, contraseñas, factores y claves de firma se generan para el ensayo. El perfil SQL de aplicación solo recibe SELECT e INSERT sobre la tabla de laboratorio. El montaje y las alteraciones de estado para pruebas negativas utilizan otra conexión de preparación.

- Se reutilizan los servicios de contraseña y MFA de la compilación actual. Un reto incompleto no crea una sesión. Tras la verificación, el adaptador ejecuta en la misma transacción los controles finales del ingreso, la actualización de acceso, el intento satisfactorio, la bitácora y el registro de sesión. La firma del prototipo se realiza tras confirmar la transacción.
- El identificador privado es aleatorio de 256 bits. El registro guarda su huella SHA-256 y un UUID público independiente. No guarda tokens, direcciones IP ni agentes en la nueva tabla. Se mantienen los campos de auditoría existentes. Los índices permiten localizar la huella, el identificador público, el titular y el vencimiento.
- El validador comprueba firma y duración, y consulta la fila de sesión junto a usuario, versión, rol, permisos, estado del cambio obligatorio y matrícula MFA cuando corresponde. Comprueba vencimiento en PostgreSQL y de nuevo tras la espera. Vincula el vencimiento al contexto existente. La firma usa una clave derivada exclusiva del ensayo para separar las credenciales actuales y experimentales.
- La duración se mantiene en 46.800 segundos. Cada ingreso recibe su propia identidad aunque coincida el segundo. Una copia de la misma credencial conserva la misma sesión.

## Evidencia

La suite de laboratorio pasó sus 14 casos y la prueba contenedora. Se probaron contraseña incorrecta, rollback de registro y auditoría, ingresos concurrentes, validación desde otro proceso Node, separación de firmas, vencimiento absoluto y durante la consulta, acceso básico por cambio obligatorio, alta y retirada de MFA, titular incompatible, fila ausente, rol inactivo y cambio global de versión. Una fila marcada manualmente como revocada dejó de autorizar en los dos procesos mientras la otra siguió vigente. Se verificó además que un nuevo ingreso funciona tras el cambio global.

La selección final de backend completó 192 pruebas sin fallos ni omisiones, incluidas 179 solicitudes HTTP de regresión del flujo actual con SQL y correo simulado. Compilación y lint de la aplicación correctos. Los tres archivos JavaScript del ensayo pasaron node --check. La compilación mantiene la advertencia de tamaño del paquete principal de la web.

## Repetición local

Con PostgreSQL 18 instalado, preview disponible en 55433 y puerto 55439 libre, utilizar el Node portable desde la raíz de TEMO. Tras compilar backend, habilitar TEMO_TEST_SESSION_LAB=1 solo para el proceso de prueba y ejecutar `node --test backend/tests/individual-session.test.cjs`. No ejecutar a la vez que la prueba de inicio dedicado SEG-03C, que utiliza el mismo puerto. El ensayo detiene y retira su directorio temporal al finalizar. No ejecutar el SQL de laboratorio de forma independiente.

## Límites y continuación

La adaptación en backend/tests/helpers depende de métodos internos de la compilación de AuthService. Antes de integrar, sustituirla por un contrato tipado, revisar privilegios y preparar la migración y el corte seguro. La tabla no puede utilizarse todavía como autorización para operaciones financieras. La marca de revocación y el cambio de versión se simularon por SQL de preparación. No constituyen un endpoint de revocación. Los avisos de 15 y 5 minutos y el temporizador de inactividad de la web no cambiaron.

SEG-10C debe añadir al prototipo el cierre propio, la revocación administrativa individual y la global, con autorización, auditoría atómica, repetición segura, protección de códigos de recuperación y pruebas concurrentes. La integración con escrituras y borradores, la interfaz y la transición permanecen pendientes en SEG-10D a SEG-10F.
