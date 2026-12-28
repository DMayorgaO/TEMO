# SEG-07D.3 — Liquidaciones independientes

12 de diciembre de 2026. De pendiente a terminado en desarrollo. Sin publicación.

## Uso y límites

En Pendientes vuelva a seleccionar los mismos registros y método. El pago individual también se abre desde Transacciones. Al aparecer la opción Recuperar, compruebe saldo, tasas, banco y efectivo. En un pago combinado, confirme la parte digital y avance al efectivo. Si cambia el importe digital, el conteo anterior se descarta porque cambia el efectivo necesario. La recuperación nunca envía el pago automáticamente.

Solo sobrevive a la recarga la última revisión confirmada por el servidor. La vigencia máxima es de dos horas desde la creación. Un cambio de saldo, estado, turno o versión impide usar el borrador antiguo. Si una respuesta es incierta, revisar la lista y reintentar manualmente solo con la misma referencia y contenido. Si se confirmó el pago y falla la actualización de la lista, actualizar sin repetir el pago.

## Implementación

- frontend/src/pages/App.tsx comparte usePaymentDraft entre Pendientes y Transacciones. Guarda conteos, vuelto, tasas y datos digitales. Reconstruye datos identificativos sobre la selección vigente.
- backend/src/modules/transactions/payment-draft.ts calcula una huella del método, turno y filas ordenadas, incluida su revisión PostgreSQL. Compara importes con cuatro decimales exactos. El servicio de transacciones comprueba la versión bajo bloqueo antes de aplicar el pago. El campo paymentVersion es opcional para clientes anteriores. La pantalla con recuperación habilitada lo envía y exige confirmación del servidor.
- El almacén y la puerta de acceso de borradores aplican cifrado autenticado, sesión, versión de borrador, consulta auditada y caducidad. POST /api/transactions/payment-draft utiliza el control financiero. La migración 060 permite la clase PAY y limpia el borrador mediante el recibo en la misma transacción. Las revisiones antiguas sin recibo expiran.
- scripts/start-development.mjs prepara la 060 solo en preview. Windows reservó 4117–4216. Si el sistema devuelve EACCES en 4187 el lanzador local prueba 3189 en loopback. Un puerto ocupado por otro proceso sigue produciendo error. La web permanece en 3188.

## Verificación

- PostgreSQL 18 local se encontró apagado. Completó su recuperación automática antes de los ensayos. La migración se probó primero en la instancia desechable y después se aplicó a temo_preview. No se resembró ni se restauró una copia.
- dedicated-login.test.cjs con almacén habilitado, 7 aprobadas. pending-residual-sql.test.cjs con perfil explícito y reversión, 22 aprobadas. Incluye cambios de saldo después de abrir, aislamiento entre actores y sucursales, rechazo sin recibo, limpieza y repetición idempotente en individual y grupo. La primera ejecución reveló una comparación incorrecta de dos frente a cuatro decimales. Se corrigió y se repitió.
- Inventario, lanzador y solicitudes financieras, 27 aprobadas. El lanzador se repitió con el caso adicional de puerto alternativo, 3 aprobadas. Total sin duplicar casos, 57. Inventario de 125 entradas y 1250 decisiones.
- payment-draft.browser.cjs interceptó la API. Se probaron los dos accesos individuales, efectivo en grupo, digital y mixto. En 1366×768 se comprobó recuperación, doble clic, pérdida de respuesta y reintento. En 1920×1080 se comprobó recuperación y rechazo de versión antigua sin envío. También se simuló la caída del refresco tras confirmar el pago digital. pending-payment-security.browser.cjs pasó los cinco recorridos con la opción desactivada.
- Se corrigió la duplicación de propiedades de recuperación que detectó TypeScript. Compilación, lint y git diff --check aprobados. Vite advierte sobre el tamaño del paquete principal.

Quedan por validar el recorrido completo con una sesión real y el rendimiento bajo carga. La publicación requiere autorización, respaldo y ensayo del conjunto de migraciones y permisos. No retirar la restricción de clases mientras existan borradores PAY. La próxima etapa es SEG-08, comenzando por preparar la validación de TLS y CA sin modificar proveedores.

El arranque final respondió 200 en web y salud de API a través del proxy. La ruta de borradores rechazó la consulta anónima con 401. API y PostgreSQL escuchan solo en 127.0.0.1.
