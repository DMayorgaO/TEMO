# SEG-13A — Propuesta de entrega de TEMO

13 de diciembre de 2026 · Managua · Preparación local sin autorización de publicación

## Decisión propuesta

Preparar primero la API y la web en modo compatible con los borradores persistentes desactivados. Dejar su activación para una segunda comprobación con la clave dedicada, el esquema, el rol efectivo y los recorridos de recuperación validados. No se cambió la configuración de Render. El titular todavía debe decidir si acepta esta separación. El control de desarrollo no aprueba un commit de publicación.

### Contenido y separación

- Incluir los controles integrados de identidad, MFA, permisos, auditoría, exportación y consultas, la recuperación administrativa con cierre de sesiones previas, el Panel General, avisos de sesión, alerta de cierre, paginación de Pendientes y cobro administrativo fuera de caja. Confirmar en el proveedor las 13 horas, la inactividad de 30 minutos y la configuración efectiva de correo.
- Conservar la protección de borradores temporales. La compilación de referencia usa VITE_BATCH_DRAFTS=0. Para activar posteriormente, configurar BATCH_DRAFT_KEY de forma privada e independiente en la API, verificar persistencia y permisos y recompilar la web con VITE_BATCH_DRAFTS=1. Repetir las pruebas y regenerar las huellas. El manifiesto de Render no declara ambas variables. No asumir el estado del panel.
- Mantener los prototipos de inventario de sesiones, avisos, cookie y CSRF como pruebas sin rutas activas. No aplicar el perfil experimental de privilegios SQL ni cambiar cuentas del proveedor automáticamente.
- Excluir Control de gastos, archivos reales de entorno, certificados, respaldos, informe privado, temporales y directorios de compilación. La plantilla .env.example se incluye. El control de secretos cubre rutas, claves privadas y valores conocidos, sin garantizar ausencia absoluta de secretos.

## Base contrastada

Consultas de solo lectura. develop local y main remoto en 10c0dee52cf0a803393759e061ae78885c14a770, commit documental. develop remoto en 8c0d0a5. main local sigue atrasada. La API informó 608d10d163533b5f7849ff534e2a50a63d52b3a2 y PostgreSQL correcto. Web 200 y huellas de JS y CSS principales idénticas al [despliegue anterior](DESPLIEGUE_2026-11-23.md). No se realizaron operaciones autenticadas de producción.

El preflight de base informó ready=false. Comparó 60 archivos, sin cambios de huella en los registrados y con cuatro faltantes. El cliente verificó TLS. La conexión interna observada por PostgreSQL indicó backend_hop_tls=false. Requiere aclarar el tramo del pooler y verificar el runtime real antes de dar por cerrada la validación TLS. No acredita por sí solo el transporte de la API.

## Ensayo de esquema

| Paso | Cambio previsto | SHA-256 de la copia local |
| --- | --- | --- |
| 057 | Tabla de borradores cifrados y limpieza por confirmación o revocación | 1beacd682daea63a3e58d2bf15860f59424b07799779ee45f1eea36e09e9be82 |
| 058 | Separación por clase y confirmación de transferencias | f211368a47fdab38beb02039624470d7150dc10edf99211dc2dea7065a83b3d0 |
| 059 | Ediciones y limpieza tras confirmación | b1e956fb19e486083fa6114d93d359da42db1f9048d60b9a275ef40a771a6f94 |
| 060 | Liquidaciones y limpieza tras confirmación | cfbf20f52f38c1c57918c6f44d25ca968a03f2b2c571211943384abf0751f5ea |

En PostgreSQL 18 desechable se tomó solo la estructura de preview, se retiraron del clon vacío los objetos opcionales de borradores y se ensayó la secuencia completa. Se comprobó la vuelta al punto previo mediante savepoint, la nueva aplicación, cinco disparadores habilitados y estabilidad de las secuencias y conteos inspeccionados. Después se probó el servicio con un rol restringido y datos sintéticos. Ocho pruebas aprobadas con TEMO_TEST_LOGIN, TEMO_TEST_RELEASE_DRAFTS y TEMO_TEST_DRAFT_STORE en backend/tests/dedicated-login.test.cjs. No ejecutar al mismo tiempo que el laboratorio de sesiones porque ambos usan 55439.

