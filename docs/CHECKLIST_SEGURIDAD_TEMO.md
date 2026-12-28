# Seguridad TEMO: contexto y checklist

Actualizado: 2026-12-27. Referencia local privada: INFORME_SEGURIDAD_TEMO_2026-10-06.md (no publicado).

## Estado consolidado al 12 de diciembre de 2026

Este corte separa lo que está publicado de lo verificado en desarrollo. Las casillas históricas posteriores describen el alcance de su fecha. Una casilla local marcada no implica publicación.

### Producción comprobada

- [x] Consulta pública de solo lectura del 12 de diciembre. La API informó revisión `608d10d163533b5f7849ff534e2a50a63d52b3a2`, estado y base de datos correctos. La web respondió 200. Los SHA-256 del JS y CSS principales coinciden con el [despliegue del 23 de noviembre](DESPLIEGUE_2026-11-23.md). El commit posterior `10c0dee` es documental.
- [x] El [paquete publicado](CANDIDATO_PRODUCCION_2026-11-23.md) incluye controles de sesión, permisos y MFA, recuperación vinculada a la cuenta, validaciones dentro de operaciones sensibles, auditoría financiera obligatoria, controles de consultas y exportaciones, y recibos de Directorio contra duplicados.
- [x] Funciones publicadas según los registros de noviembre. [Liquidación entre monedas y corrección del cálculo de Arqueo](DESPLIEGUE_2026-11-05.md), botón D desde el primer depósito en NIO pagado con USD, Directorio reordenable, copiado, alertas de saldo y diferencias de turnos históricos.
- [x] Último esquema documentado al publicar, 56 migraciones verificadas. La consulta pública de hoy no inspeccionó el esquema, las variables de Render ni los flujos autenticados.

### Desarrollo y laboratorio sin publicación

| Bloques | Trabajo comprobado | Límite |
| --- | --- | --- |
| SEG-00 a 02 | Seguimiento, inventario de 82 rutas y 38 HEAD, matriz de permisos y concurrencia | La ampliación permanece local |
| SEG-03 a 05 | Ensayo de rol SQL restringido, recuperación cifrada y alertas locales | Faltan validaciones externas y responsables |
| SEG-06 y 07 | Conciliación tras interrupciones, diagnóstico por turno y borradores cifrados de transacciones, transferencias, ediciones y liquidaciones | Migraciones 057 a 060 locales. Falta validar recuperación con sesión real |
| SEG-08 y 09 | TLS, orígenes, proveedores, correo, piloto diseñado, paginación de Pendientes, cancelación y límites de consultas | Las mediciones locales no acreditan capacidad real |
| SEG-10 | Sesiones individuales, revocación, avisos de acceso, reautenticación y cookies con protección CSRF | Laboratorio y maqueta. El mecanismo habitual se conserva |
| SEG-11 | [Control de entrega local](ENTREGA_REPRODUCIBLE_2026-12-12.md), 70 pruebas backend y nueve frontend. Cero avisos de ejecución y dos bajos en el conjunto completo durante el ensayo | Sin candidato aprobado. El control no intercepta publicaciones manuales |

- [x] [Sesión, Panel General y cierre](PANEL_SESION_CIERRE_2026-11-29.md) en desarrollo. Sesión predeterminada de 13 horas, avisos a 15 y 5 minutos, borrador temporal, fecha general, diferencias por cajero y sucursal, pendientes con pagados opcionales y advertencia de diferencia sin registrar. El código publicado usa 8 horas por defecto. El valor efectivo de Render requiere confirmación.

- [x] [Cobros administrativos fuera de caja](COBROS_ADMINISTRATIVOS_2026-12-12.md) verificados en desarrollo. Sin publicación.

### Pendientes de cierre

