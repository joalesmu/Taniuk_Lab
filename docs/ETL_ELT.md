# Flujo ETL/ELT en Taniuk Lab y Taniuk

## Taniuk Lab: ETL local

1. **Extract:** lee el archivo XLSX, CSV, ZIP, TXT/MD o paquete TLAB. Conserva el original cuando debe reconstruirlo después.
2. **Transform:** interpreta hojas, encabezados, códigos ISO, claves, registros, relaciones y recursos; adapta los datos al modelo interno del módulo.
3. **Load:** guarda el modelo de trabajo en IndexedDB y mantiene los binarios vinculados en el almacén local. La persona trabaja sobre ese modelo y no sobre la estructura accidental del archivo.

La exportación realiza la transformación inversa: toma el modelo de trabajo y produce el formato de destino. Para Taniuk, se reconstruye el XLSX original y se preservan los campos no modificados. Para Vírgula, se producen el CSV/JSON o el ZIP que espera la herramienta.

## Importador del catálogo Taniuk: ETL en el destino

El Apps Script compartido abre la hoja externa con `SpreadsheetApp.openByUrl()` y lee `DATOS_A_IMPORTAR` mediante `getDataRange().getValues()`. Después interpreta los encabezados ISO, resuelve idiomas y categorías, normaliza los textos y prepara altas/actualizaciones en memoria. Finalmente escribe los resultados en las hojas canónicas `IDIOMAS`, `CATEGORIAS`, `PALABRAS`, `TRADUCCIONES` y, cuando corresponde, `TRADUCCIONES_CATS`.

Por tanto, el importador actual también sigue principalmente un patrón **ETL**: extrae de la hoja de colaboración, transforma antes de insertar y carga el resultado normalizado en el catálogo. Los identificadores oficiales y la lógica de upsert siguen perteneciendo a ese proceso.

## ¿Es una arquitectura híbrida?

Es una tubería ETL distribuida en dos etapas, con dos fronteras de transformación:

- Taniuk Lab transforma el archivo de colaboración a una sesión interna editable y luego reconstruye el XLSX.
- El Apps Script vuelve a interpretar ese XLSX/hoja, resuelve claves del catálogo y carga los datos normalizados.

No es ELT en sentido estricto porque el importador mostrado no carga primero los datos crudos a una zona de destino y luego los transforma dentro de esa zona. Las transformaciones se hacen en memoria antes de escribir las tablas del catálogo.

## Cuándo tendría sentido incorporar ELT

ELT sería útil si más adelante Taniuk incorporara una zona de aterrizaje que almacenara el archivo o lote recibido sin modificar, con su procedencia, fecha, versión y estado de revisión. Después, funciones del propio catálogo transformarían y conciliarían ese lote dentro de Sheets o una base de datos. Esto puede mejorar auditoría y re-procesamiento, pero no es necesario para el flujo actual y añadiría complejidad operativa.

## Criterio recomendado

Mantener ETL para el prototipo y para el intercambio actual. Conservar siempre el archivo original y un registro de la correspondencia entre el dato de origen y su transformación. Evaluar una zona de aterrizaje ELT solo si se necesita auditoría de lotes, re-procesamiento histórico o procesamiento a mayor escala.