No es una restauración de producción ni una prueba de carga. Incluso con la opción web apagada, los disparadores actúan sobre recibos y cambios de versión. Verificar permisos de la cuenta efectiva sobre la tabla de borradores antes de migrar. Un rechazo SQL podría impedir operaciones normales. Si falla el control, detener la entrega.

## Evidencia del paquete

La instantánea local previa al cierre documental incluye 601 archivos con 250 cambios y cero eliminaciones frente a HEAD. Cambios por área, 124 backend, 31 frontend, 69 documentos, 18 scripts, cuatro SQL y cuatro archivos raíz. El inventario por archivo es el manifiesto local. El informe, la ruta y el checklist de cierre se verifican aparte.

- Fuente de ensayo en tmp/seg13a-1797200156421.json, SHA-256 6a59ef1ea1c4824c2cb57b61cf5293d5550b0c8afd1dc8bfa2a39d8ccc3d3f0e.
- Control de desarrollo SEG-11, informe local 0c894df8376d6d66fa6976ba15250c41c73353d29c6321985d9954409c8e807f. 75 pruebas backend y nueve frontend aprobadas. Auditoría de ejecución en cero y dos avisos bajos en el conjunto completo.
- Copia independiente con npm ci, Node 22.23.4, API pública configurada como destino de compilación, lint correcto y 216 pruebas backend aprobadas de finanzas, pendientes, autenticación y proveedores. Los resultados por suite no se suman como cobertura única.
- Dos compilaciones limpias idénticas en los 255 archivos. Inventario local tmp/seg13a-1797200156421-dist.json, SHA-256 a9bfcf092ba9955b795871956bc0aacb16b6ab06667692ed675eb7e9c1fa488f. Web index-RHbW-KEM.js e index-D3zuyIl6.css. Vite advierte sobre un paquete de más de 500 kB.
- La salida habitual tenía 93 archivos adicionales sin versionar (91 en dist/src y dos copias de prueba). Coinciden los 83 JS del backend limpio y los cinco recursos web. Hay diferencias en 12 declaraciones de tipos y la caché incremental. Usar compilación limpia para la entrega. No subir dist local.

## SEG-13B — Antes de autorizar

1. Revalidar el diff completo y seleccionar el commit definitivo. Repetir SEG-11 en modo candidato limpio, migraciones y regresión de navegador para ese commit, incluidas ambas resoluciones. Acordar excepciones, pendientes de SEG-12, responsables, ventana, pausa y criterios de cancelación. Ningún push durante esta preparación. Ambos servicios declaran despliegue automático desde main.
2. Confirmar el entorno real de API y web, disponibilidad de claves, permisos de disparadores, TLS, pool, dominio y correo. Probar compatibilidad de la versión anterior con los cobros administrativos sin turno y el esquema ampliado. Hasta entonces no asumir que el retorno binario es seguro.
3. Solo tras autorización y pausa confirmada, generar respaldo privado nuevo, validar restauración aislada, comparar esquema, relaciones, conteos y secuencias. Custodiar claves por separado. Repetir el ensayo con esa copia autorizada y comprobar el historial antes de aplicar exclusivamente los cambios pendientes.
4. Coordinar el orden esquema, API y web con el despliegue automático. Verificar historial, revisión, salud, cabeceras, recursos y los recorridos habituales con el titular antes de reanudar. No inventar movimientos productivos.

## Retorno y detención

Ante discrepancias de esquema, permisos, identidad, integridad financiera o compilación, mantener la pausa y conservar evidencia. Antes de confirmar SQL, revertir solo la transacción en curso. Después de confirmar, conservar las migraciones y los datos. Si falla la web, volver únicamente a un artefacto compatible ya ensayado. Si falla la API, usar la versión anterior solo tras demostrar compatibilidad o corregir hacia adelante. Ante resultado incierto conciliar solicitudes, recibos y saldos. Nunca restaurar sobre movimientos posteriores ni borrar borradores para forzar la recuperación. Ver [procedimiento de recuperación](RESPUESTA_RECUPERACION_TEMO.md).