- [x] SEG-12A. [Simulacros locales y matriz de revisión](SIMULACROS_SEG12_2026-12-13.md). 71 pruebas aprobadas, compilación y lint correctos. Sin publicación.
- [x] SEG-12B. [Recuperación administrativa y evidencias](RECUPERACION_SEG12B_2026-12-13.md) terminadas en desarrollo. 238 pruebas backend y dos recorridos en Edge aprobados. Sin publicación. Cierre de sesiones anteriores al recuperar con código de reserva y conservación de borradores vigentes sin ampliar permisos ni plazos.
- [x] SEG-12C. [Guion, acta y alcance de revisión](SIMULACRO_SEG12C_2026-12-26.md) preparados en desarrollo. Copia local de 623 archivos verificada. Sin envío ni publicación.
- [ ] SEG-12 externo. Confirmar responsables, probar comunicación y bloqueo alternativo y acordar alcance y autorización de la revisión independiente.
- [x] SEG-13A. [Propuesta y ensayo local](CANDIDATO_SEG13A_2026-12-13.md) terminados. 057 a 060 pendientes en producción. Dos compilaciones limpias idénticas. Sin publicación.
- [x] SEG-13B. [Compatibilidad y controles locales](CANDIDATO_SEG13B_2026-12-13.md) terminados. Retorno directo desaconsejado tras cobros administrativos. Sin publicación.
- [x] SEG-11 y SEG-13C. [Validación integral del candidato](VALIDACION_INTEGRAL_2026-12-26.md) terminada en desarrollo el 26 de diciembre. Coincidieron los 255 archivos compilados. Pasaron 20 recorridos de navegador y ambas auditorías de dependencias quedaron sin alertas. Sin publicación.
- [x] SEG-13C. [Candidato aislado](CANDIDATO_SEG13C_2026-12-13.md) aprobado en el control local de entrega. 255 artefactos coincidentes y siete recorridos aprobados. Sin publicación.
- [x] SEG-13D. [Diagnóstico de permisos y TLS](VERIFICACION_SEG13D_2026-12-13.md) preparado en desarrollo. 24 pruebas aprobadas. La cuenta de mantenimiento no cumple el perfil restringido. Pendiente verificar el rol efectivo desde el servicio.
- [x] Evidencia parcial de SEG-13D. El titular confirma SSL de cliente en Render, sin AUTH_TOKEN_HOURS ni BATCH_DRAFT_KEY. Supabase muestra solo postgres como rol del proyecto y SSL obligatorio desactivado. El titular confirmó MFA personal en Render y Supabase y el prefijo postgres. en el usuario de conexión de la API. Priorizar la separación del rol administrativo y el de ejecución (SEG-03D).
- [x] SEG-03D. [Preparación de temo_api](TEMO_API_SEG03D_2026-12-17.md) ensayada en desarrollo. 2.856 pruebas aprobadas. Sin cuenta permanente ni publicación.
- [ ] SEG-13D y SEG-03D. Comparar inventario y validar permisos efectivos en el proveedor, TLS desde Render, SSL obligatorio y evidencias restantes de proveedores.
- [x] SEG-04C. Evidencia del titular del 26 de diciembre de 2026. Siete copias físicas diarias visibles del 20 al 26. Última visible a las 08:24:34 de Managua. PITR disponible e inactivo. Los objetos de Storage quedan fuera. Según la [documentación de Supabase](https://supabase.com/docs/guides/platform/backups), incluso PITR contempla hasta dos minutos de pérdida. Falta acreditar continuidad de los confirmados y reapertura en 900 segundos.
- [ ] SEG-04C. El 26 de diciembre se verificaron por captura 134,5 MB de base, 0,39 GB de disco usado de 2 GB y Storage sin buckets visibles. La tarea semanal local del 20 devolvió 0x800710E0 sin copia nueva. Última copia visible del 13 con SHA-256 coincidente, sin ensayo de restauración en esta revisión. Historial operativo de Windows deshabilitado. Causa sin confirmar. Verificar nueva copia, alerta de omisión y restauración aislada.
- [x] SEG-04D. [Propuesta B de ocho copias](RESPALDOS_SEG04D_2026-12-26.md) ensayada en desarrollo. 31 pruebas aprobadas. Almacenamiento simulado, sin programación real ni publicación.
- [x] SEG-04E. [Cuenta de lectura y servicio S3 local](RESPALDOS_SEG04E_2026-12-26.md) verificados en laboratorio. Último respaldo a las 20:00 de Managua. 36 pruebas aprobadas. Sin cambios en proveedores.
- [x] SEG-04F. [Supervisión de respaldos](RESPALDOS_SEG04F_2026-12-26.md) verificada en laboratorio. 49 pruebas aprobadas. Alertas locales sin envío externo ni programación.
- [x] SEG-04G. [Avisos, acuses y escalamiento](RESPALDOS_SEG04G_2026-12-26.md) verificados con buzón local. 83 pruebas aprobadas. Sin envío real ni publicación.
- [x] SEG-04H. [Reinicio del monitor y avisos operativos](RESPALDOS_SEG04H_2026-12-26.md) verificados en desarrollo. Se recuperan fechas omitidas, se conservan acuses y se limitan envíos. Corregidos los avisos de traspaso y la aceptación de resúmenes. Sin publicación.
- [x] SEG-04J. [Confirmaciones y conciliación](RECUPERACION_SEG04J_2026-12-27.md) con nuevas conexiones al origen bloqueadas. 63 pruebas aprobadas. Una ausencia detectada sin reenvío. Clave y huellas en memoria durante el ensayo.
- [x] SEG-04K. [Reinicio y custodia simulada](RECUPERACION_SEG04K_2026-12-27.md). 72 pruebas aprobadas. Se rechazaron copias incompletas y antiguas con el registro de control intacto. Falta custodia externa.
- [x] SEG-04L. [Efectos de creación de transferencias](RECUPERACION_SEG04L_2026-12-27.md). 73 pruebas aprobadas. 12 escenarios y 120 variantes rechazadas en laboratorio. Reconstrucción pendiente.
- [x] SEG-04M. [Edición, anulación y decisión de entrega](RECUPERACION_SEG04M_2026-12-27.md). 77 pruebas aprobadas. Reversos y versiones comprobados en laboratorio. Publicación y recuperación integral pendientes.
- [x] SEG-13E. [Candidato compatible verificado](CANDIDATO_SEG13E_2026-12-27.md). Copia aislada de 654 archivos, 255 artefactos coincidentes, 22 recorridos de navegador aprobados. Persistencia y respaldos externos sin activar.
- [x] SEG-13F. [Entrega y retorno](ENTREGA_SEG13F_2026-12-27.md) preparados en laboratorio. Paquete local 5898f4f verificado e importado. Pendientes las comprobaciones externas y la autorización.
- [ ] SEG-13G. Ensayar esquema e historial en una sola transaccion. Siguen abiertos los controles externos.
- [x] SEG-04I. [Ensayo por volumen y conciliación](RECUPERACION_SEG04I_2026-12-27.md) terminado en desarrollo. 100 000 transferencias recuperadas al corte. Una confirmada posterior ausente. Fase local de 11,899 s. Pérdida cero incumplida en el escenario y reapertura en quince minutos sin demostrar.
- [ ] SEG-04. Verificar cobertura de confirmaciones posteriores, persistencia independiente, entrega y acuse reales, custodia y ensayo integral con destino autorizado.
- [ ] SEG-03D, 04B y 05B. Comprobar el rol efectivo de API y la separación de migraciones, demostrar pérdida cero de confirmados y reapertura en un máximo de 15 minutos, probar copia independiente y definir retención, centralización y recepción externa de alertas.
- [ ] SEG-06 a 09. Verificar escenarios especiales de cierre y recuperación con sesión real. Completar evidencia de TLS desde Render, proveedores, proxy, DNS, correo y equipos. Medir capacidad, latencia de Transacciones, pool y límites entre instancias en un entorno representativo.
- [ ] SEG-10 y 11. Resolver aislamiento de cuentas por pestaña, confirmar avisos y retención, decidir integración de sesiones individuales y exigir controles de entrega en el proveedor. Auditoría del candidato del 26 de diciembre sin alertas. Repetir ante cambios.
- [ ] SEG-13. Seleccionar cambios compatibles, revisar migraciones y retorno, preparar respaldo restaurable, repetir regresión y obtener autorización nueva antes de publicar. Comprobar versión y flujos acordados tras la entrega.
- [ ] Al finalizar SEG-14, recordar al titular la nueva auditoría profunda de seguridad y evaluar mejoras adicionales. El aviso no autoriza pruebas ni publicaciones.
- [x] SEG-14A. [Revisión de los 13 bloques y mantenimiento propuesto](REVISION_SEG14A_2026-12-26.md). El titular fijó para SEG-04 pérdida cero de movimientos confirmados y reapertura en 15 minutos como máximo. Cumplimiento sin demostrar.
- [ ] SEG-14. Conciliar hallazgos y excepciones y asignar responsables y periodicidad de mantenimiento.

## Seguimiento operativo vigente

La [RUTA_SEGURIDAD_TEMO.md](RUTA_SEGURIDAD_TEMO.md) es el punto de entrada para «avanzar con el siguiente». Consultarla al iniciar y actualizarla al terminar cada bloque, junto con este checklist y su evidencia. Define prioridades, criterios de cierre, dependencias y estados: Pendiente, En curso, Avanzado, Terminado en desarrollo, Por validar externamente, Bloqueado, Cerrado y No aplica. Publicación se registra por separado.

- [x] SEG-00: ruta y seguimiento creados el 2026-12-01; solo documentación.
- [x] SEG-01 terminado en desarrollo: 9 controladores, 82 rutas declaradas y 38 HEAD implícitos; inventario revisado, 1.200 decisiones de guards y verificación obligatoria al compilar. Siete pruebas nuevas y 21 dirigidas aprobadas. Build/lint correctos. Regresión general 692/693; fallo de arranque aislado, archivo repetido 9/9 sin cambios. [Inventario](INVENTARIO_RUTAS_SEGURIDAD.md) y [evidencia/límites](SEGURIDAD_INVENTARIO_RUTAS_2026-12-01.md).
- [x] SEG-02A1 terminado en desarrollo: 43 casos nuevos de permisos de edición/anulación de transferencias NIO; 55 comprobaciones de matriz aprobadas y repetidas con rol SQL restringido, más 28 regresiones relacionadas aprobadas. Build/lint correctos; sin cambios de lógica ni publicación. [Evidencia](SEGURIDAD_MATRIZ_TRANSFERENCIAS_2026-12-02.md).
- [x] SEG-02A2 terminado en desarrollo: 256 casos nuevos; matriz final 311 aprobadas en preview normal/restringido y 17 regresiones relacionadas aprobadas. USD, creación/contexto y cuentas por moneda/sucursal/estado, con globales permitidas. Build/lint correctos. [Evidencia y límites](SEGURIDAD_TRANSFERENCIAS_USD_CONTEXTO_2026-12-02.md). Sin cambios productivos.
- [x] SEG-02B terminado en desarrollo: 248 casos nuevos; 559 comprobaciones acumuladas en preview normal/restringido y 20 regresiones aprobadas. Edición/anulación individual y grupal, correcciones históricas, miembros manipulados y creación con userId ajeno. Build/lint correctos; no se modificó lógica de aplicación ni producción. [Evidencia y límites](SEGURIDAD_TRANSACCIONES_GRUPOS_2026-12-02.md).
- [x] SEG-02C terminado en desarrollo: 271 casos nuevos, matriz 830 aprobada en normal/restringido y 23 regresiones (853 distintas). Pagos individuales/efectivo/digital/mixto, reaperturas, lotes incompatibles y compensaciones entre monedas con tasas normal/preferencial. Build/lint correctos, sin cambios de lógica ni producción. [Evidencia y límites](SEGURIDAD_PENDIENTES_LIQUIDACIONES_2026-12-02.md).
- [x] SEG-02D terminado en desarrollo: 196 casos nuevos, matriz 1.026 normal/restringida y 61 regresiones aprobadas. Traspasos, solicitudes/liberación de cierre, receptor revalidado y cierre administrativo; conservación de fondos y aceptación única. Build/lint correctos, sin cambios de lógica ni producción. [Evidencia y límites](SEGURIDAD_TURNOS_TRASPASOS_2026-12-02.md).
- [x] SEG-02E terminado en desarrollo: 247 casos nuevos, matriz 1.273 normal/restringida y 78 regresiones aprobadas (1.351 distintas). Directorio: alcance compartido, orden, versiones y recibos; catálogos: permisos, identidad y MFA. Build/lint correctos; sin cambios de lógica ni producción. [Evidencia y límites](SEGURIDAD_CATALOGOS_DIRECTORIO_2026-12-03.md).
- [x] SEG-02F1 terminado en desarrollo: 44 subcasos HTTP GET/HEAD y 80 de autorización/auditoría de exportación; 156 comprobaciones normal/repetición restringida y 64 regresiones aprobadas. Build/lint correctos, lógica y producción conservadas. [Evidencia y límites](SEGURIDAD_ENTREGA_EXPORTACIONES_2026-12-05.md).
- [x] SEG-02F2 terminado en desarrollo: ocho manejadores de autenticación reales y GET/HEAD, 137 comprobaciones normal/restringidas y 77 regresiones aprobadas; build/lint correctos. Sin cambio de lógica ni publicación. [Evidencia y límites](SEGURIDAD_AUTENTICACION_HTTP_2026-12-05.md).
- [x] SEG-02F3 terminado en desarrollo: 35 lecturas GET/HEAD y seis manejadores de exportación reales; 663 comprobaciones normal/restringidas y 59 regresiones aprobadas. Revocación tardía, selecciones, filtros/totales y auditoría; build/lint correctos. [Evidencia y límites](SEGURIDAD_LECTURAS_EXPORTACIONES_HTTP_2026-12-06.md). Sin publicación.
- [x] SEG-02F4A terminado en desarrollo: ocho rutas contrastadas, ABONADO/VENCIDO en ambas monedas y turnos no operativos; 258 comprobaciones normal/restringidas y 125 regresiones (383 distintas). Build/lint correctos. [Evidencia y pendientes concretos](SEGURIDAD_RUTAS_VARIANTES_2026-12-07.md). Sin publicación.
- [x] F4B prioridad 1 terminada en desarrollo: carrera de asignación/estado corregida en creación/edición de transferencias, 35 comprobaciones normal/restringidas y selección amplia 1.362 aprobadas; build/lint correctos. [Evidencia y límites](SEGURIDAD_ASIGNACIONES_TRANSFERENCIAS_2026-12-09.md). Sin publicación.
- [x] F4B prioridad 2 terminada en desarrollo: conversiones/reversión SQL con vuelto, tasas normal/D y conservación de abonos; 9 comprobaciones normal/restringidas y 1.304 regresiones aprobadas, build/lint correctos. [Evidencia y límites](SEGURIDAD_CONVERSIONES_VUELTO_SQL_2026-12-09.md). Sin cambios de lógica ni publicación.
- [x] SEG-02/F4/F4B terminados en desarrollo para el alcance documentado. F4B-3 corrige apertura preparada y concilia variantes: 538 comprobaciones normal/restringidas, 1.416 regresiones y siete de inventario aprobadas; build/lint correctos. [Evidencia y límites](SEGURIDAD_CONCILIACION_RUTAS_2026-12-10.md). 82 rutas + 38 HEAD; sin publicación.
- [x] SEG-03A: diagnóstico efectivo de privilegios SQL corregido (columnas, propietarios activables y roles predefinidos); 27 comprobaciones y limpieza 14/14, build/lint aprobados. [Evidencia y límites](SEGURIDAD_PRIVILEGIOS_SQL_2026-12-11.md). Solo preview, sin grants persistentes ni publicación.
- [x] SEG-03B terminado en desarrollo: perfil explícito por objeto, permisos prohibidos y cambios de inventario/funciones comprobados; 2.638 comprobaciones distintas aprobadas, limpieza 23/23, build/lint correctos. [Evidencia y matriz](SEGURIDAD_PERFIL_SQL_2026-12-11.md). Sin activación de credenciales ni grants persistentes/publicación.
- [x] SEG-06A terminado en desarrollo. [Interrupciones y recibos](SEGURIDAD_INTERRUPCIONES_2026-12-11.md). 22 cortes, 51/51 comprobaciones, build y lint aprobados. Sin publicación.
- [x] SEG-06B terminado en desarrollo. [Reenvío de formularios](SEGURIDAD_REENVIO_FORMULARIOS_2026-12-11.md). Transferencias conserva el cuerpo y separa confirmación de refresco. Cinco suites de navegador, build y lint aprobados. Sin publicación.
- [x] SEG-07A terminado en desarrollo. [Protección de borradores](SEGURIDAD_BORRADORES_2026-12-11.md). Confirmación incompleta y borrado tardío corregidos. Cifrado y conciliación internos ensayados. 19 SQL, 4 frontend y tres recorridos aprobados. Sin persistencia activa ni publicación.
- [x] SEG-07B terminado en desarrollo para [almacenamiento cifrado](SEGURIDAD_ALMACENAMIENTO_BORRADORES_2026-12-11.md). 7 pruebas en instancia desechable y 19 regresiones aprobadas, build y lint correctos. SQL candidato sin activar en preview habitual ni producción.
- [x] SEG-07C terminado en desarrollo. [Recuperación desde pantalla](SEGURIDAD_RECUPERACION_PANTALLA_2026-12-11.md). Migración 057 solo en preview local. 76 pruebas de backend y SQL, 4 de frontend y 4 recorridos aprobados. Sin publicación.
- [x] SEG-07D.1 terminado en desarrollo. [Borradores de transferencias nuevas](SEGURIDAD_BORRADORES_TRANSFERENCIAS_2026-12-11.md). 53 pruebas de backend y SQL, dos recorridos de navegador a ambas resoluciones, compilación y lint aprobados. 058 solo en desarrollo.
- [x] SEG-07D.2 terminado en desarrollo. [Borradores de ediciones](SEGURIDAD_BORRADORES_EDICION_2026-12-11.md). 54 pruebas de backend y SQL, tres recorridos de navegador, compilación y lint aprobados. Migración 059 solo local.
- [x] SEG-07D.3 terminado en desarrollo. [Liquidaciones independientes](SEGURIDAD_BORRADORES_LIQUIDACIONES_2026-12-12.md). 57 pruebas de backend, SQL y lanzador, cinco recorridos con recuperación y cinco de compatibilidad. Migración 060 solo local. Sin publicación.
- [x] SEG-08A terminado en desarrollo. [Pruebas de TLS y CA](SEGURIDAD_TLS_POSTGRES_2026-12-12.md). 23 pruebas aprobadas. Falta la comprobación desde Render y la evidencia del salto interno del pooler. Sin publicación.
- [x] SEG-08B terminado en desarrollo. [Accesos, recuperación y rotación](SEGURIDAD_PROVEEDORES_2026-12-12.md). 23 pruebas de backend y 6 de frontend aprobadas. Las 42 comprobaciones de cuentas siguen pendientes de evidencia externa. Sin publicación.
- [x] SEG-08C terminado en desarrollo. [Dominios, orígenes y proxy](SEGURIDAD_ORIGENES_2026-12-12.md). 20 pruebas aprobadas, compilación y lint correctos. Falta evidencia externa de dominios y proxy. Sin publicación.
- [ ] SEG-08C externo. Verificar configuración efectiva y transición de dominio.
- [x] SEG-08D. [Piloto y respuesta ante pérdida de equipo](SEGURIDAD_DISPOSITIVOS_2026-12-12.md). Diseño terminado, 11 pruebas locales de sesiones aprobadas. Ensayos D1 a D8 pendientes. Sin publicación.
- [ ] SEG-08D externo. Ejecutar y documentar los ocho casos del piloto autorizado.
- [x] SEG-08E. [Recuperación por correo](SEGURIDAD_CORREO_2026-12-12.md). 36 pruebas locales aprobadas. Se mantiene el alcance administrativo. Pendientes entrega real, reenvío y DNS. Sin publicación.
- [ ] SEG-08E externo. Verificar remitente, autenticación del dominio, entrega y soporte.
- [x] SEG-09A. [Medición de capacidad](CAPACIDAD_LOCAL_2026-12-12.md). 80 lecturas sin errores, 12 visitas a Pendientes, dos recorridos de Transacciones y ocho pruebas de límites aprobadas. Sin publicación.
- [x] SEG-09B terminado en desarrollo. [Pendientes paginados](PENDIENTES_PAGINADOS_2026-12-12.md). 80 lecturas sin fallos, pruebas de permisos, totales, selección y exportaciones aprobadas. Sin publicación.
- [x] SEG-09C terminado en desarrollo. [Cancelación de lecturas](CANCELACION_LECTURAS_2026-12-12.md). 726 pruebas aprobadas, compilación y lint correctos. Validación externa del proxy y pooler pendiente. Sin publicación.
- [x] SEG-09D terminado en desarrollo. [Cupos entre procesos](CAPACIDAD_INSTANCIAS_2026-12-12.md). Dos procesos ensayados, 32 pruebas aprobadas. Los contadores siguen siendo locales. Pendiente confirmar topología y capacidad reales. Sin publicación.
- [x] SEG-10A. [Diseño de sesiones individuales](SESIONES_INDIVIDUALES_2026-12-12.md) terminado. 40 pruebas de backend y 9 de frontend sobre controles existentes, dos recorridos de maqueta. Sin activación ni publicación.
- [x] SEG-10B. [Prototipo de sesiones](PROTOTIPO_SESIONES_2026-12-12.md) terminado en aislamiento. Dos procesos Node y PostgreSQL desechable. 192 pruebas backend aprobadas. Sin activación ni publicación.
- [x] SEG-10C. [Cierre y revocación](REVOCACION_SESIONES_2026-12-12.md) terminados en el prototipo aislado. 203 pruebas aprobadas, compilación y lint correctos. Sin activación ni publicación.
- [x] SEG-10D. [Operaciones sensibles y sesiones](SESIONES_OPERACIONES_2026-12-12.md) verificadas en el prototipo aislado. 214 pruebas aprobadas, compilación y lint correctos. Sin activación ni publicación.
- [x] SEG-10E. [Inventario, privacidad, avisos y limpieza](INVENTARIO_SESIONES_2026-12-12.md) terminados en laboratorio y maqueta independiente. 221 pruebas backend, dos frontend y dos recorridos aprobados. Sin activación ni publicación.
- [x] SEG-10F. [Reautenticación y transporte web](TRANSICION_SESIONES_2026-12-12.md) evaluados en laboratorio. 225 pruebas backend, nueve frontend y un recorrido Edge aprobados. Se conserva el transporte actual. Sin publicación.
- [x] SEG-11. [Verificación reproducible de entrega](ENTREGA_REPRODUCIBLE_2026-12-12.md) terminada en desarrollo. 70 pruebas backend y nueve frontend aprobadas. Cero avisos de ejecución y dos bajos en el conjunto completo. Sin candidato aprobado ni publicación.
- [ ] SEG-09. Completar medición integral en infraestructura representativa.
- [x] SEG-06C terminado en desarrollo. [Diagnóstico local por turno](SEGURIDAD_INTEGRIDAD_TURNO_2026-12-11.md). 18/18 en normal y restringido, build y lint correctos. Sin publicación.
- [x] SEG-05A terminado en desarrollo. [Alertas locales](SEGURIDAD_ALERTAS_2026-12-11.md) de captura, accesos y exportaciones. 116/116, build y lint aprobados.
- [x] SEG-05B. [Reintentos y diagnóstico de alertas](ALERTAS_SEG05B_2026-12-26.md) terminados en desarrollo. 120 pruebas backend y un recorrido de componente en dos resoluciones. Sin publicación.
- [x] SEG-05C. [Receptor independiente](ALERTAS_SEG05C_2026-12-26.md) ensayado en laboratorio. 126 pruebas backend y recorrido en Edge en dos resoluciones. Sin entrega externa.
- [x] SEG-05D. [Reinicio del emisor](ALERTAS_SEG05D_2026-12-26.md) ensayado en laboratorio. 132 pruebas backend aprobadas. Sin activación en la API ni publicación.
- [x] SEG-05E. [Capacidad y revisión de alertas agotadas](ALERTAS_SEG05E_2026-12-26.md) verificadas en laboratorio. 135 pruebas backend aprobadas. Sin activación en la API ni publicación.
- [ ] SEG-05. Definir almacenamiento, destino externo, responsables, retención, acceso y acuse humano.
- [x] SEG-04B. [Restauración con borradores y recibos](RECUPERACION_SEG04B_2026-12-17.md) probada en laboratorio. 20 pruebas aprobadas. Pendientes objetivos y simulacro externo.
- [x] SEG-04A terminado en desarrollo. [Simulacro cifrado](SEGURIDAD_RECUPERACION_2026-12-11.md) con 7/7 aprobadas, build y lint correctos. SEG-04B pendiente de objetivos, responsables, copia independiente y recuperación integral.
- [x] SEG-03C terminado en desarrollo. [Conexión dedicada y transición](SEGURIDAD_LOGIN_SQL_2026-12-11.md). 29/29 aprobadas, build y lint correctos. SEG-03D pendiente de autorización y evidencia externa. Sigue SEG-04 en desarrollo. Sin publicación.
- [ ] SEG-03D — Validación externa y separación productiva.

Las secciones inferiores conservan el historial. No sumar casillas antiguas como pendientes actuales ni inferir publicación de pruebas locales: reconciliar con documentos posteriores y con la ruta vigente. «Avanzar» no autoriza despliegues ni cambios productivos.

## Compatibilidad y seguridad de Nest CLI: 2026-12-01 (solo desarrollo)

- [x] CLI fijada en 12.0.15; retiradas las tres alertas moderadas restantes sin overrides incompatibles. Runtime sin cambios de versiones; backend/frontend conservan TypeScript 5.9.3.
- [x] Instalación limpia y árbol completo válidos; dos pruebas nuevas verifican selección del compilador, metadatos, errores de tipos y recompilación automática. Generación en seco, build/lint, 42 pruebas frontend y recuperación de transacción múltiple a ambas resoluciones aprobados.
- [x] Auditoría completa y de ejecución: cero vulnerabilidades conocidas reportadas en esta fecha.
- [x] Regresión general: 686 pruebas backend aprobadas, cero fallos y cero omitidas. API/web locales disponibles con HTTP 200.
- [ ] Sin publicación. Evidencia y límites: [SEGURIDAD_CLI_2026-12-01.md](SEGURIDAD_CLI_2026-12-01.md).

## Herramientas de desarrollo: 2026-12-01 (solo desarrollo)

- [x] Actualizados exclusivamente cross-spawn 7.1.2 y Terser 5.51.4 en lockfile; corregidas las dos alertas nuevas de argumentos batch en Windows y contenido original de mapas de código. Instalación limpia reproducida sin scripts de instalación.
- [x] Dos regresiones nuevas aprobadas, compilación/lint correctos, 42 pruebas frontend y recuperación de transacción múltiple en navegador a ambas resoluciones aprobadas. Desarrollo disponible con datos conservados.
- [x] Auditoría completa: cero críticas/altas y tres moderadas; dependencias de ejecución sin vulnerabilidades conocidas reportadas.
- [x] Regresión general backend: 684 aprobadas, cero fallos y cero omitidas; API/web locales responden HTTP 200 después del reinicio.
- [x] La cadena CLI/glob/minimatch se resolvió posteriormente en el bloque de compatibilidad de CLI de esta fecha. Evidencia inicial y límites: [SEGURIDAD_HERRAMIENTAS_2026-12-01.md](SEGURIDAD_HERRAMIENTAS_2026-12-01.md). Sin publicación ni migración.

## Confirmación del inicio de sesión: 2026-12-01 (solo desarrollo)

- [x] Identidad, rol y enrolamiento administrativo retenidos hasta confirmar acceso/auditoría; token emitido después de COMMIT, conservando trece horas y cambio obligatorio de contraseña.
- [x] Treinta y cuatro comprobaciones nuevas; 59 dirigidas y 29 repetidas con rol SQL restringido aprobadas. Bloqueos concurrentes, ausencia de MFA y rollback de éxito verificados. Build/lint correctos.
- [x] Regresión general: 682 pruebas backend aprobadas, sin fallos ni omitidas.
- [ ] Sin publicación ni migración. Evidencia y límites: [SEGURIDAD_CONFIRMACION_LOGIN_2026-12-01.md](SEGURIDAD_CONFIRMACION_LOGIN_2026-12-01.md).

## Cuenta, sesión y credenciales: 2026-12-01 (solo desarrollo)

- [x] Lectura de sesión rechaza expiración posterior a la consulta y revalida MFA administrativo; contraseña/foto retienen enrolamiento durante escritura y auditoría. Cambio obligatorio, otros perfiles y revocación de cierre conservados.
- [x] Dieciocho comprobaciones nuevas; 58 pruebas dirigidas y 14 repetidas con rol SQL restringido aprobadas. Dos esperas reales entre conexiones verificadas; build/lint correctos.
- [x] Regresión general final: 648 pruebas backend aprobadas; matriz de cuenta y recuperación suman 28 comprobaciones con rol restringido. Recuperación del formulario múltiple comprobada en navegador a ambas resoluciones con APIs sintéticas.
- [ ] Sin publicación ni migración. Evidencia y límites: [SEGURIDAD_CUENTA_SESION_2026-12-01.md](SEGURIDAD_CUENTA_SESION_2026-12-01.md).

## Lecturas sensibles auxiliares: 2026-11-30 (solo desarrollo)

- [x] Siete rutas auxiliares incluidas en revalidación final y auditoría sensible: notificaciones, turnos abiertos/acceso, contexto de transferencias, sucursales, comisiones y diagnóstico. GET/HEAD conservan permisos y contenido autorizado.
- [x] Inventario automático de seis controladores y matriz HTTP/SQL posterior a autenticación: 16 comprobaciones aprobadas y repetidas con rol SQL restringido. Build/lint backend correctos.
- [x] Regresión: 628 de 629 aprobadas inicialmente; expectativa antigua de exclusión de notificaciones actualizada. Comprobación final de los tres archivos afectados: 47 aprobadas, incluyendo agrupación de veinte consultas sin copiar contenido.
- [ ] Sin publicación ni migración. Evidencia y coste: [SEGURIDAD_LECTURAS_AUXILIARES_2026-11-30.md](SEGURIDAD_LECTURAS_AUXILIARES_2026-11-30.md).

## MFA en exportaciones después de esperas: 2026-11-30 (solo desarrollo)

- [x] Corregida carrera reproducida: MFA se vuelve a consultar después de esperar por identidad y se conserva hasta COMMIT; rechazo tardío revierte auditoría y bloquea entrega.
- [x] Cuatro escenarios SQL concurrentes y una prueba de caché nuevos; 18 comprobaciones con rol SQL restringido y siete frontend aprobadas. Build/lint backend correctos.
- [x] Regresión general: 613 pruebas backend aprobadas, sin fallos ni omitidas.
- [ ] Sin publicación ni migración. Evidencia: [SEGURIDAD_MFA_EXPORTACIONES_ESPERAS_2026-11-30.md](SEGURIDAD_MFA_EXPORTACIONES_ESPERAS_2026-11-30.md).

## MFA administrativo en operaciones: 2026-11-30 (solo desarrollo)

- [x] Frontera financiera común revalida y conserva enrolamiento administrativo antes de escribir o recuperar recibos. Incluye transacciones, pendientes, transferencias, Directorio y turnos; cajeros/transferistas sin requisito ni consulta MFA adicional.
- [x] Regresión general de 606 pruebas aprobada; después de añadir dos comprobaciones finales, 78 pruebas dirigidas y 48 con rol SQL restringido aprobadas. Reintentos sin duplicación, conflictos, concurrencia del bloqueo compartido y continuidad del cajero comprobados. Build/lint correctos.
- [ ] Sin publicación ni migración. Evidencia y límites: [SEGURIDAD_MFA_OPERACIONES_2026-11-30.md](SEGURIDAD_MFA_OPERACIONES_2026-11-30.md).

## MFA durante cambios administrativos: 2026-11-30 (solo desarrollo)

- [x] Enrolamiento administrativo revalidado y conservado dentro de la transacción de usuarios, roles, catálogos financieros, restablecimiento y revocación. Mantiene versión exacta, permisos y auditoría atómica.
- [x] Trece comprobaciones nuevas, 73 pruebas dirigidas y 31 repetidas con rol SQL restringido aprobadas; eliminación concurrente comprobada en ambos órdenes. Build/lint backend correctos.
- [x] Regresión general: 592 pruebas backend aprobadas, sin fallos ni omitidas.
- [ ] Sin publicación ni migración. Alcance y límites: [SEGURIDAD_MFA_CATALOGOS_2026-11-30.md](SEGURIDAD_MFA_CATALOGOS_2026-11-30.md).

## Autorización transaccional de exportaciones: 2026-11-30 (solo desarrollo)

- [x] Identidad y auditoría de exportaciones bajo la transacción común: caducidad durante esperas o antes de COMMIT revierte el evento y bloquea entrega. Enrolamiento MFA administrativo revalidado.
- [x] Ocho pruebas nuevas, 26 de regresión dirigida y 18 comprobaciones con rol SQL restringido aprobadas. Orden, formatos, totales, roles y alcance conservados; build/lint correctos.
- [x] Regresión final: 579 pruebas backend y siete pruebas frontend de exportación aprobadas, sin fallos ni omitidas.
- [ ] Sin publicación ni migración. Evidencia y límites: [SEGURIDAD_EXPORTACIONES_TRANSACCIONALES_2026-11-30.md](SEGURIDAD_EXPORTACIONES_TRANSACCIONALES_2026-11-30.md).

## Entrega de consultas sensibles: 2026-11-30 (solo desarrollo)

- [x] Identidad, rol, versión, cambio obligatorio, MFA y caducidad revalidados antes de entregar las lecturas sensibles inventariadas; GET/HEAD protegidos sin alterar el contenido autorizado.
- [x] Auditoría auxiliar de éxito posterior a la aprobación final; fallos de validación no entregan contenido preparado. Escrituras y exportaciones mantienen sus controles propios.
- [x] 26 pruebas nuevas aprobadas; 25 repetidas con rol restringido y una adicional con revocación desde conexión SQL independiente. HTTP y matriz de tres roles comprobados; build/lint correctos.
- [x] Regresión final: 571 pruebas backend aprobadas, sin fallos ni omitidas; recuperación del registro múltiple comprobada en navegador con APIs sintéticas.
- [ ] Sin publicación ni migración. Alcance y límites: [SEGURIDAD_ENTREGA_CONSULTAS_2026-11-30.md](SEGURIDAD_ENTREGA_CONSULTAS_2026-11-30.md).

## Vigencia durante operaciones: 2026-11-30 (solo desarrollo)

- [x] Expiración verificada ligada a un contexto privado por petición; aislamiento concurrente y rutas públicas sin herencia de sesión.
- [x] Vigencia comprobada antes/después de esperar conexión e inicio y antes de COMMIT. Expiración revierte operación/auditoría/recibo; sin repetición automática ni falso error tras confirmación real.
- [x] 28 pruebas dirigidas aprobadas, con pool/bloqueos SQL reales y HTTP concurrente. Build y lint correctos.
- [x] Regresión final: 545 pruebas backend aprobadas, sin fallos ni omitidas; recuperación y liquidaciones comprobadas en navegador con APIs sintéticas. Servicios locales disponibles.
- [ ] Sin publicación ni migración. Alcance y límites: [SEGURIDAD_VIGENCIA_OPERACIONES_2026-11-30.md](SEGURIDAD_VIGENCIA_OPERACIONES_2026-11-30.md).

## Lectura de sesión y caducidad tras espera: 2026-11-29 (solo desarrollo)

- [x] Identidad, rol, versión, permisos activos y requisito MFA del Administrador validados en una sola sentencia; sin caché ni foto en la lectura ligera. Caducidad comprobada otra vez al completar la espera SQL.
- [x] 14 pruebas nuevas aprobadas y repetidas con rol SQL restringido; rechazos por versión, cuenta/rol, usuario y MFA, permisos actuales y cambio obligatorio conservados. Build/lint backend correctos.
- [x] Regresión general: 534 pruebas backend aprobadas, sin fallos ni omitidas.
- [ ] Sin publicación ni migración. Evidencia y alcance: [SEGURIDAD_LECTURA_SESION_2026-11-29.md](SEGURIDAD_LECTURA_SESION_2026-11-29.md).

## Confirmación transaccional: 2026-11-29 (solo desarrollo)

- [x] DatabaseService exige confirmación COMMIT; un rollback silencioso por error SQL capturado no devuelve éxito. Desconexiones durante el trabajo o la confirmación descartan la conexión, conservando el error y sin repetir escrituras.
- [x] 17 comprobaciones dirigidas aprobadas: restricciones, auditoría, timeout, savepoints, restricción diferida, pool y desconexiones. Compilación/lint backend correctos y recorridos de pendientes/recuperación aprobados.
- [x] Regresión general: 520 pruebas backend aprobadas, sin fallos ni omitidas.
- [ ] Sin publicación ni migración. Evidencia y límites: [SEGURIDAD_CONFIRMACION_TRANSACCIONAL_2026-11-29.md](SEGURIDAD_CONFIRMACION_TRANSACCIONAL_2026-11-29.md).

## Capacidad compartida de reportes: 2026-11-29 (solo desarrollo)

- [x] Todas las familias de exportación comparten el techo existente de consultas pesadas; GET/HEAD de Pendientes también protegido. Política única por método y plantilla de ruta, sin limitar escrituras financieras.
- [x] Saturación reproducida por HTTP antes de corregir. 29 pruebas dirigidas y seis repetidas con rol SQL restringido aprobadas; build/lint backend correctos.
- [ ] Sin publicación. Pendientes paginado en desarrollo. Control por proceso ensayado localmente. Faltan topología y capacidad representativas. Evidencia: [SEGURIDAD_CAPACIDAD_REPORTES_2026-11-29.md](SEGURIDAD_CAPACIDAD_REPORTES_2026-11-29.md).

## Panel General, sesión y cierre: 2026-11-29 (solo desarrollo)

- [x] Sesión predeterminada de 13 horas y dos avisos (15/5 minutos), conservando inactividad, MFA, revocación y borrador temporal. Sustituye el ajuste anterior de 12 horas.
- [x] Fecha general para resúmenes diarios, diferencias de efectivo por cajero/sucursal y pendientes con pagados opcionales. Monedas separadas, conteos incompletos explícitos y consultas con día de Managua.
- [x] Advertencia en ambos formularios de cierre si queda diferencia sin registrar; cancelar no escribe y confirmar no registra diferencias automáticamente.
- [x] Pruebas SQL, rol restringido, frontend y navegador; detalle en [PANEL_SESION_CIERRE_2026-11-29.md](PANEL_SESION_CIERRE_2026-11-29.md).
- [ ] Sin publicación. Pendiente autorización para desplegar y verificar la configuración efectiva de duración en Render.

## Vencimiento de sesión y borradores: 2026-11-27 (solo desarrollo)

- [x] Diagnóstico de ocho horas respaldado por código y auditoría productiva de solo lectura en tres días; confirmado regreso a login e ingreso matutino por el titular.
- [x] Ampliación posterior solicitada a 12 horas preparada en desarrollo y render.yaml; conserva 30 minutos de inactividad, MFA, revocación, aviso y borrador. Tokens anteriores conservan su vencimiento.
- [x] Aviso previo, recuperación en memoria del registro nuevo por usuario/perfil/turno y conservación de referencia idempotente; sin renovación automática ni reducción de controles de acceso.
- [x] Fallo temporal de red/5xx al comprobar sesión no elimina credenciales; 401 sigue exigiendo autenticación.
- [x] 40 pruebas frontend, seis recorridos de navegador y build/lint aprobados. Prueba de respuesta incierta sin efecto duplicado y sin heredar borrador a otra cuenta.
- [ ] Sin publicación. Recuperación persistente ante recarga/crash y otros formularios siguen pendientes; protección actual limitada a la misma pestaña y dos horas. Evidencia: [SESION_BORRADORES_2026-11-27.md](SESION_BORRADORES_2026-11-27.md).

## Consultas de turnos e inicialización protegida: 2026-11-26 (solo desarrollo)

- [x] Lista de traspasos sin escrituras globales; vencimientos filtrados con reloj efectivo, conservando participantes y Administrador.
- [x] Inicialización excepcional de arqueos bajo transacción: sesión/rol/propietario/estado vigentes, bloqueos de solicitudes, caja actual, monedas ausentes únicamente y auditoría atómica. Conserva conteos existentes y concurrentes.
- [x] 21 pruebas nuevas aprobadas, con dos esperas verificadas entre conexiones SQL independientes. Suite transaccional repetida con rol restringido; concurrencia con rol normal de pruebas.
- [x] Regresión de 498 pruebas backend ejecutada: 497 aprobadas inicialmente y una expectativa antigua de mock corregida; las cuatro pruebas de su archivo se repitieron y aprobaron sin omisiones. 37 frontend y dos recorridos de navegador aprobados; build/lint correctos.
- [ ] Sin publicación ni migración. No cierra todos los permisos ni los controles externos. Evidencia: [SEGURIDAD_CONSULTAS_TURNOS_2026-11-26.md](SEGURIDAD_CONSULTAS_TURNOS_2026-11-26.md).

## Candidato acumulado y seguridad de publicación: 2026-11-23 (publicado)

- [x] Control del árbol candidato mediante SHA-256, base/rama Git, índice y archivos de trabajo; rechaza rutas privadas, secretos conocidos de producción/piloto, enlaces, conflictos y flags que ocultan cambios. Cuatro pruebas nuevas aprobadas.
- [x] Herramientas de lint actualizadas a 8.73.0, instalación limpia y build/lint aprobados. Auditoría runtime sin vulnerabilidades reportadas; tres moderadas de herramientas Nest/glob/minimatch siguen pendientes, sin salto mayor forzado.
- [x] Regresión de 477 backend, 37 frontend y 21 suites de navegador aprobada. Repetición de 79 comprobaciones financieras/Directorio/ámbito/turnos con rol restringido en los casos que lo admiten.
- [x] Respaldo nuevo restaurado y migración 056 ensayada solo en clúster aislado: 62 tablas de datos y siete secuencias intactas; solo el CHECK previsto cambió.
- [x] Preparados artefactos productivos, secuencia de despliegue y retorno. Evidencia: [CANDIDATO_PRODUCCION_2026-11-23.md](CANDIDATO_PRODUCCION_2026-11-23.md).
- [x] Publicado con autorización y pausa: respaldo vigente restaurado, 056 aplicada antes de API/web, revisión y assets comprobados, 16 rechazos anónimos y cabeceras/CORS correctos. Véase [DESPLIEGUE_2026-11-23.md](DESPLIEGUE_2026-11-23.md).
- [ ] Confirmación autenticada del titular, rol efectivo de Render y controles externos pendientes. Las menciones «solo desarrollo» de bloques anteriores describen su estado en la fecha de preparación; el paquete acumulado ya fue publicado.

## Bloqueo de login tras espera: 2026-11-22 (solo desarrollo)

- [x] Estado de bloqueo consultado después de obtener la fila del usuario. Decisiones y penalización con hora actual; se conservan cinco intentos y quince minutos.
- [x] Cinco pruebas nuevas con dos conexiones reales: quinto fallo, vencimiento con contraseña correcta/incorrecta y bloqueo vigente sin prolongarlo ni ejecutar crypt. Tres escenarios reproducidos antes de corregir.
- [x] 18 pruebas dirigidas y regresión de 473 backend/37 frontend aprobadas, sin fallos ni omitidas; compilación y lint correctos.
- [ ] Sin publicación ni migración. Evidencia y límites: [SEGURIDAD_BLOQUEO_LOGIN_2026-11-22.md](SEGURIDAD_BLOQUEO_LOGIN_2026-11-22.md).

## Caducidad tras esperas SQL: 2026-11-22 (solo desarrollo)

- [x] Recuperación rechaza códigos vencidos durante la espera por bloqueos; conserva contraseña, versión, intentos y auditoría de éxito sin cambios.
- [x] Emisión de recuperación y desafíos MFA usa fecha efectiva y vigencia completa; ventanas de intentos y bloqueos MFA usan la hora actual. No se amplían las duraciones ni los límites de intentos.
- [x] Seis pruebas con dos conexiones reales; cuatro escenarios fallaron antes de corregir y pasaron después. Regresión: 468 backend y 37 frontend aprobadas, sin fallos ni omitidas; build/lint correctos.
- [ ] Sin publicación ni migraciones. No verifica sincronización de relojes en infraestructura productiva. Evidencia: [SEGURIDAD_CADUCIDAD_AUTENTICACION_2026-11-22.md](SEGURIDAD_CADUCIDAD_AUTENTICACION_2026-11-22.md).

## Recuperación vinculada al ciclo de acceso: 2026-11-22 (solo desarrollo)

- [x] Códigos de recuperación ligados por HMAC al usuario, versión de sesión y correo de emisión. Revocar sesiones, cerrar sesión o cambiar contraseña/identidad impide reutilizar códigos anteriores.
- [x] Cambiar correo incrementa la versión de sesión; restaurar el correo anterior no reactiva códigos. Ediciones exclusivas de nombres conservan acceso y recuperación.
- [x] 17 pruebas nuevas: rechazo de códigos anteriores, recuperación nueva de un uso, aislamiento entre cuentas, rollback por auditoría y dos carreras con conexiones SQL reales. Casos transaccionales repetidos con rol SQL restringido.
- [x] Regresión: 462 backend y 37 frontend, sin fallos ni omitidas; compilación/lint correctos.
- [ ] Sin publicación ni migración. Al desplegar, los códigos emitidos con el formato anterior deberán solicitarse de nuevo. Evidencia y límites: [SEGURIDAD_RECUPERACION_CICLO_ACCESO_2026-11-22.md](SEGURIDAD_RECUPERACION_CICLO_ACCESO_2026-11-22.md).

## Alcance financiero y día local de pendientes: 2026-11-21 (solo desarrollo)

- [x] Matriz HTTP con SQL real: roles, dos sucursales, cuatro estados de turno, pendientes compartidos, totales filtrados y exportaciones completas/autorizadas.
- [x] Corregida dependencia de la zona horaria SQL al consultar y liquidar/compensar pendientes. Comparaciones explícitas con el día de America/Managua; accesos legítimos conservados.
- [x] 12 pruebas nuevas con 250 solicitudes, repetidas con rol SQL restringido. Casos cercanos a medianoche en UTC, Managua y Tokio; rechazo sin cambios de saldo/estado ni auditoría de éxito.
- [x] Regresión: 445 backend y 37 frontend, sin fallos ni omitidas; navegador de liquidaciones aprobado; compilación/lint correctos.
- [ ] Sin publicación ni migración. No completa la matriz de todos los módulos. Evidencia: [SEGURIDAD_ALCANCE_FINANCIERO_2026-11-21.md](SEGURIDAD_ALCANCE_FINANCIERO_2026-11-21.md).

## Correcciones y cierre de turnos: 2026-11-21 (solo desarrollo)

- [x] Revalidación de estado/propietario con bloqueo de fila dentro de las escrituras. Corrección de cierre vuelve a comprobar traspaso aceptado; arqueos usan la caja vigente al insertar y actualizar.
- [x] 22 pruebas nuevas aprobadas: alcance propio/ajeno en dos sucursales, transiciones tardías, cambio de propietario/caja, rollback por auditoría y cierre concurrente con dos conexiones. Suite con rollback repetida con rol SQL restringido.
- [x] Regresión final: 433 backend, 37 frontend y siete suites de navegador aprobadas; compilación y lint correctos.
- [ ] Sin publicación ni migración. Evidencia y límites: [SEGURIDAD_MUTACIONES_TURNOS_2026-11-21.md](SEGURIDAD_MUTACIONES_TURNOS_2026-11-21.md).

## Políticas explícitas de rutas financieras: 2026-11-20 (solo desarrollo)

- [x] Las 23 rutas de Transacciones, Transferencias y Compras de dólares requieren una política explícita; las rutas nuevas no heredan acceso automáticamente. Conserva roles, sesión y consultas permitidas.
- [x] Matriz HTTP de 337 casos y 27 rechazos de rutas no revisadas aprobados, además de claves heredadas y operaciones de otro módulo. Cuatro pruebas de política y 67 de regresión dirigida, sin fallos ni omitidas; compilación/lint correctos.
- [ ] Sin publicación ni migración nueva. Evidencia y alcance: [SEGURIDAD_POLITICAS_FINANCIERAS_2026-11-20.md](SEGURIDAD_POLITICAS_FINANCIERAS_2026-11-20.md).

## Diferencia histórica de cierre y Directorio: 2026-11-20 (solo desarrollo)

- [x] Detalle de cierre muestra diferencia pendiente NIO y equivalente USD con el cálculo y colores de Arqueo, separada del cambio registrado. Casos positivos, negativos, equilibrados y parciales verificados en ambas resoluciones.
- [x] Cuatro rutas del Directorio con política explícita, versión de sesión y rechazo de consultas adicionales también en escrituras; nuevas rutas sin política rechazadas. Conserva permisos SQL, recibos, versiones y auditoría.
- [x] 23 pruebas dirigidas; regresión final: 409 backend, 37 frontend y siete suites de navegador aprobadas. Compilación/lint correctos; API local disponible.
- [ ] Sin publicación ni migración nueva. Evidencia y límites: [TURNOS_HISTORICOS_SEGURIDAD_DIRECTORIO_2026-11-20.md](TURNOS_HISTORICOS_SEGURIDAD_DIRECTORIO_2026-11-20.md).

## Privacidad y robustez de errores: 2026-11-12 (solo desarrollo)

- [x] Códigos públicos explícitos ligados a su estado HTTP; SQLSTATE acotado en logs. Cuerpos de excepción inesperados o mensajes excesivos usan respuestas seguras y no rompen el filtro.
- [x] Catálogo PostgreSQL sin resolución de claves heredadas. Se conservan conflictos de edición, bloqueo de turno, rechazos del parser, referencias y captura auxiliar de denegaciones.
- [x] Ocho pruebas dirigidas aprobadas, incluido HTTP real, metadatos privados sintéticos y compatibilidad de avisos. No cambia cálculos financieros ni permisos.
- [x] Regresión final: 408 backend, 37 frontend y seis suites de navegador aprobadas; compilación/lint correctos.
- [ ] Sin publicación ni migración. Evidencia y límites: [SEGURIDAD_METADATOS_ERRORES_2026-11-12.md](SEGURIDAD_METADATOS_ERRORES_2026-11-12.md).

## D desde la primera transacción: 2026-11-12 (solo desarrollo)

- [x] Mismo botón y tasa 36.55 para depósito NIO recibiendo USD, sin retiro previo ni otra pestaña. Compra de dólares conserva la conversión normal de 37; no se cambia la lógica del servicio financiero ni del reporte de compras.
- [x] Registro nuevo empieza sin D; edición permite desactivarlo; liquidación independiente posterior no arrastra la preferencia. Casos SQL de efectivo mixto, vuelto, múltiples pestañas, deuda entre monedas, edición y anulación comprobados.
- [x] Build/lint, 404 backend, 37 frontend, ocho suites de navegador y 35 pruebas financieras repetidas con rol SQL restringido aprobados.
- [ ] Sin publicación ni migración. Evidencia: [TASA_PREFERENCIAL_PRIMERA_TRANSACCION_2026-11-12.md](TASA_PREFERENCIAL_PRIMERA_TRANSACCION_2026-11-12.md).

## Cupos de exportación: 2026-11-12 (solo desarrollo)

- [x] Exportación filtrada comparte los límites existentes de exportación por usuario; conserva consultas pesadas, contenido completo autorizado, permisos y auditoría. Las escrituras financieras no reciben esta cuota.
- [x] Reserva al iniciar la ejecución y liberación por suscripción; operaciones no iniciadas, fallidas, canceladas o repetidas no dejan contadores incorrectos. Once pruebas dirigidas aprobadas, con HTTP real y prueba SQL local de alcance.
- [x] Regresión final: 402 backend, 37 frontend y seis suites de navegador aprobadas; compilación y lint correctos.
- [ ] Sin publicación ni migración. Evidencia y límites: [SEGURIDAD_EXPORTACIONES_CUPOS_2026-11-12.md](SEGURIDAD_EXPORTACIONES_CUPOS_2026-11-12.md).

## Consultas HEAD: 2026-11-11 (solo desarrollo)

- [x] HEAD comparte con GET el límite existente de consultas pesadas por usuario/proceso y la captura auxiliar de lecturas sensibles, registrando su método real. No cambia límites de escrituras ni auditoría financiera obligatoria.
- [x] 13 pruebas dirigidas aprobadas: HTTP real con lecturas mixtas, rechazos de sesión/perfil/consulta, 429 con Retry-After, cupos reutilizables y privacidad/agrupación de captura. Servicios HTTP simulados; sin cambio de SQL ni de permisos por registro.
- [x] Regresión final: 399 backend, 37 frontend y seis suites de navegador aprobadas; compilación/lint correctos.
- [ ] Sin publicación ni migración. Evidencia y límites: [SEGURIDAD_CONSULTAS_HEAD_2026-11-11.md](SEGURIDAD_CONSULTAS_HEAD_2026-11-11.md).

## Recuperación de contraseña e identidad: 2026-11-11 (solo desarrollo)

- [x] La solicitud revalida dentro de la escritura usuario, rol, versión, correo e identificador; cambios desde la lectura inicial no crean códigos ni envían correo. Conserva respuesta genérica y límites por cuenta.
- [x] Confirmación protege usuario/rol durante la transacción y respeta desactivaciones concurrentes. Auditoría fallida no cambia contraseña, versión ni consumo del código; reintento válido y rechazo de reutilización comprobados.
- [x] 34 pruebas dirigidas aprobadas, incluidos casos con rol SQL restringido y concurrencia real local. Regresión: 397 backend, 37 frontend y seis suites de navegador; build/lint correctos.
- [ ] Sin publicación ni nueva migración. Evidencia, alcance del rol restringido y límites del correo externo: [SEGURIDAD_RECUPERACION_IDENTIDAD_2026-11-11.md](SEGURIDAD_RECUPERACION_IDENTIDAD_2026-11-11.md).

## MFA e identidad vigente: 2026-11-11 (solo desarrollo)

- [x] Crear y verificar desafíos protege usuario y rol durante la transacción. Creación exige versión exacta y Administrador activo; conserva VIP Access, límites de intentos y protección contra reutilización.
- [x] SQL comprueba rechazos por cambios de identidad/rol y retroceso completo ante fallo de auditoría durante alta o recuperación. Casos transaccionales repetidos con rol restringido; revocación concurrente y bloqueo de rol comprobados con dos conexiones locales.
- [x] 18 pruebas dirigidas aprobadas; regresión final de 389 backend, 37 frontend y seis suites de navegador sin fallos ni omitidas. Compilación/lint correctos.
- [ ] Sin publicación ni nueva migración. La matriz general y los controles externos siguen pendientes. Evidencia y límites: [SEGURIDAD_MFA_IDENTIDAD_2026-11-11.md](SEGURIDAD_MFA_IDENTIDAD_2026-11-11.md).

## Autenticación y sesión: 2026-11-11 (solo desarrollo)

- [x] Política explícita para ocho manejadores; conserva ingreso/MFA/recuperación públicos y acceso básico durante cambio obligatorio de contraseña. Rechaza consultas y campos adicionales no admitidos.
- [x] Foto y cierre revalidan identidad dentro de la escritura con bloqueo y auditoría atómica. Un cierre antiguo no revoca una sesión posterior. Consulta de sesión comprueba versión y rol nuevamente.
- [x] Matriz HTTP de 75 casos; SQL con rol restringido y revocación concurrente real con dos conexiones aprobados. Regresión: 380 backend, 37 frontend, seis suites de navegador y 26 verificaciones adicionales (incluyen repeticiones); build/lint correctos.
- [ ] Publicación no autorizada ni realizada; sin nueva migración. Evidencia y límites: [SEGURIDAD_AUTH_SESION_2026-11-11.md](SEGURIDAD_AUTH_SESION_2026-11-11.md).

## Catálogos, auditoría y claves temporales: 2026-11-11 (solo desarrollo)

- [x] Política explícita para 19 manejadores de Catálogos, con rechazo de nuevas rutas sin política. Rol/sesión antes de consultar datos o ejecutar servicios; se conservan catálogos operativos y alcance SQL por perfil.
- [x] Rechazo de parámetros de consulta adicionales y de cuerpos con campos adicionales al revocar sesiones. Clave temporal con contrato estricto, sin coerción de listas/objetos, sin devolver secretos y con política de contraseña existente.
- [x] Matriz HTTP de 251 casos más credenciales/exportaciones/atribución. Ensayo dirigido de 47 pruebas y 43 pruebas adicionales de identidad/administración, incluidos casos SQL con rol restringido, aprobados.
- [x] Regresión final: 377 backend, 37 frontend y siete suites de navegador aprobadas, sin fallos ni omisiones. Compilación y lint correctos; API/web locales disponibles.
- [ ] Publicación no autorizada ni realizada. Sin nuevas migraciones. Evidencia y regresión final: [SEGURIDAD_CATALOGOS_HTTP_2026-11-11.md](SEGURIDAD_CATALOGOS_HTTP_2026-11-11.md).

## Turnos, traspasos y notificaciones: 2026-11-06 (solo desarrollo)

- [x] Política explícita para los 26 manejadores de Turnos; las acciones nuevas sin política quedan rechazadas. Identidad/rol en HTTP antes de procesar el controlador, conservando el alcance SQL y controles transaccionales existentes.
- [x] Contratos sin parámetros de consulta adicionales y cuerpos vacíos para acciones sin datos; dashboard conserva sus fechas. Matriz HTTP de 438 casos más controles de acción, campos anidados y rutas futuras.
- [x] Confirmación de notificaciones generales/de cierre revalida sesión dentro de la transacción, conserva destinatario y fecha de primera lectura. Revocación concurrente comprobada con conexiones reales; sin efectos sobre dinero ni estado del cierre.
- [x] Alcance SQL entre cajeros/sucursales y cinco estados de turno, conservando historial propio y exportaciones autorizadas. Ensayo dirigido de 33 comprobaciones aprobado.
- [x] Regresión final: 374 backend, 37 frontend, siete suites de navegador y 77 comprobaciones repetidas con rol SQL restringido aprobadas. Build/lint correctos; API y web locales disponibles, datos conservados.
- [ ] Publicación no autorizada ni realizada; sin nueva migración en este bloque. Evidencia y resultados finales: [SEGURIDAD_TURNOS_NOTIFICACIONES_2026-11-06.md](SEGURIDAD_TURNOS_NOTIFICACIONES_2026-11-06.md).

## Matriz de rutas financieras: 2026-11-06 (solo desarrollo)

- [x] Guard de entrada en las 23 rutas de Transacciones/Pendientes, Transferencias y Compra de dólares: roles explícitos y versión de sesión válida antes de procesar el controlador. Conserva AuthGuard y controles transaccionales/por registro existentes.
- [x] Rechazo de parámetros de consulta no admitidos; listados paginados mantienen sus filtros. Reapertura individual de pago rechaza cuerpos con campos adicionales. Lecturas de Transferencias y Compra de dólares también verifican perfil/cambio de contraseña dentro del servicio.
- [x] Matriz HTTP de 337 comprobaciones de roles y rechazos, además de controles de consultas válidas y atribución. Matrices SQL reales de Transferencias/Compra de dólares entre cajeros, sucursales y estados de turno, con rollback.
- [x] Regresión final: 369 backend, 37 frontend, ocho suites de navegador y 69 comprobaciones repetidas con rol SQL restringido, todas aprobadas. Build/lint correctos; API/web locales disponibles.
- [ ] Publicación no autorizada ni realizada. No requiere otra migración; 056 del bloque anterior continúa pendiente de publicación. Evidencia, regresión y límites: [SEGURIDAD_RUTAS_FINANCIERAS_2026-11-06.md](SEGURIDAD_RUTAS_FINANCIERAS_2026-11-06.md).
- [ ] Matriz del resto de rutas y controles externos aún pendientes; las comprobaciones HTTP con servicios simulados no acreditan por sí solas permisos SQL ni identidad real.

## Directorio: recibos y permisos, 2026-11-06 (solo desarrollo)

- [x] Altas, ediciones y anulaciones con referencia obligatoria, recibo persistente mínimo y auditoría atómica. Reintentos exactos no duplican efectos; una referencia no admite cambiar su contenido ni acceder al recibo de otro usuario.
- [x] Revalidación de sesión, versión, rol y estado antes de devolver recibos. Concurrencia real comprobada; la protección de versiones continúa rechazando ediciones antiguas.
- [x] Formulario conserva cuerpo y referencia ante respuesta incierta, bloquea cambios durante el reintento y evita doble envío. No persiste datos privados ni sesiones en almacenamiento del navegador. Cerrar o recargar pierde la referencia en memoria: se advierte revisar el Directorio antes de iniciar otra alta.
- [x] Matriz HTTP de las cuatro rutas, contratos estrictos y rechazos sin ejecutar el servicio. Se conserva el Directorio compartido y sus roles actuales.
- [x] Build/lint, 365 pruebas backend, 37 frontend, nueve suites de navegador y 67 comprobaciones repetidas con rol SQL restringido aprobados. Migración 056 aplicada únicamente a preview local. Ver [evidencia y límites](SEGURIDAD_DIRECTORIO_RECIBOS_2026-11-06.md).
- [ ] Publicación de este bloque: no autorizada ni realizada. Requiere 056 antes de API/web y recarga de clientes; las versiones anteriores no envían la nueva referencia obligatoria.
- [ ] Continúan pendientes la matriz completa del resto de rutas, retención/centralización/alertas de auditoría, CA desde Render y controles de infraestructura.

La publicación anterior del 2026-11-05 está documentada en [DESPLIEGUE_2026-11-05.md](DESPLIEGUE_2026-11-05.md): revisión funcional `0a6b23c`, documentación `cf08337`. Incluye paginación de Transacciones y liquidación entre monedas; falta medición representativa para declarar resuelto todo el rendimiento. Las secciones siguientes conservan el estado histórico de cada fecha.

## Publicacion autorizada: 2026-10-30

- [x] Usuario autoriza y confirma pausa. Respaldo productivo nuevo restaurado con manifiesto de datos/estructura/secuencias coincidente; 055 ensayada sin cambios de datos anteriores y triggers comprobados. Ver DESPLIEGUE_2026-10-30.md.
- [x] 055 aplicada en produccion; preflight posterior aprobado con 55 hashes coincidentes, TLS e identidades/roles/indices correctos. Archivos internos de gastos excluidos.
- [x] API da7d01c confirmada con PostgreSQL saludable, siete rutas rechazan anonimos/no-store y CORS propio/ajeno comprobados. Titular confirma Compute Plan 0.5c-512mb y Node 22.23.4 en ambos servicios. Regresion completa final: 317 backend, 34 frontend y doce recorridos locales aprobados.
- [x] API y web 6f39eb8 publicadas: health/database correctos, JS/CSS exactos al build productivo, CSP/anti-framing/nosniff, CORS y siete rutas anonimas comprobados. Preflight final y triggers productivos aprobados. Disponibilidad tecnica confirmada.
- [x] Titular confirma acceso con VIP Access y exportacion habitual sin problemas despues de publicar. Inicio rapido reportado tras inactividad, pero cercano al despliegue; no acredita por si solo comportamiento estable tras inactividad.
- [ ] Rendimiento de Transacciones: titular reporta carga superior a 30 segundos en produccion. Prioridad de optimizacion en desarrollo; medir peticiones/API/SQL y sustituir descarga secuencial del historial por consultas paginadas con totales/exportaciones equivalentes. No se declara resuelto.
- [ ] Confirmacion explicita de Arqueo/Saldos y recuperacion con codigo nuevo. CA desde Render y el resto del checklist siguen pendientes.

## Identidad en operaciones de caja: 2026-10-30 (solo desarrollo)

- [x] Version obligatoria sin coercion en actor financiero y Directorio; mismo validador en administracion/exportaciones. Los nueve tipos de recibo rechazan identidad invalida antes de ejecutar o devolver una operacion anterior.
- [x] Creacion/apertura preparada/edicion de apertura/correccion historica de cierre revalidan identidad dentro de la escritura. Traspasos invalidos se rechazan antes de bloquear; actor actual sigue comprobado en la transaccion. Ver IDENTIDAD_OPERACIONES_2026-10-30.md.
- [x] 316 pruebas backend, 34 frontend y doce recorridos locales aprobados; build/lint correctos con Node 22.23.4. Veinticuatro casos de operaciones/recibos y Directorio repetidos bajo rol SQL restringido, sin omisiones ni fallos.
- [ ] QA manual del paquete, matriz granular restante y autorizacion/pausa/respaldo/055/Render antes de publicar. Sin cambios productivos ni alteracion del control local de gastos.

## Sesion administrativa en catalogos: 2026-10-30 (solo desarrollo)

- [x] Version exacta obligatoria y rechazo de cambio obligatorio de contrasena en las nueve entradas de escritura administrativa. Identidad/rol activos comprobados y bloqueados hasta terminar guardado/auditoria; sin ampliar permisos ni cambiar reglas financieras.
- [x] Once pruebas nuevas: matriz de revocacion/estado/rol, rollback de auditoria, autorrevocacion y carreras reales en ambos ordenes. Ocho casos repetidos bajo rol SQL restringido. Ver SESION_CATALOGOS_2026-10-30.md.
- [x] Regresion acumulada: 307 backend, 34 frontend, doce recorridos de navegador, build/lint correctos con Node 22.23.4. Candidato actualizado, sin commit/push ni despliegue.
- [ ] QA manual administrativo y financiero acumulado, medicion de esperas y puertas de publicacion del candidato. Produccion sin cambios; migracion 055 sigue pendiente y archivos internos de gastos excluidos.

## Captura de accesos y consultas: 2026-10-29 (solo desarrollo)

- [x] Agrupacion solo tras insercion confirmada, reserva independiente de eventos en vuelo, reintento permitido tras fallo y cache acotada sin descartar todos los eventos nuevos al llenarse. Auditoria financiera obligatoria sin cambios.
- [x] Saturacion/fallos medidos y advertencias genericas limitadas; rutas de plantilla/UUID/IP validados sin URLs crudas ni errores privados. Diagnostico agregado exclusivo de Administrador y aviso en Auditoria si se observaron fallos u omisiones.
- [x] Build/lint, 296 pruebas backend, 34 frontend y doce recorridos de navegador aprobados. Diagnostico HTTP con permisos y prioridad de ruta comprobados; visual escritorio/movil. Ver AUDITORIA_CAPTURA_2026-10-29.md.
- [ ] QA manual del aviso y del paquete acumulado antes de publicar. Captura auxiliar agrupada/best effort; centralizacion, retencion, alertas externas y recuperacion de eventos siguen pendientes. Contadores solo del proceso actual y se reinician con la API.

## Consultas y concurrencia: 2026-10-29 (solo desarrollo)

- [x] Paginacion de Transacciones y fechas Panel/PNG con contratos estrictos; rechazo de repetidos/arrays/campos de alcance ajenos antes de SQL, sin coercion parcial ni ano cero. Limites/defaults validos y exportacion por seleccion conservados.
- [x] Cinco entradas de lectura de Transacciones/pendientes restringidas explicitamente a Administrador/Cajero, manteniendo el alcance por registro de los servicios. No equivale a cerrar toda la matriz granular.
- [x] Contencion exclusiva de reportes GET pesados: 4 simultaneos por usuario, 16 por proceso, 429/Retry-After y liberacion al completar/fallar/cancelar; sin cupos diarios ni bloqueo de rutas financieras. Pruebas unitarias y HTTP aprobadas. Ver SEGURIDAD_CONSULTAS_2026-10-29.md.
- [x] Regresion acumulada: 288 backend, 34 frontend, once recorridos de navegador y build/lint correctos. Candidato actualizado sin migraciones adicionales ni cambios productivos.
- [ ] QA manual con uso habitual/varias pestanas y medicion de 429/p95/pool en infraestructura representativa. Control local al proceso, no distribuido. Paginacion/filtros/totales del plan de optimizacion siguen pendientes.

## Frontera financiera y candidato: 2026-10-29 (solo desarrollo)

- [x] Contratos estrictos en aperturas, ediciones/cierres y correccion historica de turnos, arqueos, saldos y transferencias; tambien bloques anidados. Rechazo antes de servicios sin modificar calculos ni permisos. Matriz HTTP de 12 rutas y regresion de entradas validas/centavos/negativos aprobadas.
- [x] Paquete acumulado: build/lint, 281 backend, 34 frontend y once recorridos locales aprobados. Preflight de preview y respaldo/restauracion con datos/estructura/secuencias coincidentes. Ver CANDIDATO_PRODUCCION_2026-10-29.md.
- [x] 39 pruebas criticas de Directorio/exportaciones/recibos/transferencias repetidas bajo rol SQL restringido, sin fallos ni omitidas.
- [x] Titular confirma 0.5c-512mb; Blueprint local actualizado y parseado. No se cambia el plan remoto desde esta tarea. Control de gastos e informe privado excluidos localmente; escaneo de candidatos sin valores privados coincidentes.
- [x] Auditoria de dependencias: runtime cero; tres entradas bajas de compilacion pendientes, sin downgrade forzado.
- [ ] QA manual del paquete, autorizacion expresa y pausa de escrituras antes de nuevo respaldo/ensayo/preflight productivo. Migracion 055 y publicacion API/web compatibles todavia pendientes; no se ha hecho commit/push/despliegue.

## Contrato estricto de Directorio: 2026-10-29 (solo desarrollo)

- [x] Altas/ediciones rechazan campos no previstos, tambien dentro de identificadores y cedulas. Version de edicion solo admitida/requerida en PUT. Se conservan campos normales, valores por defecto y requisito de al menos un contacto.
- [x] 14 pruebas focalizadas aprobadas (4 nuevas de contrato y 10 de seguridad/version/auditoria; estas ultimas bajo rol SQL restringido), build/lint backend correctos. Entradas invalidas devuelven 400 antes de invocar el servicio.
- [ ] QA manual de alta/edicion/anulacion en el paquete acumulado antes de publicar. Sin DDL, cambios visuales ni despliegue por este ajuste. La validacion anterior ya descartaba campos desconocidos; este bloque los rechaza explicitamente, no acredita una explotacion previa.

## Exportaciones y sesion vigente: 2026-10-29 (solo desarrollo)

- [x] Identidad/rol activo, version exacta y cambio obligatorio comprobados junto con auditoria en una sentencia SQL antes de devolver exportaciones autorizadas de catalogos, Transacciones, Turnos y PNG. Denegacion sin dataset ni evento de exito si cambia la sesion.
- [x] Auditoria declarativa usa el mismo control; agrupacion solo tras escritura correcta. Fallo no suprime reintento y mapa lleno no descarta auditorias nuevas. No es recibo de descarga ni deduplicacion distribuida.
- [x] Pruebas focalizadas de acceso/revocacion, auditoria, reintento, saturacion y privacidad aprobadas; casos nuevos de identidad tambien bajo rol SQL restringido. Ver SEGURIDAD_EXPORTACIONES_SESION_2026-10-29.md.
- [x] Regresion de 272 pruebas backend y 34 frontend aprobada; build/lint correctos y 18 focalizadas de exportacion sin fallos. No se agrega migracion SQL por este bloque.
- [ ] QA manual Excel/PDF/PNG y publicacion conjunta autorizada. Permisos granulares, alertas, retencion y consistencia de conjuntos durante cambios de alcance siguen pendientes; sin cambios productivos por este bloque.

## Version de Directorio y plan de optimizacion: 2026-10-29 (solo desarrollo)

- [x] Version de contenido obligatoria para editar/anular destinatarios; comparacion bajo bloqueo antes de reemplazar datos relacionados. Conflicto 409 sin escritura ni auditoria de exito; borrador conservado y revision explicita requerida. Ver VERSION_DIRECTORIO_2026-10-29.md.
- [x] Build/lint, 264 pruebas backend, 34 frontend y 10 de Directorio bajo rol SQL restringido aprobadas. Dos sesiones sinteticas de navegador comprueban rechazo del formulario antiguo y conservacion de borrador.
- [ ] QA manual de dos ventanas y anulacion; coordinar clientes antiguos al publicar API/web. Recibos idempotentes de Directorio siguen pendientes.
- [x] Plan de optimizacion por etapas documentado en PLAN_OPTIMIZACION_TEMO_2026-10-29.md: medicion, paginacion/filtros/totales/exportaciones en servidor, cargas/consultas por turno, indices medidos y validacion antes/despues.
- [x] Titular confirma cambio de Compute Plan en Render tras mostrar Free. No es evidencia de tipo/recursos efectivos ni prueba de rendimiento posterior; no se supusieron gastos ni se cambiaron planes desde el agente.
- [ ] Linea base autenticada despues del cambio: p50/p95, peticiones/bytes, CPU/memoria, pool, regiones y errores; sin payloads sensibles ni carga contra produccion.
- [ ] Transacciones: sustituir descarga completa en refrescos por pagina/consulta filtrada en servidor, totales completos y exportaciones equivalentes autorizadas; probar historiales grandes y respuestas fuera de orden.
- [ ] Reducir detalle/sondeo de turnos y carga inicial de catalogos, medir SQL e indices en copia aislada, y calificar 1/5 usuarios con datos sinteticos antes de autorizar publicacion. No relajar controles financieros para acelerar.

## Revision de rendimiento: 2026-10-29 (solo desarrollo)

- [x] Listado de transacciones independiente del detalle de turno, sin refresco superpuesto a la carga inicial; Arqueo sin ceros provisionales ni doble detalle inicial administrativo. Traspaso paraleliza solo resumen/candidatos despues de preparar datos.
- [x] Pruebas con respuestas retenidas comprueban carga honesta y listado independiente. Build/lint, 34 unitarias frontend y seis recorridos locales aprobados. Ver REVISION_CARGA_2026-10-29.md.
- [ ] Confirmar Compute Plan efectivo despues del cambio comunicado y medir tiempos por ruta/SQL, regiones y recursos. La lectura de health intermitente no acredita causa ni rendimiento de operaciones autenticadas.
- [ ] Paginacion, filtros y totales en servidor para Transacciones y exportaciones completas; no reducir arbitrariamente el historial visible ni cachear autorizaciones.

## Directorio y filtros monetarios: 2026-10-29 (solo desarrollo)

- [x] Directorio revalida usuario, rol, cambio obligatorio y version de sesion dentro de la transaccion; edicion serializada por destinatario. No amplia permisos de lectura/escritura.
- [x] Auditoria atomica de alta/edicion/desactivacion, con conteos y banderas sin duplicar numeros de cuentas, cedulas ni notas. Fallos revierten padre e hijos; visor con etiquetas permitidas.
- [x] Filtros C$ / $ en consultas monetarias y bloques mixtos, sin conversion ni escritura financiera. Pendientes limpia seleccion al cambiar moneda. Panel permite mes completo y cantidades en todos los dias.
- [x] Build/lint, 261 pruebas backend, 34 frontend, 7 de Directorio bajo rol restringido y nueve recorridos de navegador aprobados. Ver FILTROS_MONEDA_DIRECTORIO_2026-10-29.md.
- [ ] QA manual de filtros/exportaciones, grafica y cambios del Directorio. Version de contenido incorporada en el bloque siguiente; recibos de Directorio siguen pendientes.
- [ ] Preparar publicacion autorizada junto con el bloque de transferencias/055. Sin cambios productivos por esta entrega; Control de gastos permanece local.

## Correcciones de transferencias: 2026-10-29 (solo desarrollo)

- [x] Recibos atomicos para editar/anular transferencias; reenvio no duplica movimientos ni auditoria y contenido/registro distinto con la misma referencia se rechaza. Actor y alcance actual revalidados tambien al confirmar un recibo.
- [x] Version exacta del registro/denominaciones contra ventanas antiguas; detalle coherente en una sentencia. Concurrencia, turno original, bloqueo por solicitud y turnos cerrados comprobados. Migracion 055 aplicada solo a preview.
- [x] Auditoria obligatoria y permitida explicitamente de altas/ediciones/anulaciones; errores de auditoria/recibo revierten fondos, arqueos y version. Motivo de anulacion en ventana TEMO, borradores/referencias conservados y doble envio protegido.
- [x] Build/lint, 254 pruebas backend, 33 frontend, 12 focalizadas bajo rol SQL restringido y ocho recorridos de navegador local aprobados. Restauracion de preview con datos/estructura/secuencias coincidentes. Ver SEGURIDAD_TRANSFERENCIAS_2026-10-29.md.
- [ ] QA manual de transferencias con dos ventanas y los tres perfiles; revisar tambien el saldo fijo de cliente en encabezado. Los contratos opcionales de clientes anteriores no obtienen garantia de recibo/versionado si no los envian.
- [ ] Autorizacion y preparacion para publicar el paquete con 055. Continuar matriz de rutas, aperturas/cierres, retencion, infraestructura y prueba de CA desde Render pendientes; produccion sin cambios por este bloque.

## Publicacion conjunta del 2026-10-27

- [x] Usuario autoriza el paquete completo y confirma pausa de operaciones. Respaldo productivo nuevo restaurado y migraciones 044-054 ensayadas primero en copia aislada, sin alterar datos originales salvo centavos NIO previstos.
- [x] Migraciones 044-054 aplicadas en produccion; 54 hashes coincidentes y preflight TLS/identidades/roles aprobado. API y web 45d1cf7 verificadas por health y assets JS/CSS exactos. Ver DESPLIEGUE_2026-10-27.md.
- [x] Compilacion/lint, 242 pruebas backend, 33 frontend y siete recorridos de navegador local aprobados. Contencion de triggers en respaldo restaurado: 5 conexiones y 100 escrituras sin versiones perdidas; no certifica capacidad de Render.
- [x] Usuario guarda NODE_VERSION=22.23.4 en ambos servicios; builds y arranque rechazan runtime anterior al parche o TLS deshabilitado. Confirmados CORS, CSP, anti-framing y rechazo de anonimos. Control de gastos y archivos privados excluidos de main.
- [ ] Confirmacion funcional productiva por titulares: Administradora/cajeros, MFA/logout, recuperacion con codigo nuevo y operaciones habituales. No reemplazar esta comprobacion con pruebas interceptadas ni con logins suplantados.
- [ ] Evidencia de runtime/CA desde Render y ampliacion de pruebas de capacidad en infraestructura representativa. Se conserva la matriz de seguridad restante abierta.
- [ ] Seguimiento GHSA-gcqx-w48m-w2h4: deepmerge transitivo del compilador, sin parche publicado. npm audit completo reporta tres entradas bajas por esa dependencia; audit --omit=dev reporta cero. No aplicar downgrade incompatible del CLI.

Las secciones inferiores conservan evidencia historica previa a esta publicacion; los estados de salida actuales se resumen arriba.

Seguimiento 2026-10-07: correccion operativa autorizada desplegada en d45772c (liquidaciones USD con NIO, arqueo nominal y resumen vertical de notificaciones). Evidencia en CORRECCION_LIQUIDACIONES_USD_2026-10-07.md. API y web verificadas; 20 pruebas backend y 5 frontend aprobadas. No se completaron nuevos bloques de seguridad; esas mejoras continuan en desarrollo.

## Reglas de seguimiento

- Trabajar y comprobar en desarrollo; desplegar solo con autorizacion expresa.
- Un [x] significa implementado y verificado en el entorno indicado, no automaticamente desplegado.
- Registrar evidencia y riesgos pendientes. No prometer seguridad absoluta ni confundir compras con controles activos.
- La futura aplicacion movil utilizara la misma API: aplicar permisos en servidor, no solo en la interfaz.

## Prioridad urgente: Render, Node y eMudhra (2026-10-27)

Ver AVISO_RENDER_NODE_EMUDHRA_2026-10-27.md. Este aviso requiere seguimiento independiente del paquete funcional pendiente. No demuestra por si solo una intrusion en TEMO ni autoriza publicacion.

- [x] Avisos contrastados con Render y Node.js. TEMO usa Node en la API y en la compilacion web; PHP2Shell no aplica directamente al repositorio inspeccionado.
- [x] Preparacion local: NODE_VERSION 22.23.4 en ambos servicios de render.yaml y respaldo .node-version. Chequeo de runtime sin credenciales ni red y 3 pruebas nuevas aprobadas. No es evidencia de parche productivo.
- [x] Calificacion en Node 22.23.4 portable aislado, firma OpenJS y checksum verificados: build/lint, regresion y navegador correctos. Control HTTPS valido y ambos destinos de prueba rechazados con CERT_REVOKED. El Node global 24.11.1 sigue pendiente; no usarlo para publicar. Ver CIERRE_BLOQUE_SEGURIDAD_2026-10-27.md.
- [ ] Confirmar servicios/commit Live/Node efectivos y overrides del dashboard; revisar flags TLS y CA adicionales. No se inspecciono la configuracion viva de Render.
- [x] Parche incluido en publicacion conjunta autorizada: usuario guarda NODE_VERSION corregido, API y web se reconstruyen, guardias incorporadas y revision 45d1cf7 confirmada. La prueba negativa de certificados desde Render sigue separada y pendiente.
- [ ] Comprobar almacen de CA renovado y CA personalizada de PostgreSQL sin deshabilitar validacion TLS. Probar rechazo de certificados desde el Node real de Render; error DNS/timeout no acredita rechazo TLS.
- [ ] Smoke test posterior: health, PostgreSQL/TLS, login/MFA/logout, CORS y recuperacion por Resend con codigo nuevo. Confirmar builds exitosos y version efectiva antes de cerrar el aviso.
- [ ] Revisar actividad anomala; si hay indicios, respuesta a incidentes y rotacion controlada segun alcance. No cambiar claves de MFA indiscriminadamente. Revisar scripts auxiliares antiguos que omiten validacion de certificado antes de reutilizarlos.

## Cierre de candidato: 2026-10-27 (solo desarrollo)

- [x] Formularios con encabezado/herramientas/pestanas y acciones fijados, montos por transaccion y contexto compacto. Lanzador de doble clic sin resembrar, proxy /api local, API/PG en loopback, entorno filtrado y archivos privados bloqueados por Vite. Reinicio conserva datos/esquema/secuencias. Wi-Fi Privada y regla TCP 3188/LocalSubnet aplicadas con autorizacion; ver DESARROLLO_RED_LOCAL_2026-10-27.md. Pendientes propios EN_REVISION visibles sin ampliar permisos de liquidacion.
- [ ] Confirmar acceso real desde el segundo dispositivo en la red local. Las pruebas automatizadas por la IP Wi-Fi se ejecutaron desde la maquina anfitriona; no prueban configuracion del router ni de otro dispositivo.
- [x] Regresion posterior de formularios/lanzador/pendientes: 241/241 backend, 29/29 frontend, build/lint y seis recorridos de navegador aprobados con Node 22.23.4. La publicacion conjunta con el parche sigue pendiente de autorizacion y puertas de salida, no de un cambio automatico del lanzador.

- [x] Bloqueo por solicitud explicita de cierre o traspaso vigente, limitado al turno del cajero solicitante. Cancelar/rechazar permite corregir; EN_REVISION no vuelve a ABIERTO. Aviso automatico de revision no bloquea correcciones. Revision administrativa cancelada/renovada rechazada por la web actual; metadatos/observaciones legibles y boton Revisar cierre destacado. Migracion 054 solo local; ver SOLICITUDES_CIERRE_TRASPASO_2026-10-27.md.

Ver CIERRE_BLOQUE_SEGURIDAD_2026-10-27.md. Regresion con Node portable parcheado, instalacion limpia y build/lint correctos. Pagos de salida NIO/USD con recibos y reversion cubiertos, tambien bajo rol SQL restringido. Respaldo/restauracion local comprobados tras ampliar equivalencias exactas del verificador CHECK, sin omitir restricciones ni cambiar datos. QA operativo, carga representativa, respaldo productivo y validacion de Render siguen siendo puertas de salida; no hay commit/push/despliegue nuevo. Control de gastos excluido.

## Avance acumulado: 2026-10-26 (solo desarrollo)

Esta seccion complementa las etapas historicas inferiores; no marca completa toda la matriz de API ni autoriza publicacion.

- [x] Permisos revalidados dentro de escrituras cubiertas: identidad activa, rol, version y cambio obligatorio. Casos de cajero propio/ajeno, otra sucursal, Administrador, Transferista, exportacion e IDs manipulados; incluye EN_REVISION y preserva el aislamiento entre cajeros.
- [x] Auditoria ampliada de propuesta/aceptacion/rechazo/cancelacion del traspaso, registro de diferencia, correcciones de arqueo/saldos en revision y aprobacion del cierre; antes/despues permitidos sin expandir snapshots o secretos.
- [x] Altas de transacciones/transferencias con recibo transaccional por usuario, operacion y referencia. Concurrencia, reenvio sin duplicacion, conflicto al cambiar datos, rollback y alcance actual comprobados. Migracion 049 solo local.
- [x] Interfaz conserva referencia al reintentar manualmente, impide doble envio sin esperar otro render y consulta registros actuales tras confirmar. Sin reintentos automaticos; claves compatibles con preview HTTP local.
- [x] Transferencias: turno original inmutable al editar, relectura bajo bloqueo, doble anulacion sin doble restitucion y rechazo de modificaciones financieras sobre turnos cerrados.
- [x] Dependencias: 7 avisos actuales corregidos sin cambiar versiones principales. Override de Multer comprobado en instalacion limpia, paquetes de produccion y lock; npm audit sin avisos conocidos. Prueba HTTP de gzip malformado sin caida ni datos privados.
- [x] Backend 230/230, frontend 27/27, build/lint y preflight local correctos. Pruebas SQL restringidas y concurrencia real; ver VALIDACION_PERMISOS_RECIBOS_AUDITORIA_2026-10-26.md, SEGURIDAD_LIQUIDACIONES_2026-10-26.md, SEGURIDAD_CORRECCIONES_2026-10-26.md y FORMULARIOS_OBSOLETOS_2026-10-26.md para los avances sucesivos.
- [x] Cierre tras correcciones: el propietario solicita revision administrativa desde EN_REVISION, con sesion revalidada, guardado previo y auditoria atomica. El aviso renovado reaparece sin cambiar el estado ni los fondos del receptor. Observaciones legibles con nombres y turno; migracion 050 solo local. Ver REVISION_TRASPASO_2026-10-25.md.
- [x] Liquidaciones individuales/multiples de efectivo, digitales y combinadas: recibos transaccionales, permisos vigentes al pagar/revertir, revalidacion del turno de aplicacion al reenviar, rechazo de recibos de pagos revertidos, auditoria ampliada y doble clic protegido en las cinco entradas web. Migracion 051 solo local. Pruebas de concurrencia real y navegador; ver SEGURIDAD_LIQUIDACIONES_2026-10-26.md.
- [x] Ediciones/anulaciones individuales y de grupos de transacciones: recibos atomicos, reautorizacion del reenvio, rechazo de turnos anulados/sin abrir, auditoria antes/despues de anulacion, confirmaciones y doble clic protegidos. Historicos conservan fondos; respuestas antiguas no sobrescriben correcciones posteriores. Migracion 052 solo local; ver SEGURIDAD_CORRECCIONES_2026-10-26.md.
- [x] Versionado de formularios de transacciones: edicion/anulacion obsoleta rechazada bajo bloqueo; borrador conservado, lecturas de grupo consistentes y recibo confirmado prioritario. Dos conexiones reales con referencias diferentes: solo una guarda con la misma version. Pendientes, arqueos e historicos relacionados invalidan versiones; refrescos ajenos no. Migracion 053 solo local; ver FORMULARIOS_OBSOLETOS_2026-10-26.md.
- [ ] QA manual del conjunto con Administradora y dos cajeros; revisar Auditoria, reenvio manual de resultado incierto, transferencias y cierre del turno en revision.
- [ ] QA manual de liquidaciones con Administradora/cajeros, POR_PAGAR y ambas monedas; comprobar reintento, correccion y aislamiento junto a los traspasos.
- [ ] Extender matriz al resto de rutas y recibos a otras escrituras, como aperturas/cierres y edicion de transferencias; definir retencion y archivo. Los clientes anteriores sin requestId conservan compatibilidad, no esta garantia de confirmacion idempotente.
- [ ] QA manual del versionado en dos ventanas; ampliar a otros formularios y decidir obligatoriedad para clientes anteriores/API movil. Medir carga/contencion de los nuevos triggers antes de publicar.
- [ ] Preparar respaldo, migraciones 044-053, configuracion y retorno; publicar solo con autorizacion nueva. Control de gastos excluido y solo local.

## Pendientes consolidados al 2026-10-10

Este resumen orienta el trabajo actual. Las secciones inferiores conservan
etapas historicas: casillas antiguas sin marcar no prueban ausencia de un
control que otra entrada posterior acredita como implementado/desplegado.

### Puerta del paquete acumulado

- [x] 2026-10-10: candidato local documentado en
  CANDIDATO_SEGURIDAD_2026-10-10.md.151/151 backend,21/21 frontend,
  build/lint completos y npm audit sin vulnerabilidades conocidas reportadas;
  preflight preview correcto. No es autorizacion ni validacion de produccion.
- [ ] Revisar diff/configuracion final, respaldo reciente legible y plan de retorno;
  desplegar solo con nueva autorizacion. Este bloque no publica nada.
- [ ] Confirmar CORS_ORIGINS exactos/HTTPS y publicar frontend con API propia/CSP;
  no asumir aplicacion automatica de render.yaml en servicios existentes.
- [ ] Probar recuperacion administrativa real por Resend despues de publicar la
  correccion: codigo nuevo, un uso, expiracion, revocacion y MFA conservado.
  Entrega del correo ya confirmada; recuperacion productiva aun no acreditada.
- [ ] Repetir login/MFA, logout, exportaciones y flujo financiero en navegador
  habitual despues del despliegue. Pruebas actuales son de desarrollo.

### Infraestructura y continuidad

- [x] 2026-10-10, desarrollo: ensayo ampliado con definiciones de2 vistas y
  configuracion/estado de7 secuencias;60 tablas y1439 elementos estructurales
  coinciden despues de restaurar. Rechazo si avanzan contadores durante respaldo.
 136/136 backend,21/21 frontend, build/lint backend correctos. Ver
  VALIDACION_VISTAS_SECUENCIAS_2026-10-10.md. No desplegado; RPO/RTO real,
  permisos y claves/infraestructura siguen pendientes.
- [x] 2026-10-10, solo desarrollo: respaldo consistente y restauracion real de
  preview en PostgreSQL temporal local; coinciden datos de60 tablas y1430
  elementos de estructura, pgcrypto funcional.130/130 backend y21/21 frontend,
  build/lint backend correctos. Ver VALIDACION_RESTAURACION_PREVIEW_2026-10-10.md.
  No acredita restauracion de produccion ni recuperacion de claves/infraestructura.
- [ ] Restaurar respaldo en entorno aislado, medir RPO/RTO y copia independiente
  cifrada; compra de Pro y existencia de backup no acreditan restauracion.
- [ ] Separar credenciales API/migraciones y comprobar privilegios minimos,
  permisos de esquemas/Data API, TLS y restricciones de red sin romper TEMO.
- [ ] Confirmar MFA/miembros/tokens/recuperacion de Render, Supabase, Cloudflare
  y Resend; cerrar procedimiento de rotacion y perdida de acceso.
- [ ] Confirmar compute de Render apropiado, alertas/costos y presupuesto mensual;
  plan de workspace y compute son distintos, no comprar extras automaticamente.
- [ ] Revisar logs PostgREST con negocio operando y comparar Egress diario;
  ausencia de actividad al cierre no acredita solucion del ruido.

### Aplicacion, dispositivos y deteccion

- [x] 2026-10-10, desarrollo: ampliada auditoria obligatoria atomica a sucursales,
  cuentas y movimientos, con vinculos/efectos permitidos. Numero de cuenta
  enmascarado, cambio detectado incluso conservando ultimos4 caracteres.
  IDs de vinculos de otro movimiento rechazados en servidor.151/151 backend,
 21/21 frontend, build/lint completos correctos. Ver
  VALIDACION_AUDITORIA_VINCULOS_2026-10-10.md. No desplegado.
- [x] 2026-10-10, desarrollo: altas/ediciones/desactivaciones de bancos y reglas
  de comision registran antes/despues explicitamente permitido, con auditoria
  obligatoria atomica y revalidacion del Administrador. Pruebas de revocacion,
  rol/estado cambiado, fracaso de auditoria y compatibilidad con rol SQL del
  piloto.145/145 backend,21/21 frontend, build/lint backend correctos.
  Ver VALIDACION_AUDITORIA_CATALOGOS_FINANCIEROS_2026-10-10.md. No desplegado.
- [x] 2026-10-10, desarrollo: validacion UUID previa al servicio en23 rutas de
  transacciones/pendientes, turnos/notificaciones, transferencias y directorio.
  Matriz HTTP de rechazos, inventario cerrado de5 rutas publicas en8 controladores
  y regresion de sesiones restringidas/revocadas.134/134 backend,21/21 frontend,
  build/lint backend correctos. Ver VALIDACION_IDS_Y_GUARD_2026-10-10.md.
  No desplegado; no equivale a completar toda la matriz de permisos por registro.
- [ ] Completar matriz de permisos por ruta/rol/sucursal/turno, con casos negativos
  y auditoria antes/despues restante; pruebas existentes no cubren toda la API.
- [ ] Inventario/alertas de nuevos accesos, extraccion anormal y procedimiento
  de respuesta/baja de empleados; retencion y proteccion de logs.
- [ ] Piloto de dispositivos administrados/Zero Trust, protegiendo web y API,
  cierre del bypass onrender.com y verificacion de cadena proxy/IP.
- [ ] Evaluar cookies HttpOnly/CSRF para web, sesiones individuales/inactividad,
  reto adicional sensible y almacenamiento seguro de la futura app movil.
- [ ] Revisar borradores/almacenamiento restante; permisos locales demostrativos
  no deben interpretarse como autorizacion del servidor.
- [ ] Paginacion y deteccion de cambios sin perder filtros/exportaciones/fluidez;
  limites de espera/saturacion de conexiones y carga de autenticacion.
- [ ] API movil versionada/idempotencia de operaciones financieras; no habilitar
  liquidaciones offline sin conciliacion y diseno especificos.
- [ ] Configurar/probar reenvio de soporte y entregabilidad/DMARC gradual;
  recuperar cajeros por correo requiere decision explicita, no ampliacion tacita.
- [ ] Prueba independiente autorizada de penetracion y simulacro de incidentes.

## Bloque 1: contencion inmediata

- [x] 2026-10-10, desarrollo: limitadores antes de parsear cuerpos; errores de formato/tamano/codificacion sanitizados, sin contenido privado; CORS estricto validado al arrancar, HTTPS remoto. Cupos y logica financiera conservados.106/106 backend con HTTP real y21/21 frontend, build/lint correctos. Ver VALIDACION_ENTRADA_HTTP_2026-10-10.md. No desplegado.

- [x] Escapar titulo, cabeceras y celdas de exportaciones HTML Excel/PDF en desarrollo. PDF sin opener y con CSP restrictiva. Evidencia 2026-10-06: node --test frontend/tests/export-html.test.mjs (2/2); npm run build -w frontend y npm run lint -w frontend exitosos. Falta prueba manual de impresion y despliegue.
- [ ] Validar manualmente exportacion e impresion en navegadores utilizados por las sucursales; desplegar correccion aprobada.
- [x] Descarga Excel real en preview con cuatro filas y montos verificados. Falta apertura en Excel y PDF en navegador habitual; navegador integrado no mostro ventana PDF observable.
- [x] Usuario confirmo apertura y guardado de PDF en navegador habitual. Validacion de interrupcion de red: formulario conserva datos y muestra RED-CON-002; reconexion no repite escritura. Instancias temporales cerradas, sin cambios financieros.
- [ ] Matriz de permisos de lectura/escritura/exportacion por rol, sucursal, turno y registro.
- [ ] Restringir catalogos de usuarios/cuentas; conservar solo los campos necesarios para operar.
- [x] En desarrollo: GET usuarios, roles y reglas-comisiones requieren Administrador en servidor; rechazan otros perfiles antes de consultar la base.
- [x] En desarrollo: cuentas para Cajero solo activas y globales o disponibles en sucursales asignadas/turno abierto; numero de cuenta oculto. Administrador mantiene catalogo completo. No se modifica el contexto separado de transferencias.
- [x] Compatibilidad TRANSFERISTA: cuentas activas entre sucursales sin numero de cuenta, coherente con contexto operativo existente. Pruebas SQL y de parametros verificadas durante QA final.
- [x] Evidencia de catalogos 2026-10-06: compilacion/lint backend y 6/6 pruebas, incluyendo SQL contra preview y HTTP con API temporal local (401/403/200). Comando: npm run build -w backend; TEMO_TEST_PREVIEW=1 node --test backend/tests/catalog-access.test.cjs.
- [ ] Antes de desplegar este bloque: regresion manual de apertura de turno, transacciones, pendientes y transferencias; revisar datos minimos de sucursales y contexto de transferencias. Estas otras rutas aun no se consideran endurecidas.
- [x] Regresion automatizada de escritura en preview: preparacion/apertura, deposito NIO/USD, multiples, anular grupo, efectivo de pendientes con vuelto, compensacion retiro380/pendiente180/deposito200, tasa preferencial36.55 y transferencia egreso/anulacion. Evidencia: backend/tests/financial-regression.test.cjs; nueve escenarios con servicios reales y PostgreSQL, rollback de fixtures.
- [x] Pruebas negativas adicionales: cajero no abre turno asignado a otro, no lee/anula transaccion ajena ni lee transferencia ajena; no crea transferencias digitales. No equivale a una matriz completa de todas las rutas/sucursales.
- [ ] Pruebas negativas: cajero no consulta otra sucursal ni modifica/exporta registros ajenos mediante IDs manipulados.
- [x] 2026-10-08, desarrollo: detalle de transacciones ajenas en misma sucursal/dia restringido a grupos vinculados a pendientes compartidos. Pruebas de dos sucursales, IDs de otro cajero, consulta/grupo/edicion y creacion en turno ajeno. Suite55/55; no acredita toda la matriz ni exportacion controlada por servidor. Ver VALIDACION_ALCANCE_TRANSACCIONES_2026-10-08.md.
- [ ] Actualizar dependencias vulnerables con pruebas de regresion; revisar tambien formatos/formulas de archivos exportados.
- [x] En desarrollo: snapshots operativos/catalogos pasan de localStorage a sessionStorage ligado a la sesion; limpiar cache al salir o detectar sesion invalida y eliminar snapshots heredados al cargar. Respuestas tardias de catalogos no repueblan otra sesion. Evidencia: frontend/tests/session-cache.test.mjs (3/3), build/lint frontend exitosos.
- [ ] Revisar todos los borradores, almacenamiento del navegador y permisos locales demostrativos; sessionStorage sigue accesible a JavaScript, no sustituye proteccion XSS ni almacenamiento seguro del token.
- [x] En desarrollo: API envia Cache-Control: no-store; CORS sin configuracion ya no acepta cualquier origen. Integracion HTTP verifica no-store y origen permitido/rechazado; confirmar CORS_ORIGINS de produccion antes de desplegar.
- [x] CORS efectivo observado en produccion con OPTIONS: autoriza origen exacto de TEMO y no autoriza origen ajeno probado. Solo lectura, sin cambiar Render ni consultar datos financieros.
- [ ] CSP general, proteccion de marcos y CORS explicito; verificar que no rompan las herramientas de TEMO.
- [x] CSP y anti-clickjacking implementados y comprobados en desarrollo 2026-10-07: politica estricta para build, excepcion Vite solo local, API con CSP y DENY. Ocho pruebas frontend y 20 backend; navegador rechazo script inline e incrustacion desde otra pagina local. Evidencia: VALIDACION_CSP_TEMO_2026-10-07.md. No desplegado.
- [ ] Antes de desplegar CSP: repetir PDF en navegador habitual, exportacion PNG y foto de perfil; comprobar cabeceras efectivas del hosting Render y conservar excepciones de estilos documentadas.

### Pruebas de esta entrega (2026-10-06)

- [x] Primer paquete desplegado con autorizacion a produccion: commit f2ae403fa535299f9dcad45fed66623e7cd33cca. Web nueva verificada por bundle y marcador; API salud 200, cuentas sin sesion 401 con no-store, CORS exacto permitido y origen externo rechazado. Sin migraciones ni cambios financieros en produccion. Evidencia ampliada en VALIDACION_SEGURIDAD_PRIMER_PAQUETE.md. Las tareas pendientes de otros bloques siguen abiertas.

- 5/5 pruebas frontend (exportacion y cache) y 16/16 backend con integracion preview (incluye contenedor de suite financiera); compilacion y lint de ambos exitosos en esta etapa.
- Navegador local: login cajero, recarga de sesion, formulario de transaccion, lectura de saldos, formulario de transferencia y logout. No se guardaron movimientos financieros.
- Backend de preview reiniciado con codigo actual; frontend disponible en http://127.0.0.1:3187. Sesiones anteriores de preview requieren iniciar sesion otra vez.
- Escrituras comprobadas con fixtures aislados mediante servicios reales; QA visual, descarga Excel, PDF confirmado por usuario y CORS observado completados para esta entrega. Apertura en Excel de cada sucursal pendiente como compatibilidad adicional. No interpretar estos casos como certificacion completa de seguridad.

## Bloque 2: compras e infraestructura

- [x] 2026-10-10, solo preview: piloto temporal de rol API no administrativo, sin propiedad/DDL/TRUNCATE/TRIGGER ni mutacion de bitacora/migraciones. Regresion financiera y login/cambio/revocacion/MFA/recuperacion comprobados; diagnostico de privilegios ampliado.127/127 backend,21/21 frontend, build/lint correctos. Rol y grants revertidos al terminar. Ver VALIDACION_ROL_API_RESTRINGIDO_2026-10-10.md. Credencial LOGIN real y separacion efectiva en Supabase/Render aun pendientes; no desplegado.

- [x] 2026-10-10, desarrollo: configuracion DB valida URL/TLS y limites; parametros URL no sustituyen verificacion de certificado. Timeout de conexion, sentencia, bloqueo y transaccion inactiva; manejo de desconexiones y rollback fallido sin reintentos.122/122 backend y21/21 frontend, build/lint correctos. Ver VALIDACION_BASE_RESILIENCIA_2026-10-10.md. No desplegado.
- [x] CLI de privilegios READ ONLY preparado y probado solo en preview: detecta rol administrativo local. No se cambiaron grants ni se audito produccion; separacion efectiva API/migraciones sigue pendiente.
- [x] Script de restauracion reforzado en rutas, checksum, puerto/PID y limpieza; sintaxis/rechazo de ruta externa comprobados. No acredita restauracion completa. Procedimiento propuesto en RESPUESTA_RECUPERACION_TEMO.md; falta aprobar responsables/RPO/RTO y ejecutar simulacro.

- [x] 2026-10-09: usuario confirma compra de Supabase Pro. Esto no acredita restauracion de respaldos, limites efectivos ni MFA de la cuenta.
- [ ] Adquirir Supabase Pro; comprobar limites, costos y respaldos reales, no solo el nombre del plan.
- [ ] Definir RPO (datos que se tolera perder) y RTO (tiempo de recuperacion); evaluar PITR adicional.
- [ ] Restaurar un respaldo en entorno aislado, medir tiempos y mantener copia independiente cifrada.
- [ ] Contratar instancia de API pagada en Render; revisar por separado workspace, logs y alertas de consumo.
- [ ] MFA en Render, Supabase, registrador, DNS y proveedor de correo; revisar miembros, tokens y recuperacion.
- [ ] Separar usuario de base de datos de API y migraciones; privilegios minimos, TLS verificado y restricciones de red.
- [ ] Revisar Data API, permisos anon/authenticated y RLS segun arquitectura. No activar RLS sin pruebas.
- [x] 2026-10-09, produccion: ajuste oficial del ruido PostgREST 3F000 aplicado con esquema vacio pgrst_no_exposed_schemas y recarga sin reinicio. Roles anon/authenticated sin USAGE sobre temo antes y despues. Falta observar nuevos logs; no equivale a auditoria completa de permisos. Ver DOMINIO_CORREO_POSTGREST_2026-10-09.md.

## Bloque 3: dominio y recuperacion (dependencia obligatoria)

- [x] 2026-10-09: usuario confirma dominio miscelaneaolivera.com adquirido y subdominios temo/api configurados. HTTPS y CORS del nuevo origen comprobados mediante peticiones publicas.
- [ ] Completar reconstruccion/publicacion del frontend con API propia y CSP compatible. Fuente preparada; bundle observado en produccion todavia utiliza API onrender.com.
- [ ] Resend: usuario confirma cuenta existente; verificar subdominio notificaciones.miscelaneaolivera.com, guardar clave de envio en Render y probar recuperacion administrativa. Configurar reenvio de soporte con destino privado confirmado por el usuario y validar entrega.
- [x] 2026-10-09: usuario confirma variables de correo guardadas en temo-api; captura con clave oculta. Resend aun verificando DNS; no se acredita envio real ni configuracion de soporte.
- [x] 2026-10-09, confirmacion posterior: captura Resend Verified para notificaciones.miscelaneaolivera.com. Pendiente entrega real y recorrido de recuperacion administrativa; dominio verificado no acredita esas pruebas ni el reenvio de soporte.
- [x] Usuario confirma entrega real del correo, pero codigo rechazado AUT-REQ-400. Desarrollo: corregida accion de auditoria SOLICITAR no soportada por CREAR; prueba integrada de solicitud y confirmacion, uso unico y MFA.89/89 pruebas backend, build/lint correctos. Pendiente despliegue autorizado y nueva solicitud real; no marcar recuperacion productiva completada.
- [x] 2026-10-10, desarrollo: recuperacion con cooldown60s y maximo3 solicitudes/15min por cuenta, persistente y compartido entre IP/instancias; codigo y auditoria atomicos antes de enviar, solicitudes frenadas conservan codigo vigente y fallos de envio consumen sin borrar historial.92/92 backend,21/21 frontend; concurrencia y rollback reales en preview. Ver VALIDACION_RECUPERACION_ANTIABUSO_2026-10-10.md. No desplegado.
- [x] 2026-10-09, desarrollo: transporte de recuperacion con timeout10s, rechazo de redirecciones y cinco pruebas sin envio real, preservando alcance administrativo y respuesta generica. Ver VALIDACION_CORREO_Y_LOGS_2026-10-09.md. No desplegado.
- [ ] Comprar dominio .com con MFA, bloqueo de transferencia y renovacion automatica.
- [ ] Crear app.DOMINIO.com y api.DOMINIO.com: agregar dominios en Render y CNAME en DNS al destino indicado por Render.
- [ ] Verificar HTTPS, URL del frontend/API, CORS y enlaces; conservar transicion probada y plan de vuelta atras.
- [ ] **Al confirmar que el dominio fue adquirido, retomar Olvide mi contrasena.** Configurar remitente personalizado, SPF/DKIM y politica DMARC gradual, validar entregabilidad.
- [ ] Recuperacion: respuesta generica, codigo/token de un uso y expiracion, limites de intentos, revocacion de sesiones y auditoria. Probar sin revelar si existe una cuenta.
- [ ] Decidir alcance de recuperacion para cajeros (actualmente restringido a Administrador); no ampliar silenciosamente.

Recordatorio persistente, no aviso programado: al informar la compra del dominio, esta tarea debe revisarse antes de cerrar su configuracion.

## Bloque 4: identidad y OTP

### Estado actual al 2026-10-08

- [x] 2026-10-10, desarrollo: login serializado por cuenta antes de crypt, bloqueo persistente coherente bajo concurrencia y contador renovado tras expiracion. Revalidacion de identidad/rol/version/bloqueo antes de entregar sesion y auditoria atomica.114/114 backend y21/21 frontend, build/lint correctos. Ver VALIDACION_LOGIN_CONCURRENTE_2026-10-10.md. No desplegado.

- [x] 2026-10-10, desarrollo: esquemas estrictos en login/recuperacion/MFA/cambio de contrasena/foto, rechazo de coercion, tamanos y factores ambiguos; errores sin reflejar secretos.97/97 backend con HTTP y preview,21/21 frontend, build/lint backend; API local actualizada. Ver VALIDACION_ENTRADAS_AUTENTICACION_2026-10-10.md. No desplegado.

- [x] MFA administrativo desplegado y probado por el usuario en produccion el 2026-10-07. Las notas de preparacion inferiores documentan etapas anteriores, no ausencia actual de MFA.
- [x] Desarrollo: cambios sensibles de usuarios/roles revocan sesiones; proteccion de Administrador propio/ultimo activo y codigos de roles esenciales; auditoria atomica de cambios sin secretos.
- [x] Desarrollo: Cerrar sesiones por usuario con confirmacion, API exclusiva de Administrador y auditoria; claves temporales criptograficas; rutas exactas durante cambio obligatorio y control de cambio concurrente de privilegios.
- [x] Desarrollo: unicidad normalizada de usuarios/correos (migracion043) y recuperacion rechazada ante identidad ambigua. Ver VALIDACION_IDENTIDADES_Y_ROLES_2026-10-08.md.
- [ ] Recorrido visual del nuevo control de sesiones con Administrador/MFA y publicacion autorizada del paquete. Inventario por dispositivo y reto adicional para operaciones sensibles siguen pendientes.

- [x] Preparacion de produccion autorizada 2026-10-07: respaldo legible y migracion 039 aplicada, sin alterar registros financieros. Dependencias actualizadas (audit 0), 34 pruebas backend y 8 frontend correctas. Ver `PREPARACION_DESPLIEGUE_SEGURIDAD_2026-10-07.md`.
- [ ] Configurar clave MFA en Render, publicar codigo y verificar activacion en produccion. No desplegar sin clave; acceso al panel pendiente.

- [x] Login MFA obligatorio para Administradores en desarrollo: primer acceso QR + confirmacion, accesos posteriores OTP, recuperacion de un uso, bloqueo persistente y sesiones sin factor rechazadas. 33 pruebas backend y 8 frontend correctas; build/lint correctos. Ver `VALIDACION_MFA_LOGIN_2026-10-07.md`. No desplegado.
- [ ] Validacion real en VIP Access, migracion/clave protegida de Render y procedimiento de perdida de telefono/codigos antes de desplegar.

- [x] Preparacion en desarrollo 2026-10-07: comparacion de aplicaciones y componente aislado de cifrado MFA ligado al usuario; 25 pruebas backend correctas. Ver `MFA_ADMINISTRADORES_2026-10-07.md`. No conectado al login; MFA aun no activo.
- [ ] Piloto VIP Access con credencial TEMO independiente por QR; no reutilizar credencial bancaria. Alternativas recomendadas: 2FAS Auth y Google Authenticator.

- [ ] Implementar MFA TOTP (RFC 6238) inicialmente obligatorio para Administrador; decidir politica de cajeros.
- [ ] Alta mediante QR tras reautenticacion y confirmacion de un codigo; guardar secreto cifrado con clave separada.
- [ ] Validacion con ventana horaria pequena, reloj sincronizado, limite de intentos y rechazo de reutilizacion.
- [ ] Sesion completa solo despues de ambos factores; no permitir evadir MFA con rutas alternativas.
- [ ] Codigos de recuperacion de un uso guardados como hash; perdida de telefono y reinicio de MFA con procedimiento auditado.
- [ ] Sesiones visibles/revocables, inactividad controlada y aviso de nuevos accesos; evaluar passkeys resistentes al phishing.
- [ ] Web: evaluar cookies HttpOnly/Secure/SameSite y CSRF. Movil: almacenamiento seguro del SO, tokens cortos y renovacion revocable.

TOTP aumenta seguridad, pero no evita por completo phishing ni abuso de una sesion ya robada. Esta implementado para Administrador; las tareas historicas pendientes deben leerse junto al estado actual indicado arriba.

## Bloque 5: auditoria y deteccion

- [x] 2026-10-08, desarrollo: botones Excel/PDF comunes y PNG del dashboard notifican EXPORTACION_SOLICITADA; API valida metadatos y rol, identidad desde sesion, sin archivo/contenido. Migracion042 solo preview. Build/lint,54 pruebas backend y8 frontend correctos. Ver VALIDACION_EXPORTACIONES_AUDITORIA_2026-10-08.md.
- [x] 2026-10-08, desarrollo: datos de exportaciones de tablas y PNG autorizados por API, alcance de registros revalidado y auditoria obligatoria previa con filas verificadas. Cliente sin fallback local ante fallo. Esto acredita entrega de datos, no que el archivo se guardo ni toda copia manual. Ver VALIDACION_SEGURIDAD_EXPORTACIONES_2026-10-08.md.
- [ ] Validacion final de apertura Excel, impresion PDF y descarga PNG por Administrador en navegador habitual, seguida de despliegue aprobado. La compatibilidad del archivo Excel HTML depende del importador.

- [x] 2026-10-08, desarrollo: consultasGET exitosas en rutas sensibles registran CONSULTAR/LECTURA_SENSIBLE con usuario, plantilla de operacion e ID UUID consultado cuando existe, sin contenido. Agrupacion5min por usuario/ruta/registro. Migracion041 solo preview; build/lint y52 pruebas backend correctos. Ver VALIDACION_LECTURAS_SENSIBLES_2026-10-08.md.

- [x] 2026-10-08, desarrollo: respuestas403 con identidad autenticada generan RECHAZAR/ACCESO_DENEGADO, ruta de servidor/metodo/IP valida, sin cuerpo/query/token. Dedupe60s por usuario/metodo/ruta y escrituras simultaneas acotadas. Logs tecnicos ya no incluyen query, mensaje de excepcion ni stack. Suite backend50/50, build/lint correctos. Ver VALIDACION_ACCESOS_DENEGADOS_2026-10-08.md.

- [x] 2026-10-08, desarrollo: correcciones de turnos cerrados guardan snapshot comparable original o de la ultima correccion, diferenciando anulacion y preservacion del cierre. Prueba de grupo cerrado, dos ediciones sucesivas, rechazo a cajero y arqueos/movimientos intactos. Suite backend completa 46/46, build/lint correctos. Ver VALIDACION_AUDITORIA_CIERRES_2026-10-08.md.

- [x] 2026-10-08, desarrollo: captura comparable de pestañas de grupos abiertos editados mediante updateGroup, con UUID/orden, estado, monto, moneda, banco, movimiento, tasas y efectivo almacenado. Visor vincula UUID y etiqueta conteos compartidos; 21 pruebas auditoria/regresion financiera correctas. Ver VALIDACION_AUDITORIA_GRUPOS_2026-10-08.md.

- [x] En desarrollo: edicion individual ordinaria conserva efectivo almacenado antes/despues; visor compara unidades por denominacion en NIO/USD, separando principal/vuelto. Datos ausentes o invalidos no se interpretan como cero. Build/lint y 19 pruebas de auditoria/regresion financiera aprobadas.

- [x] En desarrollo: detalle de cambios restringido al Administrador, UUID validado, campos escalares permitidos por entidad, sin JSON completos ni secretos; estados anteriores/ posteriores parciales identificados. Build/lint y 12 pruebas de auditoria/catalogos correctas.
- [ ] Ampliar captura de antes/despues y normalizacion de estructuras de grupos/denominaciones; el visor inicial no acredita cobertura completa. Revisar visualmente el detalle en preview.
- [x] En desarrollo: edicion individual ordinaria captura monto, moneda, banco, movimiento y tasas anteriores bajo bloqueo y en la misma transaccion que la edicion. Visor compara tasas por rutas permitidas. Prueba real de edicion 100 a 120, auditoria y anulacion/arqueo correctos; 18 pruebas de auditoria/regresion financiera aprobadas. Rutas digitales e historicas conservan su auditoria separada.

- [x] En desarrollo: Auditoria consulta los ultimos 500 eventos reales, solo Administrador y sin opciones de escritura. No expone JSON internos ni secretos. Pruebas de catalogos 9/9 con preview, build y lint correctos. Ver VALIDACION_AUDITORIA_2026-10-07.md.
- [ ] Registrar accesos, denegaciones, lecturas sensibles, exportaciones, cambios de permisos, anulaciones y MFA sin registrar secretos.
- [ ] Alertas de nuevos dispositivos, intentos anormales y extraccion masiva; responsables, retencion y proteccion de logs.
- [ ] Limites por identidad/operacion y controles de abuso sin cupo arbitrario de registros; paginacion y reduccion de consultas duplicadas.

## Bloque 6: dispositivos y app movil

- [ ] Piloto de dispositivos autorizados entre sucursales mediante Zero Trust/certificados o postura administrada.
- [ ] Proteger web Y API; impedir bypass por onrender.com y validar identidad del proxy en el origen.
- [ ] Tras validar dominios propios, evaluar desactivar subdominios onrender.com desde Render; esto no sustituye validar el proxy si se adopta Zero Trust.
- [ ] Procedimiento de equipos perdidos, revocacion y acceso de emergencia; no usar MAC/localStorage como prueba segura.
- [ ] API versionada, idempotencia de registros financieros y concurrencia; no repetir escrituras automaticamente tras un fallo de red.
- [ ] Definir operacion movil con Internet primero; no permitir liquidaciones offline sin diseno y conciliacion especificos.

## Bloque 7: validacion continua

### Publicacion autorizada del 2026-10-10

- [x] Usuario autoriza terminar y publicar el paquete acumulado, excluyendo expresamente el Control de gastos (solo local).
- [x] Usuario confirma auditoria, resumen, exportaciones, MFA y logout en desarrollo; correo recibido en produccion. Pendiente uso completo del codigo tras el despliegue.
- [x] Regresion final:151 pruebas backend y21 frontend, build/lint y npm audit sin vulnerabilidades conocidas reportadas.
- [x] Preflight productivo de solo lectura:43 migraciones coincidentes, indices e identidades correctos; TLS del cliente verificado. Sin SQL nuevo.
- [x] Respaldo nuevo del10deoctubre restaurado en servidor local aislado:62 tablas/vistas. No modifica produccion ni valida todos los ACL/RLS o recuperacion de claves externas.
- [x] API y web80d6594 activas a17:42 Managua; API/base saludables, bundle exacto con API propia, CSP/header/meta, CORS y rechazo de anonimos comprobados. Login carga sin errores observados. Ver ESTADO_DESPLIEGUE_2026-10-10.md. Primer fallo de CORS resuelto por configuracion, sin debilitar validacion.
- [x] Titular confirma recuperacion completa en produccion con el ultimo correo, mensaje de contrasena actualizada e inicio posterior con VIP Access. Validacion de esa cuenta, no de todos los Administradores; sin compartir claves ni codigos.
- [ ] Verificar garantia de cifrado del salto interno pooler/PostgreSQL; pg_stat_ssl=false no invalida TLS verificado del cliente, pero tampoco demuestra TLS interno.

- [x] 2026-10-10, desarrollo: politica compartida para claves nuevas, maximo72bytes UTF-8 compatible con pgcrypto bf; cambio, recuperacion y claves temporales. Hashes/login/MFA existentes conservados. Backend102/102 y frontend21/21, build/lint correctos. Ver VALIDACION_POLITICA_CONTRASENAS_2026-10-10.md. No desplegado.

- [x] 2026-10-09, desarrollo: resumen de transferencias por sucursal/direccion, conteo entre parentesis, cajeros y bancos digitales; monedas separadas.21/21 pruebas frontend, build/lint y QA visual Edge escritorio/movil con avisos simulados y confirmacion completa. Ver VALIDACION_RESUMEN_TRANSFERENCIAS_2026-10-09.md. No desplegado.

- [x] 2026-10-09: clasificado supabase_logs.json recibido:100 eventos3F000 identicos entre12:06 y12:59 Nicaragua, anteriores al ajuste de PostgREST. Pendiente comprobar logs posteriores; no se ocultan errores ni se habilita Data API. Ver VALIDACION_CORREO_Y_LOGS_2026-10-09.md.
- [x] Segundo archivo2026-10-09:222 eventos3F000 entre17:54 y19:52 Nicaragua, ninguno posterior en la exportacion. A20:55 verificada configuracion y aislamiento por SQL de solo lectura. Indicio de cese, no comprobacion continua; pendiente confirmar logs mas recientes si reaparece.
- [ ] Revisar PostgREST durante operaciones del10deoctubre: usuario informa que ultimo error coincide con cierre del negocio. No cerrar incidente basandose en ausencia de actividad; no hay monitor automatico programado.

### Eficiencia de transferencias del 2026-10-08

- [x] Revision agregada de fotos y consultas frecuentes de produccion, solo lectura, sin extraer datos financieros ni atribuir GB exactos a contadores SQL.
- [x] Validacion de sesion sin descargar foto; acceso al turno ligero y exclusivo del cajero; notificaciones/acceso pausados en pestana oculta y recuperados al volver; deduplicacion de GET solo en curso, aislada por sesion y sin cache de autorizacion.
- [x] Lectura redundante del turno eliminada en /shifts/current; datos financieros consultados nuevamente en cada peticion. Backend83/83, frontend18/18, build/lint; regresion financiera repetida18/18 y recorrido local de Transacciones, Arqueo y Saldos sin guardar operaciones. Ver OPTIMIZACION_EGRESS_2026-10-08.md.
- [x] Publicacion autorizada de estas optimizaciones: API7965d1c confirmada antes de publicar web13e690e; asset optimizado y protecciones HTTP comprobados. Sin migraciones ni cambios de claves.
- [ ] Comparar posteriormente Egress por dia/servicio. No sustituye contratar Pro antes de la restriccion ni elimina consumo previo.
- [ ] Evaluar paginacion en servidor y deteccion de cambios sin perder filtros, exportaciones, permisos ni actualizacion financiera.

### Paquete preparado el 2026-10-08 (solo desarrollo)

- [x] Backend79/79, frontend14/14, build/lint correctos; npm audit completo y produccion con0 vulnerabilidades conocidas reportadas.
- [x] Preflight de solo lectura local: identidades sin duplicados, roles esenciales y Administradores activos, indices/migraciones040-043 presentes, ningun usuario activo con rol no soportado.
- [ ] Puertas manuales y preflight real antes de autorizar publicacion. Respaldo nuevo obligatorio. Ver PREPARACION_PAQUETE_SEGURIDAD_2026-10-08.md. Este bloque no despliega produccion.

### Publicacion autorizada del 2026-10-08

- [x] Usuario confirma exportaciones y cierre de sesiones; autoriza publicacion del paquete acumulado.
- [x] Preflight de produccion correcto; respaldo nuevo legible y migraciones040-043 aplicadas mediante TLS verificado. Build/lint y93 pruebas correctos. Ver PREPARACION_PAQUETE_SEGURIDAD_2026-10-08.md.
- [x] Revision0374238 desplegada, API/base y web saludables; cabeceras, CORS y rechazo de anonimos en exportaciones comprobados el2026-10-08 22:30 Managua. Clave MFA y enrolamientos conservados.
- [ ] Confirmacion del titular del Administrador de acceso real con VIP Access despues de este despliegue; no se usaron claves privadas para las verificaciones automatizadas.

### Refuerzo de exportaciones del 2026-10-08 (solo desarrollo)

- [x] Exportaciones Excel HTML: cadenas con formato de texto y prefijo protector cuando comienzan con =, +, - o @, incluso tras espacios o controles. PDF sin cambios. Ver VALIDACION_EXCEL_FORMULAS_2026-10-08.md.
- [x] Regresion conjunta: 55 pruebas backend, 11 frontend, compilacion y lint correctos.
- [ ] Abrir un Excel exportado en la aplicacion usada por el negocio; confirmar importes, textos y que las formulas de prueba no se ejecuten.
- [ ] Evaluar despliegue del paquete acumulado con respaldo, migraciones 040-042 en orden y verificaciones de permisos, auditoria y operaciones financieras. No desplegado por este bloque.

### Despliegue del 2026-10-07

- [x] MFA y paquete de seguridad publicados en produccion: b06b201; API y base saludables, web con flujo MFA, CSP/anti-framing, CORS y no-store verificados. Ver PREPARACION_DESPLIEGUE_SEGURIDAD_2026-10-07.md.
- [x] Usuario confirma enrolamiento y acceso correcto del usuario Admin con VIP Access en produccion. No acredita todos los demas Administradores.

### Evidencia adicional del 2026-10-07 (solo desarrollo)

- [x] Usuario confirma PDF y PNG sin inconvenientes con Administrador de prueba y las protecciones actuales. No acredita foto de perfil ni cabeceras de produccion.
- [x] Validacion estricta de tokens de acceso: formato, algoritmo, identidad, version y tiempos; rechazo antes de consultar la base. 23 pruebas backend correctas. Ver `VALIDACION_TOKENS_2026-10-07.md`.

- [x] Minimizar sucursales, metadatos de cuentas compartidas y contexto de transferencias para cajeros; 21 pruebas backend y 8 frontend correctas. Ver `VALIDACION_ALCANCE_CATALOGOS_2026-10-07.md`.
- [ ] Completar recorrido manual PDF/PNG y pantallas administrativas con CSP antes de desplegar este paquete.

- [ ] Prueba independiente de penetracion autorizada antes de afirmar cierre de riesgos criticos.
- [ ] Regresion de transacciones multiples, tasas preferenciales, pendientes, saldos, arqueos y turnos cerrados.
- [ ] Protocolo de incidentes, baja de empleados, rotacion de secretos, actualizaciones y simulacro de recuperacion.
- [ ] Revisar este checklist en cada entrega de seguridad y dejar evidencia de lo que realmente se completo.
