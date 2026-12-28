# SEG-01 — Inventario y política obligatoria de rutas

Fecha: 2026-12-01. Entorno: desarrollo. Sin publicación, migraciones ni cambios de permisos operativos.

## Entregables

- `backend/security/route-policies.json`: política revisada, independiente de los guards, por método y plantilla de ruta. Incluye acceso público/autenticado, perfiles, cambio obligatorio de contraseña, categoría y efectos/alcance.
- `scripts/route-inventory.cjs`: descubre controladores en todo el árbol fuente mediante AST, sin depender de una lista fija de archivos o de su nombre. Contrasta registro en módulos desde AppModule, fuente/compilado, metadatos Nest, prefijo y excepción de raíz, métodos, rutas y guards. Formas dinámicas/herencia no soportadas exigen revisión, no se aceptan silenciosamente como rutas cubiertas.
- `scripts/check-route-policies.cjs`: verifica el contrato y las decisiones de los guards reales; comprueba que la documentación generada coincida. No inicia la API, no instancia servicios financieros ni conecta a PostgreSQL.
- `docs/INVENTARIO_RUTAS_SEGURIDAD.md`: tabla completa legible, con roles y referencias de evidencia relacionada. Se regenera expresamente tras revisar la política mediante `node scripts/check-route-policies.cjs --write-doc`.
- El build backend ejecuta la verificación después de `nest build`. Una compilación fallida o un inventario inconsistente impiden que ese comando termine correctamente. No añade despliegue automático.

## Alcance comprobado

**9 controladores, 82 rutas declaradas y 38 HEAD implícitos: 120 combinaciones de método/ruta.** Seis rutas declaradas son públicas (raíz, health y cuatro entradas de autenticación); incluyendo HEAD de raíz/health son ocho combinaciones públicas. No se amplió esa superficie.

Para cada combinación se contrastaron diez situaciones: anónimo y perfiles JEFA/CAJERO/TRANSFERISTA/OTRO, con y sin cambio obligatorio de contraseña. Son **1.200 decisiones de frontera HTTP**, usando el AuthGuard global y los guards del controlador/manejador; la validación criptográfica de la sesión se sustituye por identidad sintética en este comprobador. Esto no constituye 1.200 pruebas SQL ni una verificación de credenciales productivas.

Se contrastan también las categorías de lectura sensible y exportación contra las políticas que usan sus interceptores. Una ruta no obtiene autorización por aparecer en el JSON: continúan mandando los guards y servicios existentes.

Hallazgos registrados sin cambiar comportamiento:

- `GET/HEAD /api/shifts/current` puede inicializar arqueos ACTUAL faltantes; se identifica expresamente como lectura con escritura implícita protegida por servicio.
- `GET /api/auth/me` admite acceso básico del perfil vigente sin operación y cambio obligatorio. Su HEAD conserva las restricciones actuales del guard global; no se igualaron silenciosamente los permisos.
- Catálogos usa rutas parametrizadas con lista cerrada de recursos; traspasos limita las acciones. Recursos/acciones desconocidos siguen rechazados. Los guards desconocen manejadores nuevos y los deniegan en las familias que ya disponían de ese control.
- OPTIONS de CORS es middleware de transporte, no una ruta de negocio. El inventario abarca controladores propios de TEMO; no sustituye la revisión de middleware, proxy, módulos externos que introduzcan rutas o infraestructura.

## Verificación

- Siete pruebas nuevas en `backend/tests/route-inventory.test.cjs`: inventario/documentación, matriz de guards, rutas/controladores/métodos/HEAD añadidos o ausentes, ampliación pública, eliminación de guards, cambio de manejador, perfil ampliado indebidamente, lectura con escritura implícita, integración con build y clasificación sensible/exportación. Algunos casos incluyen varias variantes dentro de una prueba.
- Los casos negativos introducen entradas sintéticas o alteran copias de política/metadatos de inventario y comprueban el rechazo. No modifican controladores de producción ni afirman que se hubiera explotado una brecha.
- **21 pruebas dirigidas aprobadas**, incluyendo las siete nuevas y las matrices HTTP existentes de operaciones financieras, catálogos, turnos y sesión estricta. Cero fallos y omisiones. La nueva suite se repitió al añadir la comprobación del prefijo: siete aprobadas.
- Build completo y lint correctos; aviso conocido de tamaño del bundle frontend conservado. Sin cambios visuales ni lógica financiera.
- Regresión general: **693 ejecutadas, 692 aprobadas y un fallo, cero omitidas**. El fallo fue el arranque de la API aislada de `catalog-access.test.cjs` dentro de su espera de diez segundos; no llegó a comprobar permisos HTTP. Se repitió ese archivo completo sin cambiar código ni expectativas: **nueve aprobadas**, incluida la prueba HTTP (unos dos segundos). No se atribuye una causa demostrada al fallo inicial ni se afirma una segunda corrida general de 693 aprobadas. Evidencia adicional: `tmp/seg01-catalog-repeat.log`.
- Evidencia local privada: `tmp/seg01-build.log`, `tmp/seg01-lint.log`, `tmp/seg01-targeted.log`, `tmp/seg01-inventory-final.log`, `tmp/seg01-backend.log`. No publicar tmp.

## Lo que sigue: SEG-02

Usar cada fila del inventario como índice para contrastar evidencias de servicio y SQL: sucursal, turno, propietario, estado, registros históricos, exportaciones y cambios concurrentes. Las referencias por categoría son pruebas relacionadas, no garantía de que cubran todos los registros y combinaciones de esa fila.

No se detectó una ruta propia registrada sin clasificación al cerrar este inventario. Eso no acredita que cada autorización interna sea completa. SEG-02 debe producir su matriz de huecos, ejecutar los casos faltantes y corregir problemas demostrados sin habilitar recursos rechazados. Decisiones de ampliación de permisos corresponden al titular.

Responsable técnico: desarrollo. Cambios externos, privilegios productivos, publicación y confirmación del titular permanecen en sus bloques respectivos.

Estado final: **Terminado en desarrollo**. Los criterios locales de SEG-01 están cumplidos; publicación no realizada. Siguiente bloque: SEG-02, matriz integral de permisos y concurrencia, usando el inventario para identificar primero los huecos concretos de evidencia.
