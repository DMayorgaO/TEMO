# SEG-06B — Respuesta perdida en formularios

Terminado en desarrollo para las familias con recibo de SEG-06A. Sin publicación.

## B1 Transferencias

En frontend/src/pages/App.tsx, useTransferConfirmation conserva el cuerpo serializado en memoria para alta, edición y anulación. Comprueba sesión y ruta antes de reenviar. Tras un fallo de comunicación o una respuesta sin identificador válido para el registro editado o sin ok verdadero al anular, mantiene los datos bloqueados. Guardar o anular de nuevo es una decisión manual. Cancelar o cerrar pide confirmación. Un rechazo inicial definitivo permite corregir el borrador. Si ya se confirmó y falla la consulta posterior, se informa que debe actualizar la lista sin repetir la operación.

Se amplió transfer-change-security.browser.cjs. Ocho escenarios en Edge con API interceptada, incluidos doble clic, alta digital, edición en efectivo y digital, respuesta vacía, fallo de refresco, anulación y conflictos de versión. Se conserva el cuerpo original. Se comprobó la advertencia al intentar cerrar. El primer intento con la vista previa del build no habilitó Agregar. Se completó el ensayo desde Vite de desarrollo en loopback 3188 con VITE_API_URL=/api, sin backend real.

## B2 Regresión de otras familias

Pasaron pending-payment-security (individual, efectivo, digital, mixto y desde transacción), transaction-change-security (seis variantes de edición y anulación), directory-receipts (alta, edición y desactivación) y transaction-session-recovery (dos pestañas, efectivo, tasas y referencia al recuperar sesión). Las dos últimas suites incluyen 1366×768 y 1920×1080. Build general, recompilación final de frontend, lint y diff --check aprobados. Logs privados en tmp/seg06b-*. Se conserva la advertencia de tamaño de bundle.

Las suites usan respuestas sintéticas. SEG-06A aporta evidencia SQL independiente. No se simuló un corte real entre navegador y producción. El bloqueo de campos nuevo se limita a Transferencias. Otros formularios permiten cambios conservando la referencia y dependen del rechazo del servidor si la solicitud anterior ya fue aplicada. No hay recuperación persistente del intento de transferencia al recargar o abandonar la pantalla. Revisar el registro antes de iniciar otra operación. SEG-07 cubre persistencia. No extrapolar el reenvío a acciones sin recibo, como los cierres de turno. Ante incertidumbre consultar el estado vigente y la auditoría antes de decidir.

Sigue SEG-06C para diagnóstico de integridad de solo lectura.
