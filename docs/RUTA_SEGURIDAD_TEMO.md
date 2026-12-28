# Ruta de seguridad de TEMO

Actualizado: 2026-12-27, hora de Managua. Documento operativo de seguimiento solicitado por el titular.

[Estado consolidado de producción, desarrollo y pendientes](CHECKLIST_SEGURIDAD_TEMO.md#estado-consolidado-al-12-de-diciembre-de-2026) · 12 de diciembre de 2026.

## Punto de continuación

**Siguiente — SEG-13G, ensayar migraciones y registro de huellas en una misma transacción local. Sigue abierta la incidencia de Windows. SEG-12 requiere participantes. SEG-03D y SEG-13D siguen aplazados.**

SEG-13F. [Entrega y retorno](ENTREGA_SEG13F_2026-12-27.md) preparados en laboratorio. Paquete local 5898f4f verificado e importado. Pendientes las comprobaciones externas y la autorización.

SEG-13E. [Candidato compatible verificado](CANDIDATO_SEG13E_2026-12-27.md). Copia aislada de 654 archivos, 255 artefactos coincidentes, 22 recorridos de navegador aprobados. Persistencia y respaldos externos sin activar.

SEG-04M. [Edición, anulación y decisión de entrega](RECUPERACION_SEG04M_2026-12-27.md). 77 pruebas aprobadas. Reversos y versiones comprobados en laboratorio. Publicación y recuperación integral pendientes.

SEG-04L. [Efectos de creación de transferencias](RECUPERACION_SEG04L_2026-12-27.md). 73 pruebas aprobadas. 12 escenarios y 120 variantes rechazadas en laboratorio. Reconstrucción pendiente.

SEG-04K. [Reinicio y custodia simulada](RECUPERACION_SEG04K_2026-12-27.md). 72 pruebas aprobadas. Se rechazaron copias incompletas y antiguas con el registro de control intacto. Falta custodia externa.

SEG-04J. [Confirmaciones y conciliación](RECUPERACION_SEG04J_2026-12-27.md) con nuevas conexiones al origen bloqueadas. 63 pruebas aprobadas. Una ausencia detectada sin reenvío. Clave y huellas en memoria durante el ensayo.

SEG-04I. [Ensayo por volumen y conciliación](RECUPERACION_SEG04I_2026-12-27.md) terminado en desarrollo. 100 000 transferencias recuperadas al corte. Una confirmada posterior ausente. Fase local de 11,899 s. Pérdida cero incumplida en el escenario y reapertura en quince minutos sin demostrar.

SEG-04H. [Reinicio del monitor y avisos operativos](RESPALDOS_SEG04H_2026-12-26.md) verificados en desarrollo. Se recuperan fechas omitidas, se conservan acuses y se limitan envíos. Corregidos los avisos de traspaso y la aceptación de resúmenes. Sin publicación.

SEG-04G. [Avisos, acuses y escalamiento](RESPALDOS_SEG04G_2026-12-26.md) verificados con buzón local. 83 pruebas aprobadas. Sin envío real ni publicación.

SEG-04F. [Supervisión de respaldos](RESPALDOS_SEG04F_2026-12-26.md) verificada en laboratorio. 49 pruebas aprobadas. Alertas locales sin envío externo ni programación.

SEG-04E. [Cuenta de lectura y servicio S3 local](RESPALDOS_SEG04E_2026-12-26.md) verificados en laboratorio. Último respaldo a las 20:00 de Managua. 36 pruebas aprobadas. Sin cambios en proveedores.

SEG-04D. [Propuesta B de ocho copias](RESPALDOS_SEG04D_2026-12-26.md) ensayada en desarrollo. 31 pruebas aprobadas. Almacenamiento simulado, sin programación real ni publicación.

SEG-04C. El 26 de diciembre se verificaron por captura 134,5 MB de base, 0,39 GB de disco usado de 2 GB y Storage sin buckets visibles. La tarea semanal local del 20 devolvió 0x800710E0 sin copia nueva. Última copia visible del 13 con SHA-256 coincidente, sin ensayo de restauración en esta revisión. Historial operativo de Windows deshabilitado. Causa sin confirmar.

SEG-04C. Evidencia del titular del 26 de diciembre de 2026. Siete copias físicas diarias visibles del 20 al 26. Última visible a las 08:24:34 de Managua. PITR disponible e inactivo. Los objetos de Storage quedan fuera. Según la [documentación de Supabase](https://supabase.com/docs/guides/platform/backups), incluso PITR contempla hasta dos minutos de pérdida. Falta acreditar continuidad de los confirmados y reapertura en 900 segundos.

SEG-14A. [Revisión de los 13 bloques y mantenimiento propuesto](REVISION_SEG14A_2026-12-26.md). El titular fijó para SEG-04 pérdida cero de movimientos confirmados y reapertura en 15 minutos como máximo. Cumplimiento sin demostrar.

SEG-12C. [Guion, acta y alcance de revisión](SIMULACRO_SEG12C_2026-12-26.md) preparados en desarrollo. Copia local de 623 archivos verificada. Sin envío ni publicación.

SEG-11 y SEG-13C. [Validación integral del candidato](VALIDACION_INTEGRAL_2026-12-26.md) terminada en desarrollo el 26 de diciembre. Coincidieron los 255 archivos compilados. Pasaron 20 recorridos de navegador y ambas auditorías de dependencias quedaron sin alertas. Sin publicación.

SEG-05E. [Capacidad y revisión de alertas agotadas](ALERTAS_SEG05E_2026-12-26.md) verificadas en laboratorio. 135 pruebas backend aprobadas. Sin activación en la API ni publicación.

SEG-05D. [Reinicio del emisor](ALERTAS_SEG05D_2026-12-26.md) ensayado en laboratorio. 132 pruebas backend aprobadas. Sin activación en la API ni publicación.

SEG-05C. [Receptor independiente](ALERTAS_SEG05C_2026-12-26.md) ensayado en laboratorio. 126 pruebas backend y recorrido en Edge en dos resoluciones. Sin entrega externa.

SEG-05B. [Reintentos y diagnóstico de alertas](ALERTAS_SEG05B_2026-12-26.md) terminados en desarrollo. 120 pruebas backend y un recorrido de componente en dos resoluciones. Sin publicación.

SEG-04B. [Restauración con borradores y recibos](RECUPERACION_SEG04B_2026-12-17.md) probada en laboratorio. 20 pruebas aprobadas. Pendientes objetivos y simulacro externo.

SEG-03D. [Preparación de temo_api](TEMO_API_SEG03D_2026-12-17.md) ensayada en desarrollo. 2.856 pruebas aprobadas. Sin cuenta permanente ni publicación.

SEG-13D. El titular confirma SSL de cliente en Render, sin AUTH_TOKEN_HOURS ni BATCH_DRAFT_KEY. Supabase muestra solo postgres como rol del proyecto y SSL obligatorio desactivado. El titular confirmó MFA personal en Render y Supabase y el prefijo postgres. en el usuario de conexión de la API. Priorizar la separación del rol administrativo y el de ejecución (SEG-03D).

SEG-13D. [Diagnóstico de permisos y TLS](VERIFICACION_SEG13D_2026-12-13.md) preparado en desarrollo. 24 pruebas aprobadas. La cuenta de mantenimiento no cumple el perfil restringido. Pendiente verificar el rol efectivo desde el servicio.

SEG-13C. [Candidato aislado](CANDIDATO_SEG13C_2026-12-13.md) aprobado en el control local de entrega. 255 artefactos coincidentes y siete recorridos aprobados. Sin publicación.

SEG-13B. [Compatibilidad y controles locales](CANDIDATO_SEG13B_2026-12-13.md) terminados. Retorno directo desaconsejado tras cobros administrativos. Sin publicación.

SEG-13A. [Propuesta y ensayo local](CANDIDATO_SEG13A_2026-12-13.md) terminados. 057 a 060 pendientes en producción. Dos compilaciones limpias idénticas. Sin publicación.

SEG-12B. [Recuperación administrativa y evidencias](RECUPERACION_SEG12B_2026-12-13.md) terminadas en desarrollo. 238 pruebas backend y dos recorridos en Edge aprobados. Sin publicación. Pendientes el simulacro humano y la revisión independiente de SEG-12.

SEG-12A. [Simulacros locales y matriz de revisión](SIMULACROS_SEG12_2026-12-13.md). 71 pruebas aprobadas, compilación y lint correctos. Sin publicación. Pendientes simulacro humano y revisión independiente. Sin autorización externa, avanzar con la preparación local de SEG-13.

SEG-11. [Verificación reproducible de entrega](ENTREGA_REPRODUCIBLE_2026-12-12.md) terminada en desarrollo. 70 pruebas backend y nueve frontend aprobadas. Cero avisos de ejecución y dos bajos en el conjunto completo. Sin candidato aprobado ni publicación.

SEG-10F. [Reautenticación y transporte web](TRANSICION_SESIONES_2026-12-12.md) evaluados en laboratorio. 225 pruebas backend, nueve frontend y un recorrido Edge aprobados. Se conserva el transporte actual. Sin publicación.

SEG-10E. [Inventario, privacidad, avisos y limpieza](INVENTARIO_SESIONES_2026-12-12.md) terminados en laboratorio y maqueta independiente. 221 pruebas backend, dos frontend y dos recorridos aprobados. Sin activación ni publicación.

SEG-10D. [Operaciones sensibles y sesiones](SESIONES_OPERACIONES_2026-12-12.md) verificadas en el prototipo aislado. 214 pruebas aprobadas, compilación y lint correctos. Sin activación ni publicación.

SEG-10C. [Cierre y revocación](REVOCACION_SESIONES_2026-12-12.md) terminados en el prototipo aislado. 203 pruebas aprobadas, compilación y lint correctos. Sin activación ni publicación.

SEG-10B. [Prototipo de sesiones](PROTOTIPO_SESIONES_2026-12-12.md) terminado en aislamiento. Dos procesos Node y PostgreSQL desechable. 192 pruebas backend aprobadas. Sin activación ni publicación.

SEG-10A. [Diseño de sesiones individuales](SESIONES_INDIVIDUALES_2026-12-12.md) terminado. 40 pruebas de backend y 9 de frontend sobre controles existentes, dos recorridos de maqueta. Sin activación ni publicación.

SEG-09D terminado en desarrollo. [Cupos entre procesos](CAPACIDAD_INSTANCIAS_2026-12-12.md). Dos procesos ensayados, 32 pruebas aprobadas. Los contadores siguen siendo locales. Pendiente confirmar topología y capacidad reales. Sin publicación.

SEG-09C terminado en desarrollo. [Cancelación de lecturas](CANCELACION_LECTURAS_2026-12-12.md). 726 pruebas aprobadas, compilación y lint correctos. Validación externa del proxy y pooler pendiente. Sin publicación.

SEG-09B terminado en desarrollo. [Pendientes paginados](PENDIENTES_PAGINADOS_2026-12-12.md). 80 lecturas sin fallos, pruebas de permisos, totales, selección y exportaciones aprobadas. Sin publicación.

SEG-09A. [Medición de capacidad](CAPACIDAD_LOCAL_2026-12-12.md). 80 lecturas sin errores, 12 visitas a Pendientes, dos recorridos de Transacciones y ocho pruebas de límites aprobadas. Sin publicación.

SEG-08E. [Recuperación por correo](SEGURIDAD_CORREO_2026-12-12.md). 36 pruebas locales aprobadas. Se mantiene el alcance administrativo. Pendientes entrega real, reenvío y DNS. Sin publicación.

SEG-08D. [Piloto y respuesta ante pérdida de equipo](SEGURIDAD_DISPOSITIVOS_2026-12-12.md). Diseño terminado, 11 pruebas locales de sesiones aprobadas. Ensayos D1 a D8 pendientes. Sin publicación.

SEG-08C terminado en desarrollo. [Dominios, orígenes y proxy](SEGURIDAD_ORIGENES_2026-12-12.md). 20 pruebas aprobadas, compilación y lint correctos. Falta evidencia externa de dominios y proxy. Sin publicación.

SEG-08B terminado en desarrollo. [Accesos, recuperación y rotación](SEGURIDAD_PROVEEDORES_2026-12-12.md). 23 pruebas de backend y 6 de frontend aprobadas. Las 42 comprobaciones de cuentas siguen pendientes de evidencia externa. Sin publicación.

SEG-08A terminado en desarrollo. [Pruebas de TLS y CA](SEGURIDAD_TLS_POSTGRES_2026-12-12.md). 23 pruebas aprobadas. Falta la comprobación desde Render y la evidencia del salto interno del pooler. Sin publicación.

SEG-07D.3 terminado en desarrollo. [Liquidaciones independientes](SEGURIDAD_BORRADORES_LIQUIDACIONES_2026-12-12.md). 57 pruebas de backend, SQL y lanzador, cinco recorridos con recuperación y cinco de compatibilidad. Migración 060 solo local. Sin publicación.

SEG-07D.2 terminado en desarrollo. [Borradores de ediciones](SEGURIDAD_BORRADORES_EDICION_2026-12-11.md). 54 pruebas de backend y SQL, tres recorridos de navegador, compilación y lint aprobados. Migración 059 solo local.

SEG-07D.1 terminado en desarrollo. [Borradores de transferencias nuevas](SEGURIDAD_BORRADORES_TRANSFERENCIAS_2026-12-11.md). 53 pruebas de backend y SQL, dos recorridos de navegador a ambas resoluciones, compilación y lint aprobados. 058 solo en desarrollo.

SEG-07C terminado en desarrollo. [Recuperación desde pantalla](SEGURIDAD_RECUPERACION_PANTALLA_2026-12-11.md). Migración 057 solo en preview local. 76 pruebas de backend y SQL, 4 de frontend y 4 recorridos aprobados. Sin publicación.

SEG-07B terminado en desarrollo para [almacenamiento cifrado](SEGURIDAD_ALMACENAMIENTO_BORRADORES_2026-12-11.md). 7 pruebas en instancia desechable y 19 regresiones aprobadas, build y lint correctos. SQL candidato sin activar en preview habitual ni producción.

SEG-07A terminado en desarrollo. [Protección de borradores](SEGURIDAD_BORRADORES_2026-12-11.md). Confirmación incompleta y borrado tardío corregidos. Cifrado y conciliación internos ensayados. 19 SQL, 4 frontend y tres recorridos aprobados. Sin persistencia activa ni publicación.

SEG-06C terminado en desarrollo. [Diagnóstico local por turno](SEGURIDAD_INTEGRIDAD_TURNO_2026-12-11.md). 18/18 en normal y restringido, build y lint correctos. Sin publicación.

SEG-06B terminado en desarrollo. [Reenvío de formularios](SEGURIDAD_REENVIO_FORMULARIOS_2026-12-11.md). Transferencias conserva el cuerpo y separa confirmación de refresco. Cinco suites de navegador, build y lint aprobados. Sin publicación.

SEG-06A terminado en desarrollo. [Interrupciones y recibos](SEGURIDAD_INTERRUPCIONES_2026-12-11.md). 22 cortes, 51/51 comprobaciones, build y lint aprobados. Sin publicación.

SEG-05A terminado en desarrollo. [Alertas locales](SEGURIDAD_ALERTAS_2026-12-11.md) de captura, accesos y exportaciones. 116/116, build y lint aprobados. SEG-05B pendiente de destino, responsables, retención y recepción externa.

SEG-04A terminado en desarrollo. [Simulacro cifrado](SEGURIDAD_RECUPERACION_2026-12-11.md) con 7/7 aprobadas, build y lint correctos. SEG-04B con objetivos definidos. Faltan responsables, copia independiente y recuperación integral.

SEG-03C terminado en desarrollo. [Conexión dedicada y transición](SEGURIDAD_LOGIN_SQL_2026-12-11.md). 29/29 aprobadas, build y lint correctos. SEG-03D pendiente de autorización y evidencia externa. Sigue SEG-04 en desarrollo. Sin publicación.

SEG-03B terminado en desarrollo: [perfil explícito por objeto](SEGURIDAD_PERFIL_SQL_2026-12-11.md). 71 relaciones, 51 funciones y 19 enums inventariados; capacidades/denegaciones y recorridos reales comprobados con SET LOCAL ROLE. 2.638 comprobaciones distintas aprobadas, limpieza final 23/23, build/lint correctos. Candidato no activado en la API; sin permisos persistentes ni publicación. SEG-03C debe comprobar conexión/pool real y separación de credenciales, política de PUBLIC/objetos futuros, transición y retorno. SEG-03D conserva validación/autorización productiva pendiente.

SEG-03A terminado en desarrollo: [diagnóstico efectivo de privilegios](SEGURIDAD_PRIVILEGIOS_SQL_2026-12-11.md). Corregidas cinco omisiones reproducidas por columna/propiedad y ampliada detección de roles predefinidos. 27 comprobaciones aprobadas; repetición de limpieza 14/14; build/lint correctos. CLI de solo lectura rechaza correctamente el usuario administrativo del preview. SEG-03 sigue Avanzado: el perfil por objeto se completó en B; faltan conexión LOGIN dedicada y validación/autorización productiva. Sin publicación ni grants persistentes.

SEG-02/F4/F4B terminados en desarrollo para el alcance documentado: [conciliación final](SEGURIDAD_CONCILIACION_RUTAS_2026-12-10.md). Corregida apertura de preparados con sucursal/caja/asignación no vigente; cinco rechazos HTTP y espera administrativa real. 538 comprobaciones normales/restringidas, 1.416 regresiones y siete de inventario aprobadas (1.961 distintas), build/lint correctos. Matriz de 82 rutas y 38 HEAD conciliada; límites de infraestructura y entrega permanecen en los bloques correspondientes. Revisión final: 2026-12-11. Sin publicación.

F4B prioridad 2 terminada en desarrollo: [conversiones y reversión con vuelto](SEGURIDAD_CONVERSIONES_VUELTO_SQL_2026-12-09.md). Ocho escenarios SQL completos (9 comprobaciones) normal/restringidos, más 1.304 regresiones: 1.313 distintas aprobadas. Tasas normal/D, abonos anteriores, efectivo, auditoría y reintentos conservados; build/lint correctos. Sin cambios de lógica ni publicación.

F4B prioridad 1 terminada en desarrollo: [concurrencia de asignaciones](SEGURIDAD_ASIGNACIONES_TRANSFERENCIAS_2026-12-09.md). Carrera reproducida y corregida en creación/edición de transferencias; bloqueo compartido antes de identidad/turno y sucursal activa. 35 comprobaciones nuevas normal/restringidas; selección amplia 1.362 aprobadas (incluye las 35), build/lint correctos. Prioridades 2 y 3 completadas en entregas posteriores; consultar el punto de continuación vigente. Sin publicación.

SEG-02F4A terminado en desarrollo: [rutas restantes y variantes de estado](SEGURIDAD_RUTAS_VARIANTES_2026-12-07.md). Ocho rutas previamente por contrastar, ABONADO/VENCIDO NIO/USD y operaciones en turnos no operativos. 258 comprobaciones normal/restringidas y 125 regresiones (383 distintas); build/lint correctos. F4 permanece Avanzado: el documento enumera los tres pendientes concretos de F4B. Sin cambio de lógica ni publicación.

SEG-02F3 terminado en desarrollo: [evidencia de lecturas/exportaciones reales](SEGURIDAD_LECTURAS_EXPORTACIONES_HTTP_2026-12-06.md). 35 rutas GET/HEAD por cinco actores y seis manejadores de exportación; 663 comprobaciones normales/restringidas más 59 regresiones (722 distintas). Build/lint correctos. Sin cambios de lógica ni producción. F4 debe resolver las filas/variantes restantes antes de cerrar SEG-02.

SEG-02F2 terminado en desarrollo: [evidencia de autenticación](SEGURIDAD_AUTENTICACION_HTTP_2026-12-05.md). Ocho manejadores reales, GET/HEAD de sesión, credenciales, MFA y SQL; 137 comprobaciones normales/restringidas y 77 regresiones aprobadas (214 distintas). Build/lint correctos. Sin cambios de lógica ni publicación.

SEG-02F1 terminado en desarrollo: [evidencia entrega/exportaciones](SEGURIDAD_ENTREGA_EXPORTACIONES_2026-12-05.md). 44 subcasos HTTP GET/HEAD y 80 de autorización/auditoría de exportación; 156 comprobaciones en normal/repetición restringida más 64 regresiones aprobadas. Build/lint correctos, sin cambio de lógica ni producción. SEG-02F permanece Avanzado: F2/F3 terminados; F4 variantes financieras y conciliación final. Los alcances y límites están en la evidencia; no cerrar SEG-02 por conteos acumulados.

SEG-02E terminado en desarrollo: [evidencia catálogos/Directorio](SEGURIDAD_CATALOGOS_DIRECTORIO_2026-12-03.md). 247 casos nuevos; matriz 1.273 normal/restringida y 78 regresiones aprobadas. Permisos, identidad/MFA, orden del Directorio, versiones y reenvíos. Sin cambios de lógica ni producción; SEG-02 continúa Avanzado. SEG-02F debe conciliar las variantes pendientes de cada fila; no cerrar la matriz por acumulación de conteos.

SEG-02D terminado en desarrollo: [evidencia turnos/traspasos](SEGURIDAD_TURNOS_TRASPASOS_2026-12-02.md). 196 casos nuevos; matriz 1.026 normal/restringida y 61 regresiones aprobadas. Propuestas/resoluciones, solicitudes/liberación de cierre, revalidación del receptor y cierre administrativo. Sin cambios de lógica ni producción; SEG-02 continúa Avanzado.

SEG-02C terminado en desarrollo: [evidencia pendientes/liquidaciones](SEGURIDAD_PENDIENTES_LIQUIDACIONES_2026-12-02.md). 271 casos nuevos; matriz 830 aprobada en preview normal/restringido y 23 regresiones relacionadas. Pagos, reaperturas, lotes incompatibles y compensaciones entre monedas; sin cambios de lógica ni producción. SEG-02 continúa Avanzado.

SEG-02B terminado en desarrollo: [evidencia transacciones/grupos](SEGURIDAD_TRANSACCIONES_GRUPOS_2026-12-02.md). 248 casos nuevos; matriz acumulada 559 más 20 regresiones aprobadas. No se cambió lógica de aplicación. SEG-02 continúa Avanzado.

SEG-02A2 terminado en desarrollo: [evidencia USD/creación/contexto](SEGURIDAD_TRANSFERENCIAS_USD_CONTEXTO_2026-12-02.md). Matriz final 311 comprobaciones más 17 de regresión aprobadas; SEG-02 continúa Avanzado, con límites por fila visibles.

SEG-02A1 terminado en desarrollo: matriz NIO de edición/anulación y regresión relacionada. [Matriz por ruta](MATRIZ_PERMISOS_SEG02.md) y [evidencia](SEGURIDAD_MATRIZ_TRANSFERENCIAS_2026-12-02.md). SEG-02 permanece Avanzado; no se cerró la matriz integral.

SEG-02 se divide en entregas verificables: A transferencias; B transacciones/grupos; C pendientes/liquidaciones; D turnos/traspasos; E catálogos/Directorio; F autenticación/exportaciones y conciliación final de cobertura. Un subbloque terminado no cierra la matriz integral.

SEG-01 terminado en desarrollo. Usar el [inventario de rutas](INVENTARIO_RUTAS_SEGURIDAD.md) y su [evidencia](SEGURIDAD_INVENTARIO_RUTAS_2026-12-01.md) para contrastar la cobertura SQL/servicio por fila y priorizar huecos; no repetir el inventario desde cero.

Trabajo autorizado: desarrollo local y documentación. «Avanzar con el siguiente» autoriza continuar esta ruta en desarrollo; no autoriza publicar, cambiar infraestructura productiva, contratar servicios ni realizar pruebas financieras en producción. Preparar los cambios y verificaciones concretas antes de solicitar una autorización que realmente sea necesaria.

Este documento determina el orden vigente. [CHECKLIST_SEGURIDAD_TEMO.md](CHECKLIST_SEGURIDAD_TEMO.md) conserva la historia y evidencia detallada. Una casilla histórica sin marcar no invalida una entrega posterior. Ante contradicciones, revisar las fuentes y el código antes de cambiar el estado; no dar por realizado un control por inferencia.

## Estados y reglas de actualización

| Estado | Significado |
|---|---|
| Pendiente | No se ha iniciado el alcance concreto de esta ruta. Puede existir trabajo previo relacionado. |
| En curso | Se está ejecutando; registrar el punto exacto y lo que falta. |
| Avanzado | Hay entregables comprobados, pero quedan criterios de aceptación pendientes. |
| Terminado en desarrollo | Todos los criterios locales del bloque están implementados y verificados. No implica publicación. |
| Por validar externamente | Falta evidencia del titular, proveedor, equipo real o runtime productivo. |
| Bloqueado | Una dependencia concreta impide continuar este bloque; indicar causa y acción necesaria. No confundir con trabajo difícil. |
| Cerrado | Se cumplieron todos sus criterios, incluidas las verificaciones externas/productivas cuando correspondan. |
| No aplica | Decisión explícita y justificada; no usar para ocultar un pendiente. |

Publicación se registra por separado: **No aplica / No publicado / Preparado / Publicado**, con fecha, revisión y evidencia. No usar porcentajes subjetivos ni cantidad de pruebas como porcentaje de seguridad.

Al recibir «avanzar con el siguiente»:

1. Leer esta ruta, el encabezado del checklist y las evidencias del bloque. Revisar Git, instrucciones aplicables y cambios existentes. Confirmar que lo marcado terminado sigue siendo coherente con el código y los cambios posteriores; repetir pruebas solo cuando sea necesario.
2. Elegir el siguiente bloque disponible según prioridad y dependencias. Si el primero depende de autorización externa, dejarlo señalado y continuar trabajo local independiente; nunca interpretar la espera como aprobación.
3. Registrar el bloque como En curso, concretar alcance y criterios observables. Si es demasiado grande, dividirlo en subbloques con identificadores estables y dejar visible lo restante.
4. Implementar y verificar con datos sintéticos y aislamiento. Conservar auditoría financiera, permisos, precisión monetaria, tasas, versionado e idempotencia. No relajar validaciones para obtener pruebas exitosas.
5. Antes de finalizar, actualizar la tabla, su ficha/evidencia, la bitácora y el punto de continuación. Registrar archivos relevantes, resultados reales, limitaciones y dependencias; no afirmar pruebas no ejecutadas ni ocultar fallos/omisiones.
6. Actualizar también el checklist con un resumen y enlace, evitando duplicar toda la ficha. Informar al titular qué terminó, qué sigue y qué requiere acción externa.

Si aparece una vulnerabilidad urgente, puede adelantarse un bloque: registrar el motivo y conservar los pendientes desplazados. El trabajo continuo de mantenimiento no debe impedir definir y cerrar esta primera etapa.

## Orden y estado actual

P0: aislamiento y recuperación críticos. P1: detección y resistencia operativa. P2: consolidación y validación final. Responsable técnico de preparación: agente de desarrollo; decisiones de negocio y autorizaciones externas: titular. Designar responsables operativos concretos en los bloques que lo requieran, sin inventar nombres.

| ID | Prioridad / bloque | Estado | Dependencias y próximo paso | Publicación |
|---|---|---|---|---|
| SEG-00 | Seguimiento único y prioridades | Cerrado | Ruta creada; actualizarla en cada entrega | No aplica |
| SEG-01 | Inventario de rutas y política obligatoria | Terminado en desarrollo | 9 controladores, 120 combinaciones con HEAD; verificación obligatoria en build y evidencia enlazada | No publicado |
| SEG-02 | Matriz integral de permisos y concurrencia | Terminado en desarrollo | A1/A2/B/C/D/E/F1/F2/F3/F4 conciliados; 82 rutas + 38 HEAD, evidencia y límites en MATRIZ_PERMISOS_SEG02.md. Cierre local 2026-12-11 | No publicado para las ampliaciones recientes |
| SEG-03 | Rol SQL mínimo y separación API/migraciones | Por validar externamente | A/B/C y ensayo local D terminados. Falta validar D en el proveedor | No publicado |
| SEG-04 | Continuidad, respaldos y recuperación | Avanzado | A terminado. B ensayado localmente. C con evidencia parcial del proveedor y D/E/F/G/H/I/J/K/L/M en laboratorio, objetivos definidos, faltan responsables, copia independiente y ensayo integral externo | No aplica a ensayos; configuración externa por verificar |
| SEG-05 | Auditoría central, retención y alertas | Avanzado | A a E locales terminados. Pendiente de retención, centralización y entrega externa | Ampliaciones no publicadas |
| SEG-06 | Resultados inciertos y conciliación financiera | Terminado en desarrollo | A/B/C verificados para el alcance local. Cierres especiales y habilitación externa fuera del ensayo | Ampliaciones no publicadas |
| SEG-07 | Borradores resistentes a recarga y fallos | Terminado en desarrollo | A/B/C y D.1 a D.3 verificados localmente. Pendiente validación con sesión real | No publicado |
| SEG-08 | TLS, proveedores, red y dispositivos | Avanzado | A a E terminados en alcance local. Faltan evidencia externa, piloto de equipos y entrega de correo | No publicado |
| SEG-09 | Capacidad, consultas y límites entre instancias | Avanzado | A a D terminados en alcance local. Pendientes topología, capacidad real, proxy y pooler. Coordinación global condicionada a arquitectura y requisitos | Ampliaciones no publicadas |
| SEG-10 | Sesiones individuales y acciones sensibles | Avanzado | A a F terminados en alcance local. Integración condicionada al aislamiento por pestaña. Sin activación en TEMO | Ampliaciones no publicadas |
| SEG-11 | Validaciones automáticas de entrega | Terminado en alcance local | Control de desarrollo y candidato, comparación web con evidencia aportada. Pendiente integración obligatoria externa | Sin publicación |
| SEG-12 | Revisión independiente y simulacro | Avanzado | A, B y preparación C terminados localmente. Faltan simulacro humano y revisión sobre candidato estable; pentest requiere autorización específica | No aplica |
| SEG-13 | Preparación, publicación y comprobación real | Avanzado | A, B y C locales terminados. D avanzado. E y F terminados en laboratorio. Requiere autorización nueva; no esperar al final si un arreglo urgente necesita entrega separada | No publicado |
| SEG-14 | Cierre de etapa y mantenimiento | Avanzado | Revisión A terminada. Faltan cierres o excepciones aceptadas y acuerdo de mantenimiento | No aplica |

El orden es de atención, no exige terminar una gestión externa antes de avanzar con el siguiente trabajo local. SEG-03, SEG-04, SEG-05 y SEG-08 pueden prepararse sin alterar producción. Una publicación parcial debe registrarse por bloque y revisión; no cerrar todo el programa por un despliegue.

## Criterios de aceptación por bloque

### SEG-01 — Inventario y política de rutas

- Inventario de todas las rutas/métodos, indicando públicas, autenticadas, financieras, administrativas y exportaciones; incluir HEAD y escrituras implícitas en consultas.
- Cada ruta debe tener política explícita, controles esperados, prueba/evidencia y responsable de resolver ambigüedades. Las rutas deshabilitadas permanecen denegadas hasta definir su permiso.
- Prueba automática que falle ante rutas nuevas sin clasificación; comprobar también que no se amplía accidentalmente el conjunto público.
- Termina localmente cuando el inventario coincide con controladores reales y la prueba detecta una ruta sintética sin política. No equivale todavía a acreditar toda la matriz SQL.

### SEG-02 — Matriz de permisos

- Cubrir rol, sucursal, turno, propietario, estado, moneda cuando afecte el alcance, registros históricos y lectura/escritura/exportación.
- Incluir IDs ajenos/manipulados, usuario/rol inactivo, revocación, expiración y cambios de alcance mientras la operación espera; verificar caminos permitidos y denegados.
- Acreditar controles con HTTP y SQL real aislado donde corresponda; mocks no sustituyen las pruebas de alcance, bloqueo y rollback.
- Termina cuando cada fila de SEG-01 tiene evidencia adecuada o una excepción explícita pendiente de decisión. Una excepción de seguridad sin resolver impide cerrar su fila.

### SEG-03 — Privilegios SQL

- Inventariar privilegios realmente necesarios y probar la aplicación con rol sin propiedad ni administración, manteniendo operaciones válidas y auditoría obligatoria.
- Comprobar rechazo de DDL y alteración indebida de bitácora/migraciones; separar credenciales de aplicación y mantenimiento, sin exponer secretos en informes.
- Preparar transición, validación y retorno. Verificar el usuario efectivo desde Render; la configuración local no lo demuestra.
- Cierre completo requiere evidencia del runtime productivo y cambio autorizado si es necesario. No ejecutar cambios de roles/grants por una instrucción genérica de avanzar.

### SEG-04 — Continuidad

- Objetivos del titular del 26 de diciembre de 2026. RPO cero para movimientos confirmados y RTO máximo de 15 minutos. Faltan evidencia, responsables y acceso de emergencia.
- Copia independiente cifrada, retención y acceso comprobados; recuperación incluye datos, esquema, permisos y disponibilidad de claves/configuración, sin publicarlas.
- Ensayo aislado medido, comparación de integridad y procedimiento para no sobrescribir movimientos posteriores.
- No marcar cerrado solo porque existe un dump o un plan pagado. Ya hay restauraciones verificadas: ampliar esa evidencia, no empezar de cero.

### SEG-05 — Auditoría y detección

- Definir eventos, retención, acceso y destino externo; distinguir auditoría financiera obligatoria de captura auxiliar best effort.
- Alertar sobre fallos de captura, accesos anormales y extracción inusual; probar entrega al responsable con datos sintéticos y sin contenido financiero privado.
- Comprobar comportamiento ante reinicio, saturación e indisponibilidad del destino. No sustituir auditoría atómica por una cola auxiliar.
- Preparación local puede terminar separadamente; cierre exige configuración externa autorizada y evidencia de recepción.

### SEG-06 — Interrupciones y conciliación

- Probar desconexión antes/después de COMMIT, respuesta perdida, reenvío con misma referencia y reinicio entre confirmación y respuesta en las familias financieras relevantes.
- Asegurar un solo efecto, consulta/conciliación del resultado y ausencia de reintentos automáticos con referencia nueva.
- Diseñar diagnóstico de integridad entre movimientos, pendientes, saldos, recibos y auditoría; ensayar con errores sintéticos conocidos y evitar falsos positivos por estados legítimos.
- El diagnóstico informa; no modifica importes ni corrige dinero automáticamente. Fijar coste y permisos antes de habilitarlo.

### SEG-07 — Recuperación de borradores

- Definir amenaza y retención antes de elegir almacenamiento: evitar datos financieros sensibles en texto plano o cifrado aparente con la clave junto al borrador.
- Recuperación ante recarga/cierre/crash con aislamiento por usuario/turno, borrado tras éxito/caducidad y tratamiento de equipos compartidos.
- Conciliar resultados inciertos antes de ofrecer reenvío; conservar referencia, monedas, tasas y pendientes sin autorizar un turno cerrado ni una sesión revocada.
- Declarar formularios cubiertos y excluidos. Ampliar a transferencias, edición histórica y liquidación independiente mediante subbloques; no prometer cobertura no implementada.

### SEG-08 — Infraestructura y dispositivos

- Verificar rechazo de CA/certificados inválidos desde el Node real de Render; distinguir TLS cliente/pooler y salto interno. Timeout/DNS no acredita rechazo TLS.
- Revisar MFA, miembros, tokens, recuperación y rotación de Render/Supabase/Cloudflare/Resend; confirmar dominios, origen/proxy y exposición alternativa.
- Diseñar piloto de dispositivos administrados y procedimiento de equipo perdido; cualquier Zero Trust debe cubrir web y API y no permitir bypass por origen alternativo.
- Verificar entregabilidad y política de correo pendiente; decidir explícitamente si se amplía recuperación a otros perfiles. Compras y cambios externos requieren autorización aplicable.

### SEG-09 — Capacidad y disponibilidad

- Medir p50/p95, red/renderizado, SQL, espera del pool, CPU/memoria y errores con datos sintéticos representativos y concurrencia definida.
- Paginar Pendientes preservando totales, filtros, permisos y exportaciones. Transacciones ya tiene paginación: comprobarla, no registrarla otra vez como función inexistente.
- Verificar liberación/cancelación de recursos ante desconexión y tiempos máximos seguros; evaluar límites compartidos entre instancias si esa arquitectura se utiliza.
- No aumentar pool/límites ni reducir historial para aparentar rapidez. Registrar objetivos y resultados, sin declarar un SLA productivo a partir de pruebas locales.

### SEG-10 — Sesiones y acciones sensibles

- Conservar duración de trece horas, avisos de quince/cinco minutos e inactividad configurada; no confundir sesión vigente con autorización permanente.
- Diseñar inventario y revocación individual por sesión/dispositivo y avisos de acceso; definir retención y privacidad de metadatos.
- Evaluar reautenticación para acciones administrativas críticas y cookies HttpOnly/Secure/SameSite con CSRF, documentando compatibilidad y decisión antes de migrar.
- Las mejoras opcionales (p. ej., passkeys) pueden quedar fuera de esta etapa mediante decisión explícita; no hacerlas requisitos infinitos de cierre.

### SEG-11 — Entrega reproducible

- Automatizar build/lint, pruebas adecuadas, revisión de dependencias, secretos y manifiesto del candidato; detectar diferencias entre artefacto probado y publicado.
- Definir qué fallos bloquean entrega y cómo se documentan excepciones con responsable y vencimiento; ningún bypass silencioso.
- Probar que un fallo sintético impide aprobar el candidato y que un candidato válido pasa. No introducir despliegue automático sin autorización.
- Mantener seguimiento de avisos nuevos: la auditoría en cero del 1 de diciembre no es garantía futura.

### SEG-12 — Revisión independiente

- Revisión contra requisitos aplicables de OWASP ASVS y prueba independiente con alcance, entorno, cuentas sintéticas y autorización definidos.
- Simular incidente, baja de empleado y pérdida de acceso/equipo, comprobando responsables, revocación, comunicación y recuperación.
- Clasificar hallazgos, corregir y repetir pruebas. No presentar una revisión propia como pentest independiente.

### SEG-13 — Publicación

- Preparar candidato concreto, revisión de cambios, exclusión de gastos/secretos/certificados/backups/tmp/informe privado, regresión, respaldo y retorno compatible.
- Obtener autorización nueva y coordinar pausa si el despliegue lo necesita. Revisar referencias Git y configuración efectiva; aplicar solo migraciones realmente pendientes.
- Verificar API/web/esquema, versiones, acceso anónimo rechazado y confirmación legítima del titular en funciones habituales. Registrar también la duración efectiva de sesión en Render.
- No usar pruebas financieras ficticias ni suplantar sesiones productivas. No restaurar respaldos sobre movimientos posteriores ni retirar migraciones automáticamente.

### SEG-14 — Cierre y mantenimiento

- Al concluir las mejoras, recordar al titular realizar otra auditoría profunda de seguridad y evaluar nuevas mejoras. Acordar alcance y autorización antes de ejecutarla.

- Cada bloque debe estar cerrado o tener excepción de alcance explícitamente aceptada, con motivo, riesgo, responsable y revisión. Los bloqueados y las verificaciones ausentes siguen abiertos.
- Registrar un resumen de riesgos residuales, revisión publicada, evidencia funcional y tareas periódicas con responsable y frecuencia acordados.
- Cerrar esta etapa no significa seguridad absoluta ni fin del mantenimiento. No crear automatizaciones programadas sin que se soliciten.

## Base ya realizada y evidencias

| Área | Estado acreditado al iniciar esta ruta | Evidencia |
|---|---|---|
| Paquete del 23 de noviembre | Publicado; confirmación funcional del titular aún pendiente según documento | [Despliegue](DESPLIEGUE_2026-11-23.md) |
| Sesión, Panel General y aviso de cierre | Implementados en desarrollo; trece horas y avisos 15/5 | [Panel, sesión y cierre](PANEL_SESION_CIERRE_2026-11-29.md) |
| Recuperación de formulario múltiple | En memoria, misma pestaña, dos horas; no cubre recarga/crash | [Borradores](SESION_BORRADORES_2026-11-27.md) |
| Identidad, MFA, vigencia y confirmación de login | Bloques locales terminados; no publicados | [Confirmación de login](SEGURIDAD_CONFIRMACION_LOGIN_2026-12-01.md), [Cuenta/sesión](SEGURIDAD_CUENTA_SESION_2026-12-01.md) y checklist |
| Capacidad de reportes | Cupos por proceso verificados con dos procesos locales. Pendiente capacidad y topología reales | [Capacidad](SEGURIDAD_CAPACIDAD_REPORTES_2026-11-29.md) |
| Transacciones paginadas | Implementación y ensayos locales documentados; no acredita rendimiento productivo completo | [Paginación](TRANSACCIONES_PAGINADAS_2026-10-30.md) |
| Dependencias y CLI | Terminado en desarrollo; auditoría completa/runtime en cero en esta fecha | [CLI](SEGURIDAD_CLI_2026-12-01.md), [Herramientas](SEGURIDAD_HERRAMIENTAS_2026-12-01.md) |
| Regresión local más reciente | 686 backend y 42 frontend aprobadas sin fallos/omisiones; build/lint correctos | [CLI y validación](SEGURIDAD_CLI_2026-12-01.md) |

La evidencia anterior no se repitió por crear este documento. Consultar los documentos de cada entrega para alcance exacto, fechas y límites; no extrapolar resultados locales a producción.

## Ficha obligatoria de cada entrega

Copiar a un documento de evidencia o ampliar la ficha existente y enlazarla desde esta ruta:

- ID/subbloque, fecha y estado anterior → nuevo.
- Alcance y criterios de aceptación comprometidos.
- Cambios realizados y archivos relevantes (sin secretos ni datos privados).
- Verificación: comandos/escenarios, resultados, fallos y omisiones; entorno y límites.
- Pendientes concretos, dependencias, decisiones del titular y riesgos residuales.
- Publicación: estado, revisión y evidencia cuando corresponda.
- Siguiente bloque/paso exacto.

## Bitácora de avances

| Fecha | Bloque | Estado | Resultado y continuación |
|---|---|---|---|
| 2026-12-01 | SEG-00 | Cerrado | Ruta creada y enlazada al checklist; criterios, prioridades y separación desarrollo/producción definidos. Revisión documental, sin nuevos ensayos de código ni cambios productivos. Siguiente: SEG-01. |
| 2026-12-01 | SEG-01 | Terminado en desarrollo | Inventario completo y control de compilación; 7 pruebas nuevas, 21 dirigidas aprobadas. Regresión general 692/693 con un fallo de arranque aislado; repetición del archivo afectado 9/9 aprobadas sin cambios. Build/lint correctos. [Evidencia](SEGURIDAD_INVENTARIO_RUTAS_2026-12-01.md). Siguiente: SEG-02. |
| 2026-12-02 | SEG-02A1 | Terminado en desarrollo | 43 casos nuevos de edición/anulación NIO; matriz ampliada 55 aprobadas y repetida con rol restringido; 28 regresiones relacionadas aprobadas. Sin fallo demostrado de lógica, build/lint correctos. SEG-02 continúa Avanzado. [Evidencia](SEGURIDAD_MATRIZ_TRANSFERENCIAS_2026-12-02.md). Siguiente: SEG-02A2. |
| 2026-12-02 | SEG-02A2 | Terminado en desarrollo | 256 casos nuevos; matriz final 311 aprobadas en preview normal/restringido y 17 regresiones aprobadas. USD, creación, contexto y cuentas; sin fallo de lógica demostrado. Build/lint correctos. [Evidencia](SEGURIDAD_TRANSFERENCIAS_USD_CONTEXTO_2026-12-02.md). Siguiente: SEG-02B. |
| 2026-12-02 | SEG-02B | Terminado en desarrollo | 248 casos nuevos de transacciones/grupos; 559 comprobaciones acumuladas aprobadas en normal/restringido más 20 regresiones. Histórico conserva originales, grupos manipulados rechazados y creación no suplanta userId. Build/lint correctos. [Evidencia](SEGURIDAD_TRANSACCIONES_GRUPOS_2026-12-02.md). Siguiente: SEG-02C. |
| 2026-12-02 | SEG-02C | Terminado en desarrollo | 271 casos nuevos; matriz 830 normal/restringida y 23 regresiones aprobadas (853 distintas). Pagos y reaperturas por rol/turno, lotes incompatibles, conversiones normal/preferencial sin efectivo ficticio. Build/lint correctos; sin cambio de lógica ni publicación. [Evidencia](SEGURIDAD_PENDIENTES_LIQUIDACIONES_2026-12-02.md). Siguiente: SEG-02D. |
| 2026-12-02 | SEG-02D | Terminado en desarrollo | 196 casos nuevos; matriz 1.026 normal/restringida y 61 regresiones (1.087 distintas). Traspasos/cierres por actor y estado, aceptación única, fondos conservados y revalidación del receptor. Build/lint correctos; sin cambio de lógica ni publicación. [Evidencia](SEGURIDAD_TURNOS_TRASPASOS_2026-12-02.md). Siguiente: SEG-02E. |
| 2026-12-03 | SEG-02E | Terminado en desarrollo | 247 casos nuevos; matriz 1.273 normal/restringida y 78 regresiones (1.351 distintas). Directorio compartido con orden/versiones/recibos; catálogos revalidan rol, sesión y MFA. Expectativa de mayúsculas corregida en test; lógica preservada. Build/lint correctos. [Evidencia](SEGURIDAD_CATALOGOS_DIRECTORIO_2026-12-03.md). Siguiente: SEG-02F. |
| 2026-12-05 | SEG-02F1 | Terminado en desarrollo | 44 subcasos HTTP GET/HEAD y 80 de exportación; selección 156 más 64 regresiones aprobadas (220 distintas). Sesión tardía invalida entrega sin éxito auxiliar; autorización/auditoría distingue conteos declarados/verificados. Build/lint correctos; sin publicación. [Evidencia](SEGURIDAD_ENTREGA_EXPORTACIONES_2026-12-05.md). Siguiente: SEG-02F2. |
| 2026-12-05 | SEG-02F2 | Terminado en desarrollo | Autenticación HTTP/SQL real: 137 comprobaciones normal/restringidas y 77 regresiones (214 distintas). MFA, recuperación, revocación y contratos estrictos; build/lint correctos. Sin cambios de lógica ni publicación. [Evidencia](SEGURIDAD_AUTENTICACION_HTTP_2026-12-05.md). Siguiente: SEG-02F3. |
| 2026-12-06 | SEG-02F3 | Terminado en desarrollo | 35 lecturas GET/HEAD y seis manejadores de exportación reales; 663 comprobaciones normal/restringidas y 59 regresiones (722 distintas). Revocación tardía, selección, filtros/totales y auditoría obligatoria; build/lint correctos. Sin cambio de lógica ni publicación. [Evidencia](SEGURIDAD_LECTURAS_EXPORTACIONES_HTTP_2026-12-06.md). Siguiente: SEG-02F4. |
| 2026-12-07 | SEG-02F4A | Terminado en desarrollo | Revisión final de ensayos del 6 de diciembre: 258 comprobaciones normal/restringidas y 125 regresiones (383 distintas); ocho rutas contrastadas, pendientes ABONADO/VENCIDO y turnos no operativos. Build/lint correctos. [Evidencia y pendientes](SEGURIDAD_RUTAS_VARIANTES_2026-12-07.md). F4 Avanzado; siguiente F4B. Sin publicación. |
| 2026-12-09 | SEG-02F4B, prioridad 1 | Terminado en desarrollo | Carrera de asignaciones reproducida y corregida; 35 comprobaciones normal/restringidas, selección 1.362 aprobadas, build/lint correctos. [Evidencia](SEGURIDAD_ASIGNACIONES_TRANSFERENCIAS_2026-12-09.md). F4B Avanzado; siguen conversiones/reversión SQL y conciliación por ruta. Sin publicación. |

| 2026-12-09 | SEG-02F4B, prioridad 2 | Terminado en desarrollo | Ocho ciclos SQL con vuelto y abonos previos; 9 comprobaciones normal/restringidas más 1.304 regresiones, build/lint correctos. [Evidencia](SEGURIDAD_CONVERSIONES_VUELTO_SQL_2026-12-09.md). Sigue prioridad 3. Sin cambios de lógica ni publicación. |

| 2026-12-11 | SEG-02F4B, prioridad 3 / SEG-02 | Terminado en desarrollo | Recuperada y revisada evidencia del 10 de diciembre: apertura preparada corregida; 538 normal/restringidas, 1.416 regresiones y siete de inventario, build/lint aprobados. [Evidencia](SEGURIDAD_CONCILIACION_RUTAS_2026-12-10.md). Matriz conciliada para su alcance local; sigue SEG-03. Sin publicación. |

| 2026-12-11 | SEG-03A | Terminado en desarrollo | Cinco omisiones SQL reproducidas y diagnóstico corregido; 27 aprobadas y limpieza 14/14, build/lint correctos. [Evidencia y tramos restantes](SEGURIDAD_PRIVILEGIOS_SQL_2026-12-11.md). Sigue SEG-03B; SEG-03 Avanzado, sin publicación ni grants persistentes. |

| 2026-12-11 | SEG-03B | Terminado en desarrollo | Perfil por objeto y deriva de inventario/funciones; 2.638 comprobaciones distintas con rol explícito, limpieza final 23/23, build/lint aprobados. Incidencias del ensayo y repetición satisfactoria documentadas en [evidencia](SEGURIDAD_PERFIL_SQL_2026-12-11.md). Sigue SEG-03C; perfil no activado ni publicado. |
| 2026-12-11 | SEG-03C | Terminado en desarrollo | SEG-03C terminado en desarrollo. [Conexión dedicada y transición](SEGURIDAD_LOGIN_SQL_2026-12-11.md). 29/29 aprobadas, build y lint correctos. SEG-03D pendiente de autorización y evidencia externa. Sigue SEG-04 en desarrollo. Sin publicación. |
| 2026-12-11 | SEG-04A | Terminado en desarrollo | SEG-04A terminado en desarrollo. [Simulacro cifrado](SEGURIDAD_RECUPERACION_2026-12-11.md) con 7/7 aprobadas, build y lint correctos. SEG-04B pendiente de objetivos, responsables, copia independiente y recuperación integral. Sigue SEG-05. Sin publicación. |
| 2026-12-11 | SEG-05A | Terminado en desarrollo | SEG-05A terminado en desarrollo. [Alertas locales](SEGURIDAD_ALERTAS_2026-12-11.md) de captura, accesos y exportaciones. 116/116, build y lint aprobados. SEG-05B pendiente de destino, responsables, retención y recepción externa. Sin publicación. Sigue SEG-06. |
| 2026-12-11 | SEG-06A | Terminado en desarrollo | SEG-06A terminado en desarrollo. [Interrupciones y recibos](SEGURIDAD_INTERRUPCIONES_2026-12-11.md). 22 cortes, 51/51 comprobaciones, build y lint aprobados. Sin publicación. Sigue SEG-06B. |
| 2026-12-11 | SEG-06B | Terminado en desarrollo | SEG-06B terminado en desarrollo. [Reenvío de formularios](SEGURIDAD_REENVIO_FORMULARIOS_2026-12-11.md). Transferencias conserva el cuerpo y separa confirmación de refresco. Cinco suites de navegador, build y lint aprobados. Sin publicación. Sigue SEG-06C. |
| 2026-12-11 | SEG-06C | Terminado en desarrollo | SEG-06C terminado en desarrollo. [Diagnóstico local por turno](SEGURIDAD_INTEGRIDAD_TURNO_2026-12-11.md). 18/18 en normal y restringido, build y lint correctos. Sin publicación. Sigue SEG-07. |
| 2026-12-11 | SEG-07A | Terminado en desarrollo | SEG-07A terminado en desarrollo. [Protección de borradores](SEGURIDAD_BORRADORES_2026-12-11.md). Confirmación incompleta y borrado tardío corregidos. Cifrado y conciliación internos ensayados. 19 SQL, 4 frontend y tres recorridos aprobados. Sin persistencia activa ni publicación. Sigue SEG-07B. |
| 2026-12-11 | SEG-07B | Terminado en desarrollo | SEG-07B terminado en desarrollo para [almacenamiento cifrado](SEGURIDAD_ALMACENAMIENTO_BORRADORES_2026-12-11.md). 7 pruebas en instancia desechable y 19 regresiones aprobadas, build y lint correctos. SQL candidato sin activar en preview habitual ni producción. Sigue SEG-07C. |
| 2026-12-11 | SEG-07C | Terminado en desarrollo | SEG-07C terminado en desarrollo. [Recuperación desde pantalla](SEGURIDAD_RECUPERACION_PANTALLA_2026-12-11.md). Migración 057 solo en preview local. 76 pruebas de backend y SQL, 4 de frontend y 4 recorridos aprobados. Sin publicación. Sigue SEG-07D. |
| 2026-12-11 | SEG-07D.1 | Terminado en desarrollo | SEG-07D.1 terminado en desarrollo. [Borradores de transferencias nuevas](SEGURIDAD_BORRADORES_TRANSFERENCIAS_2026-12-11.md). 53 pruebas de backend y SQL, dos recorridos de navegador a ambas resoluciones, compilación y lint aprobados. 058 solo en desarrollo. Sigue SEG-07D.2. |
| 2026-12-11 | SEG-07D.2 | Terminado en desarrollo | SEG-07D.2 terminado en desarrollo. [Borradores de ediciones](SEGURIDAD_BORRADORES_EDICION_2026-12-11.md). 54 pruebas de backend y SQL, tres recorridos de navegador, compilación y lint aprobados. Migración 059 solo local. Sigue SEG-07D.3. |
| 2026-12-12 | SEG-07D.3 | Terminado en desarrollo | SEG-07D.3 terminado en desarrollo. [Liquidaciones independientes](SEGURIDAD_BORRADORES_LIQUIDACIONES_2026-12-12.md). 57 pruebas de backend, SQL y lanzador, cinco recorridos con recuperación y cinco de compatibilidad. Migración 060 solo local. Sin publicación. Sigue SEG-08A. |
| 2026-12-12 | SEG-08A | Terminado en desarrollo | SEG-08A terminado en desarrollo. [Pruebas de TLS y CA](SEGURIDAD_TLS_POSTGRES_2026-12-12.md). 23 pruebas aprobadas. Falta la comprobación desde Render y la evidencia del salto interno del pooler. Sin publicación. Sigue SEG-08B. |
| 2026-12-12 | SEG-08B | Terminado en desarrollo | SEG-08B terminado en desarrollo. [Accesos, recuperación y rotación](SEGURIDAD_PROVEEDORES_2026-12-12.md). 23 pruebas de backend y 6 de frontend aprobadas. Las 42 comprobaciones de cuentas siguen pendientes de evidencia externa. Sin publicación. Sigue SEG-08C. |
| 2026-12-12 | SEG-08C | Terminado en desarrollo | SEG-08C terminado en desarrollo. [Dominios, orígenes y proxy](SEGURIDAD_ORIGENES_2026-12-12.md). 20 pruebas aprobadas, compilación y lint correctos. Falta evidencia externa de dominios y proxy. Sin publicación. Sigue SEG-08D. |
| 2026-12-12 | SEG-08D | Diseño terminado | SEG-08D. [Piloto y respuesta ante pérdida de equipo](SEGURIDAD_DISPOSITIVOS_2026-12-12.md). Diseño terminado, 11 pruebas locales de sesiones aprobadas. Ensayos D1 a D8 pendientes. Sin publicación. Sigue SEG-08E. |
| 2026-12-12 | SEG-08E | Terminado en desarrollo | SEG-08E. [Recuperación por correo](SEGURIDAD_CORREO_2026-12-12.md). 36 pruebas locales aprobadas. Se mantiene el alcance administrativo. Pendientes entrega real, reenvío y DNS. Sin publicación. Sigue SEG-09A. |
| 2026-12-12 | SEG-09A | Terminado en desarrollo | SEG-09A. [Medición de capacidad](CAPACIDAD_LOCAL_2026-12-12.md). 80 lecturas sin errores, 12 visitas a Pendientes, dos recorridos de Transacciones y ocho pruebas de límites aprobadas. Sin publicación. Sigue SEG-09B. |
| 2026-12-12 | SEG-09B | Terminado en desarrollo | SEG-09B terminado en desarrollo. [Pendientes paginados](PENDIENTES_PAGINADOS_2026-12-12.md). 80 lecturas sin fallos, pruebas de permisos, totales, selección y exportaciones aprobadas. Sin publicación. Sigue SEG-09C. |
| 2026-12-12 | SEG-09C | Terminado en desarrollo | SEG-09C terminado en desarrollo. [Cancelación de lecturas](CANCELACION_LECTURAS_2026-12-12.md). 726 pruebas aprobadas, compilación y lint correctos. Validación externa del proxy y pooler pendiente. Sin publicación. Sigue SEG-09D. |
| 2026-12-12 | SEG-09D | Terminado en desarrollo | SEG-09D terminado en desarrollo. [Cupos entre procesos](CAPACIDAD_INSTANCIAS_2026-12-12.md). Dos procesos ensayados, 32 pruebas aprobadas. Los contadores siguen siendo locales. Pendiente confirmar topología y capacidad reales. Sin publicación. Sigue SEG-10A. |
| 2026-12-12 | SEG-10A | Diseño terminado | SEG-10A. [Diseño de sesiones individuales](SESIONES_INDIVIDUALES_2026-12-12.md) terminado. 40 pruebas de backend y 9 de frontend sobre controles existentes, dos recorridos de maqueta. Sin activación ni publicación. Sigue SEG-10B. |
| 2026-12-12 | SEG-10B | Prototipo terminado | SEG-10B. [Prototipo de sesiones](PROTOTIPO_SESIONES_2026-12-12.md) terminado en aislamiento. Dos procesos Node y PostgreSQL desechable. 192 pruebas backend aprobadas. Sin activación ni publicación. Sigue SEG-10C. |
| 2026-12-12 | SEG-10C | Prototipo terminado | SEG-10C. [Cierre y revocación](REVOCACION_SESIONES_2026-12-12.md) terminados en el prototipo aislado. 203 pruebas aprobadas, compilación y lint correctos. Sin activación ni publicación. Sigue SEG-10D. |
| 2026-12-12 | SEG-10D | Prototipo terminado | SEG-10D. [Operaciones sensibles y sesiones](SESIONES_OPERACIONES_2026-12-12.md) verificadas en el prototipo aislado. 214 pruebas aprobadas, compilación y lint correctos. Sin activación ni publicación. Sigue SEG-10E. |
| 2026-12-12 | SEG-10E | Prototipo terminado | SEG-10E. [Inventario, privacidad, avisos y limpieza](INVENTARIO_SESIONES_2026-12-12.md) terminados en laboratorio y maqueta independiente. 221 pruebas backend, dos frontend y dos recorridos aprobados. Sin activación ni publicación. Sigue SEG-10F. |
| 2026-12-12 | SEG-10F | Evaluación terminada | SEG-10F. [Reautenticación y transporte web](TRANSICION_SESIONES_2026-12-12.md) evaluados en laboratorio. 225 pruebas backend, nueve frontend y un recorrido Edge aprobados. Se conserva el transporte actual. Sin publicación. Sigue SEG-11. |
| 2026-12-12 | SEG-11 | Terminado en desarrollo | SEG-11. [Verificación reproducible de entrega](ENTREGA_REPRODUCIBLE_2026-12-12.md) terminada en desarrollo. 70 pruebas backend y nueve frontend aprobadas. Cero avisos de ejecución y dos bajos en el conjunto completo. Sin candidato aprobado ni publicación. Sigue SEG-12. |
| 2026-12-12 | Seguimiento | Conciliado | API 608d10d y JS/CSS principales verificados por lectura pública. Checklist consolidado. Sin publicación. Sigue SEG-12. |
| 2026-12-12 | Integridad financiera | Terminado en desarrollo | [Cobros administrativos fuera de caja](COBROS_ADMINISTRATIVOS_2026-12-12.md) de distintas fechas sin alterar cajas. Repetir SEG-11 antes de publicar. Sigue SEG-12. |
| 2026-12-13 | SEG-12A | Terminado en laboratorio | SEG-12A. [Simulacros locales y matriz de revisión](SIMULACROS_SEG12_2026-12-13.md). 71 pruebas aprobadas, compilación y lint correctos. Sin publicación. Sigue SEG-12B. |
| 2026-12-13 | SEG-12B | Terminado en desarrollo | SEG-12B. [Recuperación administrativa y evidencias](RECUPERACION_SEG12B_2026-12-13.md) terminadas en desarrollo. 238 pruebas backend y dos recorridos en Edge aprobados. Sin publicación. Sigue SEG-13A. |
| 2026-12-13 | SEG-13A | Preparación local | SEG-13A. [Propuesta y ensayo local](CANDIDATO_SEG13A_2026-12-13.md) terminados. 057 a 060 pendientes en producción. Dos compilaciones limpias idénticas. Sin publicación. Sigue SEG-13B. |
| 2026-12-13 | SEG-13B | Terminado en desarrollo | SEG-13B. [Compatibilidad y controles locales](CANDIDATO_SEG13B_2026-12-13.md) terminados. Retorno directo desaconsejado tras cobros administrativos. Sin publicación. Sigue SEG-13C. |
| 2026-12-13 | SEG-13C | Terminado en desarrollo | SEG-13C. [Candidato aislado](CANDIDATO_SEG13C_2026-12-13.md) aprobado en el control local de entrega. 255 artefactos coincidentes y siete recorridos aprobados. Sin publicación. Sigue SEG-13D. |
| 2026-12-13 | SEG-13D | Avanzado | SEG-13D. [Diagnóstico de permisos y TLS](VERIFICACION_SEG13D_2026-12-13.md) preparado en desarrollo. 24 pruebas aprobadas. La cuenta de mantenimiento no cumple el perfil restringido. Falta identificar el rol efectivo de Render. Sin publicación. |
| 2026-12-17 | SEG-13D | Avanzado | SEG-13D. El titular confirma SSL de cliente en Render, sin AUTH_TOKEN_HOURS ni BATCH_DRAFT_KEY. Supabase muestra solo postgres como rol del proyecto y SSL obligatorio desactivado. Pendiente confirmar el usuario de la API y el MFA personal. |
| 2026-12-17 | SEG-13D | Avanzado | El titular confirmó MFA personal en Render y Supabase y el prefijo postgres. en el usuario de conexión de la API. Priorizar la separación del rol administrativo y el de ejecución (SEG-03D). |
| 2026-12-17 | SEG-03D | Avanzado | SEG-03D. [Preparación de temo_api](TEMO_API_SEG03D_2026-12-17.md) ensayada en desarrollo. 2.856 pruebas aprobadas. Sin cuenta permanente ni publicación. |
| 2026-12-17 | SEG-04B | Avanzado | SEG-04B. [Restauración con borradores y recibos](RECUPERACION_SEG04B_2026-12-17.md) probada en laboratorio. 20 pruebas aprobadas. Pendientes objetivos y simulacro externo. |
| 2026-12-26 | SEG-05B | Avanzado | SEG-05B. [Reintentos y diagnóstico de alertas](ALERTAS_SEG05B_2026-12-26.md) terminados en desarrollo. 120 pruebas backend y un recorrido de componente en dos resoluciones. Sin publicación. |
| 2026-12-26 | SEG-05C | Avanzado | SEG-05C. [Receptor independiente](ALERTAS_SEG05C_2026-12-26.md) ensayado en laboratorio. 126 pruebas backend y recorrido en Edge en dos resoluciones. Sin entrega externa. |
| 2026-12-26 | SEG-05D | Avanzado | SEG-05D. [Reinicio del emisor](ALERTAS_SEG05D_2026-12-26.md) ensayado en laboratorio. 132 pruebas backend aprobadas. Sin activación en la API ni publicación. |
| 2026-12-26 | SEG-05E | Avanzado | SEG-05E. [Capacidad y revisión de alertas agotadas](ALERTAS_SEG05E_2026-12-26.md) verificadas en laboratorio. 135 pruebas backend aprobadas. Sin activación en la API ni publicación. |
| 2026-12-26 | SEG-11 / SEG-13C | Terminado en desarrollo | SEG-11 y SEG-13C. [Validación integral del candidato](VALIDACION_INTEGRAL_2026-12-26.md) terminada en desarrollo el 26 de diciembre. Coincidieron los 255 archivos compilados. Pasaron 20 recorridos de navegador y ambas auditorías de dependencias quedaron sin alertas. Sin publicación. |
| 2026-12-26 | SEG-12C | Preparación local terminada | SEG-12C. [Guion, acta y alcance de revisión](SIMULACRO_SEG12C_2026-12-26.md) preparados en desarrollo. Copia local de 623 archivos verificada. Sin envío ni publicación. |
| 2026-12-26 | SEG-14A / SEG-04 | Revisión local terminada | SEG-14A. [Revisión de los 13 bloques y mantenimiento propuesto](REVISION_SEG14A_2026-12-26.md). El titular fijó para SEG-04 pérdida cero de movimientos confirmados y reapertura en 15 minutos como máximo. Cumplimiento sin demostrar. |
| 2026-12-26 | SEG-04C | Avanzado | Copias y estado de PITR revisados por capturas. Sin restauración ni cambios en proveedores. Ambas metas siguen abiertas. |
| 2026-12-26 | SEG-04C | Avanzado | Volumen verificado. Incidencia de respaldo semanal abierta. Solo lectura, sin ejecución ni cambios de tarea. |
| 2026-12-26 | SEG-04D | Avanzado | SEG-04D. [Propuesta B de ocho copias](RESPALDOS_SEG04D_2026-12-26.md) ensayada en desarrollo. 31 pruebas aprobadas. Almacenamiento simulado, sin programación real ni publicación. |
| 2026-12-26 | SEG-04E | Terminado en laboratorio | SEG-04E. [Cuenta de lectura y servicio S3 local](RESPALDOS_SEG04E_2026-12-26.md) verificados en laboratorio. Último respaldo a las 20:00 de Managua. 36 pruebas aprobadas. Sin cambios en proveedores. |
| 2026-12-26 | SEG-04F | Terminado en laboratorio | SEG-04F. [Supervisión de respaldos](RESPALDOS_SEG04F_2026-12-26.md) verificada en laboratorio. 49 pruebas aprobadas. Alertas locales sin envío externo ni programación. |
| 2026-12-26 | SEG-04G | Terminado en laboratorio | SEG-04G. [Avisos, acuses y escalamiento](RESPALDOS_SEG04G_2026-12-26.md) verificados con buzón local. 83 pruebas aprobadas. Sin envío real ni publicación. |
| 2026-12-26 | SEG-04H | Terminado en laboratorio | SEG-04H. [Reinicio del monitor y avisos operativos](RESPALDOS_SEG04H_2026-12-26.md) verificados en desarrollo. Se recuperan fechas omitidas, se conservan acuses y se limitan envíos. Corregidos los avisos de traspaso y la aceptación de resúmenes. Sin publicación. |
| 2026-12-27 | SEG-04I | Terminado en laboratorio | SEG-04I. [Ensayo por volumen y conciliación](RECUPERACION_SEG04I_2026-12-27.md) terminado en desarrollo. 100 000 transferencias recuperadas al corte. Una confirmada posterior ausente. Fase local de 11,899 s. Pérdida cero incumplida en el escenario y reapertura en quince minutos sin demostrar. |
| 2026-12-27 | SEG-04J | Terminado en laboratorio | SEG-04J. [Confirmaciones y conciliación](RECUPERACION_SEG04J_2026-12-27.md) con nuevas conexiones al origen bloqueadas. 63 pruebas aprobadas. Una ausencia detectada sin reenvío. Clave y huellas en memoria durante el ensayo. |
| 2026-12-27 | SEG-04K | Terminado en laboratorio | SEG-04K. [Reinicio y custodia simulada](RECUPERACION_SEG04K_2026-12-27.md). 72 pruebas aprobadas. Se rechazaron copias incompletas y antiguas con el registro de control intacto. Falta custodia externa. |
| 2026-12-27 | SEG-04L | Terminado en laboratorio | SEG-04L. [Efectos de creación de transferencias](RECUPERACION_SEG04L_2026-12-27.md). 73 pruebas aprobadas. 12 escenarios y 120 variantes rechazadas en laboratorio. Reconstrucción pendiente. |
| 2026-12-27 | SEG-04M | Terminado en laboratorio | SEG-04M. [Edición, anulación y decisión de entrega](RECUPERACION_SEG04M_2026-12-27.md). 77 pruebas aprobadas. Reversos y versiones comprobados en laboratorio. Publicación y recuperación integral pendientes. |
| 2026-12-27 | SEG-13E | Terminado en laboratorio | SEG-13E. [Candidato compatible verificado](CANDIDATO_SEG13E_2026-12-27.md). Copia aislada de 654 archivos, 255 artefactos coincidentes, 22 recorridos de navegador aprobados. Persistencia y respaldos externos sin activar. |
| 2026-12-27 | SEG-13F | Terminado en laboratorio | SEG-13F. [Entrega y retorno](ENTREGA_SEG13F_2026-12-27.md) preparados en laboratorio. Paquete local 5898f4f verificado e importado. Pendientes las comprobaciones externas y la autorización. |
