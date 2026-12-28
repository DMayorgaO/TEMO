# SEG-14A · Revisión previa al cierre · 26 de diciembre de 2026

**Etapa abierta.** La revisión documental cubre SEG-01 a SEG-13. No hay excepciones aceptadas en este corte. Un aplazamiento conserva el riesgo y la tarea. La [ruta](RUTA_SEGURIDAD_TEMO.md) mantiene el estado operativo de cada bloque.

## Alcance comprobado

- Última evidencia pública registrada el 12 de diciembre para la API 608d10d y archivos principales del [despliegue de noviembre](DESPLIEGUE_2026-11-23.md). Las diferencias Git hasta 10c0dee son tres documentos. El esquema publicado documentaba 56 migraciones. No se consultó producción para este corte.
- Candidato aislado abf6a898, 623 archivos. [Resultados locales](VALIDACION_INTEGRAL_2026-12-26.md) y [copia para revisión](SIMULACRO_SEG12C_2026-12-26.md). El manifiesto posterior de 625 archivos incorpora documentación. Las migraciones 057 a 060 se ensayaron en laboratorio. Confirmar el esquema real antes de cualquier entrega.

## Evidencia y decisiones pendientes

| Bloque | Evidencia local | Riesgo o comprobación para cerrar |
| --- | --- | --- |
| SEG-01 | [Inventario](INVENTARIO_RUTAS_SEGURIDAD.md) | Alcance local cubierto. Repetir el control si cambian rutas o permisos. |
| SEG-02 | [Matriz](MATRIZ_PERMISOS_SEG02.md) | Alcance local cubierto. Repetir casos afectados por cambios de rol, sucursal o turno. |
| SEG-03 | [Rol de API](TEMO_API_SEG03D_2026-12-17.md) | Prioridad alta. La configuración comunicada usa postgres. Verificar permisos efectivos y separación de migraciones en el proveedor cuando se retome. |
| SEG-04 | [Restauración](RECUPERACION_SEG04B_2026-12-17.md) | Prioridad alta. Una copia local no acredita continuidad. Ensayar recuperación independiente con volumen representativo. |
| SEG-05 | [Alertas](ALERTAS_SEG05E_2026-12-26.md) | Riesgo de incidentes sin aviso. Definir retención y acceso, comprobar recepción externa, acuse y escalamiento si falla la entrega. |
| SEG-06 | [Interrupciones](SEGURIDAD_INTERRUPCIONES_2026-12-11.md) | Verificar cierres especiales y conciliación de respuesta incierta sin repetir movimientos. |
| SEG-07 | [Borradores](SEGURIDAD_BORRADORES_LIQUIDACIONES_2026-12-12.md) | Confirmar recuperación autorizada con sesión legítima. La referencia compilada mantiene desactivados los borradores persistentes. |
| SEG-08 | [TLS](SEGURIDAD_TLS_POSTGRES_2026-12-12.md) | Validar CA y rechazo de certificado incorrecto desde Render en entorno autorizado. Revisar clientes antes de exigir SSL, correo, red y piloto de equipos. |
| SEG-09 | [Capacidad](CAPACIDAD_INSTANCIAS_2026-12-12.md) | Medir Transacciones, pool y proxy con carga representativa. Confirmar topología antes de decidir límites compartidos. |
| SEG-10 | [Sesiones](TRANSICION_SESIONES_2026-12-12.md) | Laboratorio. Resolver aislamiento entre pestañas, avisos y retención antes de decidir integración. |
| SEG-11 | [Entrega](VALIDACION_INTEGRAL_2026-12-26.md) | Auditorías sin alertas al corte. Falta exigir el control en el proveedor y verificar que una entrega fallida quede detenida. |
| SEG-12 | [Simulacro](SIMULACRO_SEG12C_2026-12-26.md) | Faltan acta humana, revisión independiente y seguimiento de hallazgos. |
| SEG-13 | [Diagnóstico](VERIFICACION_SEG13D_2026-12-13.md) | Solicitar autorización nueva antes de publicar. Confirmar respaldo, retorno, permisos, esquema, versiones, duración efectiva de sesión y flujos habituales con el titular. |

## SEG-04 · Objetivos definidos por el titular el 26 de diciembre

- **RPO cero para movimientos confirmados.** Deben conservarse todos con su contenido y un único efecto. Un solo confirmado ausente, alterado o duplicado impide aprobar, aunque coincidan los totales.
- **RTO máximo de 15 minutos (900 segundos).** Para medir el impacto completo se propone contar desde la primera indisponibilidad observable hasta la reapertura autorizada y utilizable. Registrar también la declaración del incidente para comparar con el [ensayo anterior](SEGURIDAD_RECUPERACION_2026-12-11.md). Incluir detección, decisión, restauración, verificación y acceso. Sin hora de inicio fiable, el objetivo queda sin demostrar.

### Ensayo pendiente de SEG-04

1. Designar responsable y suplente de recuperación y quién autoriza reabrir. Usar copia independiente cifrada y entorno aislado con volumen representativo. Identificar qué fallos cubre el mecanismo disponible y qué ocurre si el origen queda inaccesible.
2. En el laboratorio, conservar fuera del destino una relación independiente de referencias y resultados sintéticos confirmados antes y después del último respaldo y hasta el corte. Separar respuestas inciertas. Si solo se dispone de una copia anterior al último confirmado, el objetivo de pérdida cero queda sin demostrar.
3. Registrar en un mismo reloj el inicio de la interrupción, declaración, pausa, disponibilidad de datos, comprobaciones y reapertura simulada. Preservar el origen. Validar esquema, secuencias, permisos, MFA, saldos por moneda, turnos, pendientes, recibos y auditoría. Conciliar cada referencia y resolver las inciertas sin repetirlas a ciegas.
4. Anotar por escenario los confirmados esperados, faltantes, alterados, duplicados, inciertos sin resolver, segundos y evidencia. Aprobar solo con cobertura completa, cero discrepancias, integridad comprobada y reapertura en 900 segundos o menos. Nunca omitir controles para cumplir el plazo. Sin evidencia suficiente, dejar abierto.

## Mantenimiento propuesto para acordar

| Frecuencia propuesta | Función responsable propuesta | Registro esperado |
| --- | --- | --- |
| Cada jornada | Administración y suplente | Alertas pendientes, última copia válida y operaciones inciertas escaladas |
| Semanal | Soporte técnico | Entregas fallidas, capacidad, errores y alertas de dependencias con acción asignada |
| Mensual y tras bajas | Titular y Administración | Revisión de accesos, cuentas de proveedores, equipos y suplencias |
| Trimestral y tras cambios de infraestructura | Responsable de recuperación y titular | Acta del ensayo, pérdida observada, tiempo y correcciones |
| Cada entrega | Responsable técnico y titular | Revisión, controles, respaldo, autorización y comprobación posterior |

Los responsables concretos, suplencias y frecuencias requieren acuerdo. No se programaron tareas. Registrar cada excepción con bloque, alcance, motivo, riesgo residual, medida compensatoria, responsable, aceptación explícita del titular y fecha de revisión. Sin esa aceptación sigue abierta. Al cerrar SEG-14 recordar la auditoría profunda y evaluar nuevas mejoras con alcance y autorización propios.
