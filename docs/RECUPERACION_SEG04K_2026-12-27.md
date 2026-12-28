# SEG-04K · Recuperación del registro tras reiniciar el proceso

27 de diciembre de 2026 · Solo laboratorio

## Alcance

Se amplió [SEG-04J](RECUPERACION_SEG04J_2026-12-27.md). Cada ejecución del escritor y del lector usa un proceso nuevo de Node. El padre entrega datos sintéticos por entrada estándar y recibe resultados resumidos. No entrega la clave ni las huellas. El ensayo separa en cuatro directorios temporales los archivos cifrados, la clave de prueba, las huellas y un registro de control que conserva el orden y el compromiso de cada huella. Antes de añadir un archivo se deja constancia del inicio y después de guardar su huella se registra la finalización.

La clave sintética se guarda sin cifrar en un archivo temporal. Todos los directorios dependen del mismo equipo y usuario. Esto simula custodia separada solo a nivel lógico. No usar esta configuración para datos reales. Si se revierte también el registro de control junto con toda la evidencia, el lector carece de una referencia externa para detectar el retroceso. No se ensayó corte eléctrico, pérdida de equipo ni reinicio de los proveedores.

## Resultado

- 9 pruebas específicas aprobadas. Tras interrumpir el proceso después del archivo o de la huella se impiden lectura y continuación. Tras perder la respuesta con el registro completo se recupera una sola confirmación. Un intento sin resolver impide la conciliación.
- Se rechazaron una versión anterior con sus huellas, la sustitución de archivos con huellas coincidentes y la ausencia individual de clave, huella, archivo o comprobante final.
- 63 pruebas de regresión aprobadas, sin omisiones. Se restauraron 100 000 transferencias. El lector detectó una de 100 001 confirmadas ausente, sin duplicados, cambios ni filas inesperadas, con nuevas conexiones al origen bloqueadas. Se verificaron 64 tablas, 8 secuencias y 1 571 elementos estructurales. La fase local duró 12,053 segundos.
- No se reenvían operaciones. Siguen pendientes pérdida cero y reapertura en quince minutos. El cron y R2 permanecen sin activar durante el ensayo.

## Repetición

Usar el entorno y los comandos de SEG-04J con Node 22.23.4 y ejecutar además `node --test backend/tests/restart-lab.test.cjs`. Los procesos terminan deliberadamente con código 77 en las interrupciones simuladas.

## Próximo ensayo SEG-04L

Definir y validar en laboratorio qué información necesita una transferencia para reconstruir todos sus efectos financieros y su auditoría. Rechazar evidencia parcial o contradictoria antes de cualquier reconstrucción. Mantener aparte la validación externa de custodia y del registro de control.
