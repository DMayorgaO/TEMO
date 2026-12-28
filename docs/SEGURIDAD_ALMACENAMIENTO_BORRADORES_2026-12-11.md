# SEG-07B — Almacenamiento de borradores de alta

Terminado en desarrollo para el componente de almacenamiento. 11 de diciembre de 2026. SEG-07 continúa avanzado.

## Alcance y decisiones

BatchDraftStore en backend/src/modules/transactions recibe una clave de 32 bytes suministrada por el servidor. Se ensayó con clave efímera aleatoria separada de las credenciales SQL. El contenido se cifra con BatchDraftProtection y se valida al guardar y leer. El contrato estricto conserva filas, moneda, conteos, tasas, preferencia, pestaña y selección de pendientes. Solo admite el cajero propietario. No se almacena sesión de navegador. Quedan visibles al motor los identificadores, versión, revisión y fechas necesarios para controlar acceso y caducidad.

Se eligió un borrador activo por cajero y turno. La revisión aleatoria se incluye dentro del cifrado y se compara al actualizar o descartar. Una segunda pestaña desactualizada recibe conflicto. El límite de una actualización por segundo se aplica por borrador. La primera versión fija el vencimiento a dos horas y las actualizaciones no lo extienden. El cliente debe agrupar cambios, conservar la última edición ante 429 y consultar el estado tras una respuesta perdida. Nunca crear otra referencia para eludir un conflicto.

Al cancelar se anula el contenido y queda una marca hasta su caducidad para impedir que reaparezca por una petición tardía. Después del vencimiento ya no se devuelve el contenido. purge elimina hasta 100 registros vencidos por llamada y omite filas bloqueadas. También se limpian vencidos del turno al guardar. No hay programador activo. Un recibo de alta elimina el borrador correspondiente dentro de la misma transacción. El cambio de versión de sesión elimina los del usuario. Un inicio normal conserva la versión en el código actual. Cerrar sesión requiere que el servidor procese la revocación. La eliminación lógica no garantiza destrucción física en WAL o copias de seguridad.

## Evidencia

database/candidates/batch-drafts.sql quedó fuera de la cadena automática. Se aplicó únicamente en el clúster desechable de dedicated-login.test.cjs con TEMO_TEST_LOGIN=1 y TEMO_TEST_DRAFT_STORE=1. Se ensayó el perfil explícito de SEG-03B más SELECT, INSERT, UPDATE y DELETE sobre la tabla nueva. Sin EXECUTE directo de la función de trigger. Los triggers se ejecutan con permisos del invocador. El despliegue sin estos permisos podría bloquear altas o revocaciones. La prueba utiliza un recibo sintético y comprueba reversión y confirmación.

7/7 en el ensayo de conexión con helpers/draft-store-drill.cjs. Incluye lectura desde otro proceso Node, clave errónea, rechazo de campos ajenos, dos conexiones en competencia, aislamiento, descarte atrasado, vencimiento, purga, recibo y revocación. Se retiró la instancia. 19/19 regresiones en pending-residual-sql con TEMO_TEST_PREVIEW=1 y TEMO_TEST_EXPLICIT_PROFILE=1 sobre el esquema habitual sin la tabla candidata. Build y lint aprobados. Advertencia conocida del tamaño del paquete web.

## SEG-07C

Integrar primero en entorno aislado. Versionar la migración y el perfil SQL, revisar permisos efectivos y probar los servicios financieros y logout con los triggers instalados. Configurar clave dedicada estable fuera de Git y del navegador, definir custodia y rotación, programar y supervisar purga. Incorporar rutas autenticadas con límites, inventario y auditoría sin contenido privado. Verificar recepción de confirmaciones tardías y consulta del recibo aunque ya se haya eliminado la fila. La ausencia de borrador por sí sola no demuestra que no hubo guardado. Conectar la pantalla con recuperación manual y ensayar recarga, cierre del navegador, desconexión y expiración. No hay rutas nuevas ni cambios de interfaz en B. SEG-07D conserva transferencias, edición histórica y liquidaciones independientes.
