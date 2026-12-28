# SEG-13D — Verificación previa de proveedores

13 de diciembre de 2026 · Managua · Avanzado en desarrollo · Sin publicación

## Evidencia disponible

- La API respondió 200 con revisión 608d10d163533b5f7849ff534e2a50a63d52b3a2. main remoto permanece en 10c0dee52cf0a803393759e061ae78885c14a770. El [candidato de ensayo](CANDIDATO_SEG13C_2026-12-13.md) es posterior y no incluye este diagnóstico. Repetir el control de entrega sobre la revisión que se vaya a publicar.
- Consulta productiva en modo de solo lectura. De 60 migraciones comparadas faltan 057 a 060, sin huellas modificadas. TLS verificado desde el equipo local. PostgreSQL informó backend_hop_tls=false. Aclarar el tramo interno con Supabase antes de aprobarlo.
- La conexión local de mantenimiento a producción no cumple el perfil restringido. El control detectó 13 categorías de privilegios incompatibles, entre ellas modificación de auditoría e historial de migraciones. La consulta solo revisó capacidades. No se probaron escrituras. No retirar permisos de mantenimiento ni asumir que Render utiliza esa cuenta. Si coincide, separar el login de ejecución mediante [SEG-03](SEGURIDAD_LOGIN_SQL_2026-12-11.md) con autorización y ensayo previo.
- El registro privado mantiene 42 controles sin confirmar de siete proveedores. Revisar con el titular por proveedor y fecha. No trasladar credenciales ni capturas de secretos a documentos. No se dispone de consola de Render o Supabase en esta sesión.

## Diagnóstico preparado

Cuando la revisión que contiene el script y sus dependencias esté disponible en el entorno real de la API, ejecutar desde la raíz con backend compilado y variables propias del servicio. No copiar archivos de entorno ni simular Render. Antes de disponer del script, comprobar desde el servicio los valores efectivos y la separación de roles con el titular.

```sh
node scripts/check-render-api.mjs --render-readonly
```

Comparar revision con el commit previsto. El diagnóstico exige el entorno de producción, el pooler de Supabase, validación de identidad TLS y rechazo de CA y nombre incorrectos antes de abrir la sesión. Consulta metadatos dentro de una transacción de solo lectura con ROLLBACK. No muestra nombres de cuentas, claves, URL ni registros financieros.

- Salida 2 significa diagnóstico inconcluso. Revisar entorno, certificados, acceso de lectura y disponibilidad de dependencias en privado.
- Salida 3 indica criterios pendientes o fallidos. Si draftChecks es null antes de 057, repetir después de 060. Si backendTls es falso o desconocido, solicitar evidencia del proveedor sobre ese tramo. Si restricted es falso, detener la aprobación del perfil y revisar SEG-03D.
- Salida 0 indica que los criterios automatizados pasaron. Incluye Node 22.23.4, duración configurada de 13 horas, pool de 5, presencia de parámetros de correo, TLS, perfil y comprobaciones de borradores. No demuestra entrega de correo, duración observada de sesión, identidad de todos los procesos ni permisos exhaustivos. draftKeyPresent es informativo para la propuesta de persistencia desactivada. No habilitarla sin verificar clave, permisos y recuperación.
- Confirmar por separado en la web la inactividad de 30 minutos y la opción de borradores de la compilación. Mantener pendiente la decisión del titular. Conservar el simulacro humano y revisión independiente de SEG-12.

## Pruebas y siguiente paso

14 pruebas de diagnóstico, proveedores y TLS y 10 de PostgreSQL 18 desechable aprobadas, sin omisiones. El ensayo distinguió el login restringido del administrativo y detectó el tramo local sin TLS. Lint de aplicación y sintaxis del script aprobados. No se ejecutó el diagnóstico completo en Render.

Continuar SEG-13D con la evidencia del titular y del runtime. Sin cambios de configuración, permisos o esquema hasta contar con autorización específica. Mantener los requisitos de respaldo, restauración aislada y pausa de SEG-13A. Tras completar seguridad, recordar al titular la auditoría profunda y la evaluación de mejoras adicionales.

## Seguimiento del 17 de diciembre de 2026

SEG-13D. El titular confirma SSL de cliente en Render, sin AUTH_TOKEN_HOURS ni BATCH_DRAFT_KEY. Supabase muestra solo postgres como rol del proyecto y SSL obligatorio desactivado. Pendiente confirmar el usuario de la API y el MFA personal.

La API pública continúa en 608d10d. Sin variable de duración, esa revisión usa 8 horas. El candidato usa 13 por defecto. Mantener la persistencia desactivada hasta verificar la clave independiente y las migraciones. La captura de roles no permite atribuir conexiones a Render.

[Supabase documenta](https://supabase.com/docs/guides/platform/ssl-enforcement) que cambiar la exigencia de SSL desconecta todas las sesiones del pooler compartido. Coordinar pausa, conciliar operaciones en curso, verificar clientes y preparar reconexión antes de cambiarlo. Comprobar salud y TLS en ambos tramos tras el cambio. Revisar [MFA personal](https://supabase.com/docs/guides/platform/multi-factor-authentication) desde la cuenta del titular. No se cambió producción.

### Confirmación posterior del titular, 17 de diciembre

El titular confirmó MFA personal en Render y Supabase y el prefijo postgres. en el usuario de conexión de la API. Priorizar la separación del rol administrativo y el de ejecución (SEG-03D). La imagen muestra la opción TOTP del proyecto. El MFA de las cuentas se registra por declaración del titular. Dos controles confirmados de 42. La configuración apunta al administrador postgres. Falta medir los permisos efectivos desde Render.

Seguir el [plan de transición](SEGURIDAD_LOGIN_SQL_2026-12-11.md). Comparar en lectura el esquema actual y el previsto tras 060. Ensayar en aislamiento los permisos de operaciones financieras, auditoría y limpieza de borradores, incluso con persistencia desactivada. Mantener las migraciones bajo una identidad independiente. Separar la ventana de SSL del cambio de rol para poder diagnosticar y revertir cada cambio. Sin intervención productiva.
