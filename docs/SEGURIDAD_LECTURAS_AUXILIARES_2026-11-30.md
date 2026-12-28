# Lecturas sensibles auxiliares

Fecha: 2026-11-30. Solo desarrollo; sin publicación ni migraciones.

## Cobertura incorporada

La política compartida de entrega y auditoría de lecturas sensibles ahora incluye:

| Ruta GET/HEAD | Motivo |
| --- | --- |
| `/api/shifts/open` | Turnos abiertos y sus responsables. |
| `/api/shifts/access` | Contexto de acceso a turnos del usuario. |
| `/api/shifts/notifications` | Notificaciones con cajeros, sucursales, movimientos e importes. |
| `/api/transfers/context` | Turnos y cuentas disponibles para transferencias. |
| `/api/catalogs/sucursales` | Datos de sucursales y asignaciones autorizadas. |
| `/api/catalogs/reglas-comisiones` | Configuración financiera administrativa. |
| `/api/catalogs/auditoria/estado-captura` | Diagnóstico administrativo de captura de auditoría. |

Estas rutas ya estaban autenticadas y sujetas a sus controles de rol/alcance. Faltaba aplicarles la revalidación final usada por las otras consultas sensibles. Una sesión que deja de ser válida durante la preparación de la respuesta ahora impide entregarla; tampoco se registra una lectura exitosa en ese caso. GET y HEAD reciben el mismo control. Las respuestas válidas conservan contenido y permisos.

No se cambia la lógica de escrituras, exportaciones, monedas, tasas ni límites financieros.

## Pruebas

Nueva suite `auxiliary-sensitive-reads.test.cjs`:

- Inventario por metadatos reales de los controladores de Transacciones, Transferencias, Turnos, Directorio, Compras de dólares y Catálogos. Cada GET debe clasificarse como lectura sensible o pertenecer a la lista explícita de cinco catálogos de referencia (bancos, monedas, movimientos y sus alias). También se comprueba HEAD. Una nueva ruta sin clasificar falla esta prueba.
- HTTP Nest con AuthGuard/AuthService reales, JWT sintético y PostgreSQL preview. Se usan handlers sintéticos para simular cambios posteriores a autenticar y anteriores a entregar la respuesta; no se presentan como pruebas completas de los servicios de negocio.
- Siete rutas por dos métodos: revocación de versión, cambio obligatorio de contraseña, eliminación de MFA, fallo de consulta final y acceso válido. Se comprueban estado HTTP, ausencia de contenido rechazado, contenido autorizado intacto y auditoría de éxito únicamente para entregas válidas.
- Antes de incorporar las rutas fallaron las 16 comprobaciones; después aprobaron todas. Las mismas 16 se repitieron con rol SQL restringido, sin fallos ni omisiones.
- Los usuarios y eventos son sintéticos, bajo transacción exterior revertida al terminar. No se usaron sesiones ni registros productivos.
- Regresión general: 629 pruebas ejecutadas, 628 aprobadas y una expectativa antigua que excluía las notificaciones de la auditoría. Se actualizó esa expectativa y se añadió una prueba de veinte consultas de notificaciones: un solo evento agrupado, sin copiar importes ni contenido.
- Verificación final dirigida de los tres archivos afectados: **47 pruebas aprobadas**, sin fallos ni omitidas (`tmp/auxiliary-sensitive-final-directed.log`). Incluye las cinco del archivo actualizado, las 16 nuevas de cobertura y las 26 de revalidación sensible. No se presenta como una segunda ejecución completa del backend.
- Build y lint backend aprobados.

## Límites y coste

Se añade una consulta breve de identidad por respuesta de estas siete rutas, incluyendo las consultas periódicas de notificaciones. La auditoría auxiliar conserva su agrupación de cinco minutos y sus límites/recuentos por proceso; sigue siendo best effort y no sustituye la auditoría financiera obligatoria. No se afirma capacidad productiva medida ni mejora de rendimiento.

La comprobación es puntual antes de entregar; no puede retirar bytes ya enviados ni garantizar que no haya una revocación inmediatamente después. Los permisos sobre registros siguen dependiendo de cada servicio. El inventario automatizado cubre esos seis controladores, no todas las rutas de autenticación, salud o infraestructura ni la matriz general de permisos.
