# SEG-02D — Turnos y traspasos

Fecha: 2026-12-02. Terminado en desarrollo para este alcance, sin publicación. SEG-02 integral permanece Avanzado.

## Alcance añadido

`backend/tests/financial-http-scope.test.cjs` incorpora **196 casos** HTTP con servicios y SQL reales:

- 48 propuestas: seis actores, cuatro estados de origen y modos CON_CIERRE/EN_REVISION.
- 36 resoluciones: seis actores, aceptar/rechazar/cancelar y ambos modos.
- 24 solicitudes de cierre: seis actores y cuatro estados.
- 24 cancelaciones/rechazos de cierre: seis actores, origen abierto/en revisión y ambas acciones.
- 16 revalidaciones al aceptar: receptor sin asignación, inactivo, con rol cambiado o turno preparado; resumen cambiado, propuesta vencida, emisor inactivo o sesión del receptor revocada. Ambos modos.
- 24 cierres administrativos: seis actores y cuatro estados, conteo NIO/USD.
- 24 casos de candidatos/vista previa: seis actores y cuatro estados; dos peticiones por caso, rechazo o lista vacía fuera del alcance y ninguna escritura.

Los actores son Administrador, propietario, compañero con turno abierto, cajero de otra sucursal, Transferista y receptor disponible sin turno. El receptor se añade al final del fixture, conservando intactas las matrices anteriores.

## Comportamiento verificado

Solo el cajero propietario propone desde su turno ABIERTO. Una propuesta no cambia fondos ni crea el destino; su reenvío no duplica propuesta ni auditoría. El receptor designado acepta o rechaza; el emisor cancela. Administrador y Transferista no reemplazan estos actores; otro cajero no puede resolver la solicitud.

Aceptar crea un único turno ABIERTO del receptor, conservando sucursal, caja y conteo por moneda/denominación. El origen termina CERRADO o EN_REVISION según el modo. Repetir la aceptación no crea otro turno ni vuelve a auditar. Rechazar/cancelar conserva turnos, arqueos y saldos. La indisponibilidad o revocación comprobadas antes de aceptar rechazan sin cambios parciales.

Solo el propietario solicita cierre; una solicitud bloquea su modificación de arqueo. Cancelación del propietario o rechazo administrativo libera las correcciones y conserva EN_REVISION cuando corresponde. Se verifica que las correcciones posteriores no alteran el efectivo de otros turnos.

El cierre administrativo acepta ABIERTO/PENDIENTE_APROBACION/EN_REVISION, registra por separado NIO y USD, el cambio y la identidad de cierre, y rechaza un turno ya cerrado. Los demás actores no pueden cerrar como Administrador. Los cuatro estados se construyen dentro de savepoints; las solicitudes/cancelaciones y los traspasos se ejecutan por sus rutas reales.

Los rechazos comparan turnos, arqueos, denominaciones, saldos de cuentas, solicitudes, traspasos, notificaciones y contador de auditoría de los actores del fixture. No se cambió código de aplicación: no se demostró un fallo que exigiera modificar las reglas existentes.

## Verificación

- Matriz final: **1.026 aprobadas**, cero fallos/omisiones, en preview normal y con rol SQL restringido; **1.672 solicitudes HTTP** por ejecución. Regresión: **61 aprobadas**, cero fallos/omisiones. Selección total: **1.087 comprobaciones distintas**, sin sumar repeticiones como casos nuevos.
- Compilación y lint completos correctos. Inventario de rutas conforme; advertencia existente de tamaño de bundle conservada.
- Regresión seleccionada: `shifts-http-permissions`, `shift-submission-lock`, `shift-read-boundary`, `shift-mutation-boundary`, `shift-handovers`, `shift-handover-concurrency`.
- Logs privados: `tmp/seg02d-final.log`, `tmp/seg02d-restricted-final.log`, `tmp/seg02d-regression.log`, `tmp/seg02d-build.log`, `tmp/seg02d-lint.log`.

La regresión existente cubre permisos/contratos de los 26 manejadores HTTP (servicios simulados en esa prueba), bloqueo de operaciones financieras enviadas, recuperación de arqueos inicializados al leer, revalidación bajo bloqueo, MFA administrativo, fallos de auditoría/notificación, cierre de otro día, revisión con operaciones independientes y competencia entre conexiones reales por el mismo receptor/aceptación. Se distingue esa cobertura de las nuevas combinaciones SQL: el número de casos nuevos no incluye aserciones internas de la regresión.

## Límites y continuación

Los tokens identifican actores sintéticos; no es prueba de criptografía de login ni de todos los interceptores globales. La matriz revierte todos sus escenarios mediante savepoints y rollback exterior; las pruebas concurrentes usan su limpieza específica en preview loopback. No se usó producción ni se repitió toda la suite del proyecto.

Las combinaciones nuevas no agotan ANULADO/PENDIENTE_APERTURA ni la matriz de creación y apertura preparada; tampoco acreditan HEAD a partir de GET. Las pruebas previas de apertura preparada/edición histórica y concurrencia se referencian por su alcance. Notificaciones, consultas de panel/exportaciones y variantes de permisos pendientes se deben conciliar en SEG-02F antes de cerrar SEG-02 integral.

Siguiente: **SEG-02E — Catálogos y Directorio**. No publicar por esta instrucción de avance.
