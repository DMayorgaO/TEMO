# SEG-05B — Fallos del registro local de alertas

26 de diciembre de 2026 · Desarrollo

Se mantienen las siete señales, el formato y los umbrales de [SEG-05A](SEGURIDAD_ALERTAS_2026-12-11.md). Ante una excepción o rechazo del escritor se reintenta la misma línea con su hora original tras esperas sucesivas de 1, 5 y 15 segundos. La espera no requiere otra operación del cajero. Se conserva una alerta en curso por señal. Si vence otra ventana mientras sigue en curso se cuenta la coincidencia como agrupada. Los avisos suprimidos dentro del minuto conservan la política anterior.

Auditoría muestra a la Administradora intentos fallidos, alertas recuperadas, pendientes, sin registrar y agrupadas desde el arranque. El diagnóstico mantiene separados los fallos de captura de accesos y los del registro de alertas. Se actualiza cada minuto con la ventana visible. Ante descartes, registrar el intervalo, comprobar el servicio de registros y contrastar con la bitácora disponible. No repetir operaciones financieras por un error del registro de alertas.

El escritor actual es Logger.warn. Solo se detectan errores que comunica al invocarlo. El retorno correcto no demuestra persistencia ni recepción. Una promesa que nunca termina mantiene ocupada esa señal y no genera intentos paralelos. El reinicio descarta contadores y reintentos pendientes. La auditoría financiera obligatoria sigue en su transacción. No se añadieron purgas, nuevos destinos ni envíos.

## Evidencia

Compilación y lint aprobados. Persiste el aviso de Vite de tamaño superior a 500 kB. Con TEMO_TEST_PREVIEW=1 se aprobaron 120 pruebas en security-alerts, audit-capture-security, export-security, export-session-security y mfa-login. Se usó la base local 55433. Incluyen temporizador real, ráfagas, fallos sostenidos, rechazo asíncrono, contador aislado, permisos y reversión. El recorrido frontend/tests/audit-status.browser.cjs con Edge, componente aislado y datos sintéticos verificó las dos advertencias, respuesta malformada y compatibilidad anterior en 1366×768 y 1920×1080.

## Pendiente

Simular en local un receptor independiente con acuse, duplicados e interrupciones. Definir destino autorizado, titular y suplente, acceso, correlación entre instancias, plazos de conservación por categoría y prueba real de recepción antes de cerrar SEG-05. SEG-03D y SEG-13D continúan aplazados.
