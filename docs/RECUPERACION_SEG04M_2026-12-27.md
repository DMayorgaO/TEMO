# SEG-04M · Edición, anulación y decisión de entrega

27 de diciembre de 2026 · Desarrollo, sin intervención en producción

## Evidencia

Usar la preparación de [SEG-04L](RECUPERACION_SEG04L_2026-12-27.md) con TEMO_TEST_TRANSFER_EFFECTS=1 y comprobar que se ejecutan los cuatro casos SEG04M. PostgreSQL 18 desechable en 55439, turno sintético, servicio TransfersService con temo_api. 77 pruebas aprobadas sin omisiones ni fallos.

En NIO y USD se creó un ingreso de una pieza de 100 y se sustituyó por tres de 50. Un intento de convertirlo en egreso sin fondos se revirtió sin perder el conteo ni el movimiento original. La anulación de la edición válida devolvió el arqueo a cero. En ambas monedas se pasó de ingreso BAC de 100 a egreso PEX de 150 y se anuló. Se verificaron los movimientos por cuenta y dirección, sin evaluar aquí la interfaz de saldos.

Se contrastaron original, reverso, reemplazo y reverso final, avance de versiones, autoría, estado, recibos, auditorías anterior y posterior y conservación de avisos. Reintentos idénticos recuperaron el resultado. Solicitudes con versión antigua o referencia reutilizada con datos distintos devolvieron conflicto. Son casos secuenciales. No se implementó recuperación automática ni se atribuyen estos ensayos al entorno real.

En el simulacro independiente de volumen la copia contenía 100 000 de 100 001 confirmadas. La fase local duró 12,855 segundos. Se detectó la ausencia posterior al corte sin reproducirla. Siguen abiertos los objetivos de cero pérdida y reapertura en quince minutos.

## Decisión de entrega

No publicar el paquete completo todavía. Revisar la [propuesta compatible](CANDIDATO_SEG13A_2026-12-13.md) sobre una revisión limpia actualizada y repetir el control de candidato y recorridos de navegador. La [validación anterior](VALIDACION_INTEGRAL_2026-12-26.md) corresponde a otra revisión. Mantener fuera gastos internos, secretos y datos privados.

- Antes de publicar comprobar referencias remotas, estado real del esquema, rol SQL efectivo y TLS desde Render según [SEG-13D](VERIFICACION_SEG13D_2026-12-13.md). Coordinar revisión independiente, pausa, respaldo verificado y retorno con autorización nueva.
- Evaluar API y web con VITE_BATCH_DRAFTS=0 y protección temporal. Para persistencia comprobar 057 a 060, permisos y disparadores, clave privada BATCH_DRAFT_KEY independiente y recompilación con VITE_BATCH_DRAFTS=1. AUTH_TOKEN_HOURS ausente usa 13 horas por defecto en el código actual.
- Aislar la activación de las ocho copias diarias. Validar lector restringido, programación real, R2 privado, custodia de claves, avisos y restauración externa. El ensayo con almacenamiento simulado no acredita operación externa.

## Próximo paso

SEG-13E. Consolidar un candidato local de API y web en modo compatible y verificar diferencias desde la última validación integral. Mantener abierta la recuperación integral de SEG-04 y las comprobaciones externas pendientes.
