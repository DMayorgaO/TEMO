# SEG-03D — Preparación de temo_api en desarrollo

17 de diciembre de 2026 · Managua · Ensayo local sin cambios en producción

## Separación de responsabilidades

El [generador](../backend/security/api-role-plan.cjs) produce un plan para revisión sin abrir conexiones. Reutiliza el perfil explícito del laboratorio. El rol nace NOLOGIN, sin administración, creación de bases ni roles, herencia, réplica ni omisión de RLS. La salida termina en ROLLBACK. No incluye contraseña, concesiones generales ni cambios para PUBLIC. No ejecutar el plan local en Supabase. La base local tiene crypt y gen_salt en public, y el esquema real y las firmas deben compararse antes de proponer permisos. El rol de mantenimiento conserva la responsabilidad de migraciones.

```powershell
node backend/security/api-role-plan.cjs 056
node backend/security/api-role-plan.cjs 060
```

El segundo plan añade solo los cuatro permisos de datos de borradores_lote, necesarios para la persistencia y la limpieza por disparadores. La API puede consultar e insertar en bitacora y solicitudes_financieras. No puede actualizar o eliminar sus filas mediante este perfil. El rol de base de datos es compartido por la API. Los controles por empleado, turno y sucursal siguen siendo responsabilidad de TEMO.

## Alcance del ensayo

- PostgreSQL 18 desechable, puerto 55439. El ensayo crea temo_api con contraseña SCRAM efímera, usa dos conexiones independientes, comprueba identidad y restricciones y prueba denegaciones de creación de roles y tablas, cambio al rol administrador, alteración de auditoría y acceso a dispositivos. Se ensayan 057 a 060 y borradores cifrados sin añadir permisos durante el ensayo de persistencia. Finalmente se desactiva el login, se comprueba el rechazo de reconexión y se elimina la instancia desechable.
- Preview local 55433. Las operaciones de servicio se ejecutan con el mismo plan y roles aleatorios mediante SET LOCAL ROLE. Los datos sintéticos se preparan con la conexión de mantenimiento. Se revierten las transacciones y permisos temporales. Las secuencias de PostgreSQL pueden avanzar. No se dejó una cuenta permanente ni se modificó la configuración del lanzador.
- El laboratorio limita los permisos de PUBLIC de forma aislada. Estos ajustes no se trasladan automáticamente al proveedor. La comparación de permisos efectivos debe incluir objetos futuros, ACL de columnas, funciones, membresías, propietario, permisos públicos y rol de migraciones.

## Reproducción

Usar Node portable de TEMO, preview local encendida y puerto 55439 libre. Ejecutar desde la raíz con backend compilado. Las pruebas de perfil deben ir en serie porque sus cambios transitorios de permisos pueden bloquearse entre sí.

```powershell
$env:TEMO_TEST_PREVIEW='1'
$env:TEMO_TEST_EXPLICIT_PROFILE='1'
$env:TEMO_TEST_RESTRICTED_ROLE='0'
$env:TEMO_TEST_SESSION_LAB='1'
$env:TEMO_TEST_LOGIN='1'
$env:TEMO_TEST_RELEASE_DRAFTS='1'
$env:TEMO_TEST_DRAFT_STORE='1'
$files=@('api-role-plan','dedicated-login','explicit-sql-profile','auth-http-sql','financial-http-scope','financial-regression','pending-payment-security','pending-residual-sql','read-export-http-sql','remaining-routes-http-sql','dashboard-daily','directory-receipts','directory-security','individual-session') | ForEach-Object { "backend/tests/$_.test.cjs" }
node --test --test-concurrency=1 $files
```

## Antes de producción

Comparar en lectura los objetos y ACL efectivos del destino frente a 056 y 060, adaptar solo las diferencias justificadas y repetir el ensayo. Verificar TLS en Render, preparar secreto independiente y mantener la conexión de mantenimiento fuera de la API. Repetir el control de entrega sobre la revisión definitiva. Seguir el [procedimiento de transición y retorno](SEGURIDAD_LOGIN_SQL_2026-12-11.md) con autorización y pausa. Programar SSL obligatorio por separado. No inferir que el entorno real tiene la misma configuración ni que se han probado todos los recorridos de interfaz.

## Resultado

2.714 pruebas principales, 84 de perfil, Directorio, Panel y sesiones, 11 del login desechable y 47 unitarias de frontend. Total de 2.856 aprobadas, sin fallos ni omisiones en los resultados finales. Compilación del backend y lint de ambos proyectos aprobados. Cero roles temo_api o temporales del perfil en preview al finalizar. Los ensayos iniciales detectaron la dependencia de un esquema extensions ausente y una comprobación de nombre incompatible con el login fijo. El plan deriva ahora los esquemas de los permisos requeridos y se conserva el nombre aleatorio en las demás pruebas.
