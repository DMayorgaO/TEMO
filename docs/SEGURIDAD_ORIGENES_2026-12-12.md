# SEG-08C — Dominios, orígenes y proxy

Revisión local terminada el 12 de diciembre de 2026. Sin publicación ni consultas a los proveedores.

## Controles en desarrollo

- La web prevista es https://temo.miscelaneaolivera.com. Con VITE_APP_ENV=production solo se admite https://api.miscelaneaolivera.com/api como VITE_API_URL.
- La API comprueba Origin contra CORS_ORIGINS antes de procesar el cuerpo. Devuelve 403 sin caché para orígenes ajenos, incluido null. Las solicitudes sin Origin siguen sujetas a los permisos habituales. Este control no acredita identidad.
- El lanzador usa HTTP en el puerto 3188 y API de loopback en 4187 o 3189. Vite compara la dirección privada del cliente, la interfaz local, el puerto y el origen cuando existe, incluido el canal de recarga. Sustituye las cabeceras de reenvío por la dirección de conexión. En desarrollo la API confía en loopback solo en el modo del lanzador. Usar únicamente una red local controlada.

## Evidencia y pendientes

Compilación y lint aprobados. Con Node 22.23.4 se aprobaron 11 pruebas de http-boundary, provider-access y development-launcher con TEMO_TEST_PREVIEW=1, y 9 de security-policy y development-proxy. La prueba de integración utiliza Vite y un receptor temporal de loopback. No se ejercitó un navegador de otra computadora.

Antes de publicar, confirmar en la configuración efectiva del proveedor el dominio web exacto en CORS_ORIGINS, DNS, TLS, proxy de Cloudflare, ausencia de caché de respuestas privadas y restricciones de acceso directo a ambos servicios. Documentar quién reemplaza las cabeceras de cliente y validar que la confianza remota de un salto corresponde a la topología real. Sigue sin comprobarse.

La política de render.yaml admite https://temo-api.onrender.com para versiones antiguas. Esta declaración no demuestra accesibilidad. Confirmar que dejaron de usarse esas versiones, preparar reversión a la política previa, retirar la excepción y actualizar la prueba de transición en una publicación autorizada. Comprobar acceso web y API antes de cerrar la transición. No dar por cubiertos los dominios alternativos en el piloto de dispositivos.
