# SEG-10E — Inventario y avisos de sesión

12 de diciembre de 2026 · Desarrollo · Laboratorio desechable

El adaptador de backend en `backend/tests/helpers/session-lab-inventory.cjs` y la maqueta independiente en `frontend/tests/session-inventory-lab.browser.cjs` ensayan el diseño de SEG-10A. No hay rutas nuevas, cambios de producción ni envíos externos.

## Evidencia

- Solo la administradora con sesión válida y MFA puede consultar el inventario. Se destaca la propia sesión al consultar su cuenta. Se exponen UUID público, alias, familias de entorno, inicio, última consulta aproximada, vencimiento y marca de sesión propia. El entorno declarado es orientativo. Sin IP, agente completo, token ni huella privada en la respuesta.
- El listado filtra vigencia, revocación, versión, rol, estado y requisito de contraseña. La última consulta se redondea a cinco minutos. Veinte muestras simultáneas produjeron una escritura. Una espera de bloqueo agotó el límite auxiliar de 100 ms, incrementó el contador local y conservó acceso. El sondeo de avisos se prueba por separado y no prolonga las 13 horas.
- Dos consultas concurrentes con la misma sesión reclamaron un solo aviso de ingreso posterior. Se usa el orden de emisión y se consultan hasta 20 eventos por lote. Se puede consultar el ingreso anterior dentro del plazo. Los avisos proceden de sesiones confirmadas. No se modifica la bitácora de ingreso.
- La limpieza manual del laboratorio retiró 101 filas antiguas en lotes de 100, 1 y 0, conservando una bajo investigación, el cierre reciente, acceso vigente, bitácora y recibos. El rol de aplicación no puede eliminar sesiones. La propuesta de siete días desde revocación o vencimiento, lo primero que ocurra, requiere decisión antes de activarse.
- Maqueta en Edge a 1366×768 y 1920×1080 con hora de Managua, cambio de día, encabezados, aviso accesible y diálogo de contención con teclado y retorno del foco. No ejecuta cierres reales.

## Verificación y límites

221 pruebas backend y dos frontend aprobadas, dos recorridos de maqueta correctos. Compilación y lint correctos. Los avisos de vencimiento permanecen en 15 y 5 minutos.

La reserva del aviso evita duplicados pero una desconexión tras confirmarla puede impedir que se vea. La maqueta no está conectada al adaptador. Quedan para integración el acuse de visualización, la programación de limpieza y muestreo, la medición de carga representativa, la revisión de accesibilidad con tecnologías de asistencia y la validación de permisos de mantenimiento. Los contadores de error son locales. No se han activado políticas de retención.

Sigue SEG-10F con reautenticación, cookies, CSRF y transición segura.
