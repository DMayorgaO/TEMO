# SEG-02E — Catálogos y Directorio

Fecha de cierre: 2026-12-03 (Managua). Trabajo iniciado el 2026-12-02. Terminado en desarrollo para este alcance, sin publicación. SEG-02 integral permanece Avanzado.

## Alcance nuevo

Se añadieron **247 casos** a `backend/tests/financial-http-scope.test.cjs`. Se incorporan los controladores y servicios reales de Directorio y Catálogos al fixture HTTP/SQL existente:

- 90 escrituras de Directorio: seis actores, cinco condiciones de identidad (vigente, revocada, inactiva, cambio obligatorio de contraseña y rol cambiado), creación/edición/desactivación.
- Seis lecturas compartidas de lista y detalle: Administrador, cajeros de ambas sucursales, receptor sin turno y Transferista; orden de números/cédulas y misma versión de edición.
- 70 rechazos de catálogos: siete recursos, POST/PUT y cinco actores no administradores.
- 70 revalidaciones administrativas: siete recursos, POST/PUT y cinco condiciones inválidas (sin MFA, sesión revocada, usuario inactivo, cambio obligatorio de contraseña o rol cambiado).
- Tres escrituras administrativas válidas de bancos: creación, edición y desactivación; contenido persistido y auditoría, sin cambios en otros catálogos.
- Ocho rechazos de recursos no admitidos: cuatro nombres y POST/PUT.

Los siete recursos son usuarios, roles, bancos, sucursales, cuentas, movimientos y comisiones. En los PUT denegados se usan identificadores inexistentes: se acredita que autorización precede a localizar/modificar el registro; la regresión relacionada comprueba edición válida, referencias ajenas, registros inexistentes y rollback.

## Garantías comprobadas

El Directorio mantiene su alcance compartido: cajeros y Administrador pueden guardar, incluso sin un turno abierto o desde otra sucursal; Transferista puede consultar, pero no escribir. No se agrega una restricción por sucursal que no corresponda al diseño vigente.

Los guardados permitidos conservan el orden de números, cédulas y referencias. Cada intención guarda un recibo y una auditoría; el reenvío no duplica el padre, hijos, recibo ni auditoría. Una edición nueva que reutiliza una versión consumida devuelve 409 y no sobrescribe el resultado. La desactivación conserva esos controles.

La autorización administrativa se revalida en SQL: los catálogos rechazan al administrador cuya sesión, estado, rol o MFA ya no cumplen los requisitos. Los rechazos comparan huellas SQL de usuarios, roles, bancos, sucursales, cuentas, asignaciones, movimientos y comisiones, además del contador de auditoría. Las huellas se calculan dentro de PostgreSQL para no imprimir filas de usuarios o credenciales en fallos de prueba.

No se demostró un fallo de aplicación que requiriera cambiar permisos o reglas. Se corrigió una expectativa de las tres pruebas nuevas de banco: el código se almacena normalizado en mayúsculas, comportamiento confirmado en `CatalogsService.saveBank`. No se alteró esa normalización para satisfacer la prueba.

## Verificación final

- Matriz final: **1.273 comprobaciones aprobadas**, sin fallos ni omisiones, tanto en preview normal como con rol SQL restringido. **1.953 solicitudes HTTP** por ejecución final.
- Regresión especializada: **78 aprobadas**, sin fallos ni omisiones, en `directory-contract`, `directory-permissions`, `directory-security`, `directory-receipts`, `directory-concurrency`, `catalogs-http-permissions`, `catalog-access`, `catalog-session-security`, `catalog-mfa-boundary` y `financial-catalog-audit`.
- Total seleccionado: **1.351 comprobaciones distintas**; las repeticiones restringidas no cuentan como casos nuevos.
- Compilación y lint completos aprobados; inventario de 120 combinaciones método/ruta y 1.200 decisiones de guards conforme. Advertencia existente de tamaño del bundle conservada. No se repitieron después de corregir únicamente la expectativa del test Node, que no forma parte de compilación/lint.

La regresión conserva pruebas de contratos estrictos, recibos inmutables, versión/concurrencia, rollback por fallo de auditoría/recibo, privacidad de campos sensibles, cambios de inscripción MFA o sesión durante esperas y referencias ajenas de movimientos. `catalog-access` comprobó alcance SQL de cuentas/sucursales y una API local aislada con autenticación. Esa prueba adicional no convierte el validador sintético de la matriz principal en una validación de autenticación productiva.

Logs privados: `tmp/seg02e-restricted.log` (fallo inicial de expectativa de mayúsculas), `tmp/seg02e-restricted-final.log`, `tmp/seg02e-final.log`, `tmp/seg02e-regression.log`, `tmp/seg02e-build.log`, `tmp/seg02e-lint.log`.

Al retomar el 3 de diciembre, PostgreSQL de preview estaba detenido (ECONNREFUSED 127.0.0.1:55433). Se inició la instancia existente, sin resembrar ni restaurar datos, antes de repetir la matriz.

## Límites y continuación

La matriz usa tokens que identifican actores sintéticos; no prueba criptografía de login ni todos los interceptores globales. Las nuevas lecturas prueban roles y orden con identidad vigente, no revocación durante la respuesta. Los escenarios SQL de esta matriz se revierten mediante savepoints y rollback exterior.

La nueva matriz de catálogos verifica rechazos para todos los recursos y caminos válidos HTTP para bancos. La cobertura de los demás recursos se describe por las regresiones realmente ejecutadas, sin presentarla como todas las combinaciones posibles. Los casos de concurrencia de Directorio usan un esquema sintético aislado; no sustituyen el comportamiento de todas las restricciones del esquema productivo. MFA se comprueba como inscripción administrativa vigente; no como prueba del dispositivo VIP Access productivo.

Se mantienen para SEG-02F las variantes HEAD, revalidación de lecturas/exportaciones y conciliación final por ruta. No se repitió toda la suite general ni se declara cerrada la seguridad integral. Siguiente: **SEG-02F — Autenticación, exportaciones y revisión final de huecos**.
