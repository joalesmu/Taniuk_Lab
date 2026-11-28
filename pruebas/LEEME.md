# Pruebas manuales · Taniuk Lab 0.3.1

Las fixtures son sintéticas; no contienen vocabulario real de una comunidad ni grabaciones humanas.

## XLSX dinámico de Taniuk

1. Importa `fixtures/palabras-nuevas-spa-wix-sintetica.xlsx` desde el módulo Catálogo.
2. Comprueba la detección de hoja/encabezados, la protección de `ID_PALABRA` y las columnas `TRAD_CAT_WIX` / `TRAD_CAT_SPA`.
3. Agrega una fila y verifica que el ID queda vacío.
4. Importa `fixtures/completar-traducciones-spa-wix-sintetica.xlsx`, cambia una traducción y exporta. Comprueba que los IDs existentes no cambian.
5. Importa `fixtures/completar-traducciones-con-categoria-nombre-sintetica.xlsx`. Comprueba que el nombre de categoría aparece como referencia y que no se puede editar; el ID interno no se muestra.
6. Abre el resultado en Excel/LibreOffice y, posteriormente, realiza una prueba de importación con una copia del catálogo.

## Vista de colaboración, búsqueda y revisión

1. En la plantilla de completar traducciones, desmarca y vuelve a marcar varios campos. Comprueba que las columnas correspondientes desaparecen o reaparecen sin alterar los datos del libro.
2. Usa las flechas para mover campos y pulsa «Actualizar orden». Comprueba que cambia el orden de la vista; el orden original de las columnas del XLSX no cambia.
3. Busca un concepto o una traducción, combina la búsqueda con los filtros «Pendientes» y «Revisadas» y comprueba el recuento de coincidencias.
4. Pulsa «Cargar 20 registros más» varias veces para recorrer listas extensas sin sustituir el bloque anterior.
5. Selecciona varias filas, márcalas revisadas y después filtra las pendientes. Marca algunas como pendientes nuevamente.
6. Guarda, abre otro proyecto y vuelve a esta colaboración. Comprueba que los estados de revisión y los filtros de trabajo se recuperan. Exporta el XLSX y verifica que los estados internos no se agregaron al archivo.

## Unicode y grafías

1. Importa `fixtures/grafias-unicode-prueba.xlsx`.
2. Comprueba que aparecen literalmente `+ki`, `-ta`, `ɨ`, vocales con diacríticos, apóstrofos y la cadena `á` con acento combinante.
3. Edita una celda con `+ki`, exporta y abre el XLSX. Verifica que la celda es texto, no fórmula.
4. Prueba en las herramientas destino. En CSV importa las columnas como texto; no abras el CSV con doble clic si contiene grafías que comienzan por `+`, `-`, `=` o `@`.

## Varias sesiones y respaldos

1. Crea un proyecto de listas/textos y llena algunos segmentos.
2. Importa una traducción de Vírgula o una plantilla Taniuk para crear otra sesión.
3. Entra a «Mis proyectos» y vuelve al primero. Ambos deben seguir guardados.
4. Modifica algunos campos y prueba deshacer/rehacer. Guarda explícitamente.
5. Importa `fixtures/respaldo-sesion-unicode-sintetico.tlab.zip`. Debe aparecer como sesión independiente, recuperar el XLSX vinculado y cargar la edición `+ki`.
6. Descarga un respaldo TLAB de cada tipo, impórtalo y comprueba que aparece como una sesión independiente.
7. Mientras un campo permanece enfocado, escribe y cambia de módulo o importa otro archivo; confirma que el autoguardado conserva lo escrito antes de cambiar de sesión.
8. Cierra/recarga el navegador y confirma que las sesiones persisten en el mismo navegador y dispositivo.
9. Prueba el respaldo en otro navegador o perfil, importa la sesión y verifica que se recuperan los archivos asociados.

## Reutilizar traducciones

1. Crea dos proyectos con la misma lengua de origen.
2. En el primero agrega traducciones a una lengua destino.
3. En el segundo abre «Reutilizar traducciones de otro proyecto», elige origen y destino, consulta coincidencias e importa.
4. Comprueba que solo se rellenan celdas vacías y que el proyecto fuente no cambia.

## Vírgula

- Importa el CSV de traducción de la versión que se va a traducir y comprueba claves y variables entre llaves.
- Importa `fixtures/virgula-paquete-demostracion-sintetico.zip`, escucha los tonos, corrige una asignación y vuelve a importar el ZIP corregido en la versión de Vírgula correspondiente.

## Catálogo real

Prueba los XLSX exportados mediante el proceso habitual de Drive y Apps Script en una copia del catálogo. La asignación de IDs y la conciliación de palabras se verifican en el propio catálogo, no en Taniuk Lab.
