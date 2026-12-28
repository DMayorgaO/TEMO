# SEG-07C — Recuperar transacciones nuevas

Terminado en desarrollo el 11 de diciembre de 2026. Sin publicación.

## Uso y límites

El cajero abre Transacciones y pulsa Agregar. Si hay un borrador del mismo usuario, versión de sesión y turno disponible, debe elegir Recuperar y revisar saldos, movimientos, pendientes, monedas y tasas antes de guardar. Volver conserva el borrador. Descartar solicita confirmación. La recuperación nunca registra movimientos automáticamente.

Se conserva un lote activo por cajero y turno. Solo la última versión confirmada por el servidor sobrevive a una recarga. Los cambios de los últimos instantes pueden perderse. El vencimiento es de dos horas desde la creación, aunque se siga editando. La purga intenta retirar hasta 100 vencidos cada minuto por proceso habilitado. La caducidad impide recuperar incluso antes de la purga. El recibo confirmado y la revocación de versión eliminan el borrador respectivo. La consulta deja un evento de auditoría sin incluir el contenido.

El guardado solicita confirmación de versión antes del envío. Ante un conflicto o una interrupción, revisar el registro y la versión disponible antes de reintentar. Un conflicto no autoriza sobrescribir otra revisión. El servicio de borradores debe estar disponible cuando la función está activa. No cubre transferencias, edición histórica ni liquidación independiente.

## Operación local

El lanzador prepara 057_batch_drafts.sql en temo_preview y conserva una clave privada independiente en tmp/preview. No versionar, copiar al navegador ni reemplazar esa clave mientras existan borradores. Solo el proceso de API recibe BATCH_DRAFT_KEY. La web de desarrollo recibe VITE_BATCH_DRAFTS=1. El candidato descrito en SEG-07B se convirtió en la migración 057.

Antes de cualquier despliegue revisar permisos del perfil 057 y los triggers de alta y revocación, gestionar una clave independiente y comprobar API y web juntas. Sin permisos de tabla, los triggers pueden impedir operaciones. La activación productiva sigue pendiente de autorización.

## Comprobación

- 7 pruebas de login dedicado y persistencia en PostgreSQL aislado, 19 SQL con perfil explícito y 50 de perfil, rutas, lanzador y solicitudes financieras.
- 4 pruebas de recuperación en memoria. Inventario de 121 entradas y 1210 decisiones de guardas.
- Navegador con API interceptada a 1366×768 y 1920×1080. persistent-draft.browser.cjs requiere la bandera habilitada y el backend compilado para validar el contrato. Se comprobaron recarga, dos pestañas, efectivo, tasa D, conflicto sin envío y descarte. También pasaron transaction-session-recovery, review-transactions y preferential-first-deposit con la bandera desactivada.
- Compilación, lint y control local de preparación aprobados. Falta la prueba interactiva de extremo a extremo con sesión real. Sin movimientos productivos.