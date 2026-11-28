# Limitaciones y validación · Taniuk Lab 0.3.8

La aplicación todavía es un prototipo avanzado; antes de uso institucional debe validarse con archivos reales y los navegadores/dispositivos previstos.

## Limitaciones

- Los proyectos se guardan en IndexedDB de un solo navegador/dispositivo; no hay sincronización.
- El autoguardado requiere una pausa breve para ejecutarse. Usa «Guardar ahora» y exporta respaldos TLAB con regularidad.
- Undo/redo conserva las últimas 40 operaciones registradas por la interfaz, no un historial ilimitado. Los estados de revisión son metadatos locales de la sesión y no se incorporan al XLSX de Taniuk.
- La lectura directa de Drive depende de CORS y permisos. La descarga local del XLSX es la alternativa fiable.
- XLSX Lite no recalcula fórmulas ni garantiza macros, libros cifrados, Power Query o características avanzadas de Excel.
- CSV conserva Unicode y signos literales pero no tiene tipos de celda; se debe importar como texto para prevenir que prefijos `+`, `-`, `=` o `@` se interpreten como fórmulas.
- El procesamiento de audio es básico y no sustituye restauración espectral; no hay transcripción automática de archivo.
- No hay integración directa con Google Drive, Sheets ni AppSheet. Para mostrar nombres de categorías, el Apps Script debe generar `CATEGORIA_NOMBRE`; las plantillas antiguas que no la incluyen siguen mostrando un aviso.

## Matriz mínima de pruebas

- Mantener al menos tres proyectos de tipos diferentes, alternar entre ellos, recargar la aplicación y recuperar cada uno.
- Deshacer/rehacer ediciones de campos, filas nuevas, lenguas y asignaciones; comprobar que los originales permanecen intactos.
- Exportar/importar respaldo TLAB de cada tipo y comparar datos y archivos binarios.
- Importar un XLSX de palabras nuevas y uno de completar traducciones; verificar `ID_PALABRA`, `CATEGORIA`, `CATEGORIA_NOMBRE`, encabezados ISO y `TRAD_CAT_ISO`.
- Probar la vista de colaboración: campos ocultables, orden de columnas con aplicación explícita, búsqueda, carga progresiva y actualización masiva de estados.
- Probar `+ki`, `-ta`, `ɨ`, apóstrofos, diacríticos, Unicode descompuesto, saltos de línea y cadenas largas.
- Importar/exportar CSV de Vírgula y ZIP de grabaciones, probando los resultados en las versiones de origen.
- Probar compartir y la descarga alternativa en desktop y móvil.


## Validación específica de 0.3.8

- Se comprobó la sintaxis JavaScript con Node.js.
- Se verificó que los controles de ajustes y accesibilidad tengan sus identificadores y manejadores.
- Se ejecutaron pruebas aisladas de importación CSV (separador punto y coma), metadatos, creación de paquete, cálculo de avance y detección de variables.
- Se comprobó la estructura de IDs HTML, los estilos de tema y la ruta del índice de idiomas publicados.

No se completó una prueba gráfica de extremo a extremo en Chromium en este entorno. Por ello, los cambios de tema, el estado visual de los botones y las interacciones deben confirmarse en el navegador de destino. El índice `idiomas/lista.json` se entrega vacío hasta que existan paquetes revisados y publicados.


## Validación 0.3.8
- Sintaxis JavaScript comprobada.
- La función que conserva separadores whitespace se prueba de forma aislada y el observador incremental procesa subárboles, no el documento completo.
- Debe verificarse la carga inicial en Edge/Chrome del dispositivo de destino; la ejecución gráfica completa no se considera validada aquí.


## Validación específica de 0.3.8

- Sintaxis JavaScript comprobada con Node.js.
- Prueba aislada de nodos de texto que contienen únicamente espacios, tabuladores y saltos de línea.
- Pruebas de texto con espacios de inicio y fin para comprobar que la traducción conserva la separación original.
- La validación completa en Edge con la PWA y todos los módulos sigue pendiente.
