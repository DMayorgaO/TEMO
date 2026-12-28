# SEG-07D.1 — Borradores de transferencias nuevas

## Uso

En Transferencias, abrir Agregar y elegir el turno correspondiente. Cuando TEMO encuentra un borrador del usuario para ese turno, pulsar Recuperar y revisar moneda, efectivo, cuenta, dirección, descripción y saldos. Solo Guardar registra la operación. Cambiar de turno confirma primero el borrador actual y abre el otro turno por separado. El descarte requiere confirmación.

El guardado conserva la última versión confirmada durante un máximo de dos horas desde su creación. Una interrupción antes de ver «Borrador protegido» puede perder los cambios recientes. Si falla el guardado del borrador, se detiene el envío financiero. Una respuesta financiera incierta conserva la referencia para un reintento manual. Revisar siempre el listado antes de iniciar otra operación.

## Alcance y controles

La ruta POST /api/transfers/draft comprueba identidad, versión y rol. El cajero registra egresos de efectivo de su turno. Jefa y Transferista pueden trabajar en otros turnos disponibles y con cuentas digitales. La autorización de recuperación valida el turno, y el servicio financiero mantiene la validación definitiva al enviar. La lectura queda auditada sin el contenido. El cifrado autentica el tipo de formulario por separado.

La migración 058 se ensayó en PostgreSQL desechable antes de aplicarla a temo_preview. Mantiene los borradores anteriores como LOTE, separa la unicidad por tipo y agrega limpieza al confirmar CREAR_TRANSFERENCIA. No modifica la 057. El perfil de tabla de 057 sigue vigente. El lanzador utiliza la misma clave privada de desarrollo. No se incluyen secretos en la web.

No se debe habilitar la versión nueva de API sin la migración. Para una publicación posterior preparar respaldo verificado, permisos y despliegue coordinado. Una reversión al índice anterior requiere revisar la coexistencia de borradores por turno. No eliminar borradores automáticamente para revertir.

Quedan fuera las ediciones, anulaciones y liquidaciones independientes. Los ensayos de navegador interceptan la API. La validación con una sesión real queda pendiente. Sin publicación.