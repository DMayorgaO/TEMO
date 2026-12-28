# SEG-13B — Compatibilidad y controles previos

13 de diciembre de 2026 · Managua · Pruebas locales terminadas. Entrega pendiente.

## Decisión de retorno

Evitar volver directamente a 608d10d después de registrar cobros administrativos. Preferir una corrección sobre la versión nueva. Mantener el esquema, recibos y movimientos confirmados. Seguir las condiciones de pausa y recuperación de [SEG-13A](CANDIDATO_SEG13A_2026-12-13.md).

Con PostgreSQL local y rol restringido se creó dentro de una transacción de prueba un lote administrativo de dos pendientes de fechas distintas procedentes de turno cerrado. En el detalle del pago corresponde ver el lote. Al consultar el grupo de una transacción, 608d10d mostró dos compensaciones y el candidato solo la suya. La versión antigua rechazó ambas vías de reversión ensayadas. Los saldos se mantuvieron y el candidato reconoció el recibo al reintentar. El hallazgo afecta la atribución en la consulta. El ensayo no demostró cambios contables.

El [parche de retorno](RETORNO_SEG13B_608d10d.patch) limita los abonos sin turno al grupo consultado. Solo para evaluar en una copia de 608d10d163533b5f7849ff534e2a50a63d52b3a2. El candidato ya incluye el filtro equivalente. Se verificó la aplicación en un índice temporal y la coincidencia del archivo resultante con el compilado. Las 46 pruebas financieras y de pagos pasaron antes y después, con comprobación adicional del identificador tras corregir. La primera ejecución registraba la discrepancia sin exigir igualdad. El ensayo usó un adaptador temporal. Para repetir, combinar la regresión financiera anterior con el caso administrativo de pending-payment-security del candidato, consultar el grupo desde ambas versiones y exigir una sola compensación del pendiente correspondiente.

La web reconstruida de noviembre coincide en JS y CSS principales con las huellas de aquel despliegue. El parche no restituye las protecciones nuevas de identidad, recuperación o borradores. No se aprobó un retorno completo ni se generó un artefacto listo para desplegar.

## Verificación local

- Siete recorridos en Edge con API sintética sobre los cinco recursos verificados de la compilación SEG-13A. Panel diario, seguridad de pagos, recuperación de sesión, compensaciones, recibos de Directorio, diferencias históricas y saldo digital. Se cubrieron ambas resoluciones en el conjunto. Falta repetir en el commit definitivo.
- PostgreSQL 18 desechable con esquema vacío, login restringido y migraciones 057 a 060. Nueve pruebas aprobadas sin omisiones en dedicated-login.test.cjs con TEMO_TEST_LOGIN, TEMO_TEST_RELEASE_DRAFTS y TEMO_TEST_DRAFT_STORE en 1. Incluyen reversión y aplicación del esquema, persistencia cifrada y fallos simulados de permisos y disparadores.
- Tras 060 ejecutar la [consulta de metadatos](VERIFICACION_ROL_SEG13B.sql) con el rol efectivo de la API en una transacción de solo lectura. Exigir una fila con ambos valores verdaderos. Ante error o falso mantener la pausa. Revisa acceso a la tabla y cinco disparadores activos con su función y evento. No sustituye validar las huellas SQL, los permisos mínimos y el comportamiento funcional. No conceder privilegios automáticamente.

## SEG-13C — Condiciones pendientes

1. Revisar los cambios y seleccionar un commit limpio. Repetir SEG-11 en modo candidato, ensayos de esquema y recorridos. Mantener pendientes el simulacro humano y la revisión independiente de SEG-12.
2. Confirmar en Render configuración efectiva de API y web, correo, pool y claves. Acordar con el titular la propuesta de borradores persistentes inicialmente desactivados. La plantilla local no acredita los valores reales.
3. Producción en solo lectura indicó 60 migraciones comparadas, cuatro pendientes (057 a 060), ninguna huella modificada y ready=false. TLS verificado desde el cliente de consulta, backend_hop_tls=false en PostgreSQL. Aclarar el tramo interno con el proveedor y comprobar CA y pooler desde Render. No extrapolar desde el equipo local.
4. Antes de publicar acordar excepciones, responsables, autorización y pausa. Seguir SEG-13A para respaldo nuevo, restauración aislada, coordinación de despliegues y verificaciones posteriores. No se cambió producción.
