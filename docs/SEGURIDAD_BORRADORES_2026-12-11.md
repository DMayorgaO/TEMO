# SEG-07A — Protección de borradores de transacciones nuevas

Terminado en desarrollo, 11 de diciembre. SEG-07 sigue avanzado. No publicado.

## Riesgos y alcance

En equipos compartidos, otro cajero podría acceder a datos de un cliente anterior. Una recarga puede perder el formulario y una respuesta incompleta puede confundirse con una operación guardada. Mantener el plazo existente de dos horas para el diseño inicial. Evitar textos financieros, tokens adicionales y claves de descifrado en almacenamiento del navegador. El cifrado no protege una sesión ya comprometida ni evita por sí solo recuperar una versión anterior.

## Cambios activos en desarrollo

App.tsx comprueba identificador de grupo y tantos identificadores UUID distintos como filas enviadas. Una respuesta vacía, incompleta o con duplicados conserva el formulario y su referencia. El borrado por éxito o cancelación comprueba usuario, rol, turno y referencia para evitar que una confirmación tardía elimine otro borrador. No hay envío automático. La verificación de identificadores no certifica los importes. Los borradores siguen en memoria y la recuperación actual por vencimiento requiere mantener abierta la pestaña, volver a entrar con la misma cuenta y elegir Agregar en el mismo turno.

## Componente interno ensayado

BatchDraftProtection en backend/src/modules/transactions usa AES-256-GCM con IV aleatorio y vincula usuario, rol, versión de sesión, turno y referencia. Máximo 256 KiB por contenido y dos horas desde el sellado. Rechaza fecha futura, modificación o clave incorrecta. Recuperación limitada a cajero vigente y turno propio abierto o en revisión sin solicitud bloqueante. En transacción READ COMMITTED usa el bloqueo de la referencia de CREAR_TRANSACCIONES antes de consultar recibos. Si existe, devuelve solo confirmed. Sin recibo válido para esa referencia, el contenido autenticado se devuelve para revisión, nunca se ejecuta. La autoridad para guardar sigue siendo el servicio financiero.

El componente todavía no recibe tráfico de la web. Se usó clave aleatoria de prueba y una instancia nueva con la misma clave. No se creó clave operativa, tabla ni ruta HTTP. Un cambio de versión de sesión impide abrir el contenido protegido. El plazo de lectura no equivale a eliminación física.

## Pruebas

19/19 en pending-residual-sql con perfil explícito local, incluidas pruebas de aislamiento, manipulación, caducidad, cambio de clave, revocación, estado de turno y recibo existente. 4/4 en volatile-draft. Edge con API interceptada en transaction-session-recovery y preferential-first-deposit a 1366×768 y 1920×1080. review-transactions pasó después de adaptar la prueba al aviso de cierre de Transferencias de SEG-06B. Compilación y lint correctos. Sigue el aviso de tamaño del paquete web.

## Continuación

SEG-07B debe incorporar almacenamiento persistente del lado servidor con clave dedicada independiente, validar el contrato de datos permitidos y limitar tamaño y frecuencia. Probar concurrencia entre pestañas, versiones antiguas, purga al vencer, al cancelar y al confirmar, cierre voluntario y restauración tras reiniciar con el mismo secreto. Verificar cómo afecta una nueva autenticación a la versión de sesión antes de permitir recuperar. Registrar cambios de permisos y rutas.

SEG-07C conectará la pantalla con recuperación manual, tras comprobar sesión, turno y recibo, preservando selección de pendientes y tasas. Ensayar recarga, cierre y fallo del navegador, indisponibilidad de la API y respuesta perdida. SEG-07D evaluará transferencias, ediciones históricas y liquidaciones independientes. No extender automáticamente la cobertura de las altas.
