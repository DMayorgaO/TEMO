# SEG-05C — Recepción y confirmación de alertas

26 de diciembre de 2026 · Desarrollo · Sin publicación

El monitor asigna una referencia aleatoria por alerta, estable en sus reintentos. Se pasa al escritor por separado para conservar el formato de registro v1. El escritor local predeterminado sigue usando Logger.warn. El receptor de laboratorio solo se carga desde las pruebas.

Cada solicitud del ensayo arranca un proceso independiente por IPC local sin abrir puertos. El receptor solo acepta las siete señales, con campos, umbrales y formato exactos. Conserva en SQLite temporal el identificador y la línea recibida. Confirma después de finalizar la transacción. La respuesta incluye referencia, identificador del intento y huella del contenido. Una misma referencia con el mismo contenido devuelve confirmación de duplicado. Si cambia el contenido se rechaza. El acuse comprueba correspondencia en el canal privado del laboratorio y no autentica por sí solo a un proveedor externo.

El ensayo cubrió caída previa a la escritura, interrupción entre confirmación de base y respuesta, acuse antiguo o incorrecto, espera agotada, concurrencia, señales distintas, rechazo de información privada y pérdida de todas las respuestas. En este último caso se encontró una fila pese al agotamiento de reintentos. Auditoría muestra «Sin confirmar». Revisar el destino antes de asumir pérdida. No repetir movimientos financieros por este aviso.

## Verificación

Con Node 22.23.4, backend compilado y TEMO_TEST_PREVIEW=1 se ejecutaron en serie alert-receiver, security-alerts, audit-capture-security, export-security, export-session-security y mfa-login en backend/tests. 126 pruebas aprobadas sin omisiones. SQLite experimental de Node se utiliza solo en el laboratorio. Se eliminaron los archivos temporales. El componente de Auditoría pasó frontend/tests/audit-status.browser.cjs en Edge a 1366×768 y 1920×1080. Compilación y lint aprobados, con el aviso previo de Vite sobre tamaño de paquete.

## Pendientes

SEG-05D ensayará en aislamiento la recuperación del emisor después de reiniciar, incluida una alerta almacenada sin acuse. Hoy la API mantiene los reintentos en memoria. Siguen pendientes el destino real, autenticación del canal, conservación, acceso, titular y suplente, entrega externa y acuse humano. La auditoría financiera obligatoria conserva su transacción original. SEG-03D y SEG-13D continúan aplazados.
