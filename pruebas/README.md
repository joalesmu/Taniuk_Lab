# Pruebas del prototipo 0.3.1

Los archivos de ejemplo de colaboración no se incluyen como plantillas predeterminadas de la aplicación. Para probar el importador, selecciona copias de los XLSX que realmente genera la administración del catálogo.

Pruebas funcionales recomendadas:

- Comprobar los dos casos de `ID_PALABRA` y la detección de `TRAD_CAT_*` descritos en `LEEME.md`.

1. Importar un XLSX de colaboración distinto al que se usó en las pruebas anteriores.
2. Cambiar la hoja o la fila de encabezados si hace falta y confirmar la interpretación.
3. Editar una o más columnas y agregar un registro si la solicitud lo requiere.
4. Exportar y comparar el libro en Excel o LibreOffice.
5. Importar el CSV de traducción de la versión de Vírgula que se desea traducir.
6. Importar un ZIP real de Vírgula, revisar una discrepancia y probar el ZIP resultante en Vírgula.
7. Crear un proyecto con tres lenguas, exportarlo como TLAB e importarlo nuevamente.
8. Crear un concepto con imágenes compartidas y audios específicos por expresión; exportarlo e importarlo.

El prototipo no está todavía validado en todos los navegadores/dispositivos ni con todos los componentes de Excel OOXML. Consulta `docs/LIMITACIONES_Y_VALIDACION.md`.
