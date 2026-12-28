# Revalidación antes de entregar consultas sensibles — 2026-11-30

Estado: desarrollo, sin migración ni publicación.

## Alcance y problema

El guard de autenticación valida identidad al entrar. Una consulta larga puede terminar después de que se haya revocado el acceso o modificado el perfil. Este bloque añade una frontera de revalidación inmediatamente antes de emitir los resultados de las lecturas sensibles actualmente inventariadas.

La lista compartida comprende usuarios/roles/cuentas bancarias, auditoría, transacciones y detalles/grupos, pendientes y pagos, turnos y reportes/traspasos, transferencias, Directorio y compras de dólares. GET y HEAD usan la misma política. Las rutas fuera de esa lista no reciben silenciosamente este control; el inventario debe mantenerse al agregar rutas. No se cambia la autorización propia de cada servicio.

## Comportamiento

- Conserva la identidad de entrada (usuario, rol, versión y cambio obligatorio) sin tomar valores del cuerpo ni de parámetros del cliente.
- Después de calcular el resultado, una sentencia SELECT exige usuario y rol activos, versión exacta, mismo rol, ausencia de cambio obligatorio y enrolamiento MFA si el rol es JEFA. No carga contraseñas, secretos MFA, foto ni contenido de registros.
- Comprueba la caducidad del contexto verificado antes y después de esa lectura, incluyendo la espera del pool.
- Ante identidad inválida devuelve 401 y no emite el contenido preparado. Si la consulta de validación falla, el resultado tampoco se entrega; se conserva el manejo de error del servidor.
- No modifica filas, totales, filtros, ordenación ni cálculos de la respuesta autorizada. No utiliza caché de autorización.
- La auditoría auxiliar se ejecuta después de la aprobación final. Una lectura rechazada no genera un evento de lectura exitosa. Su naturaleza best effort, agrupación y contadores no cambian; no reemplaza auditoría financiera obligatoria.
- POST/PUT/PATCH/DELETE no entran en este filtro. Exportaciones conservan su validación y auditoría obligatoria existentes.

La protección añade una consulta breve por respuesta sensible. El cupo de consultas pesadas permanece ocupado hasta que termina esta revalidación. No se presenta esto como una mejora de latencia ni se midió su impacto en producción.

## Verificación

- 26 pruebas nuevas aprobadas. Matriz SQL con JEFA, CAJERO y TRANSFERISTA: datos vigentes, revocación, cuenta/rol inactivo, cambio de rol, contraseña obligatoria y MFA eliminado.
- 25 de ellas repetidas con rol SQL restringido. La prueba adicional entre dos conexiones independientes se ejecuta con el rol normal de preview, crea únicamente una identidad sintética y la elimina al terminar.
- HTTP real con AuthGuard y AuthService, tokens sintéticos firmados, consulta preparada y cambio posterior: GET/HEAD rechazados sin contenido privado ni auditoría de éxito; fallo de validación no devuelve datos; lectura vigente conserva el resultado completo y su evento.
- Revocación confirmada desde otra conexión SQL antes de emitir una respuesta pendiente: rechazo y pool utilizable.
- 37 comprobaciones dirigidas de respuesta/auditoría aprobaron antes de añadir el último caso concurrente; el archivo final de 26 pruebas también aprobó. Fixtures transaccionales con rollback, salvo la identidad concurrente explícitamente limpiada.
- Build y lint backend aprobados. Evidencia privada: tmp/sensitive-response-directed.log, tmp/sensitive-response-final-directed.log, tmp/sensitive-response-restricted.log, tmp/sensitive-response-build.log y tmp/sensitive-response-lint.log.

## Límites

La revalidación es puntual: no puede retirar bytes ya entregados ni impedir una revocación que se confirme después de la última comprobación. No recalcula el alcance de cada registro ni convierte toda lectura en una transacción bloqueante; permanecen vigentes las validaciones por rol/sucursal/turno del servicio. No acredita que haya ocurrido una filtración en producción.

Regresión general final: 571 pruebas backend aprobadas, sin fallos ni omitidas (tmp/sensitive-response-full.log). Recuperación del registro múltiple con APIs sintéticas aprobada en ambas resoluciones, conservando pestañas, tasas, efectivo y referencia, sin efectos simulados duplicados (tmp/sensitive-response-recovery.log). No se modificó producción ni se cierra la matriz completa o el checklist global de seguridad.
