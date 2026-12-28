# SEG-11 — Verificación local de entrega

12 de diciembre de 2026 · Desarrollo

## Uso

Desde la raíz de TEMO con la versión de Node del proyecto y dependencias instaladas, ejecutar `npm run release:check` para el diagnóstico de desarrollo. Requiere el directorio local tmp, acceso al registro npm, OpenSSL, PostgreSQL 18, el esquema local de preview en 55433 y el puerto 55439 libre. El laboratorio copia solo estructura y genera identidades sintéticas. No reinicia preview. Reservar ese puerto mientras dure el ensayo.

Para examinar un commit concreto, usar `npm run release:check -- --candidate` en una rama limpia. Se rechazan cambios en índice o archivos, eliminaciones y archivos nuevos visibles a Git. Revisar aparte referencias remotas, configuración efectiva y cambios específicos del candidato. La ejecución no hace commit, push, despliegue ni llamadas a producción.

## Controles bloqueantes

- Se comprueban índice y árbol local antes y después. Se rechazan conflictos, entradas ocultas, enlaces, rutas privadas, marcadores de clave privada y secretos conocidos del manifiesto. La lectura de blobs por lotes conserva la comprobación de cada identificador, tipo y tamaño. No es detección universal de secretos ni revisión del historial.
- Deben terminar correctamente build y lint. Se comprueban los archivos regulares de ambos dist, sus entradas, recursos JS y CSS, rutas y contenido. Los tamaños y SHA-256 deben coincidir antes y después de las pruebas.
- Las pruebas de entrega, manifiesto, runtime, TLS, sesiones individuales, alertas, caché y borradores deben tener un resumen TAP completo sin omisiones, cancelaciones, pendientes ni fallos. Es una selección mínima. Antes de una entrega se añaden los recorridos financieros, migraciones y pruebas específicas de las áreas modificadas.
- Política inicial local para npm audit con el lockfile del proyecto. Bloquea cualquier aviso de ejecución, cualquier aviso moderado o superior del conjunto completo y toda auditoría ausente o inválida. Los avisos bajos de herramientas quedan visibles para seguimiento. La auditoría informa sobre el momento de ejecución.
- Ante error se devuelve un código distinto de cero. El control no imprime salidas crudas de procesos hijos. Para diagnosticar, ejecutar localmente la etapa indicada sin compartir datos sensibles. No hay parámetro de omisión. Una propuesta de excepción debe identificar revisión, motivo, riesgo, compensación, responsable, aprobación del titular y fecha de vencimiento. Registrarla no cambia el resultado. Cualquier ajuste de política requiere revisión y nueva ejecución.

## Evidencia

Solo tras superar las etapas se crea `tmp/delivery-<sha256>.json` con modo, revisión, digest del manifiesto, versión de Node, fecha, conteos y archivos. Conservar el digest por separado. Los informes no se versionan y su hash no sustituye una firma. Un resultado de desarrollo no sirve para comparar una publicación.

Después de un despliegue autorizado, conservar el control público existente y obtener por un canal confiable la revisión completa y las huellas de todos los recursos web del candidato, incluido index.html. Guardar en `tmp/web-evidencia.json` un objeto con `revision` y `hashes`, una lista de objetos con `asset` (ruta desde /) y `sha256` de los bytes sin compresión. Ejecutar `npm run release:check -- --compare-web <sha256> web-evidencia.json`. Faltantes, extras, duplicados o diferencias bloquean la comparación. El smoke público actual solo verifica parte de los recursos y no basta por sí solo para generar esa evidencia. La comparación no autentica el origen del informe ni acredita el binario remoto de la API.

El control local no intercepta pushes manuales. La integración obligatoria en el proveedor, la revisión independiente y la comprobación de una entrega real siguen pendientes.

## Resultado local

El diagnóstico de desarrollo pasó con 70 pruebas backend, nueve frontend y 342 archivos de compilación estables. Cero avisos de ejecución y dos bajos en la revisión completa. Los casos sintéticos comprobaron la aprobación de una revisión limpia y el bloqueo por fallo de etapa, cambios posteriores, pruebas incompletas, auditorías inválidas y evidencia web divergente. El modo candidato rechazó el árbol real con cambios sin confirmar. El informe de desarrollo corresponde al ensayo previo al cierre documental.
