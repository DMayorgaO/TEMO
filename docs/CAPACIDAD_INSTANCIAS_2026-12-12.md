# SEG-09D — Cupos de lectura entre procesos

Evaluación local del 12 de diciembre de 2026. Sin despliegue, migraciones ni nuevas dependencias.

## Decisión

Conservar los límites actuales en desarrollo. Cada proceso crea sus propios contadores y su pool. La configuración de render.yaml declara un servicio temo-api con DATABASE_POOL_MAX de 5 y arranque de un proceso Node por ejecución. No especifica el número efectivo de réplicas ni el solapamiento durante una publicación. Un servicio declarado no demuestra una única instancia en producción.

No se activa un coordinador externo. Si se confirma un único proceso sin solapamiento, los contadores actuales cubren las lecturas concurrentes mientras ese proceso vive. Reiniciar borra las ventanas de exportación. Si se necesitan cuotas globales incluso entre reinicios o hay procesos simultáneos, los contadores actuales son insuficientes para garantizar esas cuotas.

## Resultados

| Procesos simultáneos | Reportes totales | Reportes del mismo usuario | Exportaciones simultáneas del mismo usuario | Exportaciones por usuario sumando una ventana por proceso | Máximo de conexiones de API según archivo |
|---:|---:|---:|---:|---:|---:|
| 1 | 16 | 4 | 2 | 30 | 5 |
| 2 | 32 | 8 | 4 | 60 | 10 |
| 3 | 48 | 12 | 6 | 90 | 15 |

Las exportaciones consumen también un cupo general. Las ventanas individuales duran 60 segundos desde la apertura de cada contador y no están sincronizadas. La tabla muestra escenarios de admisión con tráfico repartido. No mide consultas por segundo, sesiones de PostgreSQL detrás del pooler ni capacidad financiera. Las operaciones de caja no consumen estos cupos, aunque comparten recursos de infraestructura.

Dos procesos Node distintos ejecutaron Nest en puertos efímeros de loopback, con controladores sintéticos y los dos interceptores reales. Una barrera mantuvo 16 solicitudes abiertas por proceso simultáneamente. Cada uno admitió cuatro del mismo usuario, incluidas dos exportaciones. Al exceder cada límite respondió 429 antes de invocar el controlador. La ruta sintética de escritura siguió respondiendo 201. Ambos liberaron sus cupos y rechazaron la exportación 31 de la ventana individual. Este ensayo no utiliza dinero ni proveedores. La fila de tres procesos es una proyección.

## Reproducción

Tras compilar backend, ejecutar desde la raíz con el Node portable del proyecto.

- `node scripts/check-report-capacity.cjs 1` calcula un escenario de un proceso.
- `node scripts/check-report-capacity.cjs 1 1` añade un proceso temporal durante un despliegue. El segundo argumento es opcional. El cálculo solo consulta el archivo local y la política compilada.
- `node --test backend/tests/report-multi-process.test.cjs` verifica las proyecciones, las configuraciones inválidas y la simultaneidad entre procesos.

Se centralizaron los valores que usan ambos interceptores y la herramienta en report-workload-policy.ts. No se cambiaron valores ni rutas. Compilación y lint correctos. 32 pruebas dirigidas aprobadas sin omisiones, incluidas las de desconexión, permisos de consulta y exportación, saturación y recuperación.

## Antes de aumentar instancias

1. Registrar el número real de procesos por réplica, las réplicas máximas y las que pueden coexistir durante un relevo. Confirmar el pool efectivo y el presupuesto de conexiones disponibles después de reservar capacidad para administración y otros servicios. No sumar conexiones de cliente como si todas fueran sesiones directas del servidor.
2. Si se requiere límite global, ensayar en aislamiento un contador compartido con reserva atómica por actor y servicio, identificador por solicitud, vencimiento, renovación y liberación idempotente. Conservar topes locales. Evitar retener una conexión de PostgreSQL por cada cupo mientras la consulta espera otra.
3. Probar distribución desigual, reinicio, caída del coordinador, doble liberación y cancelación. Ante indisponibilidad del coordinador, si se exige un techo estricto, rechazar temporalmente solo los reportes sujetos a ese techo. Mantener la autorización y auditoría de las operaciones de caja.
4. Comparar p95, saturación del pool, espera de escrituras, errores y consumo junto a los escenarios SEG-09A/B. Resolver sobre evidencia si se adopta coordinación adicional. No se ha comprobado el despliegue real ni contratado un servicio.
